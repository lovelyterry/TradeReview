use crate::core::{to_f64, with_timeout};
use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use tokio::sync::Semaphore;
use tokio::task::JoinSet;
use yfinance_rs::profile::Profile;
use yfinance_rs::{Interval, Range, Ticker, YfClient};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StockQuote {
    pub symbol: String,
    pub name: Option<String>,
    pub price: f64,
    pub previous_close: Option<f64>,
    pub change_percent: Option<f64>,
    pub currency: Option<String>,
    pub market_state: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OptionQuoteRequest {
    pub symbol: String,
    pub underlying: String,
    pub expiry_date: String,
    pub strike: f64,
    pub side: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OptionQuote {
    pub symbol: String,
    pub price: Option<f64>,
    pub bid: Option<f64>,
    pub ask: Option<f64>,
    pub implied_volatility: Option<f64>,
    pub open_interest: Option<u64>,
    pub volume: Option<u64>,
    pub in_the_money: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryCandle {
    pub date: String,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    pub volume: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IncomeRowDto {
    pub period: String,
    pub total_revenue: Option<f64>,
    pub gross_profit: Option<f64>,
    pub operating_income: Option<f64>,
    pub net_income: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BalanceRowDto {
    pub period: String,
    pub total_assets: Option<f64>,
    pub total_liabilities: Option<f64>,
    pub total_equity: Option<f64>,
    pub cash: Option<f64>,
    pub long_term_debt: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CashflowRowDto {
    pub period: String,
    pub operating_cashflow: Option<f64>,
    pub capital_expenditures: Option<f64>,
    pub free_cash_flow: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompanyFundamentals {
    pub symbol: String,
    pub name: Option<String>,
    pub sector: Option<String>,
    pub industry: Option<String>,
    pub website: Option<String>,
    pub summary: Option<String>,
    pub isin: Option<String>,
    pub current_price: Option<f64>,
    pub previous_close: Option<f64>,
    pub currency: Option<String>,
    pub market_cap: Option<f64>,
    pub shares_outstanding: Option<u64>,
    pub pe_trailing: Option<f64>,
    pub eps_trailing: Option<f64>,
    pub dividend_per_share_forward: Option<f64>,
    pub dividend_yield: Option<f64>,
    pub dividend_yield_forward: Option<f64>,
    pub fifty_two_week_high: Option<f64>,
    pub fifty_two_week_low: Option<f64>,
    pub fifty_day_avg: Option<f64>,
    pub two_hundred_day_avg: Option<f64>,
    pub beta: Option<f64>,
    pub average_volume_3m: Option<u64>,
    pub ex_dividend_date: Option<String>,
    pub dividend_payment_date: Option<String>,
    pub earnings_dates: Vec<String>,
    pub target_mean_price: Option<f64>,
    pub target_high_price: Option<f64>,
    pub target_low_price: Option<f64>,
    pub analyst_count: Option<u32>,
    pub recommendation_mean: Option<f64>,
    pub recommendation_text: Option<String>,
    pub strong_buy: Option<u32>,
    pub buy: Option<u32>,
    pub hold: Option<u32>,
    pub sell: Option<u32>,
    pub strong_sell: Option<u32>,
    pub income_statements: Vec<IncomeRowDto>,
    pub balance_sheets: Vec<BalanceRowDto>,
    pub cashflows: Vec<CashflowRowDto>,
}

/// Fetches a single symbol's latest quote using yfinance-rs.
async fn fetch_single_quote(client: &YfClient, symbol: &str) -> Option<StockQuote> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return None;
    }

    let ticker = Ticker::new(client, &clean);
    let q = ticker.quote().await.ok()?;
    let price = q.price.as_ref().and_then(to_f64)?;
    let previous_close = q.previous_close.as_ref().and_then(to_f64);
    let change_percent = previous_close
        .filter(|&p| p > 0.0)
        .map(|p| ((price - p) / p) * 100.0);

    Some(StockQuote {
        symbol: clean,
        name: q.name,
        price,
        previous_close,
        change_percent,
        currency: Some(q.currency.to_string()),
        market_state: q.market_state.as_ref().map(|m| format!("{m:?}")),
    })
}

/// Batched fetching of real-time/latest quotes for multiple stock symbols.
/// Uses Yahoo's batched v7 quotes endpoint (chunks of 50) to avoid N+1 HTTP calls and 429 throttling.
pub async fn fetch_stock_prices(
    client: &YfClient,
    symbols: Vec<String>,
) -> Result<HashMap<String, StockQuote>, String> {
    if symbols.is_empty() {
        return Ok(HashMap::new());
    }

    let mut seen = HashSet::new();
    let mut unique_syms: Vec<String> = symbols
        .into_iter()
        .map(|s| s.trim().to_uppercase())
        .filter(|s| !s.is_empty() && seen.insert(s.clone()))
        .collect();
    unique_syms.truncate(200);

    if unique_syms.is_empty() {
        return Ok(HashMap::new());
    }

    let mut quotes = HashMap::with_capacity(unique_syms.len());
    let mut missing = Vec::new();

    for chunk in unique_syms.chunks(50) {
        match yfinance_rs::quotes(client, chunk.iter().cloned()).await {
            Ok(batch) => {
                let mut got_syms = HashSet::with_capacity(batch.len());
                for q in batch {
                    let sym = q.instrument.symbol.to_string().trim().to_uppercase();
                    if sym.is_empty() {
                        continue;
                    }
                    let Some(price) = q.price.as_ref().and_then(to_f64) else {
                        continue;
                    };
                    let previous_close = q.previous_close.as_ref().and_then(to_f64);
                    let change_percent = previous_close
                        .filter(|&p| p > 0.0)
                        .map(|p| ((price - p) / p) * 100.0);
                    got_syms.insert(sym.clone());
                    quotes.insert(
                        sym.clone(),
                        StockQuote {
                            symbol: sym,
                            name: q.name,
                            price,
                            previous_close,
                            change_percent,
                            currency: Some(q.currency.to_string()),
                            market_state: q.market_state.as_ref().map(|m| format!("{m:?}")),
                        },
                    );
                }
                for sym in chunk {
                    if !got_syms.contains(sym) {
                        missing.push(sym.clone());
                    }
                }
            }
            Err(_) => {
                missing.extend(chunk.iter().cloned());
            }
        }
    }

    // Fallback for any symbol not returned by batch endpoint (bounded concurrency = 6)
    if !missing.is_empty() {
        let sem = Arc::new(Semaphore::new(6));
        let mut set = JoinSet::new();
        for sym in missing {
            let client_ref = client.clone();
            let sem_ref = sem.clone();
            set.spawn(async move {
                let _permit = sem_ref.acquire_owned().await.ok();
                let quote = fetch_single_quote(&client_ref, &sym).await;
                (sym, quote)
            });
        }
        while let Some(res) = set.join_next().await {
            if let Ok((sym, Some(quote))) = res {
                quotes.insert(sym, quote);
            }
        }
    }

    Ok(quotes)
}

/// Concurrently fetches option quotes grouped by (underlying, expiry_date) with bounded concurrency
/// and O(1) strike-indexed lookup per chain.
pub async fn fetch_option_quotes(
    client: &YfClient,
    requests: Vec<OptionQuoteRequest>,
) -> Result<HashMap<String, OptionQuote>, String> {
    if requests.is_empty() {
        return Ok(HashMap::new());
    }

    // Group requests by (underlying, expiry_date) to minimize option_chain API calls
    let mut grouped: HashMap<(String, String), Vec<OptionQuoteRequest>> = HashMap::new();
    for req in requests.into_iter().take(200) {
        let underlying = req.underlying.trim().to_uppercase();
        let expiry = req.expiry_date.trim().to_string();
        if underlying.is_empty() || expiry.is_empty() || !req.strike.is_finite() || req.strike <= 0.0 {
            continue;
        }
        grouped.entry((underlying, expiry)).or_default().push(req);
    }

    let sem = Arc::new(Semaphore::new(6));
    let mut set = JoinSet::new();

    for ((underlying, expiry_str), reqs) in grouped {
        let client_ref = client.clone();
        let sem_ref = sem.clone();
        set.spawn(async move {
            let _permit = sem_ref.acquire_owned().await.ok();
            let Ok(naive_date) = NaiveDate::parse_from_str(&expiry_str, "%Y-%m-%d") else {
                return Vec::new();
            };
            let ts = naive_date
                .and_hms_opt(0, 0, 0)
                .map(|dt| dt.and_utc().timestamp());

            let ticker = Ticker::new(&client_ref, &underlying);
            let Ok(chain) = ticker.option_chain(ts).await else {
                return Vec::new();
            };

            // Index contracts once by (side, strike_cents) for O(1) lookup
            let mut contract_idx: HashMap<(&str, i64), _> =
                HashMap::with_capacity(chain.contracts.len());
            for c in &chain.contracts {
                if let Some(strike_f) = to_f64(&c.key.strike.amount()) {
                    let strike_cents = (strike_f * 100.0).round() as i64;
                    contract_idx.insert((c.key.side.as_str(), strike_cents), c);
                }
            }

            let mut matched = Vec::with_capacity(reqs.len());
            for req in reqs {
                let target_side = match req.side.trim().to_uppercase().as_str() {
                    "CALL" => Some("CALL"),
                    "PUT" => Some("PUT"),
                    _ => None,
                };
                let Some(side) = target_side else {
                    continue;
                };
                let target_cents = (req.strike * 100.0).round() as i64;
                let found = contract_idx
                    .get(&(side, target_cents))
                    .or_else(|| contract_idx.get(&(side, target_cents + 1)))
                    .or_else(|| contract_idx.get(&(side, target_cents - 1)));

                if let Some(contract) = found {
                    matched.push((
                        req.symbol.clone(),
                        OptionQuote {
                            symbol: req.symbol,
                            price: contract.price.as_ref().and_then(to_f64),
                            bid: contract.bid.as_ref().and_then(to_f64),
                            ask: contract.ask.as_ref().and_then(to_f64),
                            implied_volatility: contract
                                .implied_volatility
                                .as_ref()
                                .and_then(to_f64),
                            open_interest: contract.open_interest,
                            volume: contract.volume,
                            in_the_money: contract.in_the_money,
                        },
                    ));
                }
            }
            matched
        });
    }

    let mut result = HashMap::new();
    while let Some(res) = set.join_next().await {
        if let Ok(pairs) = res {
            for (sym, quote) in pairs {
                result.insert(sym, quote);
            }
        }
    }

    Ok(result)
}

/// Fetches historical OHLCV candles for a symbol.
pub async fn fetch_stock_history(
    client: &YfClient,
    symbol: String,
    range: String,
    interval: String,
) -> Result<Vec<HistoryCandle>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let yf_range = match range.as_str() {
        "1m" => Range::M1,
        "3m" => Range::M3,
        "6m" => Range::M6,
        "1y" => Range::Y1,
        "2y" => Range::Y2,
        "5y" => Range::Y5,
        "ytd" => Range::Ytd,
        _ => Range::Y1,
    };

    let yf_interval = match interval.as_str() {
        "1wk" => Interval::W1,
        "1mo" => Interval::M1,
        _ => Interval::D1,
    };

    let ticker = Ticker::new(client, &clean);
    let candles = ticker
        .history(Some(yf_range), Some(yf_interval), false)
        .await
        .map_err(|e| format!("获取历史K线失败: {e}"))?;

    let mut out = Vec::with_capacity(candles.len());
    for c in candles {
        let Some(open) = to_f64(&c.ohlc.open) else { continue };
        let Some(high) = to_f64(&c.ohlc.high) else { continue };
        let Some(low) = to_f64(&c.ohlc.low) else { continue };
        let Some(close) = to_f64(&c.ohlc.close) else { continue };
        let volume = c.volume.as_ref().and_then(to_f64);
        let date = c.ts.format("%Y-%m-%d").to_string();

        out.push(HistoryCandle {
            date,
            open,
            high,
            low,
            close,
            volume,
        });
    }

    Ok(out)
}

fn map_info_to_fundamentals(
    clean: String,
    info: yfinance_rs::ticker::Info,
    income_statements: Vec<IncomeRowDto>,
    balance_sheets: Vec<BalanceRowDto>,
    cashflows: Vec<CashflowRowDto>,
) -> CompanyFundamentals {
    let (name, sector, industry, website, summary, isin) = match info.profile {
        Some(Profile::Company(c)) => (
            Some(c.name),
            c.sector,
            c.industry,
            c.website,
            c.summary,
            c.isin.map(|i| i.to_string()),
        ),
        Some(Profile::Fund(f)) => (
            Some(f.name),
            Some(format!("{:?}", f.kind)),
            f.family,
            None,
            None,
            f.isin.map(|i| i.to_string()),
        ),
        _ => (None, None, None, None, None, None),
    };

    let ks = info.key_statistics;
    let cal = info.calendar;
    let pt = info.price_target;
    let rs = info.recommendation_summary;

    CompanyFundamentals {
        symbol: clean,
        name,
        sector,
        industry,
        website,
        summary,
        isin,
        current_price: info.snapshot.last.as_ref().and_then(to_f64),
        previous_close: info.snapshot.previous_close.as_ref().and_then(to_f64),
        currency: Some(info.snapshot.currency.to_string()),
        market_cap: ks.market_cap.as_ref().and_then(|m| to_f64(&m.amount())),
        shares_outstanding: ks.shares_outstanding,
        pe_trailing: ks.pe_trailing_twelve_months.as_ref().and_then(to_f64),
        eps_trailing: ks
            .eps_trailing_twelve_months
            .as_ref()
            .and_then(|p| to_f64(&p.amount())),
        dividend_per_share_forward: ks
            .dividend_per_share_forward
            .as_ref()
            .and_then(|p| to_f64(&p.amount())),
        dividend_yield: ks.dividend_yield_trailing.as_ref().and_then(to_f64),
        dividend_yield_forward: ks.dividend_yield_forward.as_ref().and_then(to_f64),
        fifty_two_week_high: ks
            .fifty_two_week_high
            .as_ref()
            .and_then(|p| to_f64(&p.amount())),
        fifty_two_week_low: ks
            .fifty_two_week_low
            .as_ref()
            .and_then(|p| to_f64(&p.amount())),
        fifty_day_avg: info
            .moving_averages
            .fifty_day
            .as_ref()
            .and_then(|p| to_f64(&p.amount())),
        two_hundred_day_avg: info
            .moving_averages
            .two_hundred_day
            .as_ref()
            .and_then(|p| to_f64(&p.amount())),
        beta: ks.beta.as_ref().and_then(to_f64),
        average_volume_3m: ks.average_daily_volume_3m,
        ex_dividend_date: ks
            .ex_dividend_date
            .or_else(|| cal.as_ref().and_then(|c| c.ex_dividend_date))
            .map(|d| d.to_string()),
        dividend_payment_date: cal
            .as_ref()
            .and_then(|c| c.dividend_payment_date)
            .map(|d| d.to_string()),
        earnings_dates: cal
            .map(|c| {
                c.earnings_dates
                    .into_iter()
                    .map(|dt| dt.format("%Y-%m-%d").to_string())
                    .collect()
            })
            .unwrap_or_default(),
        target_mean_price: pt
            .as_ref()
            .and_then(|t| t.mean.as_ref().and_then(|p| to_f64(&p.amount()))),
        target_high_price: pt
            .as_ref()
            .and_then(|t| t.high.as_ref().and_then(|p| to_f64(&p.amount()))),
        target_low_price: pt
            .as_ref()
            .and_then(|t| t.low.as_ref().and_then(|p| to_f64(&p.amount()))),
        analyst_count: pt.and_then(|t| t.number_of_analysts),
        recommendation_mean: rs.as_ref().and_then(|r| r.mean.as_ref().and_then(to_f64)),
        recommendation_text: rs.as_ref().and_then(|r| r.mean_rating_text.clone()),
        strong_buy: rs.as_ref().and_then(|r| r.strong_buy),
        buy: rs.as_ref().and_then(|r| r.buy),
        hold: rs.as_ref().and_then(|r| r.hold),
        sell: rs.as_ref().and_then(|r| r.sell),
        strong_sell: rs.as_ref().and_then(|r| r.strong_sell),
        income_statements,
        balance_sheets,
        cashflows,
    }
}

pub(crate) fn map_income_rows(
    rows: Vec<yfinance_rs::fundamentals::IncomeStatementRow>,
    limit: usize,
) -> Vec<IncomeRowDto> {
    rows.into_iter()
        .take(limit)
        .map(|r| IncomeRowDto {
            period: r.period.to_string(),
            total_revenue: r.total_revenue.as_ref().and_then(|m| to_f64(&m.amount())),
            gross_profit: r.gross_profit.as_ref().and_then(|m| to_f64(&m.amount())),
            operating_income: r.operating_income.as_ref().and_then(|m| to_f64(&m.amount())),
            net_income: r.net_income.as_ref().and_then(|m| to_f64(&m.amount())),
        })
        .collect()
}

pub(crate) fn map_balance_rows(
    rows: Vec<yfinance_rs::fundamentals::BalanceSheetRow>,
    limit: usize,
) -> Vec<BalanceRowDto> {
    rows.into_iter()
        .take(limit)
        .map(|r| BalanceRowDto {
            period: r.period.to_string(),
            total_assets: r.total_assets.as_ref().and_then(|m| to_f64(&m.amount())),
            total_liabilities: r.total_liabilities.as_ref().and_then(|m| to_f64(&m.amount())),
            total_equity: r.total_equity.as_ref().and_then(|m| to_f64(&m.amount())),
            cash: r.cash.as_ref().and_then(|m| to_f64(&m.amount())),
            long_term_debt: r.long_term_debt.as_ref().and_then(|m| to_f64(&m.amount())),
        })
        .collect()
}

pub(crate) fn map_cashflow_rows(
    rows: Vec<yfinance_rs::fundamentals::CashflowRow>,
    limit: usize,
) -> Vec<CashflowRowDto> {
    rows.into_iter()
        .take(limit)
        .map(|r| CashflowRowDto {
            period: r.period.to_string(),
            operating_cashflow: r.operating_cashflow.as_ref().and_then(|m| to_f64(&m.amount())),
            capital_expenditures: r.capital_expenditures.as_ref().and_then(|m| to_f64(&m.amount())),
            free_cash_flow: r.free_cash_flow.as_ref().and_then(|m| to_f64(&m.amount())),
        })
        .collect()
}

/// Fetches company profile and key valuation/fundamental statistics.
pub async fn fetch_company_fundamentals(
    client: &YfClient,
    symbol: String,
) -> Result<CompanyFundamentals, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);
    let (info_res, inc_res, bal_res, cf_res) = tokio::join!(
        ticker.info(),
        with_timeout(ticker.income_stmt(None)),
        with_timeout(ticker.balance_sheet(None)),
        with_timeout(ticker.cashflow(None))
    );

    let info = info_res.map_err(|e| format!("获取基本面数据失败: {e}"))?;

    let income_statements = map_income_rows(inc_res.unwrap_or_default(), 5);
    let balance_sheets = map_balance_rows(bal_res.unwrap_or_default(), 5);
    let cashflows = map_cashflow_rows(cf_res.unwrap_or_default(), 5);

    Ok(map_info_to_fundamentals(
        clean,
        info,
        income_statements,
        balance_sheets,
        cashflows,
    ))
}

/// Fetches only ticker.info() (company profile, valuation, analyst target/rating), without financial statements.
pub async fn fetch_stock_info(
    client: &YfClient,
    symbol: String,
) -> Result<CompanyFundamentals, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);
    let info = ticker
        .info()
        .await
        .map_err(|e| format!("获取标的概况失败: {e}"))?;

    Ok(map_info_to_fundamentals(
        clean,
        info,
        Vec::new(),
        Vec::new(),
        Vec::new(),
    ))
}

/// Fetch annual or quarterly income statement independently.
pub async fn fetch_income_statement(
    client: &YfClient,
    symbol: String,
    quarterly: bool,
) -> Result<Vec<IncomeRowDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    let rows = if quarterly {
        ticker.quarterly_income_stmt(None).await
    } else {
        ticker.income_stmt(None).await
    }
    .unwrap_or_default();

    Ok(map_income_rows(rows, if quarterly { 6 } else { 5 }))
}

/// Fetch annual or quarterly balance sheet independently.
pub async fn fetch_balance_sheet(
    client: &YfClient,
    symbol: String,
    quarterly: bool,
) -> Result<Vec<BalanceRowDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    let rows = if quarterly {
        ticker.quarterly_balance_sheet(None).await
    } else {
        ticker.balance_sheet(None).await
    }
    .unwrap_or_default();

    Ok(map_balance_rows(rows, if quarterly { 6 } else { 5 }))
}

/// Fetch annual or quarterly cashflow statement independently.
pub async fn fetch_cashflow_statement(
    client: &YfClient,
    symbol: String,
    quarterly: bool,
) -> Result<Vec<CashflowRowDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    let rows = if quarterly {
        ticker.quarterly_cashflow(None).await
    } else {
        ticker.cashflow(None).await
    }
    .unwrap_or_default();

    Ok(map_cashflow_rows(rows, if quarterly { 6 } else { 5 }))
}
