use std::collections::HashMap;
use crate::core::quotes::HistoryCandle;
pub use crate::core::screener::ScreenerItemDto;
use yfinance_rs::YfClient;

#[tauri::command]
pub async fn fetch_screener(
    client: tauri::State<'_, YfClient>,
    screener_id: String,
    offset: Option<u32>,
) -> Result<Vec<ScreenerItemDto>, String> {
    crate::core::screener::fetch_screener(client.inner(), screener_id, offset).await
}

#[tauri::command]
pub async fn fetch_custom_screener(
    client: tauri::State<'_, YfClient>,
    asset_type: Option<String>,
    min_market_cap_b: Option<f64>,
    max_pe: Option<f64>,
    max_peg: Option<f64>,
    min_change_pct: Option<f64>,
    min_price: Option<f64>,
    min_volume: Option<u64>,
    sector: Option<String>,
    sort_by: Option<String>,
    sort_dir: Option<String>,
    offset: Option<u32>,
) -> Result<Vec<ScreenerItemDto>, String> {
    crate::core::screener::fetch_custom_screener(
        client.inner(),
        asset_type,
        min_market_cap_b,
        max_pe,
        max_peg,
        min_change_pct,
        min_price,
        min_volume,
        sector,
        sort_by,
        sort_dir,
        offset,
    )
    .await
}

#[tauri::command]
pub async fn fetch_multi_history(
    client: tauri::State<'_, YfClient>,
    symbols: Vec<String>,
    range: String,
    auto_adjust: Option<bool>,
) -> Result<HashMap<String, Vec<HistoryCandle>>, String> {
    crate::core::screener::fetch_multi_history(client.inner(), symbols, range, auto_adjust).await
}
