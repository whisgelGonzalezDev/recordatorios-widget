mod backups;
mod idle;
mod notifications;
mod storage;
mod tray;

use std::path::PathBuf;
use tauri::{Manager, WindowEvent};

fn resolve_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|err| err.to_string())
}

#[tauri::command]
fn data_path(app: tauri::AppHandle) -> Result<String, String> {
    resolve_data_dir(&app).map(|dir| dir.join("data.json").to_string_lossy().into_owned())
}

#[tauri::command]
fn load_data(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let dir = resolve_data_dir(&app)?;
    storage::load(&dir).map_err(|err| err.to_string())
}

#[tauri::command]
fn save_data(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let dir = resolve_data_dir(&app)?;
    storage::save(&dir, &json).map_err(|err| err.to_string())
}

#[tauri::command]
fn backup_data(app: tauri::AppHandle, name: String) -> Result<(), String> {
    let dir = resolve_data_dir(&app)?;
    storage::backup(&dir, &name).map_err(|err| err.to_string())
}

#[tauri::command]
fn set_tray_alert(app: tauri::AppHandle, alert: bool) -> Result<(), String> {
    tray::set_alert(&app, alert)
}

#[tauri::command]
fn idle_ms() -> u64 {
    idle::idle_ms()
}

#[tauri::command]
fn show_window(app: tauri::AppHandle) {
    tray::show_main_window(&app);
}

#[tauri::command]
fn report_load_error(app: tauri::AppHandle) -> Result<(), String> {
    tray::show_main_window(&app);
    tray::set_alert(&app, true)
}

#[tauri::command]
fn notifications_blocked(app: tauri::AppHandle) -> bool {
    notifications::blocked(&app.config().identifier)
}

#[tauri::command]
fn open_notification_settings() -> Result<(), String> {
    notifications::open_settings().map_err(|err| err.to_string())
}

#[tauri::command]
fn write_backup(
    dir: String,
    name: String,
    json: String,
    keep: usize,
    keep_existing: bool,
) -> Result<(), String> {
    backups::write_backup(std::path::Path::new(&dir), &name, &json, keep, keep_existing)
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn latest_backup(dir: String) -> Result<Option<String>, String> {
    backups::latest_backup(std::path::Path::new(&dir))
        .map(|path| path.map(|p| p.to_string_lossy().into_owned()))
        .map_err(|err| err.to_string())
}

#[derive(serde::Serialize)]
struct BackupFile {
    json: String,
    modified: u64,
}

#[tauri::command]
fn read_backup(path: String) -> Result<BackupFile, String> {
    let json = std::fs::read_to_string(&path).map_err(|err| err.to_string())?;
    let modified = std::fs::metadata(&path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map_or(0, |elapsed| elapsed.as_millis() as u64);
    Ok(BackupFile { json, modified })
}

#[tauri::command]
fn save_before_restore(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let dir = resolve_data_dir(&app)?;
    backups::rotate_snapshot(&dir, &json).map_err(|err| err.to_string())
}

#[tauri::command]
fn open_script_page() -> Result<(), String> {
    notifications::open("https://script.google.com/home").map_err(|err| err.to_string())
}

#[tauri::command]
fn write_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
    backups::write_atomic(std::path::Path::new(&path), &bytes).map_err(|err| err.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // single-instance must be registered first so secondary launches hand off before setup runs.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            tray::show_main_window(app);
        }))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Keep the webview alive in the tray so scheduled checks keep firing.
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .setup(|app| {
            tray::setup(app.handle())?;

            let hidden = std::env::args().any(|arg| arg == "--hidden");
            if !hidden {
                tray::show_main_window(app.handle());
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            load_data,
            save_data,
            backup_data,
            data_path,
            set_tray_alert,
            idle_ms,
            show_window,
            write_file,
            report_load_error,
            notifications_blocked,
            write_backup,
            latest_backup,
            read_backup,
            save_before_restore,
            open_notification_settings,
            open_script_page
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
