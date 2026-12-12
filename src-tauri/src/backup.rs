use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::Error;

/// Rolling on-disk copies of the renderer's stored state.
///
/// The renderer already validates and checksums the payload before it gets
/// here, so this layer only has to store it safely and prune. Filenames are
/// generated here rather than accepted from the caller, and reads are confined
/// to this directory by name, so a crafted name cannot walk out of it.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupEntry {
    pub name: String,
    pub created_at: u64,
    pub size: u64,
}

/// Copies kept of each kind. Counted separately, so a week of automatic
/// backups cannot push out one that was made by hand.
const KEEP: usize = 10;
const MAX_BYTES: usize = 12 * 1024 * 1024;

fn dir(app: &AppHandle) -> Result<PathBuf, Error> {
    let path = app.path().app_data_dir()?.join("backups");
    std::fs::create_dir_all(&path)?;
    Ok(path)
}

fn now_millis() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Rejects anything that is not a plain backup filename, so `read` can never be
/// pointed at a file outside the backup directory.
fn is_safe_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 128
        && name.ends_with(".json")
        && name.starts_with("saman-backup-")
        && name.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
        && !name.contains("..")
}

pub fn list(app: &AppHandle) -> Result<Vec<BackupEntry>, Error> {
    let mut out = Vec::new();
    for entry in std::fs::read_dir(dir(app)?)? {
        let entry = entry?;
        let name = entry.file_name().to_string_lossy().to_string();
        if !is_safe_name(&name) {
            continue;
        }
        let meta = entry.metadata()?;
        let created_at = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);
        out.push(BackupEntry { name, created_at, size: meta.len() });
    }
    out.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(out)
}

pub fn save(app: &AppHandle, payload: String, reason: Option<String>) -> Result<BackupEntry, Error> {
    if payload.len() > MAX_BYTES {
        return Err(Error::Message("حجم پشتیبان بیش از حد مجاز است.".into()));
    }
    let stamp = format_stamp(now_millis());
    let tag = match reason.as_deref() {
        Some("before-restore") => "before-restore",
        Some("automatic") => "automatic",
        _ => "manual",
    };
    let name = format!("saman-backup-{stamp}-{tag}.json");
    let target = dir(app)?.join(&name);
    // written beside the target and renamed, so a crash cannot leave half a backup
    let temporary = target.with_extension("tmp");
    std::fs::write(&temporary, payload.as_bytes())?;
    std::fs::rename(&temporary, &target)?;

    let names = list(app)?.into_iter().map(|entry| entry.name).collect();
    for stale in stale_names(names, tag) {
        let _ = std::fs::remove_file(dir(app)?.join(stale));
    }

    let meta = std::fs::metadata(&target)?;
    Ok(BackupEntry { name, created_at: now_millis(), size: meta.len() })
}

/// The backups of one kind beyond the cap, oldest first out. `newest_first` is
/// the order `list` returns.
fn stale_names(newest_first: Vec<String>, tag: &str) -> Vec<String> {
    let suffix = format!("-{tag}.json");
    newest_first.into_iter().filter(|name| name.ends_with(&suffix)).skip(KEEP).collect()
}

pub fn read(app: &AppHandle, name: String) -> Result<String, Error> {
    if !is_safe_name(&name) {
        return Err(Error::Message("نام فایل پشتیبان معتبر نیست.".into()));
    }
    Ok(std::fs::read_to_string(dir(app)?.join(name))?)
}

/// `2026-09-01T05-18-29` — the same shape the previous build wrote, so existing
/// backup files stay recognisable and sortable alongside new ones.
fn format_stamp(millis: u64) -> String {
    let secs = (millis / 1000) as i64;
    let days = secs.div_euclid(86_400);
    let time = secs.rem_euclid(86_400);
    let (y, m, d) = civil_from_days(days);
    format!(
        "{:04}-{:02}-{:02}T{:02}-{:02}-{:02}",
        y,
        m,
        d,
        time / 3600,
        (time % 3600) / 60,
        time % 60
    )
}

/// Howard Hinnant's days-from-civil, inverted. Avoids pulling a date crate in
/// for the one timestamp this module needs.
fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

/// One-time carry-over from the Electron build.
///
/// WebView2 keeps its own storage, so the renderer's tasks, habits and notes do
/// not follow the app across the move — they have to be restored from a backup
/// file. The old build wrote its backups to `%APPDATA%/persian-planner/backups`;
/// copying them here puts them in the folder the restore dialog opens, so the
/// user is not asked to go hunting for a directory they never knew existed.
///
/// Copies only what is missing, never overwrites, and never deletes the
/// originals: running it on every launch is harmless and the old data stays put
/// until the user removes it themselves.
pub fn migrate_legacy(app: &AppHandle) -> Result<usize, Error> {
    let Some(root) = app.path().app_data_dir()?.parent().map(|p| p.to_path_buf()) else {
        return Ok(0);
    };
    let legacy = root.join("persian-planner").join("backups");
    if !legacy.is_dir() {
        return Ok(0);
    }
    let target = dir(app)?;
    let mut copied = 0usize;
    for entry in std::fs::read_dir(legacy)? {
        let entry = entry?;
        let name = entry.file_name().to_string_lossy().to_string();
        if !is_safe_name(&name) {
            continue;
        }
        let destination = target.join(&name);
        if destination.exists() {
            continue;
        }
        if std::fs::copy(entry.path(), &destination).is_ok() {
            copied += 1;
        }
    }
    Ok(copied)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_backup_names_are_readable() {
        assert!(is_safe_name("saman-backup-2026-09-01T05-18-29-manual.json"));
        for name in ["", "other.json", "saman-backup-../../x.json", "saman-backup-a\\b.json", "saman-backup-a/b.json", "saman-backup-x.txt"] {
            assert!(!is_safe_name(name), "{name}");
        }
    }

    #[test]
    fn automatic_backups_never_push_out_manual_ones() {
        let mut names: Vec<String> = (0..15).map(|i| format!("saman-backup-{i:02}-automatic.json")).collect();
        names.push("saman-backup-99-manual.json".into());
        let stale = stale_names(names, "automatic");
        assert_eq!(stale.len(), 5);
        assert_eq!(stale[0], "saman-backup-10-automatic.json");
    }

    #[test]
    fn stamps_are_readable_dates() {
        assert_eq!(format_stamp(0), "1970-01-01T00-00-00");
        assert_eq!(format_stamp(1_709_210_096_000), "2024-02-29T12-34-56");
    }
}
