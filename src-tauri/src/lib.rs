mod ai;
mod db;

use ai::ScanResult;
use db::{
    delete_line_item, delete_scan, export_csv, get_line_item, get_settings, get_summary, init_db,
    list_line_items, list_scans, list_vendors, save_scan_items, update_line_item, update_settings,
    ItemFilters, LineItem, LineItemInput, ReceiptScanSummary, ScanSaveInput, Settings, Summary,
};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use uuid::Uuid;

pub struct AppState {
    pub db: Mutex<rusqlite::Connection>,
    pub data_dir: PathBuf,
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

#[tauri::command]
fn list_line_items_cmd(
    state: State<'_, AppState>,
    filters: ItemFilters,
) -> Result<Vec<LineItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    list_line_items(&conn, &filters).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_vendors_cmd(state: State<'_, AppState>) -> Result<Vec<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    list_vendors(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_line_item_cmd(state: State<'_, AppState>, id: i64) -> Result<Option<LineItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    get_line_item(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_scan_items_cmd(
    state: State<'_, AppState>,
    input: ScanSaveInput,
) -> Result<Vec<LineItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    save_scan_items(&conn, &input).map_err(|e| e.to_string())
}

#[tauri::command]
fn update_line_item_cmd(
    state: State<'_, AppState>,
    id: i64,
    input: LineItemInput,
) -> Result<LineItem, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    update_line_item(&conn, id, &input).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_line_item_cmd(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    delete_line_item(&conn, id).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_scans_cmd(state: State<'_, AppState>) -> Result<Vec<ReceiptScanSummary>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    list_scans(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_scan_cmd(state: State<'_, AppState>, scan_id: i64) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    delete_scan(&conn, scan_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_summary_cmd(
    state: State<'_, AppState>,
    filters: ItemFilters,
) -> Result<Summary, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    get_summary(&conn, &filters).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_settings_cmd(state: State<'_, AppState>) -> Result<Settings, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    get_settings(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn update_settings_cmd(
    state: State<'_, AppState>,
    settings: Settings,
) -> Result<Settings, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    update_settings(&conn, &settings).map_err(|e| e.to_string())
}

#[tauri::command]
fn export_csv_cmd(
    state: State<'_, AppState>,
    filters: ItemFilters,
) -> Result<String, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    export_csv(&conn, &filters).map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_receipt_file(
    state: State<'_, AppState>,
    source_path: String,
) -> Result<String, String> {
    let ext = std::path::Path::new(&source_path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("jpg");
    let filename = format!("{}.{}", Uuid::new_v4(), ext);
    let dest = state.data_dir.join("attachments").join(&filename);

    let bytes = std::fs::read(&source_path).map_err(|e| e.to_string())?;
    std::fs::write(&dest, bytes).map_err(|e| e.to_string())?;

    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
async fn scan_receipt_file(
    state: State<'_, AppState>,
    source_path: String,
) -> Result<ScanResult, String> {
    let (api_key, gemini_model) = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let settings = get_settings(&conn).map_err(|e| e.to_string())?;
        (settings.gemini_api_key, settings.gemini_model)
    };

    let key = if api_key.trim().is_empty() {
        std::env::var("GEMINI_API_KEY").unwrap_or_default()
    } else {
        api_key
    };

    ai::scan_receipt_file(&source_path, &key, &gemini_model).await
}

#[tauri::command]
fn get_data_dir(state: State<'_, AppState>) -> Result<String, String> {
    Ok(state.data_dir.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let data_dir = app_data_dir(&app.handle())?;
            let conn = init_db(&data_dir).map_err(|e| e.to_string())?;
            app.manage(AppState {
                db: Mutex::new(conn),
                data_dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_line_items_cmd,
            list_vendors_cmd,
            get_line_item_cmd,
            save_scan_items_cmd,
            update_line_item_cmd,
            delete_line_item_cmd,
            list_scans_cmd,
            delete_scan_cmd,
            get_summary_cmd,
            get_settings_cmd,
            update_settings_cmd,
            export_csv_cmd,
            save_receipt_file,
            scan_receipt_file,
            get_data_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
