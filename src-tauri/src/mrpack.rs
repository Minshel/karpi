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
        favorite: false,
        folder: String::new(),
        icon_url: None,
    };

    let json = serde_json::to_string_pretty(&inst).map_err(|e| e.to_string())?;
    fs::write(inst_dir.join("instance.json"), json).map_err(|e| e.to_string())?;
    emit_mrpack_progress(&app, "Import complete!", 100);
    Ok(inst)
}

#[tauri::command]
pub async fn install_catalog_modpack(
    app: AppHandle,
    source: String,
    mod_id: String,
    title: String,
    icon_url: Option<String>,
) -> Result<InstanceConfig, String> {
    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let tmp_dir = std::env::temp_dir().join("karpi_modpacks");
    let _ = fs::create_dir_all(&tmp_dir);

    if source == "modrinth" {
        emit_mrpack_progress(&app, "Fetching Modrinth modpack version...", 5);
        let ver_url = format!("https://api.modrinth.com/v2/project/{mod_id}/version");
        let versions: Vec<serde_json::Value> = client
            .get(&ver_url)
            .send()
            .await
            .map_err(|e| format!("Modrinth version error: {e}"))?
            .json()
            .await
            .map_err(|e| format!("Modrinth parse error: {e}"))?;

        let ver = versions
            .first()
            .ok_or_else(|| "No versions found for this modpack".to_string())?;
        let file = ver
            .get("files")
            .and_then(|f| f.as_array())
            .and_then(|arr| {
                arr.iter()
                    .find(|x| x.get("primary").and_then(|p| p.as_bool()).unwrap_or(false))
                    .or_else(|| arr.first())
            })
            .ok_or_else(|| "No .mrpack file attached to modpack".to_string())?;
        let dl_url = file
            .get("url")
            .and_then(|u| u.as_str())
            .ok_or_else(|| "Missing modpack download URL".to_string())?;

        emit_mrpack_progress(&app, "Downloading .mrpack archive...", 12);
        let bytes = client
            .get(dl_url)
            .send()
            .await
            .map_err(|e| format!("Failed to download modpack: {e}"))?
            .bytes()
            .await
            .map_err(|e| format!("Failed to read modpack bytes: {e}"))?;

        let tmp_file = tmp_dir.join(format!("{mod_id}.mrpack"));
        fs::write(&tmp_file, &bytes).map_err(|e| e.to_string())?;

        let mut inst = import_mrpack(app.clone(), tmp_file.to_string_lossy().to_string()).await?;
        let _ = fs::remove_file(&tmp_file);

        if icon_url.is_some() || !title.trim().is_empty() {
            if !title.trim().is_empty() {
                inst.name = title.trim().to_string();
            }
            inst.icon_url = icon_url;
            let dir = instance_dir(&app, &inst.id);
            if let Ok(json) = serde_json::to_string_pretty(&inst) {
                let _ = fs::write(dir.join("instance.json"), json);
            }
        }
        return Ok(inst);
    }

    // CurseForge Modpack (.zip with manifest.json)
    const CF_KEY: &str = "$2a$10$h2nOKTk0K35AssvTiaLet.DkI/LToPFLkDNwLs86Re2W.7KGdnz7K";
    emit_mrpack_progress(&app, "Fetching CurseForge modpack file...", 5);
    let files_url = format!("https://api.curseforge.com/v1/mods/{mod_id}/files?pageSize=10");
    let files_json: serde_json::Value = client
        .get(&files_url)
        .header("x-api-key", CF_KEY)
        .send()
        .await
        .map_err(|e| format!("CurseForge API error: {e}"))?
        .json()
        .await
        .map_err(|e| format!("CurseForge parse error: {e}"))?;

    let dl_url = files_json
        .get("data")
        .and_then(|d| d.as_array())
        .and_then(|arr| arr.iter().find_map(|f| f.get("downloadUrl").and_then(|u| u.as_str())))
        .ok_or_else(|| "CurseForge modpack has no direct download URL".to_string())?
        .to_string();

    emit_mrpack_progress(&app, "Downloading CurseForge modpack...", 12);
    let bytes = client
        .get(&dl_url)
        .send()
        .await
        .map_err(|e| format!("Failed to download modpack: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Failed to read modpack bytes: {e}"))?;

    let tmp_file = tmp_dir.join(format!("cf_{mod_id}.zip"));
    fs::write(&tmp_file, &bytes).map_err(|e| e.to_string())?;

    let tmp_clone = tmp_file.clone();
    let (manifest_val, overrides_data): (serde_json::Value, Vec<(PathBuf, Vec<u8>)>) =
        tokio::task::spawn_blocking(move || -> Result<_, String> {
            let file = File::open(&tmp_clone).map_err(|e| e.to_string())?;
            let mut archive = ZipArchive::new(file).map_err(|e| e.to_string())?;

            let mut manifest_str = String::new();
            archive
                .by_name("manifest.json")
                .map_err(|_| "manifest.json not found in CurseForge modpack".to_string())?
                .read_to_string(&mut manifest_str)
                .map_err(|e| e.to_string())?;
            let manifest: serde_json::Value =
                serde_json::from_str(&manifest_str).map_err(|e| e.to_string())?;

            let overrides_prefix = format!(
                "{}/",
                manifest
                    .get("overrides")
                    .and_then(|o| o.as_str())
                    .unwrap_or("overrides")
                    .trim_matches('/')
            );

            let mut overrides = Vec::new();
            for i in 0..archive.len() {
                let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
                if entry.is_dir() {
                    continue;
                }
                let name = entry.name().to_string();
                if let Some(rel_str) = name.strip_prefix(&overrides_prefix) {
                    if let Some(rel) = sanitize_rel_path(rel_str) {
                        let mut buf = Vec::new();
                        entry.read_to_end(&mut buf).map_err(|e| e.to_string())?;
                        overrides.push((rel, buf));
                    }
                }
            }
            Ok((manifest, overrides))
        })
        .await
        .map_err(|e| e.to_string())??;

    let _ = fs::remove_file(&tmp_file);

    let mc_version = manifest_val
        .get("minecraft")
        .and_then(|m| m.get("version"))
        .and_then(|v| v.as_str())
        .unwrap_or("1.21.1")
        .to_string();

    let mut loader = "vanilla".to_string();
    let mut loader_version = String::new();
    if let Some(loaders) = manifest_val
        .get("minecraft")
        .and_then(|m| m.get("modLoaders"))
        .and_then(|l| l.as_array())
    {
        if let Some(id_str) = loaders
            .iter()
            .find(|l| l.get("primary").and_then(|p| p.as_bool()).unwrap_or(false))
            .or_else(|| loaders.first())
            .and_then(|l| l.get("id"))
            .and_then(|i| i.as_str())
        {
            if let Some(v) = id_str.strip_prefix("neoforge-") {
                loader = "neoforge".to_string();
                loader_version = v.to_string();
            } else if let Some(v) = id_str.strip_prefix("forge-") {
                loader = "forge".to_string();
                loader_version = v.to_string();
            } else if let Some(v) = id_str.strip_prefix("fabric-") {
                loader = "fabric".to_string();
                loader_version = v.to_string();
            } else if let Some(v) = id_str.strip_prefix("quilt-") {
                loader = "quilt".to_string();
                loader_version = v.to_string();
            }
        }
    }

    let pack_name = if !title.trim().is_empty() {
        title.trim().to_string()
    } else {
        manifest_val
            .get("name")
            .and_then(|n| n.as_str())
            .unwrap_or("Modpack")
            .to_string()
    };

    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    let slug_raw: String = pack_name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let slug_final = slug_raw.trim_matches('-');
    let id = format!("{}-{}", if slug_final.is_empty() { "pack" } else { slug_final }, ts);

    let inst_dir = instance_dir(&app, &id);
    fs::create_dir_all(inst_dir.join("mods")).map_err(|e| e.to_string())?;
    fs::create_dir_all(inst_dir.join("config")).map_err(|e| e.to_string())?;
    fs::create_dir_all(inst_dir.join("resourcepacks")).map_err(|e| e.to_string())?;
    fs::create_dir_all(inst_dir.join("shaderpacks")).map_err(|e| e.to_string())?;

    emit_mrpack_progress(&app, "Extracting overrides...", 20);
    for (rel, bytes) in overrides_data {
        let dest = inst_dir.join(rel);
        if let Some(parent) = dest.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(&dest, bytes);
    }

    let file_ids: Vec<u64> = manifest_val
        .get("files")
        .and_then(|f| f.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| item.get("fileID").and_then(|v| v.as_u64()))
                .collect()
        })
        .unwrap_or_default();

    if !file_ids.is_empty() {
        emit_mrpack_progress(&app, "Resolving CurseForge mod files...", 25);
        let batch_res: serde_json::Value = client
            .post("https://api.curseforge.com/v1/mods/files")
            .header("x-api-key", CF_KEY)
            .json(&serde_json::json!({ "fileIds": file_ids }))
            .send()
            .await
            .map_err(|e| format!("CurseForge batch error: {e}"))?
            .json()
            .await
            .unwrap_or_default();

        let downloads: Vec<(String, PathBuf)> = batch_res
            .get("data")
            .and_then(|d| d.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|f| {
                        let url = f.get("downloadUrl").and_then(|u| u.as_str())?;
                        let fname = f.get("fileName").and_then(|n| n.as_str())?;
                        Some((url.to_string(), inst_dir.join("mods").join(fname)))
                    })
                    .collect()
            })
            .unwrap_or_default();

        let total = downloads.len();
        if total > 0 {
            let sem = Arc::new(Semaphore::new(10));
            let mut set = tokio::task::JoinSet::new();
            for (url, dest) in downloads {
                let c = client.clone();
                let s = sem.clone();
                set.spawn(async move {
                    let _permit = s.acquire().await.ok();
                    if let Ok(resp) = c.get(&url).send().await {
                        if let Ok(b) = resp.bytes().await {
                            let _ = fs::write(&dest, &b);
                        }
                    }
                });
            }
            let mut done = 0usize;
            while set.join_next().await.is_some() {
                done += 1;
                let pct = 28 + ((done * 68) / total) as u32;
                emit_mrpack_progress(&app, &format!("Downloading mods ({done}/{total})..."), pct);
            }
        }
    }

    let cfg = load_config(&app);
    let inst = InstanceConfig {
        id: id.clone(),
        name: pack_name,
        mc_version,
        loader,
        loader_version,
        ram_gb: cfg.default_ram_gb,
        jvm_args: "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200".to_string(),
        created_at: ts,
        last_played: None,
        mod_count: 0,
        favorite: false,
        folder: String::new(),
        icon_url,
    };

    let json = serde_json::to_string_pretty(&inst).map_err(|e| e.to_string())?;
    fs::write(inst_dir.join("instance.json"), json).map_err(|e| e.to_string())?;
    emit_mrpack_progress(&app, "Modpack installed!", 100);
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
