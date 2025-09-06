// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod sidecar;

use commands::*;
use sidecar::SidecarManager;
use std::sync::Arc;
use tauri::{Manager, State};
use tokio::sync::Mutex;

pub struct AppState {
    pub sidecar_manager: Arc<Mutex<SidecarManager>>,
}

fn main() {
    env_logger::init();

    let sidecar_manager = Arc::new(Mutex::new(SidecarManager::new()));

    tauri::Builder::default()
        .manage(AppState { sidecar_manager })
        .invoke_handler(tauri::generate_handler![
            start_sidecar,
            stop_sidecar,
            get_sidecar_status,
            test_database_connection,
            get_database_schema,
            compare_databases
        ])
        .setup(|app| {
            // Start the sidecar process on app startup
            let app_handle = app.handle();
            tauri::async_runtime::spawn(async move {
                let state: State<AppState> = app_handle.state();
                let mut manager = state.sidecar_manager.lock().await;
                if let Err(e) = manager.start(&app_handle).await {
                    log::error!("Failed to start sidecar: {}", e);
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
