use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::Semaphore;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::config::load_config;
use crate::instances::{instance_dir, InstanceConfig};

#[derive(Clone, Serialize)]
pub struct MrpackProgressEvent {
    pub stage: String,
    pub progress: u32,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ModrinthIndex {
    format_version: u32,
    game: String,
    version_id: String,
    name: String,
    #[serde(default)]
    summary: String,
    files: Vec<MrpackFile>,
    dependencies: HashMap<String, String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MrpackFile {
    path: String,
    #[serde(default)]
    hashes: HashMap<String, String>,
    #[serde(default)]
    downloads: Vec<String>,
    #[serde(default)]
    file_size: u64,
}

fn sanitize_rel_path(rel: &str) -> Option<PathBuf> {
    let mut out = PathBuf::new();
    for comp in Path::new(rel).components() {
        match comp {
            Component::Normal(c) => out.push(c),
            Component::CurDir => {}
            _ => return None, // reject .., root, prefix
        }
    }
    if out.as_os_str().is_empty() {
        None
    } else {
        Some(out)
    }
}

fn emit_mrpack_progress(app: &AppHandle, stage: &str, progress: u32) {
    let _ = app.emit(
        "mrpack-progress",
        MrpackProgressEvent {
            stage: stage.to_string(),
            progress,
        },
    );
}

#[tauri::command]
pub fn pick_mrpack_file() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Select .mrpack modpack")
        .add_filter("Modrinth Modpack", &["mrpack", "zip"])
        .pick_file()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn import_mrpack(app: AppHandle, file_path: String) -> Result<InstanceConfig, String> {
    let src_path = PathBuf::from(&file_path);
    if !src_path.exists() {
        return Err("Selected .mrpack file not found".to_string());
    }

    emit_mrpack_progress(&app, "Reading modrinth.index.json...", 5);

    // Read index & extract overrides on blocking thread
    let (index, overrides_data) = tokio::task::spawn_blocking(
        move || -> Result<(ModrinthIndex, Vec<(PathBuf, Vec<u8>)>), String> {
            let file = File::open(&src_path).map_err(|e| format!("Failed to open .mrpack: {e}"))?;
            let mut archive =
                ZipArchive::new(file).map_err(|e| format!("Invalid .mrpack archive: {e}"))?;

            let index: ModrinthIndex = {
                let mut idx_entry = archive
                    .by_name("modrinth.index.json")
                    .map_err(|_| "modrinth.index.json not found in .mrpack".to_string())?;
                let mut raw = String::new();
                idx_entry
                    .read_to_string(&mut raw)
                    .map_err(|e| format!("Failed to read modrinth.index.json: {e}"))?;
                serde_json::from_str(&raw)
                    .map_err(|e| format!("Invalid modrinth.index.json: {e}"))?
            };

            let mut overrides = Vec::new();
            for i in 0..archive.len() {
                let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
                if entry.is_dir() {
                    continue;
                }
                let name = entry.name().replace('\\', "/");
                let rel_opt = if let Some(stripped) = name.strip_prefix("overrides/") {
                    sanitize_rel_path(stripped)
                } else if let Some(stripped) = name.strip_prefix("client-overrides/") {
                    sanitize_rel_path(stripped)
                } else {
                    None
                };

                if let Some(rel) = rel_opt {
                    let mut buf = Vec::new();
                    entry.read_to_end(&mut buf).map_err(|e| e.to_string())?;
                    overrides.push((rel, buf));
                }
            }

            Ok((index, overrides))
        },
    )
    .await
    .map_err(|e| e.to_string())??;

    let mc_version = index
        .dependencies
        .get("minecraft")
        .cloned()
        .ok_or_else(|| "Missing minecraft version in modrinth.index.json".to_string())?;

    let (loader, loader_version) = if let Some(v) = index.dependencies.get("fabric-loader") {
        ("fabric".to_string(), v.clone())
    } else if let Some(v) = index.dependencies.get("quilt-loader") {
        ("quilt".to_string(), v.clone())
    } else if let Some(v) = index.dependencies.get("neoforge") {
        ("neoforge".to_string(), v.clone())
    } else if let Some(v) = index.dependencies.get("forge") {
        ("forge".to_string(), v.clone())
    } else {
        ("vanilla".to_string(), String::new())
    };

    let cfg = load_config(&app);
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let slug_raw: String = index
        .name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let slug_clean = slug_raw.trim_matches('-');
    let slug_final = if slug_clean.is_empty() { "pack" } else { slug_clean };
    let id = format!("{}-{}", slug_final, ts);

    let inst_dir = instance_dir(&app, &id);
    fs::create_dir_all(inst_dir.join("mods")).map_err(|e| e.to_string())?;
    fs::create_dir_all(inst_dir.join("config")).map_err(|e| e.to_string())?;
    fs::create_dir_all(inst_dir.join("resourcepacks")).map_err(|e| e.to_string())?;
    fs::create_dir_all(inst_dir.join("shaderpacks")).map_err(|e| e.to_string())?;

    // Write overrides
    emit_mrpack_progress(&app, "Extracting overrides...", 15);
    for (rel, bytes) in overrides_data {
        let dest = inst_dir.join(rel);
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::write(&dest, bytes).map_err(|e| e.to_string())?;
    }

    // Download mod files in parallel
    let download_list: Vec<(String, PathBuf)> = index
        .files
        .into_iter()
        .filter_map(|f| {
            let url = f.downloads.into_iter().next()?;
            let rel = sanitize_rel_path(&f.path)?;
            Some((url, inst_dir.join(rel)))
        })
        .collect();

    let total = download_list.len();
    if total > 0 {
        let client = reqwest::Client::builder()
            .user_agent("KarpiLauncher/1.0")
            .build()
            .map_err(|e| e.to_string())?;
        let sem = Arc::new(Semaphore::new(8));
        let mut set = tokio::task::JoinSet::new();

        for (url, dest) in download_list {
            let client_c = client.clone();
            let sem_c = sem.clone();
            set.spawn(async move {
                let _permit = sem_c.acquire().await.map_err(|e| e.to_string())?;
                if let Some(parent) = dest.parent() {
                    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
                }
                let res = client_c
                    .get(&url)
                    .send()
                    .await
                    .map_err(|e| format!("Failed to download {url}: {e}"))?;
                if !res.status().is_success() {
                    return Err(format!("HTTP {} downloading {url}", res.status()));
                }
                let bytes = res.bytes().await.map_err(|e| e.to_string())?;
                fs::write(&dest, &bytes).map_err(|e| e.to_string())?;
                Ok::<(), String>(())
            });
        }

        let mut done = 0usize;
        while let Some(res) = set.join_next().await {
            res.map_err(|e| e.to_string())??;
            done += 1;
            let pct = 20 + ((done * 75) / total) as u32;
            emit_mrpack_progress(&app, &format!("Downloading mods ({done}/{total})..."), pct);
        }
    }

    let inst = InstanceConfig {
        id: id.clone(),
        name: index.name,
        mc_version,
        loader,
        loader_version,
        ram_gb: cfg.default_ram_gb,
        jvm_args: "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200".to_string(),
        created_at: ts,
        last_played: None,
        mod_count: 0,
    };

    let json = serde_json::to_string_pretty(&inst).map_err(|e| e.to_string())?;
    fs::write(inst_dir.join("instance.json"), json).map_err(|e| e.to_string())?;
    emit_mrpack_progress(&app, "Import complete!", 100);
    Ok(inst)
}

fn collect_override_files(
    base: &Path,
    cur: &Path,
    out: &mut Vec<(String, PathBuf)>,
) -> Result<(), String> {
    let skip_dirs = ["natives", "logs", "crash-reports", ".fabric", ".mixin.out"];
    for entry in fs::read_dir(cur).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if path.is_dir() {
            if skip_dirs.contains(&name.as_str()) {
                continue;
            }
            collect_override_files(base, &path, out)?;
        } else {
            if name == "instance.json" {
                continue;
            }
            if let Ok(rel) = path.strip_prefix(base) {
                let rel_str = rel.to_string_lossy().replace('\\', "/");
                out.push((format!("overrides/{rel_str}"), path));
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn export_mrpack(app: AppHandle, instance_id: String) -> Result<String, String> {
    let inst_dir = instance_dir(&app, &instance_id);
    let meta_path = inst_dir.join("instance.json");
    let raw = fs::read_to_string(&meta_path).map_err(|e| format!("Instance not found: {e}"))?;
    let inst: InstanceConfig = serde_json::from_str(&raw).map_err(|e| e.to_string())?;

    let default_filename = format!(
        "{}.mrpack",
        inst.name
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            })
            .collect::<String>()
    );

    let save_path = rfd::FileDialog::new()
        .set_title("Export .mrpack")
        .add_filter("Modrinth Modpack", &["mrpack"])
        .set_file_name(&default_filename)
        .save_file()
        .ok_or_else(|| "Export cancelled".to_string())?;

    let save_str = save_path.to_string_lossy().to_string();

    tokio::task::spawn_blocking(move || -> Result<(), String> {
        let mut dependencies = HashMap::new();
        dependencies.insert("minecraft".to_string(), inst.mc_version.clone());
        match inst.loader.as_str() {
            "fabric" if !inst.loader_version.is_empty() => {
                dependencies.insert("fabric-loader".to_string(), inst.loader_version.clone());
            }
            "quilt" if !inst.loader_version.is_empty() => {
                dependencies.insert("quilt-loader".to_string(), inst.loader_version.clone());
            }
            "neoforge" if !inst.loader_version.is_empty() => {
                dependencies.insert("neoforge".to_string(), inst.loader_version.clone());
            }
            "forge" if !inst.loader_version.is_empty() => {
                dependencies.insert("forge".to_string(), inst.loader_version.clone());
            }
            _ => {}
        }

        let index = ModrinthIndex {
            format_version: 1,
            game: "minecraft".to_string(),
            version_id: "1.0.0".to_string(),
            name: inst.name.clone(),
            summary: format!("Exported from Karpi ({})", inst.mc_version),
            files: Vec::new(),
            dependencies,
        };

        let index_json = serde_json::to_string_pretty(&index).map_err(|e| e.to_string())?;
        let out_file = File::create(&save_path).map_err(|e| e.to_string())?;
        let mut zip = ZipWriter::new(out_file);
        let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);

        zip.start_file("modrinth.index.json", options)
            .map_err(|e| e.to_string())?;
        zip.write_all(index_json.as_bytes())
            .map_err(|e| e.to_string())?;

        let mut files_to_pack = Vec::new();
        collect_override_files(&inst_dir, &inst_dir, &mut files_to_pack)?;

        for (archive_path, disk_path) in files_to_pack {
            let bytes = fs::read(&disk_path).map_err(|e| e.to_string())?;
            zip.start_file(archive_path, options)
                .map_err(|e| e.to_string())?;
            zip.write_all(&bytes).map_err(|e| e.to_string())?;
        }

        zip.finish().map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())??;

    Ok(save_str)
}
