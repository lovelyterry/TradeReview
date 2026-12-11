use serde::Serialize;
use std::path::PathBuf;
use tauri::{Emitter, Manager};

const GITHUB_WEB_LATEST_URL: &str =
    "https://github.com/lovelyterry/TradeReview/releases/latest";
const GITHUB_DOWNLOAD_PREFIX: &str = "/lovelyterry/tradereview/releases/download/";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppRuntimeInfo {
    pub version: String,
    pub os: &'static str,
    pub arch: &'static str,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseAssetInfo {
    pub name: String,
    pub size: u64,
    pub download_url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseInfo {
    pub tag_name: String,
    pub name: String,
    pub body: String,
    pub published_at: String,
    pub html_url: String,
    pub assets: Vec<ReleaseAssetInfo>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadProgress {
    pub downloaded: u64,
    pub total: Option<u64>,
    pub percent: Option<u8>,
}

fn build_http_client() -> Result<reqwest::Client, String> {
    let builder = reqwest::Client::builder()
        .user_agent("TradeReview-Updater/1.0")
        .connect_timeout(std::time::Duration::from_secs(15))
        .read_timeout(std::time::Duration::from_secs(60));

    #[cfg(target_os = "android")]
    let builder = builder
        .tls_built_in_webpki_certs(true)
        .tls_built_in_native_certs(false);

    builder
        .build()
        .map_err(|e| format!("初始化网络客户端失败: {e}"))
}

#[tauri::command]
pub fn get_app_runtime_info(app: tauri::AppHandle) -> AppRuntimeInfo {
    AppRuntimeInfo {
        version: app.package_info().version.to_string(),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
    }
}

fn parse_human_size_to_bytes(text: &str) -> Option<u64> {
    let trimmed = text.trim();
    let mut num_end = 0;
    for (idx, ch) in trimmed.char_indices() {
        if ch.is_ascii_digit() || ch == '.' {
            num_end = idx + ch.len_utf8();
        } else {
            break;
        }
    }
    if num_end == 0 {
        return None;
    }
    let val: f64 = trimmed[..num_end].parse().ok()?;
    if !val.is_finite() || val <= 0.0 {
        return None;
    }
    let unit = trimmed[num_end..].trim().to_ascii_uppercase();
    let mult = match unit.as_str() {
        "B" | "BYTES" => 1.0,
        "KB" | "KIB" => 1024.0,
        "MB" | "MIB" => 1024.0 * 1024.0,
        "GB" | "GIB" => 1024.0 * 1024.0 * 1024.0,
        _ => return None,
    };
    Some((val * mult).round() as u64)
}

fn extract_asset_size_from_html_tail(after_href: &str) -> u64 {
    let li_end = after_href.find("</li>").unwrap_or_else(|| after_href.len().min(800));
    let raw_slice = &after_href[..li_end];
    let after_anchor = raw_slice.find("</a>").map(|i| i + 4).unwrap_or(0);
    let slice = &raw_slice[after_anchor..];
    let mut pos = 0;
    while let Some(gt) = slice[pos..].find('>') {
        let start = pos + gt + 1;
        let rest = &slice[start..];
        let lt = rest.find('<').unwrap_or(rest.len());
        let segment = rest[..lt].trim();
        if let Some(bytes) = parse_human_size_to_bytes(segment) {
            return bytes;
        }
        pos = start + lt;
    }
    0
}

async fn check_github_release_via_api(client: &reqwest::Client) -> Result<ReleaseInfo, String> {
    let resp = client
        .get("https://api.github.com/repos/lovelyterry/TradeReview/releases/latest")
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("请求 GitHub API 失败: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("GitHub API 返回状态码 {}", resp.status()));
    }
    let gh: serde_json::Value = resp
        .json()
        .await
        .map_err(|e| format!("解析 GitHub API 响应失败: {e}"))?;
    let tag_name = gh["tag_name"].as_str().unwrap_or_default().to_string();
    if tag_name.is_empty() {
        return Err("GitHub API 未返回有效版本号".to_string());
    }
    let assets = gh["assets"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter_map(|a| {
                    let name = a["name"].as_str()?.trim().to_string();
                    let download_url = a["browser_download_url"].as_str()?.trim().to_string();
                    if name.is_empty() || download_url.is_empty() {
                        return None;
                    }
                    Some(ReleaseAssetInfo {
                        name,
                        size: a["size"].as_u64().unwrap_or(0),
                        download_url,
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    Ok(ReleaseInfo {
        tag_name: tag_name.clone(),
        name: gh["name"]
            .as_str()
            .filter(|s| !s.is_empty())
            .map(String::from)
            .unwrap_or_else(|| format!("TradeReview {tag_name}")),
        body: gh["body"].as_str().unwrap_or_default().to_string(),
        published_at: gh["published_at"].as_str().unwrap_or_default().to_string(),
        html_url: gh["html_url"].as_str().unwrap_or_default().to_string(),
        assets,
    })
}

async fn check_github_release_via_web(client: &reqwest::Client) -> Result<ReleaseInfo, String> {
    let latest_resp = client
        .get(GITHUB_WEB_LATEST_URL)
        .send()
        .await
        .map_err(|e| format!("请求 GitHub 更新信息失败: {e}"))?;
    if !latest_resp.status().is_success() {
        return Err(format!("GitHub 返回状态码 {}", latest_resp.status()));
    }
    let final_url = latest_resp.url().to_string();
    let tag_name = final_url
        .trim_end_matches('/')
        .rsplit('/')
        .next()
        .unwrap_or_default()
        .to_string();
    if tag_name.is_empty() || tag_name == "latest" {
        return Err("未能从 GitHub 重定向解析到最新版本号".to_string());
    }

    let assets_url = format!(
        "https://github.com/lovelyterry/TradeReview/releases/expanded_assets/{tag_name}"
    );
    let assets_html = client
        .get(&assets_url)
        .send()
        .await
        .map_err(|e| format!("获取安装包列表失败: {e}"))?
        .text()
        .await
        .map_err(|e| format!("读取安装包列表失败: {e}"))?;

    let mut seen = std::collections::HashSet::new();
    let mut assets = Vec::new();
    let assets_html_lower = assets_html.to_ascii_lowercase();
    let mut offset = 0;
    while let Some(rel_pos) = assets_html_lower[offset..].find(GITHUB_DOWNLOAD_PREFIX) {
        let abs_pos = offset + rel_pos;
        let after = &assets_html[abs_pos..];
        let end = after
            .find(|c: char| matches!(c, '"' | '\'' | '<' | '>' | ' ' | '\n' | '\r'))
            .unwrap_or(after.len());
        let rel_path = &after[..end];
        if seen.insert(rel_path.to_string()) {
            if let Some(name) = rel_path.rsplit('/').next() {
                if !name.is_empty() {
                    let size = extract_asset_size_from_html_tail(&after[end..]);
                    assets.push(ReleaseAssetInfo {
                        name: name.to_string(),
                        size,
                        download_url: format!("https://github.com{rel_path}"),
                    });
                }
            }
        }
        offset = abs_pos + end;
    }

    Ok(ReleaseInfo {
        tag_name: tag_name.clone(),
        name: format!("TradeReview {tag_name}"),
        body: String::new(),
        published_at: String::new(),
        html_url: final_url,
        assets,
    })
}

#[tauri::command]
pub async fn check_github_release() -> Result<ReleaseInfo, String> {
    let client = build_http_client()?;
    match check_github_release_via_web(&client).await {
        Ok(info) => Ok(info),
        Err(web_err) => check_github_release_via_api(&client)
            .await
            .map_err(|api_err| format!("{web_err}（API 回退亦失败: {api_err}）")),
    }
}

#[tauri::command]
pub async fn download_update_package(
    app: tauri::AppHandle,
    url: String,
    file_name: String,
) -> Result<String, String> {
    let safe_name = std::path::Path::new(&file_name)
        .file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "无效的文件名".to_string())?;

    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(p) = app.path().download_dir() {
        candidates.push(p);
    }
    if let Ok(p) = app.path().app_cache_dir() {
        candidates.push(p);
    }
    if let Ok(p) = app.path().app_data_dir() {
        candidates.push(p);
    }
    candidates.push(std::env::temp_dir());

    let client = build_http_client()?;
    let mut resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("下载请求失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("下载失败，状态码 {}", resp.status()));
    }

    let total = resp.content_length();
    let mut chosen_paths: Option<(PathBuf, PathBuf, tokio::fs::File)> = None;
    let mut last_fs_err = String::new();
    for dir in candidates {
        if let Err(e) = tokio::fs::create_dir_all(&dir).await {
            last_fs_err = format!("创建下载目录失败: {e}");
            continue;
        }
        let d_path = dir.join(&safe_name);
        let t_path = dir.join(format!("{safe_name}.downloading"));
        match tokio::fs::File::create(&t_path).await {
            Ok(f) => {
                chosen_paths = Some((d_path, t_path, f));
                break;
            }
            Err(e) => {
                last_fs_err = format!("创建临时文件失败: {e}");
            }
        }
    }
    let (dest_path, tmp_path, mut file) = chosen_paths.ok_or(last_fs_err)?;

    use tokio::io::AsyncWriteExt;
    let mut downloaded: u64 = 0;
    let mut last_emit: u64 = 0;

    while let Some(chunk) = resp
        .chunk()
        .await
        .map_err(|e| format!("读取下载数据流失败: {e}"))?
    {
        file.write_all(&chunk)
            .await
            .map_err(|e| format!("写入文件失败: {e}"))?;
        downloaded += chunk.len() as u64;
        if downloaded - last_emit >= 128 * 1024 || total.is_some_and(|t| downloaded >= t) {
            last_emit = downloaded;
            let percent = total
                .filter(|&t| t > 0)
                .map(|t| ((downloaded.saturating_mul(100)) / t).min(100) as u8);
            let _ = app.emit(
                "update-download-progress",
                UpdateDownloadProgress {
                    downloaded,
                    total,
                    percent,
                },
            );
        }
    }

    file.flush()
        .await
        .map_err(|e| format!("刷新文件缓冲失败: {e}"))?;
    drop(file);

    if tokio::fs::try_exists(&dest_path).await.unwrap_or(false) {
        let _ = tokio::fs::remove_file(&dest_path).await;
    }
    tokio::fs::rename(&tmp_path, &dest_path)
        .await
        .map_err(|e| format!("保存升级包失败: {e}"))?;

    let _ = app.emit(
        "update-download-progress",
        UpdateDownloadProgress {
            downloaded,
            total: total.or(Some(downloaded)),
            percent: Some(100),
        },
    );

    Ok(dest_path.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn open_downloaded_path(path: String, reveal_folder: bool) -> Result<(), String> {
    let p = std::path::Path::new(&path);
    if !p.exists() {
        return Err("文件不存在".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        if reveal_folder {
            std::process::Command::new("explorer")
                .args(["/select,", &path])
                .spawn()
                .map_err(|e| format!("打开目录失败: {e}"))?;
        } else {
            std::process::Command::new("cmd")
                .args(["/C", "start", "", &path])
                .spawn()
                .map_err(|e| format!("打开文件失败: {e}"))?;
        }
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        let mut cmd = std::process::Command::new("open");
        if reveal_folder {
            cmd.arg("-R");
        }
        cmd.arg(&path);
        cmd.spawn().map_err(|e| format!("打开失败: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "linux")]
    {
        let target = if reveal_folder {
            p.parent().unwrap_or(p).to_string_lossy().into_owned()
        } else {
            path
        };
        std::process::Command::new("xdg-open")
            .arg(&target)
            .spawn()
            .map_err(|e| format!("打开失败: {e}"))?;
        return Ok(());
    }

    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = reveal_folder;
        Err("移动端请直接在系统「文件管理 / 下载」中点击安装已保存的升级包".to_string())
    }
}
