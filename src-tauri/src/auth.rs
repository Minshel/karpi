use base64::{engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD}, Engine as _};
use rand::RngCore;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::AppHandle;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

use crate::config::{load_config, save_config, MinecraftAccount, MinecraftCape};

const AZURE_CLIENT_ID: &str = "acc1f1bc-363b-447d-bb98-c4eacd547dd6";
const REDIRECT_URI: &str = "http://localhost:25585";

#[derive(Deserialize)]
struct MsTokenResponse {
    access_token: String,
    refresh_token: Option<String>,
}

#[derive(Deserialize)]
struct XblResponse {
    #[serde(rename = "Token")]
    token: String,
    #[serde(rename = "DisplayClaims")]
    display_claims: XblClaims,
}

#[derive(Deserialize)]
struct XblClaims {
    xui: Vec<XblXui>,
}

#[derive(Deserialize)]
struct XblXui {
    uhs: String,
}

#[derive(Deserialize)]
struct McLoginResponse {
    access_token: String,
    expires_in: Option<u64>,
}

#[derive(Deserialize)]
struct McProfileResponse {
    id: String,
    name: String,
    skins: Option<Vec<McSkin>>,
    capes: Option<Vec<McCape>>,
}

#[derive(Deserialize)]
struct McSkin {
    url: String,
    state: Option<String>,
    variant: Option<String>,
}

#[derive(Deserialize)]
struct McCape {
    id: String,
    state: Option<String>,
    url: String,
    alias: Option<String>,
}

#[derive(Deserialize)]
struct ElyAuthResponse {
    #[serde(rename = "accessToken")]
    access_token: String,
    #[serde(rename = "clientToken")]
    client_token: Option<String>,
    #[serde(rename = "selectedProfile")]
    selected_profile: ElyProfile,
}

#[derive(Deserialize)]
struct ElyProfile {
    id: String,
    name: String,
}

#[derive(Deserialize)]
struct ElyErrorResponse {
    #[serde(rename = "errorMessage")]
    error_message: Option<String>,
    error: Option<String>,
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}

fn generate_pkce() -> (String, String) {
    let mut bytes = [0u8; 48];
    rand::thread_rng().fill_bytes(&mut bytes);
    let verifier = URL_SAFE_NO_PAD.encode(bytes);
    let hash = Sha256::digest(verifier.as_bytes());
    let challenge = URL_SAFE_NO_PAD.encode(hash);
    (verifier, challenge)
}

fn open_browser(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    Ok(())
}

async fn exchange_ms_to_minecraft(
    client: &reqwest::Client,
    ms_access_token: &str,
    ms_refresh_token: String,
) -> Result<MinecraftAccount, String> {
    // 1. Xbox Live (XBL)
    let xbl_body = serde_json::json!({
        "Properties": {
            "AuthMethod": "RPS",
            "SiteName": "user.auth.xboxlive.com",
            "RpsTicket": format!("d={}", ms_access_token)
        },
        "RelyingParty": "http://auth.xboxlive.com",
        "TokenType": "JWT"
    });

    let xbl_res = client
        .post("https://user.auth.xboxlive.com/user/authenticate")
        .header("Accept", "application/json")
        .json(&xbl_body)
        .send()
        .await
        .map_err(|e| format!("Xbox Live request error: {e}"))?;

    if !xbl_res.status().is_success() {
        let txt = xbl_res.text().await.unwrap_or_default();
        return Err(format!("Xbox Live rejected sign-in: {txt}"));
    }

    let xbl: XblResponse = xbl_res
        .json()
        .await
        .map_err(|e| format!("Failed to parse Xbox Live response: {e}"))?;
    let uhs = xbl
        .display_claims
        .xui
        .first()
        .map(|x| x.uhs.clone())
        .ok_or_else(|| "Missing userhash (uhs) in Xbox Live response".to_string())?;

    // 2. XSTS
    let xsts_body = serde_json::json!({
        "Properties": {
            "SandboxId": "RETAIL",
            "UserTokens": [xbl.token]
        },
        "RelyingParty": "rp://api.minecraftservices.com/",
        "TokenType": "JWT"
    });

    let xsts_res = client
        .post("https://xsts.auth.xboxlive.com/xsts/authorize")
        .header("Accept", "application/json")
        .json(&xsts_body)
        .send()
        .await
        .map_err(|e| format!("XSTS request error: {e}"))?;

    if !xsts_res.status().is_success() {
        let txt = xsts_res.text().await.unwrap_or_default();
        return Err(format!(
            "XSTS authorization failed (account may lack an Xbox profile or have age restrictions): {txt}"
        ));
    }

    let xsts: XblResponse = xsts_res
        .json()
        .await
        .map_err(|e| format!("Failed to parse XSTS response: {e}"))?;

    // 3. Minecraft Services Login
    let mc_login_body = serde_json::json!({
        "identityToken": format!("XBL3.0 x={};{}", uhs, xsts.token)
    });

    let mc_login_res = client
        .post("https://api.minecraftservices.com/authentication/login_with_xbox")
        .json(&mc_login_body)
        .send()
        .await
        .map_err(|e| format!("Minecraft Services sign-in error: {e}"))?;

    if !mc_login_res.status().is_success() {
        let txt = mc_login_res.text().await.unwrap_or_default();
        return Err(format!("Minecraft Services rejected token: {txt}"));
    }

    let mc_login: McLoginResponse = mc_login_res
        .json()
        .await
        .map_err(|e| format!("Failed to parse Minecraft token: {e}"))?;

    let profile = fetch_mc_profile(client, &mc_login.access_token).await?;
    let (skin_url, skin_variant, capes) = extract_profile_cosmetics(&profile);

    Ok(MinecraftAccount {
        username: profile.name,
        uuid: profile.id,
        access_token: mc_login.access_token,
        refresh_token: ms_refresh_token,
        skin_url,
        skin_variant,
        capes,
        account_type: "microsoft".to_string(),
        expires_at: now_secs() + mc_login.expires_in.unwrap_or(86400),
    })
}

async fn fetch_mc_profile(
    client: &reqwest::Client,
    mc_access_token: &str,
) -> Result<McProfileResponse, String> {
    let profile_res = client
        .get("https://api.minecraftservices.com/minecraft/profile")
        .bearer_auth(mc_access_token)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch Minecraft profile: {e}"))?;

    if profile_res.status().as_u16() == 404 {
        return Err("This Microsoft account does not own Minecraft Java Edition".to_string());
    }
    if !profile_res.status().is_success() {
        let txt = profile_res.text().await.unwrap_or_default();
        return Err(format!("Minecraft profile error: {txt}"));
    }

    profile_res
        .json()
        .await
        .map_err(|e| format!("Failed to parse Minecraft profile: {e}"))
}

fn extract_profile_cosmetics(
    profile: &McProfileResponse,
) -> (Option<String>, Option<String>, Vec<MinecraftCape>) {
    let active_skin = profile.skins.as_ref().and_then(|skins| {
        skins
            .iter()
            .find(|s| s.state.as_deref() == Some("ACTIVE"))
            .or_else(|| skins.first())
    });
    let skin_url = active_skin.map(|s| s.url.clone());
    let skin_variant = active_skin
        .and_then(|s| s.variant.clone())
        .map(|v| v.to_lowercase());

    let capes = profile
        .capes
        .as_ref()
        .map(|list| {
            list.iter()
                .map(|c| MinecraftCape {
                    id: c.id.clone(),
                    alias: c.alias.clone().unwrap_or_else(|| "Cape".to_string()),
                    url: c.url.clone(),
                    state: c.state.clone().unwrap_or_else(|| "INACTIVE".to_string()),
                })
                .collect()
        })
        .unwrap_or_default();

    (skin_url, skin_variant, capes)
}

#[tauri::command]
pub async fn login_microsoft(app: AppHandle) -> Result<MinecraftAccount, String> {
    let (verifier, challenge) = generate_pkce();

    let listener = TcpListener::bind("127.0.0.1:25585")
        .await
        .map_err(|e| format!("Port 25585 is already in use (close any previous sign-in window): {e}"))?;

    let auth_url = format!(
        "https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize?client_id={}&response_type=code&redirect_uri={}&scope={}&code_challenge={}&code_challenge_method=S256&prompt=select_account",
        AZURE_CLIENT_ID,
        urlencoding::encode(REDIRECT_URI),
        urlencoding::encode("XboxLive.signin offline_access"),
        challenge
    );

    open_browser(&auth_url)?;

    // Wait for browser callback (up to 3 minutes)
    let code = tokio::time::timeout(std::time::Duration::from_secs(180), async {
        loop {
            let (mut socket, _) = listener
                .accept()
                .await
                .map_err(|e| format!("Socket error: {e}"))?;

            let mut buf = [0u8; 4096];
            let n = socket.read(&mut buf).await.unwrap_or(0);
            let req = String::from_utf8_lossy(&buf[..n]);

            let first_line = req.lines().next().unwrap_or("");
            if let Some(path_part) = first_line.split_whitespace().nth(1) {
                if path_part.contains("code=") {
                    let query = path_part.split('?').nth(1).unwrap_or("");
                    let mut found_code = None;
                    for pair in query.split('&') {
                        let mut kv = pair.splitn(2, '=');
                        if kv.next() == Some("code") {
                            found_code = kv
                                .next()
                                .map(|v| urlencoding::decode(v).unwrap_or_default().to_string());
                        }
                    }

                    let html = "<!doctype html><html><head><meta charset='utf-8'><title>Karpi Auth</title></head><body style='background:#0b0c0f;color:#f3f4f6;font-family:monospace;display:flex;align-items:center;justify-content:center;height:100vh;margin:0'><div style='border:2px solid #22c55e;padding:28px;background:#13161d;text-align:center'><h2 style='color:#22c55e;margin:0 0 8px'>KARPI LAUNCHER</h2><p style='margin:0'>Sign-in successful! You can close this tab.</p></div></body></html>";
                    let response = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        html.len(),
                        html
                    );
                    let _ = socket.write_all(response.as_bytes()).await;
                    let _ = socket.shutdown().await;

                    if let Some(c) = found_code {
                        return Ok(c);
                    }
                } else if path_part.contains("error=") {
                    let html = "<!doctype html><html><head><meta charset='utf-8'></head><body style='background:#0b0c0f;color:#ef4444;font-family:monospace;padding:40px'><h2>Sign-in cancelled</h2></body></html>";
                    let response = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        html.len(),
                        html
                    );
                    let _ = socket.write_all(response.as_bytes()).await;
                    return Err("Microsoft sign-in cancelled".to_string());
                } else {
                    let _ = socket
                        .write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n")
                        .await;
                }
            }
        }
    })
    .await
    .map_err(|_| "Microsoft sign-in timed out (3 min)".to_string())??;

    let client = reqwest::Client::new();
    let token_res = client
        .post("https://login.microsoftonline.com/consumers/oauth2/v2.0/token")
        .form(&[
            ("client_id", AZURE_CLIENT_ID),
            ("code", code.as_str()),
            ("redirect_uri", REDIRECT_URI),
            ("grant_type", "authorization_code"),
            ("code_verifier", verifier.as_str()),
        ])
        .send()
        .await
        .map_err(|e| format!("Microsoft token exchange error: {e}"))?;

    if !token_res.status().is_success() {
        let txt = token_res.text().await.unwrap_or_default();
        return Err(format!("Microsoft OAuth error: {txt}"));
    }

    let ms_token: MsTokenResponse = token_res
        .json()
        .await
        .map_err(|e| format!("Failed to parse Microsoft token: {e}"))?;

    let refresh_tok = ms_token.refresh_token.unwrap_or_default();
    let account = exchange_ms_to_minecraft(&client, &ms_token.access_token, refresh_tok).await?;

    let mut cfg = load_config(&app);
    cfg.account = Some(account.clone());
    save_config(&app, &cfg)?;

    Ok(account)
}

#[tauri::command]
pub async fn refresh_microsoft(app: AppHandle) -> Result<MinecraftAccount, String> {
    let mut cfg = load_config(&app);
    let current = cfg
        .account
        .clone()
        .ok_or_else(|| "No account connected".to_string())?;

    if current.refresh_token.is_empty() {
        return Err("Missing refresh token — please sign in again".to_string());
    }

    let client = reqwest::Client::new();
    let token_res = client
        .post("https://login.microsoftonline.com/consumers/oauth2/v2.0/token")
        .form(&[
            ("client_id", AZURE_CLIENT_ID),
            ("refresh_token", current.refresh_token.as_str()),
            ("grant_type", "refresh_token"),
            ("scope", "XboxLive.signin offline_access"),
        ])
        .send()
        .await
        .map_err(|e| format!("Token refresh error: {e}"))?;

    if !token_res.status().is_success() {
        let txt = token_res.text().await.unwrap_or_default();
        return Err(format!("Failed to refresh session: {txt}"));
    }

    let ms_token: MsTokenResponse = token_res
        .json()
        .await
        .map_err(|e| format!("Failed to parse refreshed token: {e}"))?;

    let refresh_tok = ms_token.refresh_token.unwrap_or(current.refresh_token);
    let account = exchange_ms_to_minecraft(&client, &ms_token.access_token, refresh_tok).await?;

    cfg.account = Some(account.clone());
    save_config(&app, &cfg)?;
    Ok(account)
}

#[tauri::command]
pub fn logout_microsoft(app: AppHandle) -> Result<(), String> {
    let mut cfg = load_config(&app);
    cfg.account = None;
    save_config(&app, &cfg)
}

async fn fetch_elyby_textures(
    client: &reqwest::Client,
    username: &str,
) -> (Option<String>, Option<String>, Vec<MinecraftCape>) {
    let encoded = urlencoding::encode(username);
    let urls = [
        format!("https://skinsystem.ely.by/textures/{encoded}"),
        format!("http://skinsystem.ely.by/textures/{encoded}"),
    ];
    for url in urls {
        if let Ok(res) = client.get(&url).send().await {
            if res.status().is_success() {
                if let Ok(val) = res.json::<serde_json::Value>().await {
                    let skin_url = val
                        .get("SKIN")
                        .and_then(|s| s.get("url"))
                        .and_then(|u| u.as_str())
                        .map(|s| s.to_string());
                    let skin_variant = val
                        .get("SKIN")
                        .and_then(|s| s.get("metadata"))
                        .and_then(|m| m.get("model"))
                        .and_then(|v| v.as_str())
                        .map(|s| if s.eq_ignore_ascii_case("slim") { "slim".to_string() } else { "classic".to_string() });
                    let mut capes = Vec::new();
                    if let Some(cape_url) = val
                        .get("CAPE")
                        .and_then(|c| c.get("url"))
                        .and_then(|u| u.as_str())
                    {
                        capes.push(MinecraftCape {
                            id: "elyby-cape".to_string(),
                            alias: "Ely.by Cape".to_string(),
                            url: cape_url.to_string(),
                            state: "ACTIVE".to_string(),
                        });
                    }
                    return (skin_url, skin_variant, capes);
                }
            }
        }
    }
    (None, None, Vec::new())
}

#[tauri::command]
pub async fn login_elyby(
    app: AppHandle,
    username: String,
    password: String,
) -> Result<MinecraftAccount, String> {
    let user = username.trim();
    if user.is_empty() || password.is_empty() {
        return Err("Enter your Ely.by email/username and password".to_string());
    }

    let mut token_bytes = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut token_bytes);
    let client_token = URL_SAFE_NO_PAD.encode(token_bytes);

    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let res = client
        .post("https://authserver.ely.by/auth/authenticate")
        .json(&serde_json::json!({
            "username": user,
            "password": password,
            "clientToken": client_token,
            "requestUser": false
        }))
        .send()
        .await
        .map_err(|e| format!("Ely.by connection error: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let txt = res.text().await.unwrap_or_default();
        if let Ok(err) = serde_json::from_str::<ElyErrorResponse>(&txt) {
            let msg = err
                .error_message
                .or(err.error)
                .unwrap_or_else(|| format!("HTTP {status}"));
            return Err(format!("Ely.by login failed: {msg}"));
        }
        return Err(format!("Ely.by login failed ({status}): {txt}"));
    }

    let parsed: ElyAuthResponse = res
        .json()
        .await
        .map_err(|e| format!("Failed to parse Ely.by response: {e}"))?;

    let (skin_url, skin_variant, capes) =
        fetch_elyby_textures(&client, &parsed.selected_profile.name).await;

    let account = MinecraftAccount {
        username: parsed.selected_profile.name,
        uuid: parsed.selected_profile.id,
        access_token: parsed.access_token,
        refresh_token: parsed.client_token.unwrap_or(client_token),
        skin_url,
        skin_variant,
        capes,
        account_type: "elyby".to_string(),
        expires_at: now_secs() + 365 * 24 * 3600,
    };

    let mut cfg = load_config(&app);
    cfg.account = Some(account.clone());
    save_config(&app, &cfg)?;

    Ok(account)
}

async fn ensure_fresh_ms_account(app: &AppHandle) -> Result<MinecraftAccount, String> {
    let cfg = load_config(app);
    let acc = cfg
        .account
        .clone()
        .ok_or_else(|| "No account signed in".to_string())?;
    if acc.account_type != "microsoft" {
        return Err("Skin & cape API is only available for Microsoft accounts".to_string());
    }
    if !acc.refresh_token.is_empty() && now_secs() + 180 >= acc.expires_at {
        if let Ok(refreshed) = refresh_microsoft(app.clone()).await {
            return Ok(refreshed);
        }
    }
    Ok(acc)
}

#[tauri::command]
pub async fn refresh_profile_data(app: AppHandle) -> Result<MinecraftAccount, String> {
    let cfg_read = load_config(&app);
    let existing = cfg_read
        .account
        .clone()
        .ok_or_else(|| "No account signed in".to_string())?;

    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let mut acc = if existing.account_type == "elyby" {
        let mut a = existing;
        let (skin_url, skin_variant, capes) = fetch_elyby_textures(&client, &a.username).await;
        a.skin_url = skin_url;
        a.skin_variant = skin_variant;
        a.capes = capes;
        a
    } else {
        let mut a = ensure_fresh_ms_account(&app).await?;
        let profile = fetch_mc_profile(&client, &a.access_token).await?;
        let (skin_url, skin_variant, capes) = extract_profile_cosmetics(&profile);
        a.username = profile.name;
        a.skin_url = skin_url;
        a.skin_variant = skin_variant;
        a.capes = capes;
        a
    };

    if acc.skin_variant.is_none() {
        acc.skin_variant = Some("classic".to_string());
    }

    let mut cfg = load_config(&app);
    cfg.account = Some(acc.clone());
    save_config(&app, &cfg)?;
    Ok(acc)
}

#[tauri::command]
pub async fn set_minecraft_skin_variant(
    app: AppHandle,
    variant: String,
) -> Result<MinecraftAccount, String> {
    let mut acc = ensure_fresh_ms_account(&app).await?;
    let clean_variant = if variant.eq_ignore_ascii_case("slim") {
        "slim"
    } else {
        "classic"
    };

    let client = reqwest::Client::new();
    let skin_url = match acc.skin_url.clone() {
        Some(u) if !u.is_empty() => u,
        _ => {
            let profile = fetch_mc_profile(&client, &acc.access_token).await?;
            let (u, _, _) = extract_profile_cosmetics(&profile);
            u.ok_or_else(|| "No active skin found to change model".to_string())?
        }
    };

    let res = client
        .post("https://api.minecraftservices.com/minecraft/profile/skins")
        .bearer_auth(&acc.access_token)
        .json(&serde_json::json!({
            "variant": clean_variant,
            "url": skin_url
        }))
        .send()
        .await
        .map_err(|e| format!("Failed to change skin model: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let txt = res.text().await.unwrap_or_default();
        return Err(format!("Mojang rejected skin model ({status}): {txt}"));
    }

    let profile = fetch_mc_profile(&client, &acc.access_token).await?;
    let (new_skin_url, new_variant, capes) = extract_profile_cosmetics(&profile);
    acc.skin_url = new_skin_url;
    acc.skin_variant = new_variant.or_else(|| Some(clean_variant.to_string()));
    acc.capes = capes;

    let mut cfg = load_config(&app);
    cfg.account = Some(acc.clone());
    save_config(&app, &cfg)?;
    Ok(acc)
}

#[tauri::command]
pub async fn fetch_texture_data_url(url: String) -> Result<String, String> {
    let trimmed = url.trim();
    if trimmed.is_empty() {
        return Err("Empty texture URL".to_string());
    }
    let client = reqwest::Client::builder()
        .user_agent("KarpiLauncher/1.0")
        .build()
        .map_err(|e| e.to_string())?;
    let res = client
        .get(trimmed)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch texture: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("Texture HTTP {}", res.status()));
    }
    let bytes = res
        .bytes()
        .await
        .map_err(|e| format!("Failed to read texture bytes: {e}"))?;
    Ok(format!("data:image/png;base64,{}", STANDARD.encode(bytes)))
}

#[tauri::command]
pub async fn upload_minecraft_skin(
    app: AppHandle,
    variant: String,
    file_path: String,
) -> Result<MinecraftAccount, String> {
    let mut acc = ensure_fresh_ms_account(&app).await?;
    let bytes = std::fs::read(&file_path)
        .map_err(|e| format!("Failed to read skin file: {e}"))?;
    let clean_variant = if variant.eq_ignore_ascii_case("slim") {
        "slim"
    } else {
        "classic"
    };

    let part = reqwest::multipart::Part::bytes(bytes)
        .file_name("skin.png")
        .mime_str("image/png")
        .map_err(|e| e.to_string())?;
    let form = reqwest::multipart::Form::new()
        .text("variant", clean_variant.to_string())
        .part("file", part);

    let client = reqwest::Client::new();
    let res = client
        .post("https://api.minecraftservices.com/minecraft/profile/skins")
        .bearer_auth(&acc.access_token)
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("Failed to upload skin: {e}"))?;

    if !res.status().is_success() {
        let status = res.status();
        let txt = res.text().await.unwrap_or_default();
        return Err(format!("Mojang rejected skin ({status}): {txt}"));
    }

    let profile = fetch_mc_profile(&client, &acc.access_token).await?;
    let (skin_url, skin_variant, capes) = extract_profile_cosmetics(&profile);
    acc.skin_url = skin_url;
    acc.skin_variant = skin_variant;
    acc.capes = capes;

    let mut cfg = load_config(&app);
    cfg.account = Some(acc.clone());
    save_config(&app, &cfg)?;
    Ok(acc)
}

#[tauri::command]
pub async fn set_minecraft_cape(
    app: AppHandle,
    cape_id: Option<String>,
) -> Result<MinecraftAccount, String> {
    let mut acc = ensure_fresh_ms_account(&app).await?;
    let client = reqwest::Client::new();

    let res = if let Some(id) = cape_id.filter(|s| !s.trim().is_empty()) {
        client
            .put("https://api.minecraftservices.com/minecraft/profile/capes/active")
            .bearer_auth(&acc.access_token)
            .json(&serde_json::json!({ "capeId": id }))
            .send()
            .await
            .map_err(|e| format!("Failed to equip cape: {e}"))?
    } else {
        client
            .delete("https://api.minecraftservices.com/minecraft/profile/capes/active")
            .bearer_auth(&acc.access_token)
            .send()
            .await
            .map_err(|e| format!("Failed to hide cape: {e}"))?
    };

    if !res.status().is_success() {
        let status = res.status();
        let txt = res.text().await.unwrap_or_default();
        return Err(format!("Mojang cape error ({status}): {txt}"));
    }

    let profile = fetch_mc_profile(&client, &acc.access_token).await?;
    let (skin_url, skin_variant, capes) = extract_profile_cosmetics(&profile);
    acc.skin_url = skin_url;
    acc.skin_variant = skin_variant;
    acc.capes = capes;

    let mut cfg = load_config(&app);
    cfg.account = Some(acc.clone());
    save_config(&app, &cfg)?;
    Ok(acc)
}
