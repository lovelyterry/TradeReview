use crate::core::{to_f64, with_timeout};
use chrono::{DateTime, NaiveDate, Utc};
use serde::Serialize;
use yfinance_rs::{Action, Interval, Range, Ticker, YfClient, search};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResultDto {
    pub symbol: String,
    pub name: Option<String>,
    pub exchange: Option<String>,
    pub kind: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OptionContractDto {
    pub contract_symbol: Option<String>,
    pub side: String,
    pub strike: f64,
    pub expiration_date: String,
    pub price: Option<f64>,
    pub bid: Option<f64>,
    pub ask: Option<f64>,
    pub volume: Option<u64>,
    pub open_interest: Option<u64>,
    pub implied_volatility: Option<f64>,
    pub in_the_money: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OptionChainFullDto {
    pub symbol: String,
    pub expirations: Vec<String>,
    pub selected_expiry: Option<String>,
    pub calls: Vec<OptionContractDto>,
    pub puts: Vec<OptionContractDto>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MajorHolderDto {
    pub category: String,
    pub value: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstitutionalHolderDto {
    pub holder: String,
    pub shares: Option<u64>,
    pub date_reported: String,
    pub pct_held: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HoldersDataDto {
    pub major_holders: Vec<MajorHolderDto>,
    pub institutional_holders: Vec<InstitutionalHolderDto>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CorporateActionDto {
    pub kind: String,
    pub date: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuarterlyFinancialsDto {
    pub income_statements: Vec<crate::core::quotes::IncomeRowDto>,
    pub balance_sheets: Vec<crate::core::quotes::BalanceRowDto>,
    pub cashflows: Vec<crate::core::quotes::CashflowRowDto>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EarningsQuarterEpsDto {
    pub period: String,
    pub actual: Option<f64>,
    pub estimate: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EarningsQuarterDto {
    pub period: String,
    pub revenue: Option<f64>,
    pub earnings: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpgradeDowngradeDto {
    pub date: String,
    pub firm: Option<String>,
    pub from_grade: Option<String>,
    pub to_grade: Option<String>,
    pub action: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EsgScoresDto {
    pub environmental: Option<f64>,
    pub social: Option<f64>,
    pub governance: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EsgInvolvementDto {
    pub category: String,
    pub score: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EarningsYearDto {
    pub year: String,
    pub revenue: Option<f64>,
    pub earnings: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EarningsTrendDto {
    pub period: String,
    pub growth: Option<f64>,
    pub eps_avg: Option<f64>,
    pub eps_low: Option<f64>,
    pub eps_high: Option<f64>,
    pub num_analysts: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecommendationHistoryDto {
    pub period: String,
    pub strong_buy: Option<u32>,
    pub buy: Option<u32>,
    pub hold: Option<u32>,
    pub sell: Option<u32>,
    pub strong_sell: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareCountDto {
    pub date: String,
    pub shares: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalysisAndEsgDto {
    pub yearly_earnings: Vec<EarningsYearDto>,
    pub quarterly_earnings: Vec<EarningsQuarterDto>,
    pub quarterly_eps: Vec<EarningsQuarterEpsDto>,
    pub earnings_trend: Vec<EarningsTrendDto>,
    pub recommendations_history: Vec<RecommendationHistoryDto>,
    pub upgrades_downgrades: Vec<UpgradeDowngradeDto>,
    pub shares_history: Vec<ShareCountDto>,
    pub quarterly_shares_history: Vec<ShareCountDto>,
    pub esg: Option<EsgScoresDto>,
    pub esg_involvement: Vec<EsgInvolvementDto>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InsiderTransactionDto {
    pub insider: String,
    pub position: String,
    pub transaction_type: String,
    pub shares: Option<u64>,
    pub value: Option<f64>,
    pub date: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InsiderRosterDto {
    pub name: String,
    pub position: String,
    pub most_recent_transaction: String,
    pub latest_transaction_date: String,
    pub shares_owned_directly: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetInsiderActivityDto {
    pub period: String,
    pub buy_shares: Option<u64>,
    pub buy_count: Option<u64>,
    pub sell_shares: Option<u64>,
    pub sell_count: Option<u64>,
    pub net_shares: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InsiderAndFundsDto {
    pub insider_transactions: Vec<InsiderTransactionDto>,
    pub insider_roster: Vec<InsiderRosterDto>,
    pub net_activity: Option<NetInsiderActivityDto>,
    pub mutual_fund_holders: Vec<InstitutionalHolderDto>,
}

/// Search tickers by symbol or company keyword.
pub async fn search_symbols(
    client: &YfClient,
    query: String,
) -> Result<Vec<SearchResultDto>, String> {
    let q = query.trim();
    if q.is_empty() {
        return Ok(Vec::new());
    }

    let resp = search(client, q)
        .await
        .map_err(|e| format!("搜索标的失败: {e}"))?;

    let mut out = Vec::new();
    for item in resp.results.into_iter().take(15) {
        out.push(SearchResultDto {
            symbol: item.instrument.symbol.to_string(),
            name: item.name,
            exchange: item.instrument.exchange.map(|e| e.to_string()),
            kind: format!("{:?}", item.instrument.kind),
        });
    }
    Ok(out)
}

/// Fetch all expiration dates and the option chain for a selected expiry (or nearest expiry).
pub async fn fetch_option_chain_full(
    client: &YfClient,
    symbol: String,
    expiry_date: Option<String>,
) -> Result<OptionChainFullDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);

    let parsed_req_ts = expiry_date.as_ref().and_then(|exp_str| {
        NaiveDate::parse_from_str(exp_str.trim(), "%Y-%m-%d")
            .ok()
            .and_then(|d| d.and_hms_opt(0, 0, 0).map(|dt| dt.and_utc().timestamp()))
    });

    let (exp_timestamps, chain_opt) = if let Some(req_ts) = parsed_req_ts {
        // 并发获取到期日列表与目标到期日期权链，减少一倍 RTT
        let (exp_res, chain_res) = tokio::join!(ticker.options(), ticker.option_chain(Some(req_ts)));
        let exp_ts = exp_res.map_err(|e| format!("获取期权到期日失败: {e}"))?;
        let chain = chain_res.map_err(|e| format!("获取期权链失败: {e}"))?;
        (exp_ts, Some((req_ts, chain)))
    } else {
        let exp_ts = ticker
            .options()
            .await
            .map_err(|e| format!("获取期权到期日失败: {e}"))?;
        if let Some(&first_ts) = exp_ts.first() {
            let chain = ticker
                .option_chain(Some(first_ts))
                .await
                .map_err(|e| format!("获取期权链失败: {e}"))?;
            (exp_ts, Some((first_ts, chain)))
        } else {
            (exp_ts, None)
        }
    };

    let expirations: Vec<String> = exp_timestamps
        .iter()
        .filter_map(|&ts| {
            DateTime::<Utc>::from_timestamp(ts, 0).map(|dt| dt.format("%Y-%m-%d").to_string())
        })
        .collect();

    let Some((target_ts, chain)) = chain_opt else {
        return Ok(OptionChainFullDto {
            symbol: clean,
            expirations,
            selected_expiry: None,
            calls: Vec::new(),
            puts: Vec::new(),
        });
    };

    let selected_expiry = DateTime::<Utc>::from_timestamp(target_ts, 0)
        .map(|dt| dt.format("%Y-%m-%d").to_string());

    let mut calls = Vec::with_capacity(chain.contracts.len() / 2);
    let mut puts = Vec::with_capacity(chain.contracts.len() / 2);

    for c in chain.contracts {
        let Some(strike) = to_f64(&c.key.strike.amount()) else {
            continue;
        };
        let is_call = c.key.side.as_str() == "CALL";
        let dto = OptionContractDto {
            contract_symbol: c.key.contract_instrument.map(|i| i.symbol.to_string()),
            side: if is_call { "CALL".to_string() } else { "PUT".to_string() },
            strike,
            expiration_date: c.key.expiration_date.to_string(),
            price: c.price.as_ref().and_then(to_f64),
            bid: c.bid.as_ref().and_then(to_f64),
            ask: c.ask.as_ref().and_then(to_f64),
            volume: c.volume,
            open_interest: c.open_interest,
            implied_volatility: c.implied_volatility.as_ref().and_then(to_f64),
            in_the_money: c.in_the_money,
        };
        if is_call {
            calls.push(dto);
        } else {
            puts.push(dto);
        }
    }

    calls.sort_by(|a, b| a.strike.partial_cmp(&b.strike).unwrap_or(std::cmp::Ordering::Equal));
    puts.sort_by(|a, b| a.strike.partial_cmp(&b.strike).unwrap_or(std::cmp::Ordering::Equal));

    let out = OptionChainFullDto {
        symbol: clean,
        expirations,
        selected_expiry,
        calls,
        puts,
    };
    Ok(out)
}

/// Fetch major holders and institutional holders concurrently.
pub async fn fetch_stock_holders(
    client: &YfClient,
    symbol: String,
) -> Result<HoldersDataDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);
    let (maj_res, inst_res) = tokio::join!(
        with_timeout(ticker.major_holders()),
        with_timeout(ticker.institutional_holders())
    );

    let major_holders = maj_res
        .unwrap_or_default()
        .into_iter()
        .map(|m| MajorHolderDto {
            category: m.category,
            value: to_f64(&m.value),
        })
        .collect();

    let institutional_holders = inst_res
        .unwrap_or_default()
        .into_iter()
        .map(|h| InstitutionalHolderDto {
            holder: h.holder,
            shares: h.shares,
            date_reported: h.date_reported.to_string(),
            pct_held: h.pct_held.as_ref().and_then(to_f64),
        })
        .collect();

    let out = HoldersDataDto {
        major_holders,
        institutional_holders,
    };
    Ok(out)
}

/// Fetch corporate actions (dividends & splits).
pub async fn fetch_stock_actions(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<CorporateActionDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Ok(Vec::new());
    }

    let ticker = Ticker::new(client, &clean);
    let actions = ticker
        .actions(Some(Range::Y5))
        .await
        .map_err(|e| format!("获取分红拆股记录失败: {e}"))?;

    let mut out = Vec::new();
    for a in actions {
        match a {
            Action::Dividend { date, amount } => {
                let amt = to_f64(&amount.amount())
                    .map(|v| format!("${v:.4}/股"))
                    .unwrap_or_default();
                out.push(CorporateActionDto {
                    kind: "分红".to_string(),
                    date: date.to_string(),
                    detail: amt,
                });
            }
            Action::Split {
                date,
                numerator,
                denominator,
            } => {
                out.push(CorporateActionDto {
                    kind: "拆股".to_string(),
                    date: date.to_string(),
                    detail: format!("{numerator}:{denominator}"),
                });
            }
            Action::CapitalGain { date, gain } => {
                let g = to_f64(&gain.amount())
                    .map(|v| format!("${v:.4}"))
                    .unwrap_or_default();
                out.push(CorporateActionDto {
                    kind: "资本利得".to_string(),
                    date: date.to_string(),
                    detail: g,
                });
            }
            _ => {}
        }
    }

    out.sort_by(|a, b| b.date.cmp(&a.date));
    Ok(out)
}

/// Fetch history with support for intraday intervals (1d/5d/1m/3m/6m/1y/2y/5y/ytd/max), prepost, and auto_adjust.
pub async fn fetch_market_chart(
    client: &YfClient,
    symbol: String,
    range: String,
    prepost: Option<bool>,
    auto_adjust: Option<bool>,
    adjust_mode: Option<String>,
) -> Result<Vec<crate::core::quotes::HistoryCandle>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let (yf_range, yf_interval) = match range.as_str() {
        "1d" => (Range::D1, Interval::I5m),
        "5d" => (Range::D5, Interval::I15m),
        "day_k" => (Range::Y2, Interval::D1),
        "week_k" => (Range::Y10, Interval::W1),
        "month_k" => (Range::Max, Interval::M1),
        "quarter_k" => (Range::Max, Interval::M3),
        "year_k" => (Range::Max, Interval::M1),
        "1m_k" => (Range::D5, Interval::I1m),
        "2m_k" => (Range::D5, Interval::I2m),
        "5m_k" => (Range::M1, Interval::I5m),
        "15m_k" => (Range::M1, Interval::I15m),
        "30m_k" => (Range::M1, Interval::I30m),
        "90m_k" => (Range::M1, Interval::I90m),
        "1h_k" => (Range::M3, Interval::I1h),
        "1m" => (Range::M1, Interval::D1),
        "3m" => (Range::M3, Interval::D1),
        "6m" => (Range::M6, Interval::D1),
        "1y" => (Range::Y1, Interval::D1),
        "2y" => (Range::Y2, Interval::D1),
        "5y" => (Range::Y5, Interval::W1),
        "10y" => (Range::Y10, Interval::M1),
        "ytd" => (Range::Ytd, Interval::D1),
        "max" => (Range::Max, Interval::M1),
        _ => (Range::Y1, Interval::D1),
    };

    let mode = match adjust_mode.as_deref() {
        Some("backward") => "backward",
        Some("none") => "none",
        Some("forward") => "forward",
        _ => {
            if auto_adjust.unwrap_or(true) {
                "forward"
            } else {
                "none"
            }
        }
    };

    let use_prepost = prepost.unwrap_or(true);
    let ticker = Ticker::new(client, &clean);
    let candles = ticker
        .history_builder()
        .range(yf_range)
        .interval(yf_interval)
        .auto_adjust(mode != "none")
        .prepost(use_prepost)
        .actions(true)
        .fetch()
        .await
        .map_err(|e| format!("获取行情K线失败: {e}"))?;

    // 后复权：单次请求自带 close_unadj，以区间首根有效 K 线的 (不复权收盘 / 前复权收盘) 作为基准锚定因子
    let scale_factor = if mode == "backward" {
        let mut factor = 1.0_f64;
        for fc in &candles {
            let Some(f_close) = to_f64(&fc.ohlc.close) else { continue };
            let Some(u_money) = fc.close_unadj.as_ref() else { continue };
            let Some(u_close) = to_f64(u_money) else { continue };
            if f_close > 0.0 && u_close > 0.0 && (u_close / f_close).is_finite() {
                factor = u_close / f_close;
                break;
            }
        }
        factor
    } else {
        1.0_f64
    };

    let is_intraday = matches!(
        range.as_str(),
        "1d" | "5d" | "1m_k" | "2m_k" | "5m_k" | "15m_k" | "30m_k" | "90m_k" | "1h_k"
    );
    let mut out = Vec::with_capacity(candles.len());
    for c in candles {
        let Some(open) = to_f64(&c.ohlc.open) else { continue };
        let Some(high) = to_f64(&c.ohlc.high) else { continue };
        let Some(low) = to_f64(&c.ohlc.low) else { continue };
        let Some(close) = to_f64(&c.ohlc.close) else { continue };
        let volume = c.volume.as_ref().and_then(to_f64);
        let date = if is_intraday {
            c.ts.format("%m-%d %H:%M").to_string()
        } else {
            c.ts.format("%Y-%m-%d").to_string()
        };

        out.push(crate::core::quotes::HistoryCandle {
            date,
            open: open * scale_factor,
            high: high * scale_factor,
            low: low * scale_factor,
            close: close * scale_factor,
            volume,
        });
    }

    if range == "year_k" {
        let mut yearly: Vec<crate::core::quotes::HistoryCandle> = Vec::new();
        for item in out {
            let year_prefix = item.date.get(0..4).unwrap_or("");
            if let Some(last) = yearly.last_mut() {
                if last.date.get(0..4).unwrap_or("") == year_prefix {
                    last.date = item.date;
                    if item.high > last.high {
                        last.high = item.high;
                    }
                    if item.low < last.low {
                        last.low = item.low;
                    }
                    last.close = item.close;
                    last.volume = match (last.volume, item.volume) {
                        (Some(a), Some(b)) => Some(a + b),
                        (Some(a), None) => Some(a),
                        (None, Some(b)) => Some(b),
                        (None, None) => None,
                    };
                    continue;
                }
            }
            yearly.push(item);
        }
        return Ok(yearly);
    }

    Ok(out)
}

/// Fetch quarterly income statement, balance sheet, and cashflow concurrently.
pub async fn fetch_quarterly_financials(
    client: &YfClient,
    symbol: String,
) -> Result<QuarterlyFinancialsDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);
    let (inc_res, bal_res, cf_res) = tokio::join!(
        with_timeout(ticker.quarterly_income_stmt(None)),
        with_timeout(ticker.quarterly_balance_sheet(None)),
        with_timeout(ticker.quarterly_cashflow(None))
    );

    let income_statements = crate::core::quotes::map_income_rows(inc_res.unwrap_or_default(), 6);
    let balance_sheets = crate::core::quotes::map_balance_rows(bal_res.unwrap_or_default(), 6);
    let cashflows = crate::core::quotes::map_cashflow_rows(cf_res.unwrap_or_default(), 6);

    Ok(QuarterlyFinancialsDto {
        income_statements,
        balance_sheets,
        cashflows,
    })
}

/// Fetch earnings, earnings trend, recommendations history, upgrades/downgrades, share counts, and ESG.
pub async fn fetch_stock_analysis_and_esg(
    client: &YfClient,
    symbol: String,
) -> Result<AnalysisAndEsgDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);
    let sub_timeout = std::time::Duration::from_secs(8);
    let (earn_res, trend_res, rec_res, upg_res, shares_res, q_shares_res, esg_res) = tokio::join!(
        async { tokio::time::timeout(sub_timeout, ticker.earnings(None)).await.ok().and_then(|r| r.ok()) },
        async { tokio::time::timeout(sub_timeout, ticker.earnings_trend(None)).await.ok().and_then(|r| r.ok()) },
        async { tokio::time::timeout(sub_timeout, ticker.recommendations()).await.ok().and_then(|r| r.ok()) },
        async { tokio::time::timeout(sub_timeout, ticker.upgrades_downgrades()).await.ok().and_then(|r| r.ok()) },
        async { tokio::time::timeout(sub_timeout, ticker.shares()).await.ok().and_then(|r| r.ok()) },
        async { tokio::time::timeout(sub_timeout, ticker.quarterly_shares()).await.ok().and_then(|r| r.ok()) },
        async { tokio::time::timeout(sub_timeout, ticker.sustainability()).await.ok().and_then(|r| r.ok()) }
    );

    let (yearly_earnings, quarterly_earnings, quarterly_eps) = match earn_res {
        Some(e) => (
            e.yearly
                .into_iter()
                .map(|y| EarningsYearDto {
                    year: y.year.to_string(),
                    revenue: y.revenue.as_ref().and_then(|m| to_f64(&m.amount())),
                    earnings: y.earnings.as_ref().and_then(|m| to_f64(&m.amount())),
                })
                .collect(),
            e.quarterly
                .into_iter()
                .map(|q| EarningsQuarterDto {
                    period: q.period.to_string(),
                    revenue: q.revenue.as_ref().and_then(|m| to_f64(&m.amount())),
                    earnings: q.earnings.as_ref().and_then(|m| to_f64(&m.amount())),
                })
                .collect(),
            e.quarterly_eps
                .into_iter()
                .map(|q| EarningsQuarterEpsDto {
                    period: q.period.to_string(),
                    actual: q.actual.as_ref().and_then(|p| to_f64(&p.amount())),
                    estimate: q.estimate.as_ref().and_then(|p| to_f64(&p.amount())),
                })
                .collect(),
        ),
        None => (Vec::new(), Vec::new(), Vec::new()),
    };

    let earnings_trend = trend_res
        .unwrap_or_default()
        .into_iter()
        .map(|t| EarningsTrendDto {
            period: t.period.to_string(),
            growth: t.growth.as_ref().and_then(to_f64),
            eps_avg: t
                .earnings_estimate
                .avg
                .as_ref()
                .and_then(|p| to_f64(&p.amount())),
            eps_low: t
                .earnings_estimate
                .low
                .as_ref()
                .and_then(|p| to_f64(&p.amount())),
            eps_high: t
                .earnings_estimate
                .high
                .as_ref()
                .and_then(|p| to_f64(&p.amount())),
            num_analysts: t.earnings_estimate.num_analysts,
        })
        .collect();

    let recommendations_history = rec_res
        .unwrap_or_default()
        .into_iter()
        .map(|r| RecommendationHistoryDto {
            period: r.period.to_string(),
            strong_buy: r.strong_buy,
            buy: r.buy,
            hold: r.hold,
            sell: r.sell,
            strong_sell: r.strong_sell,
        })
        .collect();

    let upgrades_downgrades = map_upgrades_downgrades(upg_res.unwrap_or_default());

    let shares_history = shares_res
        .unwrap_or_default()
        .into_iter()
        .map(|s| ShareCountDto {
            date: s.date.format("%Y-%m-%d").to_string(),
            shares: s.shares,
        })
        .collect();

    let quarterly_shares_history = q_shares_res
        .unwrap_or_default()
        .into_iter()
        .map(|s| ShareCountDto {
            date: s.date.format("%Y-%m-%d").to_string(),
            shares: s.shares,
        })
        .collect();

    let (esg, esg_involvement) = match esg_res {
        Some(s) => (
            s.scores.map(|sc| EsgScoresDto {
                environmental: sc.environmental.as_ref().and_then(to_f64),
                social: sc.social.as_ref().and_then(to_f64),
                governance: sc.governance.as_ref().and_then(to_f64),
            }),
            s.involvement
                .into_iter()
                .map(|inv| EsgInvolvementDto {
                    category: inv.category,
                    score: inv.score.as_ref().and_then(to_f64),
                })
                .collect(),
        ),
        None => (None, Vec::new()),
    };

    Ok(AnalysisAndEsgDto {
        yearly_earnings,
        quarterly_earnings,
        quarterly_eps,
        earnings_trend,
        recommendations_history,
        upgrades_downgrades,
        shares_history,
        quarterly_shares_history,
        esg,
        esg_involvement,
    })
}

/// Fetch insider transactions, insider roster, net insider purchase activity, and mutual fund holders.
pub async fn fetch_insider_and_funds(
    client: &YfClient,
    symbol: String,
) -> Result<InsiderAndFundsDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);
    let (tx_res, roster_res, net_res, fund_res) = tokio::join!(
        with_timeout(ticker.insider_transactions()),
        with_timeout(ticker.insider_roster_holders()),
        with_timeout(ticker.net_share_purchase_activity()),
        with_timeout(ticker.mutual_fund_holders())
    );

    let insider_transactions = tx_res
        .unwrap_or_default()
        .into_iter()
        .take(25)
        .map(|t| InsiderTransactionDto {
            insider: t.insider,
            position: t.position.to_string(),
            transaction_type: t.transaction_type.to_string(),
            shares: t.shares,
            value: t.value.as_ref().and_then(|m| to_f64(&m.amount())),
            date: t.transaction_date.to_string(),
        })
        .collect();

    let insider_roster = roster_res
        .unwrap_or_default()
        .into_iter()
        .take(20)
        .map(|r| InsiderRosterDto {
            name: r.name,
            position: r.position.to_string(),
            most_recent_transaction: r.most_recent_transaction.to_string(),
            latest_transaction_date: r.latest_transaction_date.to_string(),
            shares_owned_directly: r.shares_owned_directly,
        })
        .collect();

    let net_activity = net_res.flatten().map(|n| NetInsiderActivityDto {
        period: n.period.to_string(),
        buy_shares: n.buy_shares,
        buy_count: n.buy_count,
        sell_shares: n.sell_shares,
        sell_count: n.sell_count,
        net_shares: n.net_shares,
    });

    let mutual_fund_holders = fund_res
        .unwrap_or_default()
        .into_iter()
        .take(15)
        .map(|h| InstitutionalHolderDto {
            holder: h.holder,
            shares: h.shares,
            date_reported: h.date_reported.to_string(),
            pct_held: h.pct_held.as_ref().and_then(to_f64),
        })
        .collect();

    Ok(InsiderAndFundsDto {
        insider_transactions,
        insider_roster,
        net_activity,
        mutual_fund_holders,
    })
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryMetaDto {
    pub timezone: Option<String>,
    pub utc_offset_seconds: Option<i64>,
}

/// Fetch exchange timezone and UTC offset metadata for a symbol.
pub async fn fetch_history_metadata(
    client: &YfClient,
    symbol: String,
) -> Result<HistoryMetaDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }

    let ticker = Ticker::new(client, &clean);
    let meta = ticker
        .get_history_metadata(Some(Range::D1))
        .await
        .map_err(|e| format!("获取交易所时区失败: {e}"))?;

    Ok(HistoryMetaDto {
        timezone: meta.as_ref().and_then(|m| m.timezone.map(|tz| tz.to_string())),
        utc_offset_seconds: meta.and_then(|m| m.utc_offset_seconds),
    })
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EarningsDataDto {
    pub yearly_earnings: Vec<EarningsYearDto>,
    pub quarterly_earnings: Vec<EarningsQuarterDto>,
    pub quarterly_eps: Vec<EarningsQuarterEpsDto>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EsgDataDto {
    pub esg: Option<EsgScoresDto>,
    pub esg_involvement: Vec<EsgInvolvementDto>,
}

/// Fetch ticker.earnings(None) independently.
pub async fn fetch_stock_earnings(
    client: &YfClient,
    symbol: String,
) -> Result<EarningsDataDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    let (yearly_earnings, quarterly_earnings, quarterly_eps) = match ticker.earnings(None).await {
        Ok(e) => (
            e.yearly
                .into_iter()
                .map(|y| EarningsYearDto {
                    year: y.year.to_string(),
                    revenue: y.revenue.as_ref().and_then(|m| to_f64(&m.amount())),
                    earnings: y.earnings.as_ref().and_then(|m| to_f64(&m.amount())),
                })
                .collect(),
            e.quarterly
                .into_iter()
                .map(|q| EarningsQuarterDto {
                    period: q.period.to_string(),
                    revenue: q.revenue.as_ref().and_then(|m| to_f64(&m.amount())),
                    earnings: q.earnings.as_ref().and_then(|m| to_f64(&m.amount())),
                })
                .collect(),
            e.quarterly_eps
                .into_iter()
                .map(|q| EarningsQuarterEpsDto {
                    period: q.period.to_string(),
                    actual: q.actual.as_ref().and_then(|p| to_f64(&p.amount())),
                    estimate: q.estimate.as_ref().and_then(|p| to_f64(&p.amount())),
                })
                .collect(),
        ),
        Err(_) => (Vec::new(), Vec::new(), Vec::new()),
    };

    Ok(EarningsDataDto {
        yearly_earnings,
        quarterly_earnings,
        quarterly_eps,
    })
}

/// Fetch ticker.earnings_trend(None) independently.
pub async fn fetch_stock_earnings_trend(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<EarningsTrendDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .earnings_trend(None)
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|t| EarningsTrendDto {
            period: t.period.to_string(),
            growth: t.growth.as_ref().and_then(to_f64),
            eps_avg: t
                .earnings_estimate
                .avg
                .as_ref()
                .and_then(|p| to_f64(&p.amount())),
            eps_low: t
                .earnings_estimate
                .low
                .as_ref()
                .and_then(|p| to_f64(&p.amount())),
            eps_high: t
                .earnings_estimate
                .high
                .as_ref()
                .and_then(|p| to_f64(&p.amount())),
            num_analysts: t.earnings_estimate.num_analysts,
        })
        .collect())
}

/// Fetch ticker.recommendations() independently.
pub async fn fetch_stock_recommendations(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<RecommendationHistoryDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .recommendations()
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|r| RecommendationHistoryDto {
            period: r.period.to_string(),
            strong_buy: r.strong_buy,
            buy: r.buy,
            hold: r.hold,
            sell: r.sell,
            strong_sell: r.strong_sell,
        })
        .collect())
}

fn map_upgrades_downgrades(
    mut rows: Vec<yfinance_rs::analysis::UpgradeDowngradeRow>,
) -> Vec<UpgradeDowngradeDto> {
    rows.sort_by(|a, b| b.ts.cmp(&a.ts));
    rows.into_iter()
        .take(20)
        .map(|u| UpgradeDowngradeDto {
            date: u.ts.format("%Y-%m-%d").to_string(),
            firm: u.firm,
            from_grade: u.from_grade.map(|g| g.to_string()),
            to_grade: u.to_grade.map(|g| g.to_string()),
            action: u.action.map(|a| a.to_string()),
        })
        .collect()
}

/// Fetch ticker.upgrades_downgrades() independently.
pub async fn fetch_stock_upgrades_downgrades(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<UpgradeDowngradeDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(map_upgrades_downgrades(
        ticker.upgrades_downgrades().await.unwrap_or_default(),
    ))
}

/// Fetch ticker.sustainability() independently.
pub async fn fetch_stock_esg(
    client: &YfClient,
    symbol: String,
) -> Result<EsgDataDto, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    let (esg, esg_involvement) = match ticker.sustainability().await {
        Ok(s) => (
            s.scores.map(|sc| EsgScoresDto {
                environmental: sc.environmental.as_ref().and_then(to_f64),
                social: sc.social.as_ref().and_then(to_f64),
                governance: sc.governance.as_ref().and_then(to_f64),
            }),
            s.involvement
                .into_iter()
                .map(|inv| EsgInvolvementDto {
                    category: inv.category,
                    score: inv.score.as_ref().and_then(to_f64),
                })
                .collect(),
        ),
        Err(_) => (None, Vec::new()),
    };
    Ok(EsgDataDto {
        esg,
        esg_involvement,
    })
}

/// Fetch ticker.shares() or ticker.quarterly_shares() independently.
pub async fn fetch_stock_shares_history(
    client: &YfClient,
    symbol: String,
    quarterly: bool,
) -> Result<Vec<ShareCountDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    let rows = if quarterly {
        ticker.quarterly_shares().await
    } else {
        ticker.shares().await
    }
    .unwrap_or_default();

    Ok(rows
        .into_iter()
        .map(|s| ShareCountDto {
            date: s.date.format("%Y-%m-%d").to_string(),
            shares: s.shares,
        })
        .collect())
}

/// Fetch ticker.major_holders() independently.
pub async fn fetch_stock_major_holders(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<MajorHolderDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .major_holders()
        .await
        .unwrap_or_default()
        .into_iter()
        .map(|m| MajorHolderDto {
            category: m.category,
            value: to_f64(&m.value),
        })
        .collect())
}

/// Fetch ticker.institutional_holders() independently.
pub async fn fetch_stock_institutional_holders(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<InstitutionalHolderDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .institutional_holders()
        .await
        .unwrap_or_default()
        .into_iter()
        .take(15)
        .map(|h| InstitutionalHolderDto {
            holder: h.holder,
            shares: h.shares,
            date_reported: h.date_reported.to_string(),
            pct_held: h.pct_held.as_ref().and_then(to_f64),
        })
        .collect())
}

/// Fetch ticker.mutual_fund_holders() independently.
pub async fn fetch_stock_mutual_fund_holders(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<InstitutionalHolderDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .mutual_fund_holders()
        .await
        .unwrap_or_default()
        .into_iter()
        .take(15)
        .map(|h| InstitutionalHolderDto {
            holder: h.holder,
            shares: h.shares,
            date_reported: h.date_reported.to_string(),
            pct_held: h.pct_held.as_ref().and_then(to_f64),
        })
        .collect())
}

/// Fetch ticker.insider_transactions() independently.
pub async fn fetch_stock_insider_transactions(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<InsiderTransactionDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .insider_transactions()
        .await
        .unwrap_or_default()
        .into_iter()
        .take(25)
        .map(|t| InsiderTransactionDto {
            insider: t.insider,
            position: t.position.to_string(),
            transaction_type: t.transaction_type.to_string(),
            shares: t.shares,
            value: t.value.as_ref().and_then(|m| to_f64(&m.amount())),
            date: t.transaction_date.to_string(),
        })
        .collect())
}

/// Fetch ticker.insider_roster_holders() independently.
pub async fn fetch_stock_insider_roster(
    client: &YfClient,
    symbol: String,
) -> Result<Vec<InsiderRosterDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .insider_roster_holders()
        .await
        .unwrap_or_default()
        .into_iter()
        .take(20)
        .map(|r| InsiderRosterDto {
            name: r.name,
            position: r.position.to_string(),
            most_recent_transaction: r.most_recent_transaction.to_string(),
            latest_transaction_date: r.latest_transaction_date.to_string(),
            shares_owned_directly: r.shares_owned_directly,
        })
        .collect())
}

/// Fetch ticker.net_share_purchase_activity() independently.
pub async fn fetch_stock_net_insider_activity(
    client: &YfClient,
    symbol: String,
) -> Result<Option<NetInsiderActivityDto>, String> {
    let clean = symbol.trim().to_uppercase();
    if clean.is_empty() {
        return Err("标的代码不能为空".to_string());
    }
    let ticker = Ticker::new(client, &clean);
    Ok(ticker
        .net_share_purchase_activity()
        .await
        .ok()
        .flatten()
        .map(|n| NetInsiderActivityDto {
            period: n.period.to_string(),
            buy_shares: n.buy_shares,
            buy_count: n.buy_count,
            sell_shares: n.sell_shares,
            sell_count: n.sell_count,
            net_shares: n.net_shares,
        }))
}
