use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

fn default_account_type() -> String {
    "microsoft".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MinecraftCape {
    pub id: String,
    pub alias: String,
    pub url: String,
    pub state: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MinecraftAccount {
    pub username: String,
    pub uuid: String,
    pub access_token: String,
    pub refresh_token: String,
    pub skin_url: Option<String>,
    #[serde(default)]
    pub skin_variant: Option<String>,
    #[serde(default)]
    pub capes: Vec<MinecraftCape>,
    #[serde(default = "default_account_type")]
    pub account_type: String,
    pub expires_at: u64,
}

fn default_language() -> String {
    "en".to_string()
}

fn default_accent_color() -> String {
    "#653d65".to_string()
}

fn default_bg_opacity() -> u32 {
    20
}

fn default_font_family() -> String {
    "minecraft-five".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LauncherConfig {
    pub instances_dir: String,
    pub default_ram_gb: u32,
    pub java_path: String,
    pub curseforge_api_key: String,
    pub close_on_launch: bool,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default = "default_accent_color")]
    pub accent_color: String,
    #[serde(default)]
    pub background_image: String,
    #[serde(default = "default_bg_opacity")]
    pub background_opacity: u32,
    #[serde(default = "default_font_family")]
    pub font_family: String,
    pub account: Option<MinecraftAccount>,
}

pub fn default_instances_dir() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            return PathBuf::from(local_app_data)
                .join(".karpimc")
                .to_string_lossy()
                .to_string();
        }
        if let Ok(home) = std::env::var("USERPROFILE") {
            return PathBuf::from(home)
                .join(".karpimc")
                .to_string_lossy()
                .to_string();
        }
    }
    #[cfg(target_os = "macos")]
    {
        if let Ok(home) = std::env::var("HOME") {
            return PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("karpimc")
                .to_string_lossy()
                .to_string();
        }
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        if let Ok(xdg) = std::env::var("XDG_DATA_HOME") {
            if !xdg.trim().is_empty() {
                return PathBuf::from(xdg)
                    .join("karpimc")
                    .to_string_lossy()
                    .to_string();
            }
        }
        if let Ok(home) = std::env::var("HOME") {
            return PathBuf::from(home)
                .join(".local")
                .join("share")
                .join("karpimc")
                .to_string_lossy()
                .to_string();
        }
    }
    ".karpimc".to_string()
}

pub fn detect_java_path() -> String {
    let bin_name = if cfg!(target_os = "windows") {
        "java.exe"
    } else {
        "java"
    };
    if let Ok(java_home) = std::env::var("JAVA_HOME") {
        let candidate = PathBuf::from(java_home).join("bin").join(bin_name);
        if candidate.exists() {
            return candidate.to_string_lossy().to_string();
        }
    }
    "java".to_string()
}

impl Default for LauncherConfig {
    fn default() -> Self {
        Self {
            instances_dir: default_instances_dir(),
            default_ram_gb: 4,
            java_path: detect_java_path(),
            curseforge_api_key: String::new(),
            close_on_launch: false,
            language: default_language(),
            accent_color: default_accent_color(),
            background_image: String::new(),
            background_opacity: default_bg_opacity(),
            font_family: default_font_family(),
            account: None,
        }
    }
}

fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Failed to resolve app_config_dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create config dir: {e}"))?;
    Ok(dir.join("karpi_config.json"))
}

pub fn load_config(app: &AppHandle) -> LauncherConfig {
    let path = match config_file_path(app) {
        Ok(p) => p,
        Err(_) => return LauncherConfig::default(),
    };
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(cfg) = serde_json::from_str::<LauncherConfig>(&raw) {
            let _ = fs::create_dir_all(&cfg.instances_dir);
            return cfg;
        }
    }
    let def = LauncherConfig::default();
    let _ = fs::create_dir_all(&def.instances_dir);
    let _ = save_config(app, &def);
    def
}

pub fn save_config(app: &AppHandle, cfg: &LauncherConfig) -> Result<(), String> {
    let path = config_file_path(app)?;
    let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| format!("Failed to write config: {e}"))
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    if !src.exists() {
        return Ok(());
    }
    fs::create_dir_all(dst).map_err(|e| format!("Failed to create folder {}: {e}", dst.display()))?;
    for entry in fs::read_dir(src).map_err(|e| format!("Failed to read {}: {e}", src.display()))? {
        let entry = entry.map_err(|e| e.to_string())?;
        let ty = entry.file_type().map_err(|e| e.to_string())?;
        let from = entry.path();
        let to = dst.join(entry.file_name());
        if ty.is_dir() {
            copy_dir_recursive(&from, &to)?;
        } else {
            fs::copy(&from, &to)
                .map_err(|e| format!("Failed to copy {}: {e}", from.display()))?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn get_config(app: AppHandle) -> LauncherConfig {
    load_config(&app)
}

#[tauri::command]
pub fn update_settings(
    app: AppHandle,
    default_ram_gb: u32,
    java_path: String,
    curseforge_api_key: String,
    close_on_launch: bool,
    language: Option<String>,
    accent_color: Option<String>,
    background_image: Option<String>,
    background_opacity: Option<u32>,
    font_family: Option<String>,
) -> Result<LauncherConfig, String> {
    let mut cfg = load_config(&app);
    cfg.default_ram_gb = default_ram_gb;
    cfg.java_path = if java_path.trim().is_empty() {
        "java".to_string()
    } else {
        java_path.trim().to_string()
    };
    cfg.curseforge_api_key = curseforge_api_key.trim().to_string();
    cfg.close_on_launch = close_on_launch;
    if let Some(lang) = language {
        if !lang.trim().is_empty() {
            cfg.language = lang.trim().to_string();
        }
    }
    if let Some(acc) = accent_color {
        if !acc.trim().is_empty() {
            cfg.accent_color = acc.trim().to_string();
        }
    }
    if let Some(bg) = background_image {
        cfg.background_image = bg.trim().to_string();
    }
    if let Some(op) = background_opacity {
        cfg.background_opacity = op.clamp(5, 80);
    }
    if let Some(ff) = font_family {
        if !ff.trim().is_empty() {
            cfg.font_family = ff.trim().to_string();
        }
    }
    save_config(&app, &cfg)?;
    Ok(cfg)
}

#[tauri::command]
pub fn pick_image_file() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Select background image")
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "gif"])
        .pick_file()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
pub fn read_image_data_url(path: String) -> Result<String, String> {
    let p = Path::new(path.trim());
    if path.trim().is_empty() || !p.exists() {
        return Ok(String::new());
    }
    let bytes = fs::read(p).map_err(|e| e.to_string())?;
    let ext = p
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("png")
        .to_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        _ => "image/png",
    };
    Ok(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

#[tauri::command]
pub fn pick_directory() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Select Karpi instances folder")
        .pick_folder()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn migrate_instances_dir(
    app: AppHandle,
    new_dir: String,
) -> Result<LauncherConfig, String> {
    let new_path = PathBuf::from(new_dir.trim());
    if new_dir.trim().is_empty() {
        return Err("Path cannot be empty".to_string());
    }

    let mut cfg = load_config(&app);
    let old_path = PathBuf::from(&cfg.instances_dir);

    if old_path == new_path {
        return Ok(cfg);
    }

    if let (Ok(old_canon), Ok(new_canon)) = (fs::canonicalize(&old_path), fs::canonicalize(&new_path))
    {
        if old_canon == new_canon {
            return Ok(cfg);
        }
        if new_canon.starts_with(&old_canon) {
            return Err("New directory cannot be inside the current instances directory".to_string());
        }
    } else if new_path.starts_with(&old_path) {
        return Err("New directory cannot be inside the current instances directory".to_string());
    }

    tokio::task::spawn_blocking(move || -> Result<(), String> {
        fs::create_dir_all(&new_path)
            .map_err(|e| format!("Failed to create destination folder: {e}"))?;

        if old_path.exists() {
            // Copy everything recursively first (safe across drives/filesystems)
            copy_dir_recursive(&old_path, &new_path)?;
            // Remove old directory after successful copy
            fs::remove_dir_all(&old_path)
                .map_err(|e| format!("Files migrated, but failed to remove old folder: {e}"))?;
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;

    cfg.instances_dir = new_dir.trim().to_string();
    save_config(&app, &cfg)?;
    Ok(cfg)
}
