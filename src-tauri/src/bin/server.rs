use std::{collections::HashMap, env, net::SocketAddr, sync::Arc, time::Duration};

use axum::{
    body::Bytes,
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, State,
    },
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tower_http::cors::{Any, CorsLayer};
use app_lib::core::{market, quotes, screener, to_f64};
use yfinance_rs::{StreamBuilder, StreamHandle, YfClient};

#[derive(Clone)]
struct AppState {
    client: Arc<YfClient>,
}

struct ApiError(StatusCode, String);

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "error": self.1 }))).into_response()
    }
}

fn bad_req(msg: impl Into<String>) -> ApiError {
    ApiError(StatusCode::BAD_REQUEST, msg.into())
}

fn internal_err(msg: impl Into<String>) -> ApiError {
    ApiError(StatusCode::INTERNAL_SERVER_ERROR, msg.into())
}

fn parse_args<T: for<'de> Deserialize<'de>>(body: &[u8]) -> Result<T, ApiError> {
    if body.is_empty() {
        return serde_json::from_slice(b"{}").map_err(|e| bad_req(format!("参数解析失败: {e}")));
    }
    serde_json::from_slice(body).map_err(|e| bad_req(format!("参数解析失败: {e}")))
}

fn to_json<T: Serialize>(res: Result<T, String>) -> Result<Response, ApiError> {
    match res {
        Ok(val) => Ok(Json(val).into_response()),
        Err(err) => Err(internal_err(err)),
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SymbolsArgs {
    symbols: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct OptionQuotesArgs {
    requests: Vec<quotes::OptionQuoteRequest>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StockHistoryArgs {
    symbol: String,
    range: String,
    interval: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SymbolArgs {
    symbol: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SymbolPeriodArgs {
    symbol: String,
    quarterly: Option<bool>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct QueryArgs {
    query: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct OptionChainArgs {
    symbol: String,
    expiry_date: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MarketChartArgs {
    symbol: String,
    range: String,
    prepost: Option<bool>,
    auto_adjust: Option<bool>,
    adjust_mode: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ScreenerArgs {
    screener_id: String,
    offset: Option<u32>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CustomScreenerArgs {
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
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct MultiHistoryArgs {
    symbols: Vec<String>,
    range: String,
    #[serde(default, alias = "autoAdjust")]
    auto_adjust: Option<bool>,
}

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok", "service": "tradereview-server" }))
}

async fn invoke_command(
    Path(command): Path<String>,
    State(state): State<AppState>,
    body: Bytes,
) -> Result<Response, ApiError> {
    let client = state.client.as_ref();
    let body = body.as_ref();
    match command.as_str() {
        "fetch_stock_prices" => {
            let args: SymbolsArgs = parse_args(body)?;
            to_json(quotes::fetch_stock_prices(client, args.symbols).await)
        }
        "fetch_option_quotes" => {
            let args: OptionQuotesArgs = parse_args(body)?;
            to_json(quotes::fetch_option_quotes(client, args.requests).await)
        }
        "fetch_stock_history" => {
            let args: StockHistoryArgs = parse_args(body)?;
            to_json(quotes::fetch_stock_history(client, args.symbol, args.range, args.interval).await)
        }
        "fetch_company_fundamentals" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(quotes::fetch_company_fundamentals(client, args.symbol).await)
        }
        "fetch_stock_info" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(quotes::fetch_stock_info(client, args.symbol).await)
        }
        "fetch_income_statement" => {
            let args: SymbolPeriodArgs = parse_args(body)?;
            to_json(
                quotes::fetch_income_statement(client, args.symbol, args.quarterly.unwrap_or(false))
                    .await,
            )
        }
        "fetch_balance_sheet" => {
            let args: SymbolPeriodArgs = parse_args(body)?;
            to_json(
                quotes::fetch_balance_sheet(client, args.symbol, args.quarterly.unwrap_or(false))
                    .await,
            )
        }
        "fetch_cashflow_statement" => {
            let args: SymbolPeriodArgs = parse_args(body)?;
            to_json(
                quotes::fetch_cashflow_statement(
                    client,
                    args.symbol,
                    args.quarterly.unwrap_or(false),
                )
                .await,
            )
        }
        "search_symbols" => {
            let args: QueryArgs = parse_args(body)?;
            to_json(market::search_symbols(client, args.query).await)
        }
        "fetch_option_chain_full" => {
            let args: OptionChainArgs = parse_args(body)?;
            to_json(market::fetch_option_chain_full(client, args.symbol, args.expiry_date).await)
        }
        "fetch_stock_holders" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_holders(client, args.symbol).await)
        }
        "fetch_stock_actions" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_actions(client, args.symbol).await)
        }
        "fetch_market_chart" => {
            let args: MarketChartArgs = parse_args(body)?;
            to_json(
                market::fetch_market_chart(
                    client,
                    args.symbol,
                    args.range,
                    args.prepost,
                    args.auto_adjust,
                    args.adjust_mode,
                )
                .await,
            )
        }
        "fetch_quarterly_financials" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_quarterly_financials(client, args.symbol).await)
        }
        "fetch_stock_analysis_and_esg" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_analysis_and_esg(client, args.symbol).await)
        }
        "fetch_insider_and_funds" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_insider_and_funds(client, args.symbol).await)
        }
        "fetch_history_metadata" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_history_metadata(client, args.symbol).await)
        }
        "fetch_stock_earnings" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_earnings(client, args.symbol).await)
        }
        "fetch_stock_earnings_trend" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_earnings_trend(client, args.symbol).await)
        }
        "fetch_stock_recommendations" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_recommendations(client, args.symbol).await)
        }
        "fetch_stock_upgrades_downgrades" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_upgrades_downgrades(client, args.symbol).await)
        }
        "fetch_stock_esg" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_esg(client, args.symbol).await)
        }
        "fetch_stock_shares_history" => {
            let args: SymbolPeriodArgs = parse_args(body)?;
            to_json(
                market::fetch_stock_shares_history(
                    client,
                    args.symbol,
                    args.quarterly.unwrap_or(false),
                )
                .await,
            )
        }
        "fetch_stock_major_holders" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_major_holders(client, args.symbol).await)
        }
        "fetch_stock_institutional_holders" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_institutional_holders(client, args.symbol).await)
        }
        "fetch_stock_mutual_fund_holders" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_mutual_fund_holders(client, args.symbol).await)
        }
        "fetch_stock_insider_transactions" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_insider_transactions(client, args.symbol).await)
        }
        "fetch_stock_insider_roster" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_insider_roster(client, args.symbol).await)
        }
        "fetch_stock_net_insider_activity" => {
            let args: SymbolArgs = parse_args(body)?;
            to_json(market::fetch_stock_net_insider_activity(client, args.symbol).await)
        }
        "fetch_screener" => {
            let args: ScreenerArgs = parse_args(body)?;
            to_json(screener::fetch_screener(client, args.screener_id, args.offset).await)
        }
        "fetch_custom_screener" => {
            let args: CustomScreenerArgs = parse_args(body)?;
            to_json(
                screener::fetch_custom_screener(
                    client,
                    args.asset_type,
                    args.min_market_cap_b,
                    args.max_pe,
                    args.max_peg,
                    args.min_change_pct,
                    args.min_price,
                    args.min_volume,
                    args.sector,
                    args.sort_by,
                    args.sort_dir,
                    args.offset,
                )
                .await,
            )
        }
        "fetch_multi_history" => {
            let args: MultiHistoryArgs = parse_args(body)?;
            to_json(screener::fetch_multi_history(client, args.symbols, args.range, args.auto_adjust).await)
        }
        "fetch_zh_names" => {
            let args: SymbolsArgs = parse_args(body)?;
            to_json(market::fetch_zh_names(args.symbols).await)
        }
        _ => Err(ApiError(
            StatusCode::NOT_FOUND,
            format!("未知命令: {command}"),
        )),
    }
}

#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase")]
enum WsClientCmd {
    Start { symbols: Vec<String> },
    Stop,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct StreamQuotePayload {
    symbol: String,
    price: f64,
    ts: i64,
    volume: Option<u64>,
}

async fn ws_quotes(ws: WebSocketUpgrade, State(state): State<AppState>) -> impl IntoResponse {
    ws.on_upgrade(|socket| handle_ws_socket(socket, state))
}

async fn handle_ws_socket(mut socket: WebSocket, state: AppState) {
    let mut active_handle: Option<StreamHandle> = None;
    let mut forward_task: Option<tokio::task::JoinHandle<()>> = None;
    let (tx, mut rx) = tokio::sync::mpsc::channel::<StreamQuotePayload>(256);
    let mut pending: HashMap<String, StreamQuotePayload> = HashMap::new();
    let mut flush_tick = tokio::time::interval(Duration::from_millis(250));
    flush_tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);

    loop {
        tokio::select! {
            Some(payload) = rx.recv() => {
                pending.insert(payload.symbol.clone(), payload);
            }
            _ = flush_tick.tick() => {
                if !pending.is_empty() {
                    let batch: Vec<StreamQuotePayload> = pending.drain().map(|(_, v)| v).collect();
                    if let Ok(text) = serde_json::to_string(&batch) {
                        if socket.send(Message::Text(text)).await.is_err() {
                            break;
                        }
                    }
                }
            }
            msg = socket.recv() => {
                let Some(Ok(msg)) = msg else {
                    break;
                };
                let Message::Text(text) = msg else {
                    if matches!(msg, Message::Close(_)) {
                        break;
                    }
                    continue;
                };
                let Ok(cmd) = serde_json::from_str::<WsClientCmd>(&text) else {
                    continue;
                };
                match cmd {
                    WsClientCmd::Stop => {
                        if let Some(t) = forward_task.take() {
                            t.abort();
                        }
                        if let Some(h) = active_handle.take() {
                            h.stop().await;
                        }
                        while rx.try_recv().is_ok() {}
                        pending.clear();
                    }
                    WsClientCmd::Start { symbols } => {
                        if let Some(t) = forward_task.take() {
                            t.abort();
                        }
                        if let Some(h) = active_handle.take() {
                            h.stop().await;
                        }
                        while rx.try_recv().is_ok() {}
                        pending.clear();
                        let mut seen = std::collections::HashSet::new();
                        let mut clean_syms: Vec<String> = symbols
                            .into_iter()
                            .map(|s| s.trim().to_uppercase())
                            .filter(|s| !s.is_empty() && seen.insert(s.clone()))
                            .collect();
                        clean_syms.truncate(200);
                        if clean_syms.is_empty() {
                            continue;
                        }
                        match StreamBuilder::new(state.client.as_ref())
                            .symbols(clean_syms)
                            .start()
                            .await
                        {
                            Ok((handle, mut stream_rx)) => {
                                active_handle = Some(handle);
                                let tx_clone = tx.clone();
                                forward_task = Some(tokio::spawn(async move {
                                    while let Some(update) = stream_rx.recv().await {
                                        let Some(price) = update.price.as_ref().and_then(to_f64) else {
                                            continue;
                                        };
                                        let payload = StreamQuotePayload {
                                            symbol: update.instrument.symbol.to_string(),
                                            price,
                                            ts: update.ts.timestamp_millis(),
                                            volume: update.volume.as_ref().and_then(|v| v.to_string().parse::<u64>().ok()),
                                        };
                                        if tx_clone.send(payload).await.is_err() {
                                            break;
                                        }
                                    }
                                }));
                            }
                            Err(e) => {
                                let err_msg = serde_json::json!({ "error": format!("启动实时行情流失败: {e}") }).to_string();
                                let _ = socket.send(Message::Text(err_msg)).await;
                            }
                        }
                    }
                }
            }
        }
    }

    if let Some(t) = forward_task.take() {
        t.abort();
    }
    if let Some(h) = active_handle.take() {
        h.stop().await;
    }
}

#[tokio::main]
async fn main() {
    let host = env::var("HOST").unwrap_or_else(|_| "127.0.0.1".to_string());
    let port: u16 = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8787);

    let state = AppState {
        client: Arc::new(app_lib::core::build_yf_client()),
    };

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        .route("/api/health", get(health))
        .route("/api/invoke/:command", post(invoke_command))
        .route("/ws/quotes", get(ws_quotes))
        .layer(cors)
        .with_state(state);

    let addr: SocketAddr = format!("{host}:{port}")
        .parse()
        .expect("无效的监听地址 HOST:PORT");

    println!("TradeReview Web 后端服务已启动: http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("绑定端口失败");
    axum::serve(listener, app).await.expect("HTTP 服务运行失败");
}
