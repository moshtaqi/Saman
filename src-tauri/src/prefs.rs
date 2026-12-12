use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::Error;

/// Preferences that belong to the shell rather than the document.
///
/// These live in their own small file next to the app data rather than in the
/// renderer's storage, because the main process has to read them before any
/// window exists — closing to the tray is decided on the window's close event.
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimePreferences {
    pub minimize_to_tray: bool,
    pub launch_at_login: bool,
}

impl Default for RuntimePreferences {
    fn default() -> Self {
        // Closing hides to the tray unless told otherwise. The renderer pushes
        // its own stored value on mount, but this is what governs the very first
        // launch — and a window that hides with no tray icon is unreachable, so
        // the two must agree.
        Self { minimize_to_tray: true, launch_at_login: false }
    }
}

/// The renderer sends a partial patch; absent fields keep their stored value.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimePatch {
    pub minimize_to_tray: Option<bool>,
    pub launch_at_login: Option<bool>,
}

fn path(app: &AppHandle) -> Result<PathBuf, Error> {
    let dir = app.path().app_data_dir()?;
    Ok(dir.join("runtime-preferences.json"))
}

pub fn read(app: &AppHandle) -> RuntimePreferences {
    path(app)
        .ok()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

pub fn write(app: &AppHandle, next: RuntimePreferences) -> Result<(), Error> {
    let target = path(app)?;
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent)?;
    }
    // written via a temp file and renamed, so a crash mid-write cannot leave a
    // half-truncated file that fails to parse on the next launch
    let temporary = target.with_extension("json.tmp");
    std::fs::write(&temporary, serde_json::to_vec(&next)?)?;
    std::fs::rename(&temporary, &target)?;
    Ok(())
}
