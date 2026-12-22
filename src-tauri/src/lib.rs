mod storage;

use std::path::PathBuf;
use tauri::Manager;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![load_data, save_data, data_path])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
