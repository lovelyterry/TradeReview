import type { Trade } from '../types/ledger';
import type { HistoryCandle } from '../composables/useQuotes';
import { calcBlackScholesPrice } from './optionsMath';
import {
  getUnderlyingSymbol,
  isOptionSymbol,
  isNonSecuritiesItem,
  parseOptionExpiryDate,
  parseOptionStrike
} from './parser';

interface DailyPriceSeries {
  dates: string[];
  closes: number[];
  hv20s: number[];
}

const DEFAULT_HV = 0.35;
const MS_PER_YEAR = 365 * 86400 * 1000;

function parseDateMs(dateStr: string): number {
  const ms = Date.parse(`${dateStr}T16:00:00Z`);
  return Number.isFinite(ms) ? ms : 0;
}

function parseOptionSide(sym: string, desc?: string | null): 'CALL' | 'PUT' {
  const s = sym.toUpperCase();
  if (/\d{6}C\d+/.test(s) || /\sC\b/.test(s)) return 'CALL';
  if (/\d{6}P\d+/.test(s) || /\sP\b/.test(s)) return 'PUT';
  const d = (desc || '').toUpperCase();
  if (/\bCALL\b|\sC\b/.test(d)) return 'CALL';
  return 'PUT';
}

function buildDailySeries(candles: HistoryCandle[]): DailyPriceSeries | null {
  if (!candles || !candles.length) return null;
  const sorted = [...candles]
    .filter(c => c.date && Number.isFinite(c.close) && c.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!sorted.length) return null;

  const dates: string[] = [];
  const closes: number[] = [];
  const hv20s: number[] = [];
  const logReturns: number[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const c = sorted[i];
    dates.push(c.date);
    closes.push(c.close);

    if (i > 0) {
      logReturns.push(Math.log(c.close / sorted[i - 1].close));
    }

    const retCount = logReturns.length;
    if (retCount >= 5) {
      const start = Math.max(0, retCount - 20);
      const winLen = retCount - start;
      let sum = 0;
      for (let j = start; j < retCount; j++) {
        sum += logReturns[j];
      }
      const mean = sum / winLen;
      let sqSum = 0;
      for (let j = start; j < retCount; j++) {
        const diff = logReturns[j] - mean;
        sqSum += diff * diff;
      }
      const variance = sqSum / Math.max(1, winLen - 1);
      const annHv = Math.sqrt(variance * 252);
      hv20s.push(Math.min(1.5, Math.max(0.12, Number.isFinite(annHv) ? annHv : DEFAULT_HV)));
    } else {
      hv20s.push(DEFAULT_HV);
    }
  }

  return { dates, closes, hv20s };
}

function lookupOnOrBefore(series: DailyPriceSeries | undefined, targetDate: string): { close: number; hv20: number } | null {
  if (!series || !series.dates.length) return null;
  const { dates, closes, hv20s } = series;
  if (targetDate < dates[0]) return null;
  if (targetDate >= dates[dates.length - 1]) {
    const last = dates.length - 1;
    return { close: closes[last], hv20: hv20s[last] };
  }
  let lo = 0;
  let hi = dates.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (dates[mid] <= targetDate) lo = mid + 1;
    else hi = mid - 1;
  }
  return hi >= 0 ? { close: closes[hi], hv20: hv20s[hi] } : null;
}

export interface MtMParams {
  trades: Trade[];
  timelineDates: string[];
  historyMap: Record<string, HistoryCandle[]>;
  liveQuotes: Record<string, { price?: number | null }>;
  liveOptionMarks: Record<string, number | null>;
}

/**
 * 按持仓数量同向累加、反向按比例扣减（或反手重算）的通用持仓成本更新器
 */
function applyPositionTrade(
  cur: { qty: number; basis: number },
  qty: number,
  basisDelta: number
): void {
  if ((cur.qty >= 0 && qty > 0) || (cur.qty <= 0 && qty < 0)) {
    cur.qty += qty;
    cur.basis += basisDelta;
    return;
  }
  const remainingQty = cur.qty + qty;
  if (Math.abs(remainingQty) < 1e-6) {
    cur.qty = 0;
    cur.basis = 0;
  } else if (Math.sign(remainingQty) === Math.sign(cur.qty)) {
    cur.basis *= remainingQty / cur.qty;
    cur.qty = remainingQty;
  } else {
    const ratio = Math.abs(remainingQty) / Math.abs(qty);
    cur.qty = remainingQty;
    cur.basis = basisDelta * ratio;
  }
}

/**
 * 计算每日收盘的未实现浮动盈亏（正股按历史/实时收盘价，期权历史按 Black-Scholes + HV20，最新日优先实时 Mark 价）
 */
export function computeDailyMtMUnrealizedMap(params: MtMParams): Map<string, number> {
  const { trades, timelineDates, historyMap, liveQuotes, liveOptionMarks } = params;
  const result = new Map<string, number>();
  if (!timelineDates.length) return result;

  const seriesBySym: Record<string, DailyPriceSeries> = {};
  for (const [sym, candles] of Object.entries(historyMap)) {
    const built = buildDailySeries(candles);
    if (built) seriesBySym[sym.toUpperCase()] = built;
  }

  const sortedTrades = [...trades]
    .filter(t => t['日期'])
    .sort((a, b) => String(a['日期']).localeCompare(String(b['日期'])));

  const stockPos = new Map<string, { qty: number; cost: number }>();
  const optPos = new Map<
    string,
    {
      underlying: string;
      qty: number;
      netPremium: number;
      expiryDate: string | null;
      expiryMs: number;
      strike: number | null;
      side: 'CALL' | 'PUT';
    }
  >();

  let tradeIdx = 0;
  const lastIdx = timelineDates.length - 1;

  for (let di = 0; di < timelineDates.length; di++) {
    const dateStr = timelineDates[di];
    const isLastDay = di === lastIdx;

    while (tradeIdx < sortedTrades.length && String(sortedTrades[tradeIdx]['日期']).slice(0, 10) <= dateStr) {
      const t = sortedTrades[tradeIdx++];
      const rawSym = String(t['代码'] || '').trim();
      const typeStr = String(t['交易类型'] || '');
      if (!rawSym || isNonSecuritiesItem(rawSym)) continue;

      const qty = Number(t['数量'] || 0);
      if (qty === 0) continue;

      const netAmt = Number(t['净额'] ?? t['总额'] ?? 0);

      if (isOptionSymbol(rawSym)) {
        const cur = optPos.get(rawSym) || {
          underlying: getUnderlyingSymbol(rawSym).toUpperCase(),
          qty: 0,
          netPremium: 0,
          expiryDate: parseOptionExpiryDate(rawSym),
          expiryMs: 0,
          strike: parseOptionStrike(rawSym),
          side: parseOptionSide(rawSym, t['说明'])
        };
        if (cur.expiryDate && !cur.expiryMs) {
          cur.expiryMs = parseDateMs(cur.expiryDate);
        }
        const pos = { qty: cur.qty, basis: cur.netPremium };
        applyPositionTrade(pos, qty, netAmt);
        cur.qty = pos.qty;
        cur.netPremium = pos.basis;
        if (Math.abs(cur.qty) < 1e-6) {
          optPos.delete(rawSym);
        } else {
          optPos.set(rawSym, cur);
        }
      } else {
        const sym = getUnderlyingSymbol(rawSym).toUpperCase();
        const cur = stockPos.get(sym) || { qty: 0, cost: 0 };
        if (typeStr === '拆股' || typeStr === 'Split') {
          cur.qty += qty;
        } else {
          const pos = { qty: cur.qty, basis: cur.cost };
          applyPositionTrade(pos, qty, -netAmt);
          cur.qty = pos.qty;
          cur.cost = pos.basis;
        }
        if (Math.abs(cur.qty) < 1e-6) {
          stockPos.delete(sym);
        } else {
          stockPos.set(sym, cur);
        }
      }
    }

    // 清理已过期期权（到期日当天已由 dayDetailMap 结算为已实现收益，避免重复计入）
    for (const [optSym, op] of optPos.entries()) {
      if (op.expiryDate && dateStr >= op.expiryDate) {
        optPos.delete(optSym);
      }
    }

    let dayUnrealized = 0;

    // 1. 正股未实现浮盈亏
    for (const [sym, sp] of stockPos.entries()) {
      if (Math.abs(sp.qty) < 1e-6) continue;
      const avg = sp.cost / sp.qty;
      let price: number | null = null;
      if (isLastDay) {
        const live = liveQuotes[sym]?.price;
        if (live != null && Number.isFinite(live) && live > 0) price = live;
      }
      if (price == null) {
        const snap = lookupOnOrBefore(seriesBySym[sym], dateStr);
        if (snap) price = snap.close;
      }
      if (price != null) {
        dayUnrealized += (price - avg) * sp.qty;
      }
    }

    // 2. 期权未实现浮盈亏（最新日优先实时 Mark，历史日期用 Black-Scholes + HV20）
    const dayMs = parseDateMs(dateStr);
    for (const [optSym, op] of optPos.entries()) {
      if (Math.abs(op.qty) < 1e-6) continue;
      let mark: number | null = null;
      if (isLastDay && liveOptionMarks[optSym] != null) {
        mark = liveOptionMarks[optSym]!;
      } else if (op.strike != null && op.expiryMs > 0) {
        const snap = lookupOnOrBefore(seriesBySym[op.underlying], dateStr);
        if (snap) {
          const timeYears = Math.max(0, (op.expiryMs - dayMs) / MS_PER_YEAR);
          mark = calcBlackScholesPrice({
            spot: snap.close,
            strike: op.strike,
            timeYears,
            iv: snap.hv20,
            side: op.side,
            riskFreeRate: 0.043
          });
        }
      }
      if (mark != null) {
        dayUnrealized += op.netPremium + mark * op.qty * 100;
      }
    }

    result.set(dateStr, dayUnrealized);
  }

  return result;
}
