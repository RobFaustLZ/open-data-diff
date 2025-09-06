use anyhow::{anyhow, Result};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::{Child as TokioChild, Command as TokioCommand};
use std::process::Stdio;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum SidecarStatus {
    Stopped,
    Starting,
    Running,
    Error(String),
}

pub struct SidecarManager {
    process: Option<TokioChild>,
    status: SidecarStatus,
    port: u16,
}

impl SidecarManager {
    pub fn new() -> Self {
        Self {
            process: None,
            status: SidecarStatus::Stopped,
            port: 3001, // Default port for the sidecar
        }
    }

    pub fn get_status(&self) -> SidecarStatus {
        self.status.clone()
    }

    pub async fn start(&mut self, app_handle: &AppHandle) -> Result<()> {
        if matches!(self.status, SidecarStatus::Running) {
            return Ok(());
        }

        self.status = SidecarStatus::Starting;

        // Get the sidecar binary path
        let resource_dir = app_handle
            .path_resolver()
            .resource_dir()
            .ok_or_else(|| anyhow!("Failed to get resource directory"))?;

        let sidecar_path = resource_dir.join("sidecar").join("dist").join("index.js");

        if !sidecar_path.exists() {
            let error = format!("Sidecar binary not found at: {:?}", sidecar_path);
            self.status = SidecarStatus::Error(error.clone());
            return Err(anyhow!(error));
        }

        // Start the Node.js sidecar process
        let mut child = TokioCommand::new("node")
            .arg(sidecar_path)
            .arg("--port")
            .arg(self.port.to_string())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .stdin(Stdio::piped())
            .spawn()
            .map_err(|e| {
                let error = format!("Failed to start sidecar process: {}", e);
                self.status = SidecarStatus::Error(error.clone());
                anyhow!(error)
            })?;

        // Wait for the sidecar to be ready
        if let Some(stdout) = child.stdout.take() {
            let mut reader = BufReader::new(stdout);
            let mut line = String::new();
            
            // Read the first line to check if the server started successfully
            match reader.read_line(&mut line).await {
                Ok(_) => {
                    if line.contains("Server started") || line.contains("listening") {
                        self.status = SidecarStatus::Running;
                        log::info!("Sidecar started successfully on port {}", self.port);
                    } else {
                        let error = format!("Sidecar startup failed: {}", line);
                        self.status = SidecarStatus::Error(error.clone());
                        return Err(anyhow!(error));
                    }
                }
                Err(e) => {
                    let error = format!("Failed to read sidecar output: {}", e);
                    self.status = SidecarStatus::Error(error.clone());
                    return Err(anyhow!(error));
                }
            }
        }

        self.process = Some(child);
        Ok(())
    }

    pub async fn start_if_not_running(&mut self) -> Result<()> {
        match self.status {
            SidecarStatus::Running => Ok(()),
            _ => {
                // We need an app handle to start the sidecar, but we don't have it here
                // This method should be called from a context where we have access to the app handle
                Err(anyhow!("Cannot start sidecar without app handle"))
            }
        }
    }

    pub async fn stop(&mut self) -> Result<()> {
        if let Some(mut child) = self.process.take() {
            child.kill().await.map_err(|e| anyhow!("Failed to kill sidecar process: {}", e))?;
            self.status = SidecarStatus::Stopped;
            log::info!("Sidecar stopped");
        }
        Ok(())
    }

    pub async fn send_request<T, R>(&self, endpoint: &str, data: &T) -> Result<R>
    where
        T: Serialize,
        R: for<'de> Deserialize<'de>,
    {
        if !matches!(self.status, SidecarStatus::Running) {
            return Err(anyhow!("Sidecar is not running"));
        }

        let client = reqwest::Client::new();
        let url = format!("http://localhost:{}/{}", self.port, endpoint);
        
        let response = client
            .post(&url)
            .json(data)
            .send()
            .await
            .map_err(|e| anyhow!("Failed to send request to sidecar: {}", e))?;

        if !response.status().is_success() {
            let error_text = response.text().await.unwrap_or_else(|_| "Unknown error".to_string());
            return Err(anyhow!("Sidecar request failed: {}", error_text));
        }

        let result = response
            .json::<R>()
            .await
            .map_err(|e| anyhow!("Failed to parse sidecar response: {}", e))?;

        Ok(result)
    }
}
