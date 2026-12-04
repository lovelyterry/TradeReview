use std::collections::HashMap;
pub use crate::core::quotes::{
    BalanceRowDto, CashflowRowDto, CompanyFundamentals, HistoryCandle, IncomeRowDto, OptionQuote,
    OptionQuoteRequest, StockQuote,
};
use yfinance_rs::YfClient;

#[tauri::command]
pub async fn fetch_stock_prices(
    client: tauri::State<'_, YfClient>,
    symbols: Vec<String>,
) -> Result<HashMap<String, StockQuote>, String> {
    crate::core::quotes::fetch_stock_prices(client.inner(), symbols).await
}

#[tauri::command]
pub async fn fetch_option_quotes(
    client: tauri::State<'_, YfClient>,
    requests: Vec<OptionQuoteRequest>,
) -> Result<HashMap<String, OptionQuote>, String> {
    crate::core::quotes::fetch_option_quotes(client.inner(), requests).await
}

#[tauri::command]
pub async fn fetch_stock_history(
    client: tauri::State<'_, YfClient>,
    symbol: String,
    range: String,
    interval: String,
) -> Result<Vec<HistoryCandle>, String> {
    crate::core::quotes::fetch_stock_history(client.inner(), symbol, range, interval).await
}

#[tauri::command]
pub async fn fetch_company_fundamentals(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<CompanyFundamentals, String> {
    crate::core::quotes::fetch_company_fundamentals(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_stock_info(
    client: tauri::State<'_, YfClient>,
    symbol: String,
) -> Result<CompanyFundamentals, String> {
    crate::core::quotes::fetch_stock_info(client.inner(), symbol).await
}

#[tauri::command]
pub async fn fetch_income_statement(
    client: tauri::State<'_, YfClient>,
    symbol: String,
    quarterly: Option<bool>,
) -> Result<Vec<IncomeRowDto>, String> {
    crate::core::quotes::fetch_income_statement(client.inner(), symbol, quarterly.unwrap_or(false))
        .await
}

#[tauri::command]
pub async fn fetch_balance_sheet(
    client: tauri::State<'_, YfClient>,
    symbol: String,
    quarterly: Option<bool>,
) -> Result<Vec<BalanceRowDto>, String> {
    crate::core::quotes::fetch_balance_sheet(client.inner(), symbol, quarterly.unwrap_or(false))
        .await
}

#[tauri::command]
pub async fn fetch_cashflow_statement(
    client: tauri::State<'_, YfClient>,
    symbol: String,
    quarterly: Option<bool>,
) -> Result<Vec<CashflowRowDto>, String> {
    crate::core::quotes::fetch_cashflow_statement(
        client.inner(),
        symbol,
        quarterly.unwrap_or(false),
    )
    .await
}
