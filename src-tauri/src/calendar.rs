use std::collections::{BTreeMap, HashSet};
use std::path::PathBuf;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager};
use unicode_normalization::UnicodeNormalization;

use crate::Error;

/// Iranian occasions, fetched and normalised.
///
/// A direct port of the previous main-process service, kept faithful on
/// purpose: the same source, the same validation gates, the same cache shape on
/// disk, and the same Persian error strings the settings screen already renders.
/// Existing `iran-<year>.json` files stay readable across the move.
const DATABASE_URL: &str =
    "https://raw.githubusercontent.com/samanzamani/PersianHoliday/main/persian_holiday.db";
const MAX_DATABASE_BYTES: usize = 20 * 1024 * 1024;
const SQLITE_HEADER: &[u8] = b"SQLite format 3\0";

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Occasion {
    pub title: String,
    pub kind: String,
    pub is_holiday: bool,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Source {
    pub id: String,
    pub title: String,
    pub url: String,
    pub version: u32,
    pub sha256: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub etag: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Changes {
    pub event_delta: i64,
    pub holiday_delta: i64,
    pub added_dates: usize,
    pub removed_dates: usize,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct YearData {
    pub schema_version: u32,
    pub year: u32,
    pub fetched_at: u64,
    pub source: Source,
    pub event_count: usize,
    pub holiday_count: usize,
    pub events: BTreeMap<String, Vec<Occasion>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub changes: Option<Changes>,
}

const MONTH_NAMES: [&[&str]; 12] = [
    &["فروردین"],
    &["اردیبهشت"],
    &["خرداد"],
    &["تیر"],
    &["مرداد", "اَمرداد"],
    &["شهریور"],
    &["مهر"],
    &["آبان"],
    &["آذر"],
    &["دی"],
    &["بهمن"],
    &["اسفند"],
];

const RELIGIOUS: &[&str] = &[
    "شهادت", "ولادت", "رحلت", "وفات", "امام", "پیامبر", "رسول", "محرم", "صفر", "رمضان",
    "شعبان", "ذوال", "عید", "مبعث", "غدیر", "عرفه", "تاسوعا", "عاشورا",
];
const CULTURAL: &[&str] = &[
    "جشن", "بزرگداشت", "ادب", "شعر", "کتاب", "هنر", "سینما", "فردوسی", "حافظ", "سعدی",
    "مولوی", "خیام", "عطار", "زرتشت", "کوروش",
];
const HISTORICAL: &[&str] = &["سالروز", "قیام", "انقلاب", "عملیات", "مشروطیت", "کودتا", "فتح", "شهادت"];

fn classify(title: &str, is_holiday: bool) -> &'static str {
    if is_holiday {
        return "official";
    }
    if RELIGIOUS.iter().any(|k| title.contains(k)) {
        return "religious";
    }
    if CULTURAL.iter().any(|k| title.contains(k)) {
        return "cultural";
    }
    if HISTORICAL.iter().any(|k| title.contains(k)) {
        return "historical";
    }
    "national"
}

fn collapse_whitespace(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Upstream rows sometimes repeat the date inside the title ("۵ شهریور روز ...")
/// and very occasionally carry one accidental month-wide concatenation; both are
/// handled here rather than surfacing to the calendar.
fn clean_title(event: &str, month: u32, day: u32) -> Option<String> {
    let mut title = collapse_whitespace(event);
    let chars = title.chars().count();
    if chars < 2 || chars > 220 {
        return None;
    }
    if let Some(names) = MONTH_NAMES.get(month as usize - 1) {
        for name in *names {
            let prefix = format!("{day} {name}");
            if let Some(rest) = title.strip_prefix(&prefix) {
                title = rest.trim().to_string();
                break;
            }
        }
    }
    let chars = title.chars().count();
    if (2..=180).contains(&chars) {
        Some(title)
    } else {
        None
    }
}

/// Two spellings of the same occasion should collapse to one entry, so titles
/// are folded to a canonical form before the duplicate check.
fn canonical(title: &str) -> String {
    let folded: String = title
        .nfkc()
        .map(|c| match c {
            'ي' | 'ى' => 'ی',
            'ك' => 'ک',
            other => other,
        })
        .filter(|c| {
            !matches!(c, '\u{064B}'..='\u{065F}' | '\u{0670}' | '\u{200C}' | '\u{200D}')
        })
        .collect();
    collapse_whitespace(&folded).to_lowercase()
}

fn assert_year(year: u32) -> Result<(), Error> {
    if !(1370..=1420).contains(&year) {
        return Err(Error::Message(
            "این سال در منبع به‌روزرسانی تقویم پشتیبانی نمی‌شود.".into(),
        ));
    }
    Ok(())
}

fn cache_dir(app: &AppHandle) -> Result<PathBuf, Error> {
    let dir = app.path().app_data_dir()?.join("calendar");
    std::fs::create_dir_all(&dir)?;
    Ok(dir)
}

fn now_millis() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn atomic_write(target: &PathBuf, bytes: &[u8]) -> Result<(), Error> {
    let temporary = target.with_extension("tmp");
    std::fs::write(&temporary, bytes)?;
    std::fs::rename(&temporary, target)?;
    Ok(())
}

pub fn cached_year(app: &AppHandle, year: u32) -> Result<Option<YearData>, Error> {
    assert_year(year)?;
    let path = cache_dir(app)?.join(format!("iran-{year}.json"));
    let Ok(raw) = std::fs::read_to_string(path) else {
        return Ok(None);
    };
    match serde_json::from_str::<YearData>(&raw) {
        Ok(data) if data.schema_version == 1 && data.year == year => Ok(Some(data)),
        _ => Ok(None),
    }
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SourceMeta {
    sha256: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    etag: Option<String>,
    downloaded_at: u64,
    url: String,
}

struct LoadedSource {
    bytes: Vec<u8>,
    sha256: String,
    etag: Option<String>,
}

fn verify_bytes(bytes: &[u8]) -> Result<(), Error> {
    if bytes.len() < SQLITE_HEADER.len() || bytes.len() > MAX_DATABASE_BYTES {
        return Err(Error::Message("Calendar database has an invalid size".into()));
    }
    if &bytes[..SQLITE_HEADER.len()] != SQLITE_HEADER {
        return Err(Error::Message("Calendar database has an invalid SQLite signature".into()));
    }
    Ok(())
}

fn read_cached_source(app: &AppHandle) -> Option<LoadedSource> {
    let dir = cache_dir(app).ok()?;
    let bytes = std::fs::read(dir.join("persian-holiday.db")).ok()?;
    let meta: SourceMeta =
        serde_json::from_str(&std::fs::read_to_string(dir.join("persian-holiday.meta.json")).ok()?).ok()?;
    verify_bytes(&bytes).ok()?;
    let digest = hex::encode(Sha256::digest(&bytes));
    if meta.sha256 != digest {
        return None;
    }
    Some(LoadedSource { bytes, sha256: digest, etag: meta.etag })
}

async fn load_source(app: &AppHandle) -> Result<LoadedSource, Error> {
    let cached = read_cached_source(app);

    let client = reqwest::Client::builder().timeout(Duration::from_secs(30)).build()?;
    let mut request = client.get(DATABASE_URL);
    if let Some(tag) = cached.as_ref().and_then(|c| c.etag.clone()) {
        request = request.header("If-None-Match", tag);
    }

    let response = match request.send().await {
        Ok(response) => response,
        // offline with a good copy on disk is not a failure
        Err(err) => return cached.ok_or_else(|| Error::from(err)),
    };

    if response.status().as_u16() == 304 {
        if let Some(cached) = cached {
            return Ok(cached);
        }
    }
    if !response.status().is_success() {
        return cached.ok_or_else(|| Error::Message(format!("HTTP {}", response.status())));
    }

    let etag = response.headers().get("etag").and_then(|v| v.to_str().ok()).map(str::to_string);
    let bytes = match response.bytes().await {
        Ok(bytes) => bytes.to_vec(),
        Err(err) => return cached.ok_or_else(|| Error::from(err)),
    };
    if let Err(err) = verify_bytes(&bytes) {
        return cached.ok_or(err);
    }

    let sha256 = hex::encode(Sha256::digest(&bytes));
    let dir = cache_dir(app)?;
    atomic_write(&dir.join("persian-holiday.db"), &bytes)?;
    atomic_write(
        &dir.join("persian-holiday.meta.json"),
        &serde_json::to_vec(&SourceMeta {
            sha256: sha256.clone(),
            etag: etag.clone(),
            downloaded_at: now_millis(),
            url: DATABASE_URL.into(),
        })?,
    )?;
    Ok(LoadedSource { bytes, sha256, etag })
}

struct Row {
    day_id: String,
    year: i64,
    month: i64,
    day: i64,
    event: String,
    is_holiday: i64,
}

fn query_year(source: &LoadedSource, year: u32) -> Result<(u32, Vec<Row>), Error> {
    // rusqlite cannot open an in-memory blob directly, so the verified bytes are
    // read back from the file that was just written under the app data dir
    let temp = std::env::temp_dir().join(format!("saman-cal-{}.db", std::process::id()));
    std::fs::write(&temp, &source.bytes)?;
    let connection = rusqlite::Connection::open(&temp)?;

    let integrity: String =
        connection.query_row("PRAGMA integrity_check", [], |r| r.get(0)).unwrap_or_default();
    if integrity != "ok" {
        let _ = std::fs::remove_file(&temp);
        return Err(Error::Message("Calendar database integrity check failed".into()));
    }

    let version: i64 = connection
        .query_row("SELECT version FROM version LIMIT 1", [], |r| r.get(0))
        .map_err(|_| Error::Message("Calendar source version is missing".into()))?;

    let mut statement = connection.prepare(
        "SELECT day_id, year, month, day, event, is_holiday FROM events WHERE year = ? ORDER BY day_id, id",
    )?;
    let rows = statement
        .query_map([year], |r| {
            Ok(Row {
                day_id: r.get::<_, i64>(0).map(|v| v.to_string()).or_else(|_| r.get::<_, String>(0))?,
                year: r.get(1)?,
                month: r.get(2)?,
                day: r.get(3)?,
                event: r.get::<_, Option<String>>(4)?.unwrap_or_default(),
                is_holiday: r.get(5)?,
            })
        })?
        .filter_map(Result::ok)
        .collect::<Vec<_>>();
    drop(statement);
    drop(connection);
    let _ = std::fs::remove_file(&temp);
    Ok((version as u32, rows))
}

fn normalize(rows: Vec<Row>, year: u32, version: u32, source: &LoadedSource) -> Result<YearData, Error> {
    let mut events: BTreeMap<String, Vec<Occasion>> = BTreeMap::new();
    let mut seen: HashSet<String> = HashSet::new();
    let mut holiday_dates: HashSet<String> = HashSet::new();
    let mut event_count = 0usize;

    for row in rows {
        if row.year != year as i64 || !(1..=12).contains(&row.month) || !(1..=31).contains(&row.day) {
            continue;
        }
        let expected = format!("{year}{:02}{:02}", row.month, row.day);
        if row.day_id != expected {
            continue;
        }
        let Some(title) = clean_title(&row.event, row.month as u32, row.day as u32) else {
            continue;
        };
        let date_key = format!("{year}-{:02}-{:02}", row.month, row.day);
        let duplicate = format!("{date_key}\u{0}{}", canonical(&title));
        if !seen.insert(duplicate) {
            continue;
        }
        let is_holiday = row.is_holiday == 1;
        events.entry(date_key.clone()).or_default().push(Occasion {
            kind: classify(&title, is_holiday).to_string(),
            title,
            is_holiday,
        });
        event_count += 1;
        if is_holiday {
            holiday_dates.insert(date_key);
        }
    }

    if !(20..=2000).contains(&event_count) {
        return Err(Error::Validation);
    }

    Ok(YearData {
        schema_version: 1,
        year,
        fetched_at: now_millis(),
        source: Source {
            id: "persian-holiday-time-ir".into(),
            title: "PersianHoliday · داده‌های time.ir".into(),
            url: "https://github.com/samanzamani/PersianHoliday".into(),
            version,
            sha256: source.sha256.clone(),
            etag: source.etag.clone(),
        },
        event_count,
        holiday_count: holiday_dates.len(),
        events,
        changes: None,
    })
}

fn summarise(previous: Option<&YearData>, next: &YearData) -> Option<Changes> {
    let previous = previous?;
    let before: HashSet<&String> = previous.events.keys().collect();
    let after: HashSet<&String> = next.events.keys().collect();
    Some(Changes {
        event_delta: next.event_count as i64 - previous.event_count as i64,
        holiday_delta: next.holiday_count as i64 - previous.holiday_count as i64,
        added_dates: after.difference(&before).count(),
        removed_dates: before.difference(&after).count(),
    })
}

pub async fn refresh_year(app: &AppHandle, year: u32) -> Result<YearData, Error> {
    assert_year(year)?;
    let previous = cached_year(app, year).ok().flatten();

    let source = load_source(app)
        .await
        .map_err(|_| Error::Message("به‌روزرسانی تقویم انجام نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.".into()))?;

    let (version, rows) = query_year(&source, year)
        .map_err(|_| Error::Message("به‌روزرسانی تقویم انجام نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.".into()))?;

    // The source declares 1370-1420 but genuinely carries no rows for 1390-1399.
    // That is a gap in the data, not a failed download, and saying so kept people
    // hunting for a network problem that was not there.
    if rows.is_empty() {
        return Err(Error::Message(
            "منبع به‌روزرسانی برای این سال داده‌ای ندارد؛ تقویم درون‌برنامه‌ای استفاده می‌شود.".into(),
        ));
    }

    let mut data = normalize(rows, year, version, &source).map_err(|err| match err {
        Error::Validation => Error::Message(
            "داده‌های دریافت‌شده معتبر نبود؛ تقویم آفلاین بدون تغییر باقی ماند.".into(),
        ),
        other => other,
    })?;
    data.changes = summarise(previous.as_ref(), &data);

    atomic_write(&cache_dir(app)?.join(format!("iran-{year}.json")), &serde_json::to_vec(&data)?)?;
    Ok(data)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn row(month: i64, day: i64, event: &str, is_holiday: i64) -> Row {
        Row { day_id: format!("1405{month:02}{day:02}"), year: 1405, month, day, event: event.into(), is_holiday }
    }

    fn source() -> LoadedSource {
        LoadedSource { bytes: Vec::new(), sha256: "a".repeat(64), etag: None }
    }

    fn filler() -> Vec<Row> {
        (1..=20).map(|day| row(4, day, &format!("{day} تیررویداد {day}"), 0)).collect()
    }

    #[test]
    fn removes_date_prefixes_and_duplicates() {
        let mut rows = filler();
        rows.push(row(3, 14, "14 خردادرحلت حضرت امام خمینی", 1));
        rows.push(row(3, 14, "14 خردادرحلت حضرت امام خميني", 1)); // same title, Arabic letters
        let data = normalize(rows, 1405, 11, &source()).unwrap();
        let day = &data.events["1405-03-14"];
        assert_eq!(day.len(), 1);
        assert_eq!(day[0].title, "رحلت حضرت امام خمینی");
        assert!(day[0].is_holiday);
        assert_eq!((data.event_count, data.holiday_count), (21, 1));
    }

    #[test]
    fn skips_rows_whose_date_contradicts_their_id() {
        let mut rows = filler();
        rows.push(Row { day_id: "14050101".into(), ..row(5, 2, "اشتباه", 0) });
        assert!(!normalize(rows, 1405, 11, &source()).unwrap().events.contains_key("1405-05-02"));
    }

    #[test]
    fn refuses_a_year_with_too_little_data() {
        assert!(normalize(Vec::new(), 1405, 11, &source()).is_err());
    }

    #[test]
    fn refuses_a_download_that_is_not_sqlite() {
        assert!(verify_bytes(b"<!doctype html><title>404</title>").is_err());
    }
}
