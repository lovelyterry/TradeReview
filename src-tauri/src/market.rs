pub use crate::core::market::{
    AnalysisAndEsgDto, CorporateActionDto, EarningsDataDto, EarningsTrendDto, EsgDataDto,
    HistoryMetaDto, HoldersDataDto, InsiderAndFundsDto, InsiderRosterDto, InsiderTransactionDto,
    InstitutionalHolderDto, MajorHolderDto, NetInsiderActivityDto, OptionChainFullDto,
    QuarterlyFinancialsDto, RecommendationHistoryDto, SearchResultDto, ShareCountDto,
    UpgradeDowngradeDto,
};
use crate::core::quotes::HistoryCandle;
use yfinance_rs::YfClient;

#[tauri::command]
pub async fn search_symbols(
    client: tauri::State<'_, YfClient>,
    query: String,
) -> Result<Vec<SearchResultDto>, String> {
    crate::core::market::search_symbols(client.inner(), query).await
}

#[tauri::command]
pub async fn fetch_option_chain_full(
    client: tauri::State<'_, YfClient>,
    symbol: String,
    expiry_date: Option<String>,
) -> Result<OptionChainFullDto, String> {
    crate::core::market::fetch_option_chain_full(client.inner(), symbol, expiry_date).await
}

#[tauri::command]
pub async fn fetch_stock_holders(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<HoldersDataDto, String> {
    crate::core::market::fetch_stock_holders(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_actions(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<CorporateActionDto>, String> {
    crate::core::market::fetch_stock_actions(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_market_chart(
    client: tauri::State<'_, YfClient>,
    symbol: String,
    range: String,
    prepost: Option<bool>,
    auto_adjust: Option<bool>,
    adjust_mode: Option<String>,
) -> Result<Vec<HistoryCandle>, String> {
    crate::core::market::fetch_market_chart(
        client.inner(),
        symbol,
        range,
        prepost,
        auto_adjust,
        adjust_mode,
    )
    .await
}

#[tauri::command]
pub async fn fetch_quarterly_financials(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<QuarterlyFinancialsDto, String> {
    crate::core::market::fetch_quarterly_financials(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_analysis_and_esg(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<AnalysisAndEsgDto, String> {
    crate::core::market::fetch_stock_analysis_and_esg(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_insider_and_funds(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<InsiderAndFundsDto, String> {
    crate::core::market::fetch_insider_and_funds(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_history_metadata(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<HistoryMetaDto, String> {
    crate::core::market::fetch_history_metadata(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_earnings(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<EarningsDataDto, String> {
    crate::core::market::fetch_stock_earnings(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_earnings_trend(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<EarningsTrendDto>, String> {
    crate::core::market::fetch_stock_earnings_trend(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_recommendations(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<RecommendationHistoryDto>, String> {
    crate::core::market::fetch_stock_recommendations(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_upgrades_downgrades(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<UpgradeDowngradeDto>, String> {
    crate::core::market::fetch_stock_upgrades_downgrades(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_esg(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<EsgDataDto, String> {
    crate::core::market::fetch_stock_esg(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_shares_history(
    client: tauri::State<'_, YfClient>,
    symbol: String,
    quarterly: Option<bool>,
) -> Result<Vec<ShareCountDto>, String> {
    crate::core::market::fetch_stock_shares_history(
        client.inner(),
        symbol,
        quarterly.unwrap_or(false),
    )
    .await
}

#[tauri::command]
pub async fn fetch_stock_major_holders(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<MajorHolderDto>, String> {
    crate::core::market::fetch_stock_major_holders(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_institutional_holders(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<InstitutionalHolderDto>, String> {
    crate::core::market::fetch_stock_institutional_holders(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_mutual_fund_holders(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<InstitutionalHolderDto>, String> {
    crate::core::market::fetch_stock_mutual_fund_holders(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_insider_transactions(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<InsiderTransactionDto>, String> {
    crate::core::market::fetch_stock_insider_transactions(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_insider_roster(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Vec<InsiderRosterDto>, String> {
    crate::core::market::fetch_stock_insider_roster(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_net_insider_activity(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<Option<NetInsiderActivityDto>, String> {
    crate::core::market::fetch_stock_net_insider_activity(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_zh_names(
    symbols: Vec<String>,
) -> Result<std::collections::HashMap<String, String>, String> {
    crate::core::market::fetch_zh_names(symbols).await
}
