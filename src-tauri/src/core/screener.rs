use crate::core::to_f64;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use yfinance_rs::screener::{
    EquityQuery, EquitySector, EtfQuery, FundQuery, PercentPoints, PredefinedScreener, Region,
    ResultOffset, ScreenerBuilder, ScreenerCount, SortDirection, equity_fields, etf_fields,
    fund_fields,
};
use yfinance_rs::{DownloadBuilder, Interval, Range, YfClient};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenerItemDto {
    pub symbol: String,
    pub name: Option<String>,
    pub exchange: Option<String>,
    pub price: Option<f64>,
    pub change_percent: Option<f64>,
    pub volume: Option<u64>,
    pub market_cap: Option<f64>,
}

fn map_screener_results(results: Vec<yfinance_rs::screener::ScreenerResult>) -> Vec<ScreenerItemDto> {
    let mut out = Vec::new();
    for r in results {
        let Some(sym) = r
            .symbol
            .or_else(|| r.instrument.as_ref().map(|i| i.symbol.to_string()))
        else {
            continue;
        };
        out.push(ScreenerItemDto {
            symbol: sym,
            name: r.name,
            exchange: r.exchange_display.or(r.raw_exchange),
            price: r.price.as_ref().and_then(|p| to_f64(&p.amount())),
            change_percent: r.regular_market_change_percent,
            volume: r.regular_market_volume,
            market_cap: r.market_cap.as_ref().and_then(|m| to_f64(&m.amount())),
        });
    }
    out
}

/// Run any of the 19 predefined Yahoo Finance market screeners with pagination.
pub async fn fetch_screener(
    client: &YfClient,
    screener_id: String,
    offset: Option<u32>,
) -> Result<Vec<ScreenerItemDto>, String> {
    let predefined = match screener_id.as_str() {
        "aggressive_small_caps" => PredefinedScreener::AggressiveSmallCaps,
        "day_gainers" => PredefinedScreener::DayGainers,
        "day_losers" => PredefinedScreener::DayLosers,
        "growth_technology_stocks" => PredefinedScreener::GrowthTechnologyStocks,
        "most_actives" => PredefinedScreener::MostActives,
        "most_shorted_stocks" => PredefinedScreener::MostShortedStocks,
        "small_cap_gainers" => PredefinedScreener::SmallCapGainers,
        "undervalued_growth_stocks" => PredefinedScreener::UndervaluedGrowthStocks,
        "undervalued_large_caps" => PredefinedScreener::UndervaluedLargeCaps,
        "conservative_foreign_funds" => PredefinedScreener::ConservativeForeignFunds,
        "high_yield_bond" => PredefinedScreener::HighYieldBond,
        "portfolio_anchors" => PredefinedScreener::PortfolioAnchors,
        "solid_large_growth_funds" => PredefinedScreener::SolidLargeGrowthFunds,
        "solid_midcap_growth_funds" => PredefinedScreener::SolidMidcapGrowthFunds,
        "top_mutual_funds" => PredefinedScreener::TopMutualFunds,
        "top_etfs_us" => PredefinedScreener::TopEtfsUs,
        "top_performing_etfs" => PredefinedScreener::TopPerformingEtfs,
        "technology_etfs" => PredefinedScreener::TechnologyEtfs,
        "bond_etfs" => PredefinedScreener::BondEtfs,
        _ => PredefinedScreener::DayGainers,
    };

    let mut builder = ScreenerBuilder::predefined(client, predefined);
    if let Ok(cnt) = ScreenerCount::new(30) {
        builder = builder.count(cnt);
    }
    if let Some(off) = offset {
        builder = builder.offset(ResultOffset::new(off));
    }

    let resp = builder
        .fetch()
        .await
        .map_err(|e| format!("获取市场榜单失败: {e}"))?;

    let out = map_screener_results(resp.results);
    Ok(out)
}

/// Run a custom screener for Equity, ETF, or Mutual Fund with sorting and pagination.
pub async fn fetch_custom_screener(
    client: &YfClient,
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
    let kind = asset_type.as_deref().unwrap_or("equity");
    let dir = if sort_dir.as_deref() == Some("asc") {
        SortDirection::Asc
    } else {
        SortDirection::Desc
    };
    let count = ScreenerCount::new(30).map_err(|e| format!("分页参数错误: {e}"))?;
    let result_offset = ResultOffset::new(offset.unwrap_or(0));

    if kind == "etf" {
        let mut conditions = vec![etf_fields::REGION.eq(Region::Us)];
        if let Some(p) = min_price.filter(|&v| v.is_finite() && v > 0.0) {
            conditions.push(etf_fields::INTRADAY_PRICE.gte(p.round() as i64));
        }
        let query = EtfQuery::and(conditions).map_err(|e| format!("构造ETF筛选条件失败: {e}"))?;
        let sort_field = match sort_by.as_deref() {
            Some("percent_change") => etf_fields::PERCENT_CHANGE,
            Some("expense_ratio") => etf_fields::ANNUAL_REPORT_NET_EXPENSE_RATIO,
            _ => etf_fields::TICKER,
        };
        let resp = ScreenerBuilder::etf(&client, query)
            .sort_by(sort_field, dir)
            .count(count)
            .offset(result_offset)
            .fetch()
            .await
            .map_err(|e| format!("ETF选股失败: {e}"))?;
        return Ok(map_screener_results(resp.results));
    }

    if kind == "fund" {
        let mut conditions = Vec::new();
        if let Some(p) = min_price.filter(|&v| v.is_finite() && v > 0.0) {
            conditions.push(fund_fields::INTRADAY_PRICE.gte(p.round() as i64));
        }
        if conditions.is_empty() {
            conditions.push(fund_fields::INTRADAY_PRICE.gte(1));
        }
        let query = FundQuery::and(conditions).map_err(|e| format!("构造基金筛选条件失败: {e}"))?;
        let sort_field = match sort_by.as_deref() {
            Some("percent_change") => fund_fields::PERCENT_CHANGE,
            _ => fund_fields::FUND_NET_ASSETS,
        };
        let resp = ScreenerBuilder::fund(&client, query)
            .sort_by(sort_field, dir)
            .count(count)
            .offset(result_offset)
            .fetch()
            .await
            .map_err(|e| format!("基金选股失败: {e}"))?;
        return Ok(map_screener_results(resp.results));
    }

    // Default: US Equity screener
    let mut conditions = vec![equity_fields::REGION.eq(Region::Us)];

    if let Some(cap_b) = min_market_cap_b.filter(|&v| v.is_finite() && v > 0.0) {
        conditions.push(equity_fields::INTRADAY_MARKET_CAP.gte((cap_b * 1_000_000_000.0) as u64));
    }
    if let Some(pe) = max_pe.filter(|&v| v.is_finite() && v > 0.0) {
        conditions.push(equity_fields::PE_RATIO_LAST_TWELVE_MONTHS.lte(pe.round() as i64));
    }
    if let Some(peg) = max_peg.filter(|&v| v.is_finite() && v > 0.0) {
        conditions.push(equity_fields::PEG_RATIO_5Y.lte(peg.round() as i64));
    }
    if let Some(chg) = min_change_pct.filter(|&v| v.is_finite()) {
        if let Ok(pct) = PercentPoints::new(chg) {
            conditions.push(equity_fields::PERCENT_CHANGE.gte(pct));
        }
    }
    if let Some(p) = min_price.filter(|&v| v.is_finite() && v > 0.0) {
        conditions.push(equity_fields::INTRADAY_PRICE.gte(p.round() as i64));
    }
    if let Some(vol) = min_volume.filter(|&v| v > 0) {
        conditions.push(equity_fields::DAY_VOLUME.gte(vol));
    }
    if let Some(ref sec_str) = sector {
        let matched_sector = match sec_str.as_str() {
            "Technology" => Some(EquitySector::Technology),
            "Healthcare" => Some(EquitySector::Healthcare),
            "FinancialServices" => Some(EquitySector::FinancialServices),
            "CommunicationServices" => Some(EquitySector::CommunicationServices),
            "Industrials" => Some(EquitySector::Industrials),
            "Energy" => Some(EquitySector::Energy),
            "Utilities" => Some(EquitySector::Utilities),
            "RealEstate" => Some(EquitySector::RealEstate),
            "BasicMaterials" => Some(EquitySector::BasicMaterials),
            _ => None,
        };
        if let Some(s) = matched_sector {
            conditions.push(equity_fields::SECTOR.eq(s));
        }
    }

    let sort_field = match sort_by.as_deref() {
        Some("percent_change") => equity_fields::PERCENT_CHANGE_SORT,
        Some("volume") => equity_fields::DAY_VOLUME_SORT,
        Some("ticker") => equity_fields::TICKER,
        _ => equity_fields::PERCENT_CHANGE_SORT,
    };

    let query = EquityQuery::and(conditions).map_err(|e| format!("构造选股条件失败: {e}"))?;
    let resp = ScreenerBuilder::equity(&client, query)
        .sort_by(sort_field, dir)
        .count(count)
        .offset(result_offset)
        .fetch()
        .await
        .map_err(|e| format!("自定义选股失败: {e}"))?;

    let out = map_screener_results(resp.results);
    Ok(out)
}

/// Batch download historical closing prices for multiple symbols for return comparison.
pub async fn fetch_multi_history(
    client: &YfClient,
    symbols: Vec<String>,
    range: String,
    auto_adjust: Option<bool>,
) -> Result<HashMap<String, Vec<crate::core::quotes::HistoryCandle>>, String> {
    let mut seen = HashSet::new();
    let mut clean_syms: Vec<String> = symbols
        .into_iter()
        .map(|s| s.trim().to_uppercase())
        .filter(|s| !s.is_empty() && seen.insert(s.clone()))
        .collect();
    clean_syms.truncate(200);

    if clean_syms.is_empty() {
        return Ok(HashMap::new());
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

    let mut out: HashMap<String, Vec<crate::core::quotes::HistoryCandle>> =
        HashMap::with_capacity(clean_syms.len());

    let use_auto_adjust = auto_adjust.unwrap_or(true);
    for chunk in clean_syms.chunks(20) {
        let mut builder = DownloadBuilder::new(client)
            .symbols(chunk.to_vec())
            .range(yf_range)
            .interval(Interval::D1);
        if !use_auto_adjust {
            builder = builder.unadjusted();
        }
        let resp = builder
            .run()
            .await
            .map_err(|e| format!("批量下载历史行情失败: {e}"))?;

        for entry in resp.entries {
            let sym = entry.instrument.symbol.to_string();
            let mut candles = Vec::with_capacity(entry.history.candles.len());
            for c in entry.history.candles {
                let Some(open) = to_f64(&c.ohlc.open) else { continue };
                let Some(high) = to_f64(&c.ohlc.high) else { continue };
                let Some(low) = to_f64(&c.ohlc.low) else { continue };
                let Some(close) = to_f64(&c.ohlc.close) else { continue };
                candles.push(crate::core::quotes::HistoryCandle {
                    date: c.ts.format("%Y-%m-%d").to_string(),
                    open,
                    high,
                    low,
                    close,
                    volume: c.volume.as_ref().and_then(to_f64),
                });
            }
            out.insert(sym, candles);
        }
    }

    Ok(out)
}
