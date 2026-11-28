use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex, OnceLock};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::Semaphore;

use crate::config::load_config;
use crate::instances::{instance_dir, InstanceConfig};

static ACTIVE_ACCOUNTS: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
static RUNNING_INSTANCE: OnceLock<Mutex<Option<String>>> = OnceLock::new();
static LAST_CRASH: OnceLock<Mutex<Option<CrashReportData>>> = OnceLock::new();

fn active_accounts() -> &'static Mutex<HashSet<String>> {
    ACTIVE_ACCOUNTS.get_or_init(|| Mutex::new(HashSet::new()))
}

fn running_instance_store() -> &'static Mutex<Option<String>> {
    RUNNING_INSTANCE.get_or_init(|| Mutex::new(None))
}

#[tauri::command]
pub fn get_running_instance() -> Option<String> {
    running_instance_store().lock().ok().and_then(|g| g.clone())
}

fn set_running_instance(app: &AppHandle, id: Option<String>) {
    if let Ok(mut g) = running_instance_store().lock() {
        *g = id.clone();
    }
    let _ = app.emit("game-state", id);
}

fn last_crash_store() -> &'static Mutex<Option<CrashReportData>> {
    LAST_CRASH.get_or_init(|| Mutex::new(None))
}

#[derive(Clone, Serialize, Deserialize)]
pub struct CrashReportData {
    pub instance_name: String,
    pub mc_version: String,
    pub loader: String,
    pub loader_version: String,
    pub ram_gb: u32,
    pub exit_code: i32,
    pub summary: String,
    pub report_text: String,
}

#[derive(Clone, Serialize)]
pub struct LaunchProgressEvent {
    pub instance_id: String,
    pub stage: String,
    pub progress: u32,
}

#[derive(Deserialize)]
struct ManifestV2 {
    versions: Vec<ManifestVer>,
}

#[derive(Deserialize)]
struct ManifestVer {
    id: String,
    url: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct VersionMeta {
    id: String,
    main_class: String,
    assets: String,
    asset_index: AssetIndexMeta,
    downloads: VersionDownloads,
    libraries: Vec<LibraryEntry>,
}

#[derive(Deserialize)]
struct AssetIndexMeta {
    id: String,
    url: String,
}

#[derive(Deserialize)]
struct VersionDownloads {
    client: DownloadArtifact,
}

#[derive(Deserialize)]
struct DownloadArtifact {
    url: String,
    path: Option<String>,
}

#[derive(Deserialize)]
struct LibraryEntry {
    name: String,
    downloads: Option<LibraryDownloads>,
    rules: Option<Vec<LibraryRule>>,
    natives: Option<std::collections::HashMap<String, String>>,
    url: Option<String>,
}

#[derive(Deserialize)]
struct LibraryDownloads {
    artifact: Option<DownloadArtifact>,
    classifiers: Option<std::collections::HashMap<String, DownloadArtifact>>,
}

#[derive(Deserialize)]
struct LibraryRule {
    action: String,
    os: Option<RuleOs>,
}

#[derive(Deserialize)]
struct RuleOs {
    name: Option<String>,
}

#[derive(Deserialize)]
struct AssetIndexJson {
    objects: std::collections::HashMap<String, AssetObject>,
}

#[derive(Deserialize)]
struct AssetObject {
    hash: String,
    size: u64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LoaderProfileJson {
    main_class: Option<String>,
    libraries: Option<Vec<LibraryEntry>>,
    arguments: Option<LoaderArguments>,
}

#[derive(Deserialize)]
struct LoaderArguments {
    game: Option<Vec<serde_json::Value>>,
    jvm: Option<Vec<serde_json::Value>>,
}

fn emit_progress(app: &AppHandle, instance_id: &str, stage: &str, progress: u32) {
    let _ = app.emit(
        "launch-progress",
        LaunchProgressEvent {
            instance_id: instance_id.to_string(),
            stage: stage.to_string(),
            progress,
        },
    );
}

fn current_mc_os() -> &'static str {
    if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "osx"
    } else {
        "linux"
    }
}

fn is_library_allowed_current_os(rules: &Option<Vec<LibraryRule>>) -> bool {
    let Some(rules) = rules else {
        return true;
    };
    let target_os = current_mc_os();
    let mut allowed = false;
    for r in rules {
        let matches_os = match &r.os {
            None => true,
            Some(os) => os.name.as_deref().map(|n| n == target_os).unwrap_or(true),
        };
        if matches_os {
            allowed = r.action == "allow";
        }
    }
    allowed
}

fn lib_dedup_key(coords: &str) -> String {
    let main_part = coords.split('@').next().unwrap_or(coords);
    let parts: Vec<&str> = main_part.split(':').collect();
    if parts.len() >= 4 {
        format!("{}:{}:{}", parts[0], parts[1], parts[3])
    } else if parts.len() >= 2 {
        format!("{}:{}", parts[0], parts[1])
    } else {
        coords.to_string()
    }
}

fn maven_coords_to_path(coords: &str) -> Option<String> {
    let (main_part, ext) = match coords.split_once('@') {
        Some((m, e)) => (m, e),
        None => (coords, "jar"),
    };
    let parts: Vec<&str> = main_part.split(':').collect();
    if parts.len() < 3 {
        return None;
    }
    let group = parts[0].replace('.', "/");
    let artifact = parts[1];
    let version = parts[2];
    let classifier = parts.get(3).map(|c| format!("-{c}")).unwrap_or_default();
    Some(format!(
        "{group}/{artifact}/{version}/{artifact}-{version}{classifier}.{ext}"
    ))
}

async fn download_if_missing(
    client: &reqwest::Client,
    url: &str,
    dest: &Path,
) -> Result<(), String> {
    if dest.exists() || url.trim().is_empty() {
        return Ok(());
    }
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let res = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Download failed {url}: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("HTTP {} downloading {}", res.status(), url));
    }
    let bytes = res.bytes().await.map_err(|e| e.to_string())?;
    fs::write(dest, &bytes).map_err(|e| e.to_string())?;
    Ok(())
}

fn extract_natives(jar_path: &Path, natives_dir: &Path) {
    if let Ok(file) = fs::File::open(jar_path) {
        if let Ok(mut archive) = zip::ZipArchive::new(file) {
            for i in 0..archive.len() {
                if let Ok(mut entry) = archive.by_index(i) {
                    let name = entry.name().to_string();
                    if name.ends_with(".dll") && !name.contains("META-INF") {
                        let out_name = Path::new(&name)
                            .file_name()
                            .unwrap_or_default()
                            .to_os_string();
                        let out_path = natives_dir.join(out_name);
                        if !out_path.exists() {
                            let mut buf = Vec::new();
                            if entry.read_to_end(&mut buf).is_ok() {
                                let _ = fs::write(out_path, buf);
                            }
                        }
                    }
                }
            }
        }
    }
}

fn find_installed_loader_json(
    versions_dir: &Path,
    libs_dir: &Path,
    loader: &str,
    mc_version: &str,
    loader_version: &str,
) -> Option<(String, PathBuf)> {
    if loader == "neoforge" {
        let client_jar = libs_dir
            .join("net")
            .join("neoforged")
            .join("neoforge")
            .join(loader_version)
            .join(format!("neoforge-{loader_version}-client.jar"));
        if !client_jar.exists() {
            return None;
        }
    }

    let candidates = if loader == "neoforge" {
        vec![format!("neoforge-{loader_version}")]
    } else {
        vec![
            format!("{mc_version}-forge-{loader_version}"),
            format!("{mc_version}-Forge-{loader_version}"),
        ]
    };

    for id in candidates {
        let p = versions_dir.join(&id).join(format!("{id}.json"));
        if p.exists() {
            return Some((id, p));
        }
    }

    if let Ok(entries) = fs::read_dir(versions_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.contains(loader) && name.contains(loader_version) {
                let p = entry.path().join(format!("{name}.json"));
                if p.exists() {
                    return Some((name, p));
                }
            }
        }
    }
    None
}

fn substitute_placeholders(
    arg: &str,
    libs_dir: &Path,
    natives_dir: &Path,
    cp_str: &str,
    version_name: &str,
) -> String {
    let cp_sep = if cfg!(target_os = "windows") { ";" } else { ":" };
    arg.replace("${library_directory}", &libs_dir.to_string_lossy())
        .replace("${natives_directory}", &natives_dir.to_string_lossy())
        .replace("${classpath_separator}", cp_sep)
        .replace("${classpath}", cp_str)
        .replace("${version_name}", version_name)
        .replace("${launcher_name}", "Karpi")
        .replace("${launcher_version}", "1.0.0")
}

fn extract_args_from_json(list: &[serde_json::Value], out: &mut Vec<String>) {
    for v in list {
        if let Some(s) = v.as_str() {
            out.push(s.to_string());
        } else if let Some(obj) = v.as_object() {
            let allow = obj
                .get("rules")
                .and_then(|r| serde_json::from_value::<Vec<LibraryRule>>(r.clone()).ok())
                .map(|rules| is_library_allowed_current_os(&Some(rules)))
                .unwrap_or(true);
            if allow {
                if let Some(val) = obj.get("value") {
                    if let Some(s) = val.as_str() {
                        out.push(s.to_string());
                    } else if let Some(arr) = val.as_array() {
                        for item in arr {
                            if let Some(s) = item.as_str() {
                                out.push(s.to_string());
                            }
                        }
                    }
                }
            }
        }
    }
}

fn detect_crash_summary(text: &str, exit_code: i32) -> String {
    let lower = text.to_lowercase();
    if lower.contains("outofmemoryerror") || lower.contains("java heap space") {
        return "Out of memory (OutOfMemoryError). Increase allocated RAM for this instance.".to_string();
    }
    if lower.contains("unsupportedclassversionerror") || lower.contains("compiled by a more recent version of the java runtime") {
        return "Incompatible Java version. Minecraft 1.20.5+ / 1.21+ requires Java 21.".to_string();
    }
    if lower.contains("missing or unsupported mandatory dependencies") || lower.contains("modloadingexception") || lower.contains("requires") && lower.contains("mod") {
        return "Missing mod dependency or incompatible mod version detected.".to_string();
    }
    if lower.contains("mixinapplyerror") || lower.contains("mixin") && lower.contains("critical") {
        return "Mixin conflict between installed mods.".to_string();
    }
    if lower.contains("glfw") || lower.contains("opengl") || lower.contains("pixel format not accelerated") {
        return "Graphics / OpenGL driver initialization error.".to_string();
    }
    format!("Minecraft exited unexpectedly with code {exit_code}.")
}

fn read_latest_crash_or_log(inst_dir: &Path, captured_logs: &str) -> String {
    let crash_dir = inst_dir.join("crash-reports");
    if crash_dir.exists() {
        if let Ok(entries) = fs::read_dir(&crash_dir) {
            let mut newest: Option<(std::time::SystemTime, PathBuf)> = None;
            for entry in entries.flatten() {
                let p = entry.path();
                if p.extension().and_then(|e| e.to_str()) == Some("txt") {
                    if let Ok(meta) = entry.metadata() {
                        if let Ok(mtime) = meta.modified() {
                            if newest.as_ref().map(|(t, _)| mtime > *t).unwrap_or(true) {
                                newest = Some((mtime, p));
                            }
                        }
                    }
                }
            }
            if let Some((mtime, path)) = newest {
                if let Ok(age) = mtime.elapsed() {
                    if age.as_secs() < 180 {
                        if let Ok(content) = fs::read_to_string(path) {
                            return content;
                        }
                    }
                }
            }
        }
    }

    let latest_log = inst_dir.join("logs").join("latest.log");
    if latest_log.exists() {
        if let Ok(content) = fs::read_to_string(latest_log) {
            let tail: Vec<&str> = content.lines().rev().take(180).collect();
            let log_tail = tail.into_iter().rev().collect::<Vec<_>>().join("\n");
            if !captured_logs.trim().is_empty() {
                return format!("{log_tail}\n\n--- Process Output ---\n{captured_logs}");
            }
            return log_tail;
        }
    }

    captured_logs.to_string()
}

fn open_crash_window(app: &AppHandle, data: CrashReportData) {
    if let Ok(mut guard) = last_crash_store().lock() {
        *guard = Some(data.clone());
    }

    let _ = app.emit("minecraft-crashed", data);

    if let Some(existing) = app.get_webview_window("crash-report") {
        let _ = existing.show();
        let _ = existing.set_focus();
        return;
    }

    let _ = WebviewWindowBuilder::new(
        app,
        "crash-report",
        WebviewUrl::App("index.html?crash=1".into()),
    )
    .title("Karpi — Crash Report")
    .inner_size(860.0, 640.0)
    .min_inner_size(640.0, 480.0)
    .center()
    .decorations(false)
    .always_on_top(true)
    .build();
}

#[tauri::command]
pub fn get_last_crash_report() -> Option<CrashReportData> {
    last_crash_store().lock().ok().and_then(|g| g.clone())
}

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url.trim()])
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(url.trim())
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(url.trim())
            .spawn()
            .map_err(|e| format!("Failed to open URL: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn launch_instance(app: AppHandle, instance_id: String) -> Result<(), String> {
    let mut cfg = load_config(&app);
    let mut account = cfg
        .account
        .clone()
        .ok_or_else(|| "Sign in with Microsoft in Profile tab first".to_string())?;

    // Auto-refresh expired Microsoft/Minecraft token before launching
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    if account.account_type == "microsoft"
        && !account.refresh_token.is_empty()
        && now + 300 >= account.expires_at
    {
        emit_progress(&app, &instance_id, "Refreshing Microsoft session...", 2);
        if let Ok(refreshed) = crate::auth::refresh_microsoft(app.clone()).await {
            account = refreshed;
            cfg = load_config(&app);
        }
    }

    // Single client per account enforcement
    {
        let mut active = active_accounts()
            .lock()
            .map_err(|_| "Internal lock error".to_string())?;
        if active.contains(&account.uuid) {
            return Err("Minecraft is already running on this account! Close the active game first.".to_string());
        }
        active.insert(account.uuid.clone());
    }

    set_running_instance(&app, Some(instance_id.clone()));

    let uuid_for_cleanup = account.uuid.clone();
    let result = launch_instance_inner(app.clone(), instance_id, cfg, account).await;

    if result.is_err() {
        if let Ok(mut active) = active_accounts().lock() {
            active.remove(&uuid_for_cleanup);
        }
        set_running_instance(&app, None);
    }

    result
}

async fn launch_instance_inner(
    app: AppHandle,
    instance_id: String,
    cfg: crate::config::LauncherConfig,
    account: crate::config::MinecraftAccount,
) -> Result<(), String> {
    let inst_dir = instance_dir(&app, &instance_id);
    let meta_path = inst_dir.join("instance.json");
    let raw_inst = fs::read_to_string(&meta_path)
        .map_err(|e| format!("Instance config not found: {e}"))?;
    let mut inst: InstanceConfig = serde_json::from_str(&raw_inst).map_err(|e| e.to_string())?;

    let shared_dir = PathBuf::from(&cfg.instances_dir).join("shared");
    let libs_dir = shared_dir.join("libraries");
    let assets_dir = shared_dir.join("assets");
    let versions_dir = shared_dir.join("versions");
    let installers_dir = shared_dir.join("installers");
    let natives_dir = inst_dir.join("natives");

    fs::create_dir_all(&libs_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(assets_dir.join("indexes")).map_err(|e| e.to_string())?;
    fs::create_dir_all(assets_dir.join("objects")).map_err(|e| e.to_string())?;
    fs::create_dir_all(&versions_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&installers_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&natives_dir).map_err(|e| e.to_string())?;

    let launcher_profiles = shared_dir.join("launcher_profiles.json");
    if !launcher_profiles.exists() {
        let _ = fs::write(&launcher_profiles, r#"{"profiles":{}}"#);
    }

    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let version_json_path = versions_dir
        .join(&inst.mc_version)
        .join(format!("{}.json", inst.mc_version));

    if !version_json_path.exists() {
        emit_progress(&app, &instance_id, "Fetching Minecraft manifest...", 5);
        let manifest: ManifestV2 = client
            .get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
            .send()
            .await
            .map_err(|e| e.to_string())?
            .json()
            .await
            .map_err(|e| e.to_string())?;

        let ver_entry = manifest
            .versions
            .into_iter()
            .find(|v| v.id == inst.mc_version)
            .ok_or_else(|| format!("Minecraft version {} not found", inst.mc_version))?;

        download_if_missing(&client, &ver_entry.url, &version_json_path).await?;
    }

    let ver_meta: VersionMeta = serde_json::from_str(
        &fs::read_to_string(&version_json_path).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;

    emit_progress(&app, &instance_id, "Checking client.jar...", 12);
    let client_jar = versions_dir
        .join(&inst.mc_version)
        .join(format!("{}.jar", inst.mc_version));
    download_if_missing(&client, &ver_meta.downloads.client.url, &client_jar).await?;

    let mut classpath: Vec<PathBuf> = Vec::new();
    let mut seen_paths: HashSet<PathBuf> = HashSet::new();
    let mut seen_coords: HashSet<String> = HashSet::new();
    let mut download_tasks: Vec<(String, PathBuf, bool)> = Vec::new();

    let mut main_class = ver_meta.main_class.clone();
    let mut extra_jvm_args: Vec<String> = Vec::new();
    let mut extra_game_args: Vec<String> = Vec::new();
    let mut effective_version_name = ver_meta.id.clone();

    if inst.loader == "fabric" || inst.loader == "quilt" {
        emit_progress(&app, &instance_id, "Preparing mod loader...", 22);
        let cache_id = format!("{}-{}-{}", inst.loader, inst.mc_version, inst.loader_version);
        let cached_profile_path = versions_dir.join(&cache_id).join(format!("{cache_id}.json"));
        if !cached_profile_path.exists() {
            let profile_url = if inst.loader == "fabric" {
                format!(
                    "https://meta.fabricmc.net/v2/versions/loader/{}/{}/profile/json",
                    inst.mc_version, inst.loader_version
                )
            } else {
                format!(
                    "https://meta.quiltmc.org/v3/versions/loader/{}/{}/profile/json",
                    inst.mc_version, inst.loader_version
                )
            };
            download_if_missing(&client, &profile_url, &cached_profile_path).await?;
        }

        let profile: LoaderProfileJson = serde_json::from_str(
            &fs::read_to_string(&cached_profile_path).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())?;

        if let Some(mc) = profile.main_class {
            main_class = mc;
        }
        if let Some(libs) = profile.libraries {
            for lib in libs {
                if let Some(rel) = maven_coords_to_path(&lib.name) {
                    let base = lib.url.as_deref().unwrap_or(if inst.loader == "fabric" {
                        "https://maven.fabricmc.net/"
                    } else {
                        "https://maven.quiltmc.org/repository/release/"
                    });
                    let url = format!("{}{}", base, rel);
                    let dest = libs_dir.join(&rel);
                    let key = lib_dedup_key(&lib.name);
                    if seen_coords.insert(key) && seen_paths.insert(dest.clone()) {
                        classpath.push(dest.clone());
                        download_tasks.push((url, dest, false));
                    }
                }
            }
        }
    }

    if inst.loader == "neoforge" || inst.loader == "forge" {
        if inst.loader_version.trim().is_empty() {
            return Err(format!("Missing {} loader version", inst.loader));
        }

        let installed = find_installed_loader_json(
            &versions_dir,
            &libs_dir,
            &inst.loader,
            &inst.mc_version,
            &inst.loader_version,
        );

        let (loader_id, loader_json_path) = if let Some(found) = installed {
            found
        } else {
            emit_progress(
                &app,
                &instance_id,
                &format!("Downloading {} installer...", inst.loader),
                20,
            );
            let (installer_url, installer_name) = if inst.loader == "neoforge" {
                (
                    format!(
                        "https://maven.neoforged.net/releases/net/neoforged/neoforge/{0}/neoforge-{0}-installer.jar",
                        inst.loader_version
                    ),
                    format!("neoforge-{}-installer.jar", inst.loader_version),
                )
            } else {
                (
                    format!(
                        "https://maven.minecraftforge.net/net/minecraftforge/forge/{0}-{1}/forge-{0}-{1}-installer.jar",
                        inst.mc_version, inst.loader_version
                    ),
                    format!("forge-{}-{}-installer.jar", inst.mc_version, inst.loader_version),
                )
            };

            let installer_path = installers_dir.join(&installer_name);
            download_if_missing(&client, &installer_url, &installer_path).await?;

            emit_progress(
                &app,
                &instance_id,
                &format!("Installing {} (may take 30-60s)...", inst.loader),
                28,
            );

            let java_exe = cfg.java_path.clone();
            let shared_c = shared_dir.clone();
            let inst_p = installer_path.clone();
            let output = tokio::task::spawn_blocking(move || {
                let mut installer_cmd = Command::new(&java_exe);
                installer_cmd
                    .arg("-jar")
                    .arg(&inst_p)
                    .arg("--installClient")
                    .arg(&shared_c);
                #[cfg(target_os = "windows")]
                {
                    use std::os::windows::process::CommandExt;
                    installer_cmd.creation_flags(0x08000000);
                }
                installer_cmd.output()
            })
            .await
            .map_err(|e| e.to_string())?
            .map_err(|e| format!("Failed to run Java installer: {e}"))?;

            if !output.status.success() {
                let err_txt = String::from_utf8_lossy(&output.stderr);
                let out_txt = String::from_utf8_lossy(&output.stdout);
                return Err(format!(
                    "{} installer failed: {} {}",
                    inst.loader, err_txt, out_txt
                ));
            }

            find_installed_loader_json(
                &versions_dir,
                &libs_dir,
                &inst.loader,
                &inst.mc_version,
                &inst.loader_version,
            )
            .ok_or_else(|| {
                format!(
                    "{} installer finished but profile JSON was not found",
                    inst.loader
                )
            })?
        };

        effective_version_name = loader_id;
        let profile: LoaderProfileJson = serde_json::from_str(
            &fs::read_to_string(&loader_json_path).map_err(|e| e.to_string())?,
        )
        .map_err(|e| format!("Failed to parse loader JSON: {e}"))?;

        if let Some(mc) = profile.main_class {
            main_class = mc;
        }

        if let Some(libs) = profile.libraries {
            for lib in libs {
                if !is_library_allowed_current_os(&lib.rules) {
                    continue;
                }
                let key = lib_dedup_key(&lib.name);
                if let Some(dls) = &lib.downloads {
                    if let Some(art) = &dls.artifact {
                        let rel = art
                            .path
                            .clone()
                            .or_else(|| maven_coords_to_path(&lib.name))
                            .unwrap_or_default();
                        if !rel.is_empty() {
                            let dest = libs_dir.join(&rel);
                            if seen_coords.insert(key) && seen_paths.insert(dest.clone()) {
                                classpath.push(dest.clone());
                                if !art.url.trim().is_empty() {
                                    download_tasks.push((art.url.clone(), dest, false));
                                }
                            }
                        }
                    }
                } else if let Some(rel) = maven_coords_to_path(&lib.name) {
                    let dest = libs_dir.join(&rel);
                    if seen_coords.insert(key) && seen_paths.insert(dest.clone()) {
                        classpath.push(dest.clone());
                        if let Some(base) = &lib.url {
                            let url = format!("{}{}", base, rel);
                            download_tasks.push((url, dest, false));
                        }
                    }
                }
            }
        }

        if let Some(args) = profile.arguments {
            if let Some(jvm) = args.jvm {
                extract_args_from_json(&jvm, &mut extra_jvm_args);
            }
            if let Some(game) = args.game {
                extract_args_from_json(&game, &mut extra_game_args);
            }
        }
    }

    // Add vanilla libraries after loader libraries (skipping older duplicates)
    for lib in &ver_meta.libraries {
        if !is_library_allowed_current_os(&lib.rules) {
            continue;
        }
        let key = lib_dedup_key(&lib.name);
        if let Some(dls) = &lib.downloads {
            if let Some(art) = &dls.artifact {
                let rel = art
                    .path
                    .clone()
                    .or_else(|| maven_coords_to_path(&lib.name))
                    .unwrap_or_default();
                if !rel.is_empty() {
                    let dest = libs_dir.join(&rel);
                    if seen_coords.insert(key) && seen_paths.insert(dest.clone()) {
                        classpath.push(dest.clone());
                        download_tasks.push((art.url.clone(), dest, false));
                    }
                }
            }
            if let (Some(natives), Some(classifiers)) = (&lib.natives, &dls.classifiers) {
                let os_key = current_mc_os();
                let native_entry = natives.get(os_key).or_else(|| {
                    if os_key == "osx" {
                        natives.get("macos")
                    } else {
                        None
                    }
                });
                if let Some(raw_key) = native_entry {
                    let arch_bits = if cfg!(target_pointer_width = "64") { "64" } else { "32" };
                    let key_arch = raw_key.replace("${arch}", arch_bits);
                    if let Some(art) = classifiers.get(&key_arch) {
                        if let Some(rel) = &art.path {
                            let dest = libs_dir.join(rel);
                            download_tasks.push((art.url.clone(), dest, true));
                        }
                    }
                }
            }
        } else if let Some(rel) = maven_coords_to_path(&lib.name) {
            let base = lib
                .url
                .as_deref()
                .unwrap_or("https://libraries.minecraft.net/");
            let url = format!("{}{}", base, rel);
            let dest = libs_dir.join(&rel);
            if seen_coords.insert(key) && seen_paths.insert(dest.clone()) {
                classpath.push(dest.clone());
                download_tasks.push((url, dest, false));
            }
        }
    }

    emit_progress(&app, &instance_id, "Downloading Java libraries...", 40);
    let sem = Arc::new(Semaphore::new(8));
    let mut set = tokio::task::JoinSet::new();
    for (url, dest, is_native) in download_tasks {
        let client_c = client.clone();
        let sem_c = sem.clone();
        let natives_c = natives_dir.clone();
        set.spawn(async move {
            let _permit = sem_c.acquire().await.map_err(|e| e.to_string())?;
            download_if_missing(&client_c, &url, &dest).await?;
            if is_native {
                extract_natives(&dest, &natives_c);
            }
            Ok::<(), String>(())
        });
    }
    while let Some(res) = set.join_next().await {
        res.map_err(|e| e.to_string())??;
    }

    emit_progress(&app, &instance_id, "Checking assets & sounds...", 60);
    let asset_index_path = assets_dir
        .join("indexes")
        .join(format!("{}.json", ver_meta.asset_index.id));
    download_if_missing(&client, &ver_meta.asset_index.url, &asset_index_path).await?;

    let asset_index: AssetIndexJson = serde_json::from_str(
        &fs::read_to_string(&asset_index_path).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;

    let missing_assets: Vec<(String, PathBuf)> = asset_index
        .objects
        .into_values()
        .filter_map(|obj| {
            let prefix = &obj.hash[..2];
            let dest = assets_dir.join("objects").join(prefix).join(&obj.hash);
            if dest.exists() && fs::metadata(&dest).map(|m| m.len()).unwrap_or(0) == obj.size {
                None
            } else {
                let url = format!(
                    "https://resources.download.minecraft.net/{}/{}",
                    prefix, obj.hash
                );
                Some((url, dest))
            }
        })
        .collect();

    if !missing_assets.is_empty() {
        let total = missing_assets.len();
        let mut done = 0usize;
        let sem_a = Arc::new(Semaphore::new(24));
        let mut aset = tokio::task::JoinSet::new();
        for (url, dest) in missing_assets {
            let client_c = client.clone();
            let sem_c = sem_a.clone();
            aset.spawn(async move {
                let _permit = sem_c.acquire().await.map_err(|e| e.to_string())?;
                download_if_missing(&client_c, &url, &dest).await
            });
        }
        while let Some(res) = aset.join_next().await {
            res.map_err(|e| e.to_string())??;
            done += 1;
            if done % 40 == 0 || done == total {
                let pct = 60 + ((done * 32) / total) as u32;
                emit_progress(
                    &app,
                    &instance_id,
                    &format!("Downloading assets ({done}/{total})..."),
                    pct.min(92),
                );
            }
        }
    }

    if inst.loader != "neoforge" && inst.loader != "forge" {
        classpath.push(client_jar);
    }

    let cp_sep = if cfg!(target_os = "windows") { ";" } else { ":" };
    let cp_str = classpath
        .iter()
        .map(|p| p.to_string_lossy().to_string())
        .collect::<Vec<_>>()
        .join(cp_sep);

    let authlib_injector_jar = if account.account_type == "elyby" {
        let jar_path = libs_dir.join("authlib-injector.jar");
        if !jar_path.exists() {
            emit_progress(&app, &instance_id, "Downloading authlib-injector for Ely.by...", 95);
            let meta: serde_json::Value = client
                .get("https://authlib-injector.yushi.moe/artifact/latest.json")
                .send()
                .await
                .map_err(|e| format!("Failed to fetch authlib-injector metadata: {e}"))?
                .json()
                .await
                .map_err(|e| format!("Failed to parse authlib-injector metadata: {e}"))?;
            let dl_url = meta
                .get("download_url")
                .and_then(|v| v.as_str())
                .ok_or_else(|| "authlib-injector download_url missing".to_string())?;
            download_if_missing(&client, dl_url, &jar_path).await?;
        }
        Some(jar_path)
    } else {
        None
    };

    emit_progress(&app, &instance_id, "Launching Minecraft...", 98);

    let mut cmd = Command::new(&cfg.java_path);
    cmd.current_dir(&inst_dir);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    #[cfg(target_os = "macos")]
    cmd.arg("-XstartOnFirstThread");
    cmd.arg(format!("-Xmx{}G", inst.ram_gb));
    cmd.arg("-Xms512M");
    if let Some(ref agent_jar) = authlib_injector_jar {
        cmd.arg(format!(
            "-javaagent:{}=https://authserver.ely.by/api/authlib-injector",
            agent_jar.display()
        ));
    }
    for arg in inst.jvm_args.split_whitespace() {
        cmd.arg(arg);
    }
    cmd.arg(format!("-Djava.library.path={}", natives_dir.display()));

    let mut has_cp_in_extra = false;
    for jarg in &extra_jvm_args {
        if jarg == "-cp" || jarg == "-classpath" || jarg.contains("${classpath}") {
            has_cp_in_extra = true;
        }
        cmd.arg(substitute_placeholders(
            jarg,
            &libs_dir,
            &natives_dir,
            &cp_str,
            &effective_version_name,
        ));
    }

    if !has_cp_in_extra {
        cmd.arg("-cp");
        cmd.arg(&cp_str);
    }

    let user_type = if account.account_type == "elyby" {
        "mojang"
    } else {
        "msa"
    };

    cmd.arg(&main_class);
    cmd.args([
        "--username",
        &account.username,
        "--version",
        &effective_version_name,
        "--gameDir",
        &inst_dir.to_string_lossy(),
        "--assetsDir",
        &assets_dir.to_string_lossy(),
        "--assetIndex",
        &ver_meta.assets,
        "--uuid",
        &account.uuid,
        "--accessToken",
        &account.access_token,
        "--userType",
        user_type,
        "--versionType",
        "Karpi",
    ]);

    for garg in &extra_game_args {
        cmd.arg(garg);
    }

    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start Java ({}): {e}", cfg.java_path))?;

    inst.last_played = Some(
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs(),
    );
    if let Ok(json) = serde_json::to_string_pretty(&inst) {
        let _ = fs::write(&meta_path, json);
    }

    emit_progress(&app, &instance_id, "Game launched!", 100);

    if cfg.close_on_launch {
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.minimize();
        }
    }

    // Monitor process in background: release account lock on exit & open crash window if crashed
    let app_c = app.clone();
    let uuid_c = account.uuid.clone();
    let inst_dir_c = inst_dir.clone();
    let inst_name = inst.name.clone();
    let mc_ver = inst.mc_version.clone();
    let loader_name = inst.loader.clone();
    let loader_ver = inst.loader_version.clone();
    let ram_gb = inst.ram_gb;

    tokio::task::spawn_blocking(move || {
        let logs_buf = Arc::new(Mutex::new(Vec::<String>::new()));

        let stdout_handle = child.stdout.take().map(|out| {
            let buf = logs_buf.clone();
            std::thread::spawn(move || {
                for line in BufReader::new(out).lines().map_while(Result::ok) {
                    if let Ok(mut g) = buf.lock() {
                        g.push(line);
                        if g.len() > 250 {
                            g.remove(0);
                        }
                    }
                }
            })
        });

        let stderr_handle = child.stderr.take().map(|err| {
            let buf = logs_buf.clone();
            std::thread::spawn(move || {
                for line in BufReader::new(err).lines().map_while(Result::ok) {
                    if let Ok(mut g) = buf.lock() {
                        g.push(format!("[ERR] {line}"));
                        if g.len() > 250 {
                            g.remove(0);
                        }
                    }
                }
            })
        });

        let status = child.wait();
        if let Some(h) = stdout_handle {
            let _ = h.join();
        }
        if let Some(h) = stderr_handle {
            let _ = h.join();
        }

        // Always release account lock and running state when game closes
        if let Ok(mut active) = active_accounts().lock() {
            active.remove(&uuid_c);
        }
        set_running_instance(&app_c, None);

        let code = status.map(|s| s.code().unwrap_or(-1)).unwrap_or(-1);
        if code != 0 {
            let captured = logs_buf
                .lock()
                .map(|g| g.join("\n"))
                .unwrap_or_default();
            let full_report = read_latest_crash_or_log(&inst_dir_c, &captured);
            let summary = detect_crash_summary(&full_report, code);

            open_crash_window(
                &app_c,
                CrashReportData {
                    instance_name: inst_name,
                    mc_version: mc_ver,
                    loader: loader_name,
                    loader_version: loader_ver,
                    ram_gb,
                    exit_code: code,
                    summary,
                    report_text: full_report,
                },
            );
        }
    });

    Ok(())
}
