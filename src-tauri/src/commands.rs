use crate::{sidecar::SidecarStatus, AppState};
use serde::{Deserialize, Serialize};
use tauri::{command, State};

#[derive(Debug, Serialize, Deserialize)]
pub struct DatabaseConnection {
    pub id: String,
    pub name: String,
    pub driver: String,
    pub host: String,
    pub port: Option<u16>,
    pub database: String,
    pub username: Option<String>,
    pub password: Option<String>,
    pub use_windows_auth: bool,
    pub connection_string: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DatabaseSchema {
    pub tables: Vec<TableSchema>,
    pub views: Vec<ViewSchema>,
    pub procedures: Vec<ProcedureSchema>,
    pub functions: Vec<FunctionSchema>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TableSchema {
    pub name: String,
    pub schema: String,
    pub columns: Vec<ColumnSchema>,
    pub indexes: Vec<IndexSchema>,
    pub foreign_keys: Vec<ForeignKeySchema>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ColumnSchema {
    pub name: String,
    pub data_type: String,
    pub is_nullable: bool,
    pub default_value: Option<String>,
    pub is_primary_key: bool,
    pub is_identity: bool,
    pub max_length: Option<i32>,
    pub precision: Option<u8>,
    pub scale: Option<u8>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct IndexSchema {
    pub name: String,
    pub is_unique: bool,
    pub is_primary: bool,
    pub columns: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ForeignKeySchema {
    pub name: String,
    pub column: String,
    pub referenced_table: String,
    pub referenced_column: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ViewSchema {
    pub name: String,
    pub schema: String,
    pub definition: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProcedureSchema {
    pub name: String,
    pub schema: String,
    pub definition: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FunctionSchema {
    pub name: String,
    pub schema: String,
    pub definition: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ComparisonResult {
    pub schema_differences: Vec<SchemaDifference>,
    pub data_differences: Vec<DataDifference>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SchemaDifference {
    pub object_type: String,
    pub object_name: String,
    pub difference_type: String, // "added", "removed", "modified"
    pub details: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DataDifference {
    pub table_name: String,
    pub difference_type: String, // "row_count", "data_mismatch"
    pub details: String,
}

#[command]
pub async fn start_sidecar(state: State<'_, AppState>) -> Result<(), String> {
    let mut manager = state.sidecar_manager.lock().await;
    manager.start_if_not_running().await.map_err(|e| e.to_string())
}

#[command]
pub async fn stop_sidecar(state: State<'_, AppState>) -> Result<(), String> {
    let mut manager = state.sidecar_manager.lock().await;
    manager.stop().await.map_err(|e| e.to_string())
}

#[command]
pub async fn get_sidecar_status(state: State<'_, AppState>) -> Result<SidecarStatus, String> {
    let manager = state.sidecar_manager.lock().await;
    Ok(manager.get_status())
}

#[command]
pub async fn test_database_connection(
    connection: DatabaseConnection,
    state: State<'_, AppState>,
) -> Result<bool, String> {
    let manager = state.sidecar_manager.lock().await;
    manager
        .send_request("test_connection", &connection)
        .await
        .map_err(|e| e.to_string())
}

#[command]
pub async fn get_database_schema(
    connection: DatabaseConnection,
    state: State<'_, AppState>,
) -> Result<DatabaseSchema, String> {
    let manager = state.sidecar_manager.lock().await;
    manager
        .send_request("get_schema", &connection)
        .await
        .map_err(|e| e.to_string())
}

#[command]
pub async fn compare_databases(
    source: DatabaseConnection,
    target: DatabaseConnection,
    state: State<'_, AppState>,
) -> Result<ComparisonResult, String> {
    let manager = state.sidecar_manager.lock().await;
    let request = serde_json::json!({
        "source": source,
        "target": target
    });
    manager
        .send_request("compare_databases", &request)
        .await
        .map_err(|e| e.to_string())
}
