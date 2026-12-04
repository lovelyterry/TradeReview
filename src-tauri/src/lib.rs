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
      screener::fetch_screener,
      screener::fetch_custom_screener,
      screener::fetch_multi_history,
      stream::start_quote_stream,
      stream::stop_quote_stream,
      updater::get_app_runtime_info,
      updater::check_github_release,
      updater::download_update_package,
      updater::open_downloaded_path,
      exit_app
    ])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
