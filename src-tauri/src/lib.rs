mod backup;
mod calendar;
mod prefs;

use std::sync::Mutex;

use serde::Serialize;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri_plugin_autostart::ManagerExt;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

use prefs::{RuntimePatch, RuntimePreferences};

/// Every command returns this, and it serialises to the message the renderer
/// shows. The calendar paths deliberately carry Persian text, because the
/// settings screen prints the failure verbatim.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("{0}")]
    Message(String),
    #[error("Calendar dataset failed validation")]
    Validation,
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    #[error(transparent)]
    Tauri(#[from] tauri::Error),
    #[error(transparent)]
    Sqlite(#[from] rusqlite::Error),
    #[error(transparent)]
    Http(#[from] reqwest::Error),
}

impl Serialize for Error {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

/// Holds the tray so the preference can create and destroy it at runtime.
#[derive(Default)]
struct TrayState(Mutex<Option<TrayIcon>>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: String,
    packaged: bool,
    platform: String,
}

// ── commands ────────────────────────────────────────────────────────────────

#[tauri::command]
fn app_info(app: AppHandle) -> AppInfo {
    AppInfo {
        version: app.package_info().version.to_string(),
        packaged: !cfg!(debug_assertions),
        platform: std::env::consts::OS.to_string(),
    }
}

#[tauri::command]
fn preferences_get(app: AppHandle) -> RuntimePreferences {
    prefs::read(&app)
}

#[tauri::command]
fn preferences_set(app: AppHandle, patch: RuntimePatch) -> Result<RuntimePreferences, Error> {
    let current = prefs::read(&app);
    let next = RuntimePreferences {
        minimize_to_tray: patch.minimize_to_tray.unwrap_or(current.minimize_to_tray),
        launch_at_login: patch.launch_at_login.unwrap_or(current.launch_at_login),
    };
    if let Err(err) = prefs::write(&app, next) {
        eprintln!("[saman] preferences_set could not write: {err}");
        return Err(err);
    }
    sync_tray(&app, next.minimize_to_tray);
    sync_autostart(&app, next.launch_at_login)?;
    Ok(next)
}

#[tauri::command]
fn calendar_cached_year(app: AppHandle, year: u32) -> Result<Option<calendar::YearData>, Error> {
    calendar::cached_year(&app, year)
}

#[tauri::command]
async fn calendar_refresh_year(app: AppHandle, year: u32) -> Result<calendar::YearData, Error> {
    calendar::refresh_year(&app, year).await
}

#[tauri::command]
fn backup_list(app: AppHandle) -> Result<Vec<backup::BackupEntry>, Error> {
    backup::list(&app)
}

#[tauri::command]
fn backup_save(app: AppHandle, payload: String, reason: Option<String>) -> Result<backup::BackupEntry, Error> {
    backup::save(&app, payload, reason)
}

#[tauri::command]
fn backup_read(app: AppHandle, name: String) -> Result<String, Error> {
    backup::read(&app, name)
}

/// The always-on-top timer card.
///
/// A second window rather than a second app: it loads the same bundle at
/// `#/overlay`, where `main.tsx` mounts a bare card instead of the full shell.
/// That split matters — the pomodoro engine (the 500ms tick that records
/// sessions and advances phases) lives in the main window's tree only, so the
/// overlay can never double-record a session or race the clock. It reads the
/// shared state and issues commands; the main window stays the single engine.
///
/// The window is built the first time it is asked for and then shown and hidden
/// rather than destroyed, so every press after the first is instant with no
/// webview boot in between. Creation is queued onto the main thread (see
/// `overlay_open`); doing it inline from a command does not work.
const OVERLAY_LABEL: &str = "overlay";
const OVERLAY_W: f64 = 288.0;
const OVERLAY_H: f64 = 152.0;

/// WebView2 keeps one browser environment per user-data folder, built with the
/// arguments of whichever webview asks first. A later webview asking for
/// *different* arguments is not given its own environment: creation fails with
/// ERROR_INVALID_STATE and leaves a real window — correctly sized, on top,
/// painting nothing — which is a hard failure to read from the outside.
///
/// The main window declares these in `tauri.conf.json`, so the card has to
/// repeat them character for character. Change one and change both.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";

/// Bottom-right of the work area, in logical pixels, clear of the taskbar.
fn overlay_origin(app: &AppHandle) -> Option<(f64, f64)> {
    let monitor = app.primary_monitor().ok().flatten()?;
    let scale = monitor.scale_factor();
    let area = monitor.work_area();
    let right = (area.position.x + area.size.width as i32) as f64 / scale;
    let bottom = (area.position.y + area.size.height as i32) as f64 / scale;
    let margin = 24.0;
    Some((right - OVERLAY_W - margin, bottom - OVERLAY_H - margin))
}

/// Release builds run without a console, so `eprintln!` goes nowhere. Anything
/// worth diagnosing after the fact is written next to the preferences instead.
fn note_failure(app: &AppHandle, what: &str) {
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = std::fs::create_dir_all(&dir);
        let _ = std::fs::write(dir.join("last-error.log"), what);
    }
}

fn build_overlay(app: &AppHandle) -> Result<(), tauri::Error> {
    if app.get_webview_window(OVERLAY_LABEL).is_some() {
        return Ok(());
    }
    let mut builder = WebviewWindowBuilder::new(app, OVERLAY_LABEL, WebviewUrl::App("index.html".into()))
        // `WebviewUrl::App` takes a PATH, not a URL: "index.html#/overlay" reads
        // as a filename containing '#', resolves to nothing, and leaves a window
        // that never loads. The route is flagged by a script that runs before any
        // page script instead.
        .initialization_script("window.__SAMAN_OVERLAY__ = true;")
        .additional_browser_args(BROWSER_ARGS)
        .title("سامان — تایمر")
        .inner_size(OVERLAY_W, OVERLAY_H)
        .min_inner_size(OVERLAY_W, OVERLAY_H)
        .resizable(false)
        .decorations(false)
        .always_on_top(true)
        // a heads-up display, not somewhere you alt-tab to
        .skip_taskbar(true)
        .shadow(false)
        // Built hidden at startup and shown on demand. A window built in answer
        // to the keypress stays invisible however it is shown — the calls all
        // report success — because the webview behind it is still booting. One
        // built with the app has long since finished, so showing it is instant
        // and lands every time.
        .visible(false);

    // parked out of the way rather than over whatever is being worked on, and
    // placed before creation — moving it afterwards shows as a jump
    if let Some((x, y)) = overlay_origin(app) {
        builder = builder.position(x, y);
    }

    builder.build()?;
    Ok(())
}

#[tauri::command]
fn overlay_is_open(app: AppHandle) -> bool {
    app.get_webview_window(OVERLAY_LABEL)
        .and_then(|w| w.is_visible().ok())
        .unwrap_or(false)
}

#[tauri::command]
fn overlay_close(app: AppHandle) -> bool {
    if let Some(window) = app.get_webview_window(OVERLAY_LABEL) {
        let _ = window.hide();
    }
    false
}

/// Showing the card is queued onto the main thread.
///
/// Touching the window inline fails in two different ways depending on how the
/// command is declared: a synchronous one acts from inside the event-loop
/// callback and hangs, while an async one acts off-loop against a message
/// channel nobody is servicing (`FailedToReceiveMessage` from `is_visible`).
/// Queueing means the event loop does the work where it can actually service it.
#[tauri::command]
fn overlay_open(app: AppHandle) -> Result<bool, Error> {
    let handle = app.clone();
    app.run_on_main_thread(move || {
        // normally already there from startup; this covers the case where that
        // build failed, and costs nothing when it did not
        if handle.get_webview_window(OVERLAY_LABEL).is_none() {
            if let Err(err) = build_overlay(&handle) {
                note_failure(&handle, &format!("overlay build failed: {err}"));
                return;
            }
        }
        if let Some(window) = handle.get_webview_window(OVERLAY_LABEL) {
            let _ = window.show();
            let _ = window.set_always_on_top(true);
            let _ = window.set_focus();
        }
    })?;
    Ok(true)
}

// ── window and tray ─────────────────────────────────────────────────────────

fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn sync_tray(app: &AppHandle, enabled: bool) {
    let state = app.state::<TrayState>();
    let mut slot = state.0.lock().expect("tray state poisoned");
    if !enabled {
        // dropping the icon removes it from the notification area
        slot.take();
        return;
    }
    if slot.is_some() {
        return;
    }
    match build_tray(app) {
        Ok(tray) => *slot = Some(tray),
        Err(err) => eprintln!("[saman] tray unavailable: {err}"),
    }
}

/// Adds or removes the entry Windows runs at sign-in. A development build never
/// registers itself: it would leave the machine starting a file in `target/`.
fn sync_autostart(app: &AppHandle, enabled: bool) -> Result<(), Error> {
    if cfg!(debug_assertions) {
        return Ok(());
    }
    let launcher = app.autolaunch();
    let failed = |err: tauri_plugin_autostart::Error| Error::Message(err.to_string());
    if launcher.is_enabled().map_err(failed)? != enabled {
        if enabled { launcher.enable() } else { launcher.disable() }.map_err(failed)?;
    }
    Ok(())
}

fn build_tray(app: &AppHandle) -> Result<TrayIcon, tauri::Error> {
    let open = MenuItem::with_id(app, "open", "بازکردن سامان", true, None::<&str>)?;
    let add = MenuItem::with_id(app, "menu:quick-add", "افزودن کار", true, None::<&str>)?;
    let focus = MenuItem::with_id(app, "menu:start-focus", "شروع تمرکز", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "خروج کامل", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &add, &focus, &separator, &quit])?;

    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or_else(|| tauri::Error::AssetNotFound("window icon".into()))?;

    TrayIconBuilder::with_id("saman-tray")
        .icon(icon)
        .tooltip("سامان — برنامه‌ریز فارسی")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_main(app),
            "quit" => app.exit(0),
            command => {
                show_main(app);
                let _ = app.emit("menu", command);
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::DoubleClick { .. } = event {
                show_main(tray.app_handle());
            }
        })
        .build(app)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // a second launch focuses the running window instead of starting a rival
        // copy that would fight over the same data directory
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| show_main(app)))
        // Size and position are worth restoring; visibility is not. Closing to
        // the tray hides the window, and the plugin would faithfully save that
        // and reopen hidden on the next launch — an app that appears not to
        // start at all. Everything but VISIBLE is persisted.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(tauri_plugin_window_state::StateFlags::all() & !tauri_plugin_window_state::StateFlags::VISIBLE)
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .manage(TrayState::default())
        .invoke_handler(tauri::generate_handler![
            app_info,
            preferences_get,
            preferences_set,
            calendar_cached_year,
            calendar_refresh_year,
            backup_list,
            backup_save,
            backup_read,
            overlay_open,
            overlay_close,
            overlay_is_open,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let stored = prefs::read(&handle);
            sync_tray(&handle, stored.minimize_to_tray);
            // hidden, and stays hidden until asked for; built now so that the
            // webview is warm by the time anyone presses the key
            if let Err(err) = build_overlay(&handle) {
                note_failure(&handle, &format!("overlay build failed: {err}"));
            }
            // carry the previous build's backups into the folder the restore
            // dialog opens; idempotent, so it is safe on every launch
            match backup::migrate_legacy(&handle) {
                Ok(0) => {}
                Ok(n) => println!("[saman] carried over {n} backup(s) from the previous build"),
                Err(err) => eprintln!("[saman] could not carry over old backups: {err}"),
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // The overlay is built once and reused, so closing it must hide
                // rather than destroy; destroying would leave the toggle with
                // nothing to show until the app restarted.
                if window.label() == OVERLAY_LABEL {
                    api.prevent_close();
                    let _ = window.hide();
                    return;
                }
                if window.label() != "main" {
                    return;
                }
                let app = window.app_handle();
                // closing hides rather than quits only when the user asked for it;
                // the tray is then the way back, and quitting is explicit
                if prefs::read(app).minimize_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
