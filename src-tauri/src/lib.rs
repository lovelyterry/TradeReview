pub mod core;

#[cfg(feature = "tauri-app")]
mod market;
#[cfg(feature = "tauri-app")]
mod quotes;
#[cfg(feature = "tauri-app")]
mod screener;
#[cfg(feature = "tauri-app")]
mod stream;
#[cfg(feature = "tauri-app")]
mod updater;

#[cfg(feature = "tauri-app")]
#[tauri::command]
fn exit_app(app: tauri::AppHandle) {
  app.exit(0);
}

#[cfg(all(feature = "tauri-app", not(any(target_os = "android", target_os = "ios"))))]
fn decode_base64_bytes(input: &str) -> Result<Vec<u8>, String> {
  fn val(b: u8) -> Option<u8> {
    match b {
      b'A'..=b'Z' => Some(b - b'A'),
      b'a'..=b'z' => Some(b - b'a' + 26),
      b'0'..=b'9' => Some(b - b'0' + 52),
      b'+' => Some(62),
      b'/' => Some(63),
      _ => None,
    }
  }
  let clean: Vec<u8> = input
    .bytes()
    .filter(|b| !b.is_ascii_whitespace())
    .collect();
  if clean.is_empty() || clean.len() % 4 != 0 {
    return Err("无效的 Base64 图片数据".to_string());
  }
  let mut out = Vec::with_capacity((clean.len() / 4) * 3);
  for chunk in clean.chunks_exact(4) {
    let a = val(chunk[0]).ok_or_else(|| "无效的 Base64 字符".to_string())?;
    let b = val(chunk[1]).ok_or_else(|| "无效的 Base64 字符".to_string())?;
    out.push((a << 2) | (b >> 4));
    if chunk[2] != b'=' {
      let c = val(chunk[2]).ok_or_else(|| "无效的 Base64 字符".to_string())?;
      out.push((b << 4) | (c >> 2));
      if chunk[3] != b'=' {
        let d = val(chunk[3]).ok_or_else(|| "无效的 Base64 字符".to_string())?;
        out.push((c << 6) | d);
      }
    }
  }
  Ok(out)
}

#[cfg(feature = "tauri-app")]
#[tauri::command]
async fn save_exported_image(filename: String, data_base64: String) -> Result<Option<String>, String> {
  #[cfg(not(any(target_os = "android", target_os = "ios")))]
  {
    let bytes = decode_base64_bytes(&data_base64)?;
    let safe_name = if filename.trim().is_empty() {
      "export.png".to_string()
    } else {
      filename
    };
    return tokio::task::spawn_blocking(move || {
      let Some(path) = rfd::FileDialog::new()
        .set_file_name(&safe_name)
        .add_filter("PNG 图片", &["png"])
        .save_file()
      else {
        return Ok(None);
      };
      std::fs::write(&path, &bytes).map_err(|e| format!("保存图片失败: {e}"))?;
      Ok(Some(path.to_string_lossy().into_owned()))
    })
    .await
    .map_err(|e| format!("保存任务失败: {e}"))?;
  }
  #[cfg(any(target_os = "android", target_os = "ios"))]
  {
    let _ = (filename, data_base64);
    Err("use_web_fallback".to_string())
  }
}

#[cfg(feature = "tauri-app")]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(core::build_yf_client())
    .manage(stream::QuoteStreamState::default())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      quotes::fetch_stock_prices,
      quotes::fetch_option_quotes,
      quotes::fetch_stock_history,
      quotes::fetch_company_fundamentals,
      quotes::fetch_stock_info,
      quotes::fetch_income_statement,
      quotes::fetch_balance_sheet,
      quotes::fetch_cashflow_statement,
      market::search_symbols,
      market::fetch_option_chain_full,
      market::fetch_stock_holders,
      market::fetch_stock_actions,
      market::fetch_market_chart,
      market::fetch_quarterly_financials,
      market::fetch_stock_analysis_and_esg,
      market::fetch_insider_and_funds,
      market::fetch_history_metadata,
      market::fetch_stock_earnings,
      market::fetch_stock_earnings_trend,
      market::fetch_stock_recommendations,
      market::fetch_stock_upgrades_downgrades,
      market::fetch_stock_esg,
      market::fetch_stock_shares_history,
      market::fetch_stock_major_holders,
      market::fetch_stock_institutional_holders,
      market::fetch_stock_mutual_fund_holders,
      market::fetch_stock_insider_transactions,
      market::fetch_stock_insider_roster,
      market::fetch_stock_net_insider_activity,
      market::fetch_zh_names,
      screener::fetch_screener,
      screener::fetch_custom_screener,
      screener::fetch_multi_history,
      stream::start_quote_stream,
      stream::stop_quote_stream,
      updater::get_app_runtime_info,
      updater::check_github_release,
      updater::download_update_package,
      updater::open_downloaded_path,
      save_exported_image,
      exit_app
    ])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
