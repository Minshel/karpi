use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::AppHandle;

use crate::config::load_config;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InstanceConfig {
    pub id: String,
    pub name: String,
    pub mc_version: String,
    pub loader: String,         // "vanilla" | "fabric" | "neoforge" | "forge" | "quilt"
    pub loader_version: String, // empty or exact version
    pub ram_gb: u32,
    pub jvm_args: String,
    pub created_at: u64,
    pub last_played: Option<u64>,
    pub mod_count: usize,
    #[serde(default)]
    pub favorite: bool,
    #[serde(default)]
    pub folder: String,
    #[serde(default)]
    pub icon_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct McVersionEntry {
    pub id: String,
    pub r#type: String,
    pub url: String,
    #[serde(rename = "releaseTime")]
    pub release_time: String,
}

#[derive(Deserialize)]
struct PistonManifest {
    versions: Vec<McVersionEntry>,
}

pub fn instances_root(app: &AppHandle) -> PathBuf {
    let cfg = load_config(app);
    PathBuf::from(cfg.instances_dir).join("instances")
}

pub fn instance_dir(app: &AppHandle, id: &str) -> PathBuf {
    instances_root(app).join(id)
}

fn count_mods(dir: &PathBuf) -> usize {
    let mods_dir = dir.join("mods");
    if !mods_dir.exists() {
        return 0;
    }
    fs::read_dir(mods_dir)
        .map(|entries| {
            entries
                .flatten()
                .filter(|e| {
                    let name = e.file_name().to_string_lossy().to_string();
                    name.ends_with(".jar") || name.ends_with(".jar.disabled")
                })
                .count()
        })
        .unwrap_or(0)
}

#[tauri::command]
pub fn list_instances(app: AppHandle) -> Result<Vec<InstanceConfig>, String> {
    let root = instances_root(&app);
    if !root.exists() {
        fs::create_dir_all(&root).map_err(|e| e.to_string())?;
        return Ok(Vec::new());
    }

    let mut result = Vec::new();
    for entry in fs::read_dir(&root).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path.is_dir() {
            let meta_path = path.join("instance.json");
            if let Ok(raw) = fs::read_to_string(&meta_path) {
                if let Ok(mut inst) = serde_json::from_str::<InstanceConfig>(&raw) {
                    inst.mod_count = count_mods(&path);
                    result.push(inst);
                }
            }
        }
    }

    result.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(result)
}

#[tauri::command]
pub async fn fetch_minecraft_versions(include_snapshots: bool) -> Result<Vec<McVersionEntry>, String> {
    let client = reqwest::Client::new();
    let res = client
        .get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
        .send()
        .await
        .map_err(|e| format!("Failed to fetch Minecraft version list: {e}"))?;

    let manifest: PistonManifest = res.json().await.map_err(|e| e.to_string())?;
    let filtered = manifest
        .versions
        .into_iter()
        .filter(|v| include_snapshots || v.r#type == "release")
        .collect();
    Ok(filtered)
}

#[derive(Deserialize)]
struct FabricLoaderEntry {
    loader: FabricLoaderMeta,
}

#[derive(Deserialize)]
struct FabricLoaderMeta {
    version: String,
    stable: Option<bool>,
}

#[derive(Deserialize)]
struct QuiltLoaderEntry {
    loader: QuiltLoaderMeta,
}

#[derive(Deserialize)]
struct QuiltLoaderMeta {
    version: String,
}

#[derive(Deserialize)]
struct NeoForgeVersions {
    versions: Vec<String>,
}

#[derive(Deserialize)]
struct ForgePromotions {
    promos: std::collections::HashMap<String, String>,
}

#[tauri::command]
pub async fn fetch_loader_versions(loader: String, mc_version: String) -> Result<Vec<String>, String> {
    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    match loader.as_str() {
        "vanilla" => Ok(Vec::new()),
        "fabric" => {
            let url = format!("https://meta.fabricmc.net/v2/versions/loader/{mc_version}");
            let res = client
                .get(&url)
                .send()
                .await
                .map_err(|e| format!("Fabric Meta API error: {e}"))?;
            if !res.status().is_success() {
                return Ok(Vec::new());
            }
            let entries: Vec<FabricLoaderEntry> = res.json().await.unwrap_or_default();
            let mut list: Vec<String> = entries
                .into_iter()
                .map(|e| {
                    if e.loader.stable.unwrap_or(false) {
                        e.loader.version
                    } else {
                        e.loader.version
                    }
                })
                .collect();
            list.truncate(40);
            Ok(list)
        }
        "quilt" => {
            let url = format!("https://meta.quiltmc.org/v3/versions/loader/{mc_version}");
            let res = client
                .get(&url)
                .send()
                .await
                .map_err(|e| format!("Quilt Meta API error: {e}"))?;
            if !res.status().is_success() {
                return Ok(Vec::new());
            }
            let entries: Vec<QuiltLoaderEntry> = res.json().await.unwrap_or_default();
            let mut list: Vec<String> = entries.into_iter().map(|e| e.loader.version).collect();
            list.truncate(40);
            Ok(list)
        }
        "neoforge" => {
            let url = "https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge";
            let res = client
                .get(url)
                .send()
                .await
                .map_err(|e| format!("NeoForge Maven API error: {e}"))?;
            if !res.status().is_success() {
                return Ok(Vec::new());
            }
            let data: NeoForgeVersions = res.json().await.map_err(|e| e.to_string())?;
            // MC 1.21.1 -> prefix "21.1." ; MC 1.21 -> "21.0." ; MC 1.20.4 -> "20.4."
            let parts: Vec<&str> = mc_version.split('.').collect();
            let prefix = if parts.len() >= 2 {
                let minor = parts[1];
                let patch = parts.get(2).copied().unwrap_or("0");
                format!("{minor}.{patch}.")
            } else {
                String::new()
            };
            let mut matched: Vec<String> = data
                .versions
                .into_iter()
                .filter(|v| prefix.is_empty() || v.starts_with(&prefix))
                .collect();
            matched.reverse();
            matched.truncate(40);
            Ok(matched)
        }
        "forge" => {
            let url = "https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json";
            let res = client
                .get(url)
                .send()
                .await
                .map_err(|e| format!("Forge API error: {e}"))?;
            if !res.status().is_success() {
                return Ok(Vec::new());
            }
            let data: ForgePromotions = res.json().await.map_err(|e| e.to_string())?;
            let mut versions = Vec::new();
            for suffix in ["latest", "recommended"] {
                let key = format!("{mc_version}-{suffix}");
                if let Some(ver) = data.promos.get(&key) {
                    if !versions.contains(ver) {
                        versions.push(ver.clone());
                    }
                }
            }
            Ok(versions)
        }
        _ => Ok(Vec::new()),
    }
}

#[tauri::command]
pub async fn create_instance(
    app: AppHandle,
    name: String,
    mc_version: String,
    loader: String,
    loader_version: String,
    ram_gb: u32,
) -> Result<InstanceConfig, String> {
    let clean_name = name.trim();
    if clean_name.is_empty() {
        return Err("Enter an instance name".to_string());
    }

    // If loader_version is empty and loader != vanilla, auto-pick the latest version!
    let resolved_loader_version = if loader != "vanilla" && loader_version.trim().is_empty() {
        let versions = fetch_loader_versions(loader.clone(), mc_version.clone()).await?;
        versions.into_iter().next().unwrap_or_default()
    } else {
        loader_version.trim().to_string()
    };

    let slug_raw: String = clean_name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let slug_clean = slug_raw.trim_matches('-');
    let slug_final = if slug_clean.is_empty() { "pack" } else { slug_clean };
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let id = format!("{}-{}", slug_final, ts);

    let dir = instance_dir(&app, &id);
    fs::create_dir_all(dir.join("mods")).map_err(|e| e.to_string())?;
    fs::create_dir_all(dir.join("config")).map_err(|e| e.to_string())?;
    fs::create_dir_all(dir.join("resourcepacks")).map_err(|e| e.to_string())?;
    fs::create_dir_all(dir.join("shaderpacks")).map_err(|e| e.to_string())?;

    let inst = InstanceConfig {
        id: id.clone(),
        name: clean_name.to_string(),
        mc_version,
        loader,
        loader_version: resolved_loader_version,
        ram_gb,
        jvm_args: "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200".to_string(),
        created_at: ts,
        last_played: None,
        mod_count: 0,
        favorite: false,
        folder: String::new(),
        icon_url: None,
    };

    let json = serde_json::to_string_pretty(&inst).map_err(|e| e.to_string())?;
    fs::write(dir.join("instance.json"), json).map_err(|e| e.to_string())?;
    Ok(inst)
}

#[tauri::command]
pub fn update_instance(
    app: AppHandle,
    id: String,
    name: String,
    ram_gb: u32,
    jvm_args: String,
) -> Result<InstanceConfig, String> {
    let dir = instance_dir(&app, &id);
    let meta_path = dir.join("instance.json");
    let raw = fs::read_to_string(&meta_path).map_err(|e| format!("Instance not found: {e}"))?;
    let mut inst: InstanceConfig = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    inst.name = name.trim().to_string();
    inst.ram_gb = ram_gb;
    inst.jvm_args = jvm_args;
    inst.mod_count = count_mods(&dir);
    let json = serde_json::to_string_pretty(&inst).map_err(|e| e.to_string())?;
    fs::write(&meta_path, json).map_err(|e| e.to_string())?;
    Ok(inst)
}

#[tauri::command]
pub fn toggle_instance_favorite(app: AppHandle, id: String) -> Result<InstanceConfig, String> {
    let dir = instance_dir(&app, &id);
    let meta_path = dir.join("instance.json");
    let raw = fs::read_to_string(&meta_path).map_err(|e| format!("Instance not found: {e}"))?;
    let mut inst: InstanceConfig = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    inst.favorite = !inst.favorite;
    inst.mod_count = count_mods(&dir);
    let json = serde_json::to_string_pretty(&inst).map_err(|e| e.to_string())?;
    fs::write(&meta_path, json).map_err(|e| e.to_string())?;
    Ok(inst)
}

#[tauri::command]
pub fn set_instance_folder(
    app: AppHandle,
    id: String,
    folder: String,
) -> Result<InstanceConfig, String> {
    let dir = instance_dir(&app, &id);
    let meta_path = dir.join("instance.json");
    let raw = fs::read_to_string(&meta_path).map_err(|e| format!("Instance not found: {e}"))?;
    let mut inst: InstanceConfig = serde_json::from_str(&raw).map_err(|e| e.to_string())?;
    inst.folder = folder.trim().to_string();
    inst.mod_count = count_mods(&dir);
    let json = serde_json::to_string_pretty(&inst).map_err(|e| e.to_string())?;
    fs::write(&meta_path, json).map_err(|e| e.to_string())?;
    Ok(inst)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InstanceFolder {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub parent_id: Option<String>,
}

fn folders_file_path(app: &AppHandle) -> PathBuf {
    instances_root(app).join("folders.json")
}

fn read_folders(app: &AppHandle) -> Vec<InstanceFolder> {
    let path = folders_file_path(app);
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(list) = serde_json::from_str::<Vec<InstanceFolder>>(&raw) {
            return list;
        }
    }
    Vec::new()
}

fn write_folders(app: &AppHandle, folders: &[InstanceFolder]) -> Result<(), String> {
    let root = instances_root(app);
    fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    let json = serde_json::to_string_pretty(folders).map_err(|e| e.to_string())?;
    fs::write(folders_file_path(app), json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_instance_folders(app: AppHandle) -> Vec<InstanceFolder> {
    read_folders(&app)
}

#[tauri::command]
pub fn create_instance_folder(
    app: AppHandle,
    name: String,
    parent_id: Option<String>,
) -> Result<Vec<InstanceFolder>, String> {
    let clean = name.trim();
    if clean.is_empty() {
        return Err("Enter a folder name".to_string());
    }
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let id = format!("folder-{ts}");
    let mut folders = read_folders(&app);
    folders.push(InstanceFolder {
        id,
        name: clean.to_string(),
        parent_id: parent_id.filter(|p| !p.trim().is_empty()),
    });
    write_folders(&app, &folders)?;
    Ok(folders)
}

fn is_descendant_folder(
    folders: &[InstanceFolder],
    candidate_parent: &str,
    folder_id: &str,
) -> bool {
    let mut current = Some(candidate_parent.to_string());
    let mut guard = 0;
    while let Some(cid) = current {
        if cid == folder_id {
            return true;
        }
        guard += 1;
        if guard > 64 {
            break;
        }
        current = folders
            .iter()
            .find(|f| f.id == cid)
            .and_then(|f| f.parent_id.clone());
    }
    false
}

#[tauri::command]
pub fn move_instance_folder(
    app: AppHandle,
    id: String,
    parent_id: Option<String>,
) -> Result<Vec<InstanceFolder>, String> {
    let target_parent = parent_id.filter(|p| !p.trim().is_empty());
    let mut folders = read_folders(&app);
    if let Some(ref pid) = target_parent {
        if pid == &id || is_descendant_folder(&folders, pid, &id) {
            return Err("Cannot move a folder into itself or its subfolder".to_string());
        }
    }
    if let Some(f) = folders.iter_mut().find(|f| f.id == id) {
        f.parent_id = target_parent;
    }
    write_folders(&app, &folders)?;
    Ok(folders)
}

#[tauri::command]
pub fn delete_instance_folder(app: AppHandle, id: String) -> Result<Vec<InstanceFolder>, String> {
    let mut folders = read_folders(&app);
    let parent_of_deleted = folders
        .iter()
        .find(|f| f.id == id)
        .and_then(|f| f.parent_id.clone());

    for f in &mut folders {
        if f.parent_id.as_deref() == Some(id.as_str()) {
            f.parent_id = parent_of_deleted.clone();
        }
    }
    folders.retain(|f| f.id != id);
    write_folders(&app, &folders)?;

    // Move instances from deleted folder up to parent (or root)
    let root = instances_root(&app);
    if let Ok(entries) = fs::read_dir(&root) {
        for entry in entries.flatten() {
            let meta_path = entry.path().join("instance.json");
            if let Ok(raw) = fs::read_to_string(&meta_path) {
                if let Ok(mut inst) = serde_json::from_str::<InstanceConfig>(&raw) {
                    if inst.folder == id {
                        inst.folder = parent_of_deleted.clone().unwrap_or_default();
                        if let Ok(json) = serde_json::to_string_pretty(&inst) {
                            let _ = fs::write(&meta_path, json);
                        }
                    }
                }
            }
        }
    }

    Ok(folders)
}

#[tauri::command]
pub fn delete_instance(app: AppHandle, id: String) -> Result<(), String> {
    let dir = instance_dir(&app, &id);
    if dir.exists() {
        fs::remove_dir_all(&dir).map_err(|e| format!("Failed to delete instance: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn open_instance_folder(app: AppHandle, id: String) -> Result<(), String> {
    let dir = instance_dir(&app, &id);
    if !dir.exists() {
        return Err("Instance folder not found".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn read_instance_log(app: AppHandle, id: String) -> String {
    let log_path = instance_dir(&app, &id).join("logs").join("latest.log");
    if !log_path.exists() {
        return String::new();
    }
    fs::read_to_string(log_path).unwrap_or_default()
}

#[tauri::command]
pub fn upload_instance_files(
    app: AppHandle,
    instance_id: String,
    folder_type: String,
) -> Result<Vec<String>, String> {
    let folder = match folder_type.as_str() {
        "resourcepacks" => "resourcepacks",
        "shaderpacks" => "shaderpacks",
        _ => "mods",
    };
    let dest_dir = instance_dir(&app, &instance_id).join(folder);
    fs::create_dir_all(&dest_dir).map_err(|e| e.to_string())?;

    let picked = rfd::FileDialog::new()
        .set_title("Select .jar / .zip files")
        .add_filter("Mod / Pack", &["jar", "zip"])
        .pick_files()
        .unwrap_or_default();

    let mut added = Vec::new();
    for src in picked {
        if let Some(name) = src.file_name().map(|n| n.to_string_lossy().to_string()) {
            let dest = dest_dir.join(&name);
            fs::copy(&src, &dest).map_err(|e| e.to_string())?;
            added.push(name);
        }
    }
    Ok(added)
}
