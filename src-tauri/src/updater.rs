use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{Emitter, Manager};

const GITHUB_LATEST_RELEASE_URL: &str =
    "https://api.github.com/repos/lovelyterry/tradereview/releases/latest";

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

#[derive(Deserialize)]
struct GhReleaseAsset {
    name: String,
    size: u64,
    browser_download_url: String,
}

#[derive(Deserialize)]
struct GhReleaseResponse {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    published_at: Option<String>,
    html_url: String,
    assets: Vec<GhReleaseAsset>,
}

fn build_http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent("TradeReview-Updater/1.0")
        .timeout(std::time::Duration::from_secs(300))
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

#[tauri::command]
pub async fn check_github_release() -> Result<ReleaseInfo, String> {
    let client = build_http_client()?;
    let resp = client
        .get(GITHUB_LATEST_RELEASE_URL)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| format!("请求 GitHub 更新信息失败: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("GitHub 返回状态码 {}", resp.status()));
    }

    let gh: GhReleaseResponse = resp
        .json()
        .await
        .map_err(|e| format!("解析更新信息失败: {e}"))?;

    Ok(ReleaseInfo {
        tag_name: gh.tag_name,
        name: gh.name.unwrap_or_default(),
        body: gh.body.unwrap_or_default(),
        published_at: gh.published_at.unwrap_or_default(),
        html_url: gh.html_url,
        assets: gh
            .assets
            .into_iter()
            .map(|a| ReleaseAssetInfo {
                name: a.name,
                size: a.size,
                download_url: a.browser_download_url,
            })
            .collect(),
    })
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

    let target_dir: PathBuf = app
        .path()
        .download_dir()
        .or_else(|_| app.path().app_cache_dir())
        .unwrap_or_else(|_| std::env::temp_dir());

    tokio::fs::create_dir_all(&target_dir)
        .await
        .map_err(|e| format!("创建下载目录失败: {e}"))?;

    let dest_path = target_dir.join(&safe_name);
    let tmp_path = target_dir.join(format!("{safe_name}.downloading"));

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
    let mut file = tokio::fs::File::create(&tmp_path)
        .await
        .map_err(|e| format!("创建临时文件失败: {e}"))?;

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
