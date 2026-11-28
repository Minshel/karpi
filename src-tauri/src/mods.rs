use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use tauri::AppHandle;
use zip::ZipArchive;

use crate::instances::instance_dir;

const EMBEDDED_CURSEFORGE_KEY: &str = "$2a$10$h2nOKTk0K35AssvTiaLet.DkI/LToPFLkDNwLs86Re2W.7KGdnz7K";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModItem {
    pub id: String,
    pub source: String, // "modrinth" | "curseforge"
    pub slug: String,
    pub title: String,
    pub description: String,
    pub author: String,
    pub downloads: u64,
    pub icon_url: Option<String>,
    pub categories: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModSearchPage {
    pub items: Vec<ModItem>,
    pub total_hits: u64,
    pub page: u32,
    pub page_size: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModGalleryImage {
    pub url: String,
    pub title: Option<String>,
    pub description: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModDetail {
    pub id: String,
    pub source: String,
    pub title: String,
    pub description: String,
    pub body: String,
    pub author: String,
    pub downloads: u64,
    pub icon_url: Option<String>,
    pub categories: Vec<String>,
    pub gallery: Vec<ModGalleryImage>,
    pub versions: Vec<ModFileVersion>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModFileVersion {
    pub id: String,
    pub name: String,
    pub version_number: String,
    pub version_type: String, // "release" | "beta" | "alpha"
    pub game_versions: Vec<String>,
    pub loaders: Vec<String>,
    pub file_name: String,
    pub download_url: String,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InstalledModFile {
    pub file_name: String,
    pub enabled: boolean_alias::BoolAlias,
    pub size_bytes: u64,
    pub display_name: Option<String>,
    pub author: Option<String>,
    pub version: Option<String>,
    pub icon_data_url: Option<String>,
    pub project_key: Option<String>,
}

mod boolean_alias {
    pub type BoolAlias = bool;
}

/* ---------- MODRINTH MODELS ---------- */
#[derive(Deserialize)]
struct MrSearchResponse {
    hits: Vec<MrHit>,
    total_hits: u64,
}

#[derive(Deserialize)]
struct MrHit {
    project_id: String,
    slug: String,
    title: String,
    description: String,
    author: String,
    downloads: u64,
    icon_url: Option<String>,
    categories: Option<Vec<String>>,
}

#[derive(Deserialize)]
struct MrProject {
    id: String,
    title: String,
    description: String,
    body: String,
    downloads: u64,
    icon_url: Option<String>,
    categories: Option<Vec<String>>,
    gallery: Option<Vec<MrGalleryItem>>,
}

#[derive(Deserialize)]
struct MrGalleryItem {
    url: String,
    title: Option<String>,
    description: Option<String>,
}

#[derive(Deserialize)]
struct MrDependency {
    project_id: Option<String>,
    dependency_type: String,
}

#[derive(Deserialize)]
struct MrVersion {
    id: String,
    name: String,
    version_number: String,
    version_type: Option<String>,
    game_versions: Vec<String>,
    loaders: Vec<String>,
    files: Vec<MrFile>,
    dependencies: Option<Vec<MrDependency>>,
}

#[derive(Deserialize)]
struct MrFile {
    url: String,
    filename: String,
    size: u64,
    primary: Option<bool>,
}

/* ---------- CURSEFORGE MODELS ---------- */
#[derive(Deserialize)]
struct CfSearchResponse {
    data: Vec<CfMod>,
    pagination: Option<CfPagination>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfPagination {
    total_count: u64,
}

#[derive(Deserialize)]
struct CfSingleResponse {
    data: CfMod,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfMod {
    id: u64,
    slug: String,
    name: String,
    summary: String,
    download_count: u64,
    logo: Option<CfLogo>,
    authors: Option<Vec<CfAuthor>>,
    categories: Option<Vec<CfCategory>>,
    screenshots: Option<Vec<CfScreenshot>>,
}

#[derive(Deserialize)]
struct CfLogo {
    #[serde(rename = "thumbnailUrl")]
    thumbnail_url: Option<String>,
}

#[derive(Deserialize)]
struct CfScreenshot {
    url: Option<String>,
    title: Option<String>,
    description: Option<String>,
}

#[derive(Deserialize)]
struct CfAuthor {
    name: String,
}

#[derive(Deserialize)]
struct CfCategory {
    name: String,
}

#[derive(Deserialize)]
struct CfFilesResponse {
    data: Vec<CfFile>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfDependency {
    mod_id: u64,
    relation_type: u32, // 3 = RequiredDependency
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CfFile {
    id: u64,
    display_name: String,
    file_name: String,
    file_length: u64,
    release_type: Option<u32>,
    download_url: Option<String>,
    game_versions: Vec<String>,
    dependencies: Option<Vec<CfDependency>>,
}

#[derive(Deserialize)]
struct CfDescriptionResponse {
    data: String,
}

fn cf_loader_type(loader: &str) -> Option<u32> {
    match loader.to_lowercase().as_str() {
        "forge" => Some(1),
        "fabric" => Some(4),
        "quilt" => Some(5),
        "neoforge" => Some(6),
        _ => None,
    }
}

fn cf_class_id(project_type: &str) -> u32 {
    match project_type {
        "resourcepack" => 12,
        "shader" => 6552,
        "modpack" => 4471,
        _ => 6,
    }
}

fn target_folder_name(project_type: Option<&str>) -> &'static str {
    match project_type {
        Some("resourcepack") | Some("resourcepacks") => "resourcepacks",
        Some("shader") | Some("shaderpacks") => "shaderpacks",
        _ => "mods",
    }
}

async fn search_modrinth_internal(
    client: &reqwest::Client,
    query: &str,
    mc_version: &str,
    loader: &str,
    project_type: &str,
    offset: u32,
    limit: u32,
) -> Result<(Vec<ModItem>, u64), String> {
    let mr_type = match project_type {
        "resourcepack" => "resourcepack",
        "shader" => "shader",
        "modpack" => "modpack",
        _ => "mod",
    };
    let mut facets: Vec<Vec<String>> = vec![vec![format!("project_type:{mr_type}")]];
    if !mc_version.is_empty() && mc_version != "all" {
        facets.push(vec![format!("versions:{mc_version}")]);
    }
    if project_type == "mod" && !loader.is_empty() && loader != "vanilla" && loader != "all" {
        facets.push(vec![format!("categories:{}", loader.to_lowercase())]);
    }
    let facets_json = serde_json::to_string(&facets).unwrap_or_else(|_| "[]".to_string());

    let url = format!(
        "https://api.modrinth.com/v2/search?query={}&facets={}&offset={}&limit={}",
        urlencoding::encode(query),
        urlencoding::encode(&facets_json),
        offset,
        limit
    );

    let res = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Modrinth API error: {e}"))?;

    if !res.status().is_success() {
        return Err(format!("Modrinth returned status {}", res.status()));
    }

    let data: MrSearchResponse = res.json().await.map_err(|e| e.to_string())?;
    let items = data
        .hits
        .into_iter()
        .map(|h| ModItem {
            id: h.project_id,
            source: "modrinth".to_string(),
            slug: h.slug,
            title: h.title,
            description: h.description,
            author: h.author,
            downloads: h.downloads,
            icon_url: h.icon_url,
            categories: h.categories.unwrap_or_default(),
        })
        .collect();

    Ok((items, data.total_hits))
}

async fn search_curseforge_internal(
    client: &reqwest::Client,
    query: &str,
    mc_version: &str,
    loader: &str,
    project_type: &str,
    index: u32,
    page_size: u32,
) -> Result<(Vec<ModItem>, u64), String> {
    let class_id = cf_class_id(project_type);
    let mut url = format!(
        "https://api.curseforge.com/v1/mods/search?gameId=432&classId={}&sortField=2&sortOrder=desc&index={}&pageSize={}&searchFilter={}",
        class_id,
        index,
        page_size,
        urlencoding::encode(query)
    );
    if !mc_version.is_empty() && mc_version != "all" {
        url.push_str(&format!("&gameVersion={}", urlencoding::encode(mc_version)));
    }
    if project_type == "mod" {
        if let Some(lt) = cf_loader_type(loader) {
            url.push_str(&format!("&modLoaderType={lt}"));
        }
    }

    let res = client
        .get(&url)
        .header("x-api-key", EMBEDDED_CURSEFORGE_KEY)
        .send()
        .await
        .map_err(|e| format!("CurseForge API error: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("CurseForge API returned status {status}: {body}"));
    }

    let data: CfSearchResponse = res.json().await.map_err(|e| e.to_string())?;
    let total = data.pagination.map(|p| p.total_count).unwrap_or(0);
    let items = data
        .data
        .into_iter()
        .map(|m| ModItem {
            id: m.id.to_string(),
            source: "curseforge".to_string(),
            slug: m.slug,
            title: m.name,
            description: m.summary,
            author: m
                .authors
                .and_then(|a| a.first().map(|x| x.name.clone()))
                .unwrap_or_else(|| "CurseForge".to_string()),
            downloads: m.download_count,
            icon_url: m.logo.and_then(|l| l.thumbnail_url),
            categories: m
                .categories
                .unwrap_or_default()
                .into_iter()
                .map(|c| c.name)
                .collect(),
        })
        .collect();

    Ok((items, total))
}

fn http_client() -> &'static reqwest::Client {
    static CLIENT: std::sync::OnceLock<reqwest::Client> = std::sync::OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("KarpiLauncher/1.0")
            .build()
            .unwrap_or_else(|_| reqwest::Client::new())
    })
}

#[tauri::command]
pub async fn search_mods(
    source: String, // "modrinth" | "curseforge" | "combined"
    query: String,
    mc_version: String,
    loader: String,
    project_type: Option<String>,
    page: u32,
    page_size: u32,
) -> Result<ModSearchPage, String> {
    let client = http_client();

    let ptype = project_type.unwrap_or_else(|| "mod".to_string());
    let size = page_size.clamp(10, 50);
    let offset = page * size;

    match source.as_str() {
        "modrinth" => {
            let (items, total_hits) = search_modrinth_internal(
                &client,
                &query,
                &mc_version,
                &loader,
                &ptype,
                offset,
                size,
            )
            .await?;
            Ok(ModSearchPage {
                items,
                total_hits,
                page,
                page_size: size,
            })
        }
        "curseforge" => {
            let (items, total_hits) = search_curseforge_internal(
                &client,
                &query,
                &mc_version,
                &loader,
                &ptype,
                offset,
                size,
            )
            .await?;
            Ok(ModSearchPage {
                items,
                total_hits,
                page,
                page_size: size,
            })
        }
        "combined" => {
            use std::collections::{HashMap, HashSet};
            use std::sync::{Mutex, OnceLock};

            #[derive(Default)]
            struct CombinedCacheEntry {
                mr_offset: u32,
                cf_offset: u32,
                mr_total: u64,
                cf_total: u64,
                mr_done: bool,
                cf_done: bool,
                seen_titles: HashSet<String>,
                seen_slugs: HashSet<String>,
                merged: Vec<ModItem>,
            }

            static COMBINED_CACHE: OnceLock<Mutex<HashMap<String, CombinedCacheEntry>>> =
                OnceLock::new();

            fn clean_title_key(raw: &str) -> String {
                let mut stripped = String::with_capacity(raw.len());
                let mut depth_paren = 0u32;
                let mut depth_brack = 0u32;
                for ch in raw.chars() {
                    match ch {
                        '(' => depth_paren += 1,
                        ')' => depth_paren = depth_paren.saturating_sub(1),
                        '[' => depth_brack += 1,
                        ']' => depth_brack = depth_brack.saturating_sub(1),
                        _ if depth_paren == 0 && depth_brack == 0 => stripped.push(ch),
                        _ => {}
                    }
                }
                stripped
                    .to_lowercase()
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric())
                    .collect()
            }

            fn clean_slug_key(raw: &str) -> String {
                raw.to_lowercase()
                    .chars()
                    .filter(|c| c.is_ascii_alphanumeric())
                    .collect()
            }

            let cache = COMBINED_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
            let cache_key = format!("{}|{}|{}|{}", query.trim().to_lowercase(), mc_version, loader, ptype);

            let needed_len = ((page + 1) * size) as usize;
            let mut entry = {
                let mut guard = cache.lock().map_err(|_| "Cache lock error".to_string())?;
                if guard.len() > 24 {
                    guard.clear();
                }
                guard.remove(&cache_key).unwrap_or_default()
            };

            let mut safety = 0u8;
            while entry.merged.len() < needed_len && (!entry.mr_done || !entry.cf_done) && safety < 5 {
                safety += 1;
                let batch = size.max(24).min(40);

                let (mr_res, cf_res) = tokio::join!(
                    async {
                        if entry.mr_done {
                            Ok((Vec::new(), entry.mr_total))
                        } else {
                            search_modrinth_internal(
                                &client,
                                &query,
                                &mc_version,
                                &loader,
                                &ptype,
                                entry.mr_offset,
                                batch,
                            )
                            .await
                        }
                    },
                    async {
                        if entry.cf_done {
                            Ok((Vec::new(), entry.cf_total))
                        } else {
                            search_curseforge_internal(
                                &client,
                                &query,
                                &mc_version,
                                &loader,
                                &ptype,
                                entry.cf_offset,
                                batch,
                            )
                            .await
                        }
                    }
                );

                let (mr, mr_total) = mr_res.unwrap_or((Vec::new(), entry.mr_total));
                let (cf, cf_total) = cf_res.unwrap_or((Vec::new(), entry.cf_total));

                if !entry.mr_done {
                    entry.mr_total = mr_total;
                    entry.mr_offset += mr.len() as u32;
                    if (mr.len() as u32) < batch {
                        entry.mr_done = true;
                    }
                }
                if !entry.cf_done {
                    entry.cf_total = cf_total;
                    entry.cf_offset += cf.len() as u32;
                    if (cf.len() as u32) < batch {
                        entry.cf_done = true;
                    }
                }

                // Filter Modrinth against already-emitted items (Modrinth checked first!)
                let mut mr_unique = Vec::new();
                for m in mr {
                    let tk = clean_title_key(&m.title);
                    let sk = clean_slug_key(&m.slug);
                    if (!tk.is_empty() && entry.seen_titles.contains(&tk))
                        || (!sk.is_empty() && entry.seen_slugs.contains(&sk))
                    {
                        continue;
                    }
                    if !tk.is_empty() {
                        entry.seen_titles.insert(tk);
                    }
                    if !sk.is_empty() {
                        entry.seen_slugs.insert(sk);
                    }
                    mr_unique.push(m);
                }

                // Filter CurseForge against all seen items (including Modrinth batch above & previous pages)
                let mut cf_unique = Vec::new();
                for c in cf {
                    let tk = clean_title_key(&c.title);
                    let sk = clean_slug_key(&c.slug);
                    if (!tk.is_empty() && entry.seen_titles.contains(&tk))
                        || (!sk.is_empty() && entry.seen_slugs.contains(&sk))
                    {
                        continue;
                    }
                    if !tk.is_empty() {
                        entry.seen_titles.insert(tk);
                    }
                    if !sk.is_empty() {
                        entry.seen_slugs.insert(sk);
                    }
                    cf_unique.push(c);
                }

                // Interleave Modrinth and unique CurseForge items
                let mut mi = 0usize;
                let mut ci = 0usize;
                while mi < mr_unique.len() || ci < cf_unique.len() {
                    if mi < mr_unique.len() {
                        entry.merged.push(mr_unique[mi].clone());
                        mi += 1;
                    }
                    if ci < cf_unique.len() {
                        entry.merged.push(cf_unique[ci].clone());
                        ci += 1;
                    }
                }
            }

            let start = (page * size) as usize;
            let end = ((page + 1) * size) as usize;
            let page_items = if start < entry.merged.len() {
                entry.merged[start..end.min(entry.merged.len())].to_vec()
            } else {
                Vec::new()
            };
            let total_hits = entry.mr_total.max(entry.cf_total).max(entry.merged.len() as u64);

            if let Ok(mut guard) = cache.lock() {
                guard.insert(cache_key, entry);
            }

            Ok(ModSearchPage {
                items: page_items,
                total_hits,
                page,
                page_size: size,
            })
        }
        _ => Ok(ModSearchPage {
            items: Vec::new(),
            total_hits: 0,
            page,
            page_size: size,
        }),
    }
}

#[tauri::command]
pub async fn get_mod_details(
    source: String,
    id: String,
) -> Result<ModDetail, String> {
    use std::collections::HashMap;
    use std::sync::{Mutex, OnceLock};

    static DETAIL_CACHE: OnceLock<Mutex<HashMap<String, ModDetail>>> = OnceLock::new();
    let cache = DETAIL_CACHE.get_or_init(|| Mutex::new(HashMap::new()));
    let cache_key = format!("{source}:{id}");

    if let Ok(guard) = cache.lock() {
        if let Some(cached) = guard.get(&cache_key) {
            return Ok(cached.clone());
        }
    }

    let client = http_client();

    let detail = if source == "modrinth" {
        let proj_url = format!("https://api.modrinth.com/v2/project/{id}");
        let ver_url = format!("https://api.modrinth.com/v2/project/{id}/version");

        let (proj_res, ver_res) = tokio::join!(
            client.get(&proj_url).send(),
            client.get(&ver_url).send()
        );

        let proj: MrProject = proj_res
            .map_err(|e| e.to_string())?
            .json()
            .await
            .map_err(|e| e.to_string())?;

        let versions_raw: Vec<MrVersion> = match ver_res {
            Ok(r) => r.json().await.unwrap_or_default(),
            Err(_) => Vec::new(),
        };

        let versions = versions_raw
            .into_iter()
            .filter_map(|v| {
                let f = v
                    .files
                    .iter()
                    .find(|x| x.primary.unwrap_or(false))
                    .or_else(|| v.files.first())?;
                Some(ModFileVersion {
                    id: v.id,
                    name: v.name,
                    version_number: v.version_number,
                    version_type: v
                        .version_type
                        .unwrap_or_else(|| "release".to_string())
                        .to_lowercase(),
                    game_versions: v.game_versions,
                    loaders: v.loaders,
                    file_name: f.filename.clone(),
                    download_url: f.url.clone(),
                    size_bytes: f.size,
                })
            })
            .collect();

        let gallery = proj
            .gallery
            .unwrap_or_default()
            .into_iter()
            .map(|g| ModGalleryImage {
                url: g.url,
                title: g.title,
                description: g.description,
            })
            .collect();

        ModDetail {
            id: proj.id,
            source: "modrinth".to_string(),
            title: proj.title,
            description: proj.description,
            body: proj.body,
            author: "Modrinth".to_string(),
            downloads: proj.downloads,
            icon_url: proj.icon_url,
            categories: proj.categories.unwrap_or_default(),
            gallery,
            versions,
        }
    } else {
        let mod_url = format!("https://api.curseforge.com/v1/mods/{id}");
        let desc_url = format!("https://api.curseforge.com/v1/mods/{id}/description");
        let files_url_0 = format!("https://api.curseforge.com/v1/mods/{id}/files?pageSize=50&index=0");

        let (mod_http, desc_http, files_http_0) = tokio::join!(
            client.get(&mod_url).header("x-api-key", EMBEDDED_CURSEFORGE_KEY).send(),
            client.get(&desc_url).header("x-api-key", EMBEDDED_CURSEFORGE_KEY).send(),
            client.get(&files_url_0).header("x-api-key", EMBEDDED_CURSEFORGE_KEY).send(),
        );

        let mod_res: CfSingleResponse = mod_http
            .map_err(|e| e.to_string())?
            .json()
            .await
            .map_err(|e| e.to_string())?;

        let body_html = match desc_http {
            Ok(r) => r
                .json::<CfDescriptionResponse>()
                .await
                .map(|d| d.data)
                .unwrap_or_default(),
            Err(_) => String::new(),
        };

        let mut cf_files: Vec<CfFile> = match files_http_0 {
            Ok(r) if r.status().is_success() => r
                .json::<CfFilesResponse>()
                .await
                .map(|p| p.data)
                .unwrap_or_default(),
            _ => Vec::new(),
        };

        if cf_files.len() >= 50 {
            let u50 = format!("https://api.curseforge.com/v1/mods/{id}/files?pageSize=50&index=50");
            let u100 = format!("https://api.curseforge.com/v1/mods/{id}/files?pageSize=50&index=100");
            let u150 = format!("https://api.curseforge.com/v1/mods/{id}/files?pageSize=50&index=150");
            let (r50, r100, r150) = tokio::join!(
                client.get(&u50).header("x-api-key", EMBEDDED_CURSEFORGE_KEY).send(),
                client.get(&u100).header("x-api-key", EMBEDDED_CURSEFORGE_KEY).send(),
                client.get(&u150).header("x-api-key", EMBEDDED_CURSEFORGE_KEY).send(),
            );
            for r in [r50, r100, r150] {
                if let Ok(resp) = r {
                    if resp.status().is_success() {
                        if let Ok(p) = resp.json::<CfFilesResponse>().await {
                            cf_files.extend(p.data);
                        }
                    }
                }
            }
        }

        let known_loaders = ["forge", "fabric", "neoforge", "quilt"];
        let versions = cf_files
            .into_iter()
            .filter_map(|f| {
                let url = f.download_url?;
                let mut mc_vers = Vec::new();
                let mut loaders_list = Vec::new();
                for gv in f.game_versions {
                    if known_loaders.contains(&gv.to_lowercase().as_str()) {
                        loaders_list.push(gv.to_lowercase());
                    } else if gv.chars().next().map(|c| c.is_ascii_digit()).unwrap_or(false) {
                        mc_vers.push(gv);
                    }
                }
                let vtype = match f.release_type.unwrap_or(1) {
                    2 => "beta".to_string(),
                    3 => "alpha".to_string(),
                    _ => "release".to_string(),
                };
                Some(ModFileVersion {
                    id: f.id.to_string(),
                    name: f.display_name,
                    version_number: f.file_name.clone(),
                    version_type: vtype,
                    game_versions: mc_vers,
                    loaders: loaders_list,
                    file_name: f.file_name,
                    download_url: url,
                    size_bytes: f.file_length,
                })
            })
            .collect();

        let m = mod_res.data;
        let gallery = m
            .screenshots
            .unwrap_or_default()
            .into_iter()
            .filter_map(|s| {
                Some(ModGalleryImage {
                    url: s.url?,
                    title: s.title,
                    description: s.description,
                })
            })
            .collect();

        ModDetail {
            id: m.id.to_string(),
            source: "curseforge".to_string(),
            title: m.name,
            description: m.summary.clone(),
            body: if body_html.is_empty() { m.summary } else { body_html },
            author: m
                .authors
                .and_then(|a| a.first().map(|x| x.name.clone()))
                .unwrap_or_else(|| "CurseForge".to_string()),
            downloads: m.download_count,
            icon_url: m.logo.and_then(|l| l.thumbnail_url),
            categories: m
                .categories
                .unwrap_or_default()
                .into_iter()
                .map(|c| c.name)
                .collect(),
            gallery,
            versions,
        }
    };

    if let Ok(mut guard) = cache.lock() {
        if guard.len() > 40 {
            guard.clear();
        }
        guard.insert(cache_key, detail.clone());
    }

    Ok(detail)
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct CachedContentMeta {
    pub title: Option<String>,
    pub author: Option<String>,
    pub icon_url: Option<String>,
    #[serde(default)]
    pub project_key: Option<String>,
}

fn load_content_meta_map(inst_dir: &Path) -> std::collections::HashMap<String, CachedContentMeta> {
    let path = inst_dir.join("karpi_mods_meta.json");
    if let Ok(raw) = fs::read_to_string(&path) {
        if let Ok(map) = serde_json::from_str(&raw) {
            return map;
        }
    }
    std::collections::HashMap::new()
}

fn save_content_meta_entry(
    inst_dir: &Path,
    file_name: &str,
    title: Option<String>,
    author: Option<String>,
    icon_url: Option<String>,
    project_key: Option<String>,
) {
    if title.is_none() && author.is_none() && icon_url.is_none() && project_key.is_none() {
        return;
    }
    let mut map = load_content_meta_map(inst_dir);
    map.insert(
        file_name.to_string(),
        CachedContentMeta {
            title,
            author,
            icon_url,
            project_key,
        },
    );
    if let Ok(json) = serde_json::to_string_pretty(&map) {
        let _ = fs::write(inst_dir.join("karpi_mods_meta.json"), json);
    }
}

fn remove_old_mod_versions(
    inst_dir: &Path,
    dest_dir: &Path,
    new_file_name: &str,
    project_key: Option<&str>,
    replace_file_name: Option<&str>,
) {
    let mut to_remove: Vec<String> = Vec::new();
    if let Some(old_fn) = replace_file_name {
        let clean = old_fn.trim().trim_end_matches(".disabled");
        if !clean.is_empty() && clean != new_file_name {
            to_remove.push(clean.to_string());
        }
    }

    let mut map = load_content_meta_map(inst_dir);
    if let Some(pk) = project_key {
        if !pk.trim().is_empty() {
            for (fname, meta) in &map {
                if fname != new_file_name && meta.project_key.as_deref() == Some(pk) {
                    if !to_remove.contains(fname) {
                        to_remove.push(fname.clone());
                    }
                }
            }
        }
    }

    let mut changed = false;
    for old in to_remove {
        let p1 = dest_dir.join(&old);
        let p2 = dest_dir.join(format!("{old}.disabled"));
        if p1.exists() {
            let _ = fs::remove_file(&p1);
        }
        if p2.exists() {
            let _ = fs::remove_file(&p2);
        }
        if map.remove(&old).is_some() {
            changed = true;
        }
    }
    if changed {
        if let Ok(json) = serde_json::to_string_pretty(&map) {
            let _ = fs::write(inst_dir.join("karpi_mods_meta.json"), json);
        }
    }
}

#[tauri::command]
pub async fn install_mod_file(
    app: AppHandle,
    instance_id: String,
    download_url: String,
    file_name: String,
    project_type: Option<String>,
    title: Option<String>,
    author: Option<String>,
    icon_url: Option<String>,
    project_key: Option<String>,
    replace_file_name: Option<String>,
) -> Result<String, String> {
    let inst_dir = instance_dir(&app, &instance_id);
    let folder = target_folder_name(project_type.as_deref());
    let dest_dir = inst_dir.join(folder);
    fs::create_dir_all(&dest_dir).map_err(|e| e.to_string())?;

    remove_old_mod_versions(
        &inst_dir,
        &dest_dir,
        &file_name,
        project_key.as_deref(),
        replace_file_name.as_deref(),
    );

    save_content_meta_entry(&inst_dir, &file_name, title, author, icon_url, project_key);

    let target = dest_dir.join(&file_name);
    if target.exists() {
        return Ok(file_name);
    }

    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let bytes = client
        .get(&download_url)
        .send()
        .await
        .map_err(|e| format!("Failed to download file: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Failed to read file bytes: {e}"))?;

    fs::write(&target, &bytes).map_err(|e| format!("Failed to save file: {e}"))?;
    Ok(file_name)
}

async fn install_with_deps_recursive(
    app: &AppHandle,
    client: &reqwest::Client,
    instance_id: &str,
    source: &str,
    mod_id: &str,
    mc_version: &str,
    loader: &str,
    project_type: &Option<String>,
    visited: &mut std::collections::HashSet<String>,
    depth: u8,
) -> Result<String, String> {
    let visit_key = format!("{source}:{mod_id}");
    if !visited.insert(visit_key) {
        return Ok(String::new());
    }

    let ptype = project_type.clone().unwrap_or_else(|| "mod".to_string());
    let is_mod = ptype == "mod";

    let (download_url, file_name, required_deps): (String, String, Vec<String>) =
        if source == "modrinth" {
            let mut ver_url = format!("https://api.modrinth.com/v2/project/{mod_id}/version");
            let mut params = Vec::new();
            if !mc_version.is_empty() && mc_version != "all" {
                let gv = serde_json::to_string(&vec![&mc_version]).unwrap_or_default();
                params.push(format!("game_versions={}", urlencoding::encode(&gv)));
            }
            if is_mod && !loader.is_empty() && loader != "vanilla" && loader != "all" {
                let ld = serde_json::to_string(&vec![loader.to_lowercase()]).unwrap_or_default();
                params.push(format!("loaders={}", urlencoding::encode(&ld)));
            }
            if !params.is_empty() {
                ver_url.push('?');
                ver_url.push_str(&params.join("&"));
            }

            let versions: Vec<MrVersion> = client
                .get(&ver_url)
                .send()
                .await
                .map_err(|e| e.to_string())?
                .json()
                .await
                .map_err(|e| e.to_string())?;

            let matched = versions.into_iter().find(|v| {
                let ok_mc = mc_version == "all" || v.game_versions.contains(&mc_version.to_string());
                let ok_ld = !is_mod
                    || loader == "vanilla"
                    || loader == "all"
                    || v.loaders.iter().any(|l| l.eq_ignore_ascii_case(loader));
                ok_mc && ok_ld
            });

            let ver = matched.ok_or_else(|| {
                format!("No compatible version found for {mc_version} ({loader})")
            })?;
            let deps = ver
                .dependencies
                .unwrap_or_default()
                .into_iter()
                .filter(|d| d.dependency_type == "required")
                .filter_map(|d| d.project_id)
                .collect();
            let file = ver
                .files
                .iter()
                .find(|x| x.primary.unwrap_or(false))
                .or_else(|| ver.files.first())
                .ok_or_else(|| "No file attached to version".to_string())?;
            (file.url.clone(), file.filename.clone(), deps)
        } else {
            let mut files_url =
                format!("https://api.curseforge.com/v1/mods/{mod_id}/files?pageSize=20");
            if !mc_version.is_empty() && mc_version != "all" {
                files_url.push_str(&format!("&gameVersion={}", urlencoding::encode(mc_version)));
            }
            if is_mod {
                if let Some(lt) = cf_loader_type(loader) {
                    files_url.push_str(&format!("&modLoaderType={lt}"));
                }
            }

            let files_res: CfFilesResponse = client
                .get(&files_url)
                .header("x-api-key", EMBEDDED_CURSEFORGE_KEY)
                .send()
                .await
                .map_err(|e| e.to_string())?
                .json()
                .await
                .map_err(|e| e.to_string())?;

            let file = files_res
                .data
                .into_iter()
                .find(|f| {
                    let has_url = f.download_url.is_some();
                    let ok_mc =
                        mc_version == "all" || f.game_versions.contains(&mc_version.to_string());
                    let ok_ld = !is_mod
                        || loader == "vanilla"
                        || loader == "all"
                        || f.game_versions
                            .iter()
                            .any(|g| g.eq_ignore_ascii_case(loader));
                    has_url && ok_mc && ok_ld
                })
                .ok_or_else(|| {
                    format!("No compatible version found for {mc_version} ({loader})")
                })?;

            let deps = file
                .dependencies
                .unwrap_or_default()
                .into_iter()
                .filter(|d| d.relation_type == 3)
                .map(|d| d.mod_id.to_string())
                .collect();

            (
                file.download_url.unwrap_or_default(),
                file.file_name,
                deps,
            )
        };

    let installed_name = install_mod_file(
        app.clone(),
        instance_id.to_string(),
        download_url,
        file_name,
        project_type.clone(),
        None,
        None,
        None,
        None,
        None,
    )
    .await?;

    if is_mod && depth < 2 {
        for dep_id in required_deps {
            let _ = Box::pin(install_with_deps_recursive(
                app,
                client,
                instance_id,
                source,
                &dep_id,
                mc_version,
                loader,
                project_type,
                visited,
                depth + 1,
            ))
            .await;
        }
    }

    Ok(installed_name)
}

#[tauri::command]
pub async fn quick_install_mod(
    app: AppHandle,
    instance_id: String,
    source: String,
    mod_id: String,
    mc_version: String,
    loader: String,
    project_type: Option<String>,
    title: Option<String>,
    author: Option<String>,
    icon_url: Option<String>,
) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let mut visited = std::collections::HashSet::new();
    let installed_name = install_with_deps_recursive(
        &app,
        &client,
        &instance_id,
        &source,
        &mod_id,
        &mc_version,
        &loader,
        &project_type,
        &mut visited,
        0,
    )
    .await?;

    if !installed_name.is_empty() {
        let inst_dir = instance_dir(&app, &instance_id);
        let pk = format!("{source}-{mod_id}");
        save_content_meta_entry(&inst_dir, &installed_name, title, author, icon_url, Some(pk));
    }

    Ok(installed_name)
}

#[tauri::command]
pub fn list_instance_content(
    app: AppHandle,
    instance_id: String,
    folder_type: String,
) -> Result<Vec<InstalledModFile>, String> {
    let inst_dir = instance_dir(&app, &instance_id);
    let folder = target_folder_name(Some(&folder_type));
    let dir = inst_dir.join(folder);
    if !dir.exists() {
        return Ok(Vec::new());
    }

    let meta_map = load_content_meta_map(&inst_dir);

    let mut list = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().to_string();
        if entry.path().is_dir() && folder != "mods" {
            // resourcepacks and shaderpacks can also be folders
            let pack_png = entry.path().join("pack.png");
            let icon_data_url = fs::read(&pack_png)
                .ok()
                .filter(|b| b.len() <= 512 * 1024)
                .map(|b| format!("data:image/png;base64,{}", STANDARD.encode(b)));
            list.push(InstalledModFile {
                enabled: true,
                file_name: name,
                size_bytes: 0,
                display_name: None,
                author: None,
                version: None,
                icon_data_url,
                project_key: None,
            });
            continue;
        }
        if name.ends_with(".jar")
            || name.ends_with(".jar.disabled")
            || name.ends_with(".zip")
            || name.ends_with(".zip.disabled")
        {
            let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
            let (mut display_name, mut author, version, mut icon_data_url) =
                if name.ends_with(".jar") || name.ends_with(".jar.disabled") {
                    extract_jar_metadata(&entry.path())
                } else {
                    extract_zip_pack_icon(&entry.path())
                };

            let base_key = name.trim_end_matches(".disabled");
            let mut project_key = None;
            if let Some(cached) = meta_map.get(base_key) {
                if display_name.is_none() {
                    display_name = cached.title.clone();
                }
                if author.is_none() {
                    author = cached.author.clone();
                }
                if icon_data_url.is_none() {
                    icon_data_url = cached.icon_url.clone();
                }
                project_key = cached.project_key.clone();
            }

            list.push(InstalledModFile {
                enabled: !name.ends_with(".disabled"),
                file_name: name,
                size_bytes: size,
                display_name,
                author,
                version,
                icon_data_url,
                project_key,
            });
        }
    }
    list.sort_by(|a, b| a.file_name.cmp(&b.file_name));
    Ok(list)
}

#[tauri::command]
pub fn toggle_instance_content(
    app: AppHandle,
    instance_id: String,
    folder_type: String,
    file_name: String,
) -> Result<(), String> {
    let folder = target_folder_name(Some(&folder_type));
    let dir = instance_dir(&app, &instance_id).join(folder);
    let src = dir.join(&file_name);
    let dst_name = if file_name.ends_with(".disabled") {
        file_name.trim_end_matches(".disabled").to_string()
    } else {
        format!("{file_name}.disabled")
    };
    fs::rename(src, dir.join(dst_name)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_instance_content(
    app: AppHandle,
    instance_id: String,
    folder_type: String,
    file_name: String,
) -> Result<(), String> {
    let folder = target_folder_name(Some(&folder_type));
    let target = instance_dir(&app, &instance_id).join(folder).join(&file_name);
    if target.is_dir() {
        fs::remove_dir_all(target).map_err(|e| e.to_string())?;
    } else if target.exists() {
        fs::remove_file(target).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn open_instance_subfolder(
    app: AppHandle,
    id: String,
    subfolder: String,
) -> Result<(), String> {
    let folder = target_folder_name(Some(&subfolder));
    let dir = instance_dir(&app, &id).join(folder);
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn extract_toml_field(toml_str: &str, key: &str) -> Option<String> {
    for line in toml_str.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with('#') {
            continue;
        }
        if let Some(rest) = trimmed.strip_prefix(key) {
            let rest = rest.trim_start();
            if let Some(val_part) = rest.strip_prefix('=') {
                let raw_val = val_part.trim_start();
                let extracted = if let Some(after_q) = raw_val.strip_prefix('"') {
                    after_q.split('"').next().unwrap_or("")
                } else if let Some(after_sq) = raw_val.strip_prefix('\'') {
                    after_sq.split('\'').next().unwrap_or("")
                } else {
                    raw_val.split('#').next().unwrap_or("").trim()
                };
                let v = extracted.trim();
                if !v.is_empty() && !v.starts_with("${") {
                    return Some(v.to_string());
                }
            }
        }
    }
    None
}

fn mime_for_image(path: &str) -> &'static str {
    let lower = path.to_lowercase();
    if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else {
        "image/png"
    }
}

fn read_icon_from_zip(archive: &mut ZipArchive<File>, icon_path: &str) -> Option<String> {
    let clean = icon_path.trim().trim_start_matches('/').trim_start_matches("./");
    if clean.is_empty() {
        return None;
    }
    let mut entry = archive.by_name(clean).ok()?;
    let mut buf = Vec::new();
    if entry.size() > 512 * 1024 {
        return None;
    }
    entry.read_to_end(&mut buf).ok()?;
    Some(format!("data:{};base64,{}", mime_for_image(clean), STANDARD.encode(buf)))
}

fn find_fallback_icon_in_zip(archive: &mut ZipArchive<File>) -> Option<String> {
    let mut best: Option<(u8, String)> = None;
    for i in 0..archive.len() {
        let Ok(entry) = archive.by_index(i) else {
            continue;
        };
        if entry.is_dir() || entry.size() == 0 || entry.size() > 512 * 1024 {
            continue;
        }
        let name = entry.name().to_string();
        let lower = name.to_lowercase();
        if !(lower.ends_with(".png") || lower.ends_with(".jpg") || lower.ends_with(".jpeg") || lower.ends_with(".webp")) {
            continue;
        }
        let fname = lower.rsplit('/').next().unwrap_or(&lower);
        let depth = lower.matches('/').count();

        let score = if lower == "icon.png" || lower == "logo.png" || lower == "pack.png" {
            100
        } else if lower == "meta-inf/icon.png" || lower == "meta-inf/logo.png" {
            95
        } else if depth == 2 && lower.starts_with("assets/") && (fname == "icon.png" || fname == "logo.png") {
            90
        } else if depth == 0 && (fname.contains("icon") || fname.contains("logo")) {
            85
        } else if depth <= 2 && (fname.contains("icon") || fname.contains("logo")) {
            75
        } else if depth == 0 && lower.ends_with(".png") {
            60
        } else {
            0
        };

        if score > 0 {
            if best.as_ref().map(|(s, _)| score > *s).unwrap_or(true) {
                best = Some((score, name));
                if score == 100 {
                    break;
                }
            }
        }
    }
    let (_, path) = best?;
    read_icon_from_zip(archive, &path)
}

fn extract_zip_pack_icon(zip_path: &Path) -> (Option<String>, Option<String>, Option<String>, Option<String>) {
    let Ok(file) = File::open(zip_path) else {
        return (None, None, None, None);
    };
    let Ok(mut archive) = ZipArchive::new(file) else {
        return (None, None, None, None);
    };
    let icon = read_icon_from_zip(&mut archive, "pack.png")
        .or_else(|| find_fallback_icon_in_zip(&mut archive));
    (None, None, None, icon)
}

fn extract_jar_metadata(jar_path: &Path) -> (Option<String>, Option<String>, Option<String>, Option<String>) {
    let Ok(file) = File::open(jar_path) else {
        return (None, None, None, None);
    };
    let Ok(mut archive) = ZipArchive::new(file) else {
        return (None, None, None, None);
    };

    // 1. Try Fabric: fabric.mod.json
    let fabric_raw = archive.by_name("fabric.mod.json").ok().and_then(|mut e| {
        let mut s = String::new();
        e.read_to_string(&mut s).ok()?;
        Some(s)
    });
    if let Some(raw) = fabric_raw {
        if let Ok(json) = serde_json::from_str::<serde_json::Value>(&raw) {
            let name = json.get("name").and_then(|v| v.as_str()).map(|s| s.to_string());
            let ver = json.get("version").and_then(|v| v.as_str()).map(|s| s.to_string());
            let author = json.get("authors").and_then(|v| v.as_array()).and_then(|arr| {
                arr.first().and_then(|a| {
                    a.as_str()
                        .map(|s| s.to_string())
                        .or_else(|| a.get("name").and_then(|n| n.as_str()).map(|s| s.to_string()))
                })
            });
            let icon_path = json.get("icon").and_then(|v| {
                if let Some(s) = v.as_str() {
                    Some(s.to_string())
                } else if let Some(obj) = v.as_object() {
                    obj.iter()
                        .max_by_key(|(k, _)| k.parse::<u32>().unwrap_or(0))
                        .and_then(|(_, val)| val.as_str())
                        .map(|s| s.to_string())
                } else {
                    None
                }
            });
            let icon = icon_path
                .and_then(|p| read_icon_from_zip(&mut archive, &p))
                .or_else(|| find_fallback_icon_in_zip(&mut archive));
            return (name, author, ver, icon);
        }
    }

    // 2. Try Quilt: quilt.mod.json
    let quilt_raw = archive.by_name("quilt.mod.json").ok().and_then(|mut e| {
        let mut s = String::new();
        e.read_to_string(&mut s).ok()?;
        Some(s)
    });
    if let Some(raw) = quilt_raw {
        if let Ok(json) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(ql) = json.get("quilt_loader") {
                let ver = ql.get("version").and_then(|v| v.as_str()).map(|s| s.to_string());
                let meta = ql.get("metadata");
                let name = meta.and_then(|m| m.get("name")).and_then(|v| v.as_str()).map(|s| s.to_string());
                let author = meta
                    .and_then(|m| m.get("contributors"))
                    .and_then(|c| c.as_object())
                    .and_then(|o| o.keys().next().cloned());
                let icon_path = meta.and_then(|m| m.get("icon")).and_then(|v| {
                    v.as_str().map(|s| s.to_string()).or_else(|| {
                        v.as_object().and_then(|o| {
                            o.iter()
                                .max_by_key(|(k, _)| k.parse::<u32>().unwrap_or(0))
                                .and_then(|(_, val)| val.as_str())
                                .map(|s| s.to_string())
                        })
                    })
                });
                let icon = icon_path
                    .and_then(|p| read_icon_from_zip(&mut archive, &p))
                    .or_else(|| find_fallback_icon_in_zip(&mut archive));
                return (name, author, ver, icon);
            }
        }
    }

    // 3. Try NeoForge / Forge: neoforge.mods.toml or mods.toml
    let toml_raw = ["META-INF/neoforge.mods.toml", "META-INF/mods.toml"]
        .iter()
        .find_map(|p| {
            archive.by_name(p).ok().and_then(|mut e| {
                let mut s = String::new();
                e.read_to_string(&mut s).ok()?;
                Some(s)
            })
        });
    if let Some(raw) = toml_raw {
        let name = extract_toml_field(&raw, "displayName");
        let author = extract_toml_field(&raw, "authors");
        let mut ver = extract_toml_field(&raw, "version");
        if ver.is_none() {
            if let Ok(mut mf) = archive.by_name("META-INF/MANIFEST.MF") {
                let mut mstr = String::new();
                if mf.read_to_string(&mut mstr).is_ok() {
                    for line in mstr.lines() {
                        if let Some(v) = line.strip_prefix("Implementation-Version:") {
                            ver = Some(v.trim().to_string());
                            break;
                        }
                    }
                }
            }
        }
        let logo_path = extract_toml_field(&raw, "logoFile");
        let icon = logo_path
            .and_then(|p| read_icon_from_zip(&mut archive, &p))
            .or_else(|| find_fallback_icon_in_zip(&mut archive));
        return (name, author, ver, icon);
    }

    let fallback_icon = find_fallback_icon_in_zip(&mut archive);
    (None, None, None, fallback_icon)
}

#[tauri::command]
pub fn list_instance_mods(
    app: AppHandle,
    instance_id: String,
) -> Result<Vec<InstalledModFile>, String> {
    list_instance_content(app, instance_id, "mods".to_string())
}

#[tauri::command]
pub fn toggle_instance_mod(
    app: AppHandle,
    instance_id: String,
    file_name: String,
) -> Result<(), String> {
    let mods_dir = instance_dir(&app, &instance_id).join("mods");
    let src = mods_dir.join(&file_name);
    let dst_name = if file_name.ends_with(".disabled") {
        file_name.trim_end_matches(".disabled").to_string()
    } else {
        format!("{file_name}.disabled")
    };
    fs::rename(src, mods_dir.join(dst_name)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_instance_mod(
    app: AppHandle,
    instance_id: String,
    file_name: String,
) -> Result<(), String> {
    let target = instance_dir(&app, &instance_id).join("mods").join(&file_name);
    if target.exists() {
        fs::remove_file(target).map_err(|e| e.to_string())?;
    }
    Ok(())
}
