import {
  adx,
  atr,
  bearishengulfingpattern,
  bollingerbands,
  bullishengulfingpattern,
  cci,
  doji,
  donchianchannels,
  eveningstar,
  hammer,
  ichimokukinkouhyou,
  keltnerchannel,
  macd,
  mfi,
  morningstar,
  obv,
  psar,
  roc,
  rsi,
  shootingstar,
  sma,
  supertrend,
  vwap,
  williamsr
} from 'fast-technical-indicators';
import type { HistoryCandle } from '@/composables/useQuotes';

export interface FactorSignalTag {
  label: string;
  tone: 'bull' | 'bear' | 'warn' | 'neutral';
}

export interface FactorSnapshot {
  date: string;
  close: number;
  // 动量与震荡
  rsi14: number | null;
  roc5: number | null;
  roc20: number | null;
  cci20: number | null;
  wr14: number | null;
  macdHist: number | null;
  // 趋势与位置 (含 Alpha158 线性回归 & RSV)
  bias5: number | null;
  bias20: number | null;
  bias60: number | null;
  adx14: number | null;
  supertrendDir: number | null; // 1 = 多头, -1 = 空头
  rsv20: number | null; // 0~100
  beta20: number | null; // 20日线性回归斜率 (% / 天)
  rsqr20: number | null; // 20日线性趋势 R^2 (0~1)
  // 波动率与通道
  atr14: number | null;
  natr14: number | null; // ATR / close (%)
  bbPercentB: number | null; // 布林带 %B (0~1)
  bbWidth: number | null; // 布林带宽度 (%)
  // 量价关系
  volRatio20: number | null; // 当日成交量 / 20日均量
  mfi14: number | null;
  pvCorr20: number | null; // 20日收盘价与 log(成交量+1) 相关系数
  // K 线结构与跳空
  kmid: number | null; // (close - open) / open (%)
  klen: number | null; // (high - low) / open (%)
  kup: number | null; // 上影线比例 (%)
  klow: number | null; // 下影线比例 (%)
  gapPct: number | null; // (open - prevClose) / prevClose (%)
  // 扩展 Alpha158 & 统计风控因子
  rank20: number | null; // 20日自身历史价格分位 (0~100)
  rank60: number | null; // 60日自身历史价格分位 (0~100)
  imax20: number | null; // 距20日最高点天数
  imin20: number | null; // 距20日最低点天数
  imxd20: number | null; // (imax20 - imin20) / 20
  cntp20: number | null; // 过去20日上涨天数占比 (%)
  zscore20: number | null; // 20日均线标准差偏离倍数
  maxDd20: number | null; // 近20日最大回撤 (%)
  downsideVol20: number | null; // 20日年化下行波动率 (%)
  hv20: number | null; // 20日年化历史波动率 (%)
  // 支撑位与压力位 (Swing High/Low 聚类 + Pivot 兜底)
  supportLevel: number | null;
  resistanceLevel: number | null;
  supportDistPct: number | null;
  resistanceDistPct: number | null;
  // 综合评分与信号标签
  quantScore: number | null; // 0~100
  radarScores: {
    trend: number;
    momentum: number;
    position: number;
    volatility: number;
    volume: number;
    pattern: number;
  };
  signals: FactorSignalTag[];
}

export interface RelativeStrengthResult {
  alpha20: number | null; // 个股20日涨幅 - 基准20日涨幅 (%)
  betaBench20: number | null;
  corrBench20: number | null;
}

export interface PortfolioRiskMetrics {
  sharpe: number | null;
  sortino: number | null;
  calmar: number | null;
  maxDrawdownPct: number | null;
  maxDrawdownAmt: number | null;
}

export interface ChartFactorSeries {
  supertrend: (number | null)[];
  supertrendDir: (number | null)[];
  vwap: (number | null)[];
  atr14: (number | null)[];
  obv: (number | null)[];
  cci20: (number | null)[];
  adx14: (number | null)[];
  pdi14: (number | null)[];
  mdi14: (number | null)[];
  mfi14: (number | null)[];
  wr14: (number | null)[];
  psar: (number | null)[];
  donchianUpper: (number | null)[];
  donchianMid: (number | null)[];
  donchianLower: (number | null)[];
  keltnerUpper: (number | null)[];
  keltnerMid: (number | null)[];
  keltnerLower: (number | null)[];
  ichimokuConv: (number | null)[];
  ichimokuBase: (number | null)[];
  ichimokuSpanA: (number | null)[];
  ichimokuSpanB: (number | null)[];
}

/**
 * 将 fast-technical-indicators 输出数组左端补 null 对齐到原 K 线长度
 */
export function padLeft<T>(arr: T[], targetLen: number): (T | null)[] {
  if (targetLen <= 0) return [];
  const pad = targetLen - arr.length;
  if (pad > 0) {
    return [...new Array<null>(pad).fill(null), ...arr];
  }
  return arr.slice(arr.length - targetLen);
}

function safeFinite(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function lastOf<T>(arr: T[]): T | null {
  return arr.length > 0 ? arr[arr.length - 1] : null;
}

function calcLinearRegression(values: number[]): { slope: number; r2: number } | null {
  const n = values.length;
  if (n < 3) return null;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-12) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const meanY = sumY / n;
  const intercept = meanY - slope * (sumX / n);
  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const pred = slope * i + intercept;
    ssTot += (values[i] - meanY) ** 2;
    ssRes += (values[i] - pred) ** 2;
  }
  const r2 = ssTot > 1e-12 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0;
  return { slope, r2 };
}

function calcPearsonCorr(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const mx = sumX / n;
  const my = sumY / n;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  if (den < 1e-12) return null;
  return Math.max(-1, Math.min(1, num / den));
}

function sanitizeCandles(candles: HistoryCandle[]): HistoryCandle[] {
  return candles.filter(
    c =>
      c &&
      Number.isFinite(c.open) &&
      Number.isFinite(c.high) &&
      Number.isFinite(c.low) &&
      Number.isFinite(c.close) &&
      c.close > 0
  );
}

/**
 * 为 MarketWatchTab K 线图计算扩展技术指标序列（与 candles 等长，缺省前置 null）
 */
export function calcChartFactorSeries(
  rawCandles: HistoryCandle[],
  activeIndicators?: Set<string>
): ChartFactorSeries {
  const candles = sanitizeCandles(rawCandles);
  const len = candles.length;
  const empty = (): (number | null)[] => new Array(len).fill(null);
  const need = (name: string) => !activeIndicators || activeIndicators.has(name);

  if (len === 0) {
    return {
      supertrend: [],
      supertrendDir: [],
      vwap: [],
      atr14: [],
      obv: [],
      cci20: [],
      adx14: [],
      pdi14: [],
      mdi14: [],
      mfi14: [],
      wr14: [],
      psar: [],
      donchianUpper: [],
      donchianMid: [],
      donchianLower: [],
      keltnerUpper: [],
      keltnerMid: [],
      keltnerLower: [],
      ichimokuConv: [],
      ichimokuBase: [],
      ichimokuSpanA: [],
      ichimokuSpanB: []
    };
  }

  const high = candles.map(c => c.high);
  const low = candles.map(c => c.low);
  const close = candles.map(c => c.close);
  const volume = candles.map(c => Math.max(0, c.volume ?? 0));
  const hasVolume = volume.some(v => v > 0);

  let stVal = empty();
  let stDir = empty();
  if (need('supertrend') && len >= 12) {
    try {
      const res = supertrend({ period: 10, multiplier: 3, high, low, close });
      stVal = padLeft(res.map(r => safeFinite(r.supertrend)), len);
      stDir = padLeft(res.map(r => safeFinite(r.direction)), len);
    } catch {
      // ignore
    }
  }

  let vwapArr = empty();
  if (need('vwap') && hasVolume && len >= 2) {
    try {
      const res = vwap({ high, low, close, volume });
      vwapArr = padLeft(res.map(safeFinite), len);
    } catch {
      // ignore
    }
  }

  let atrArr = empty();
  if (need('atr') && len >= 15) {
    try {
      atrArr = padLeft(atr({ period: 14, high, low, close }).map(safeFinite), len);
    } catch {
      // ignore
    }
  }

  let obvArr = empty();
  if (need('obv') && hasVolume && len >= 2) {
    try {
      obvArr = padLeft(obv({ close, volume }).map(safeFinite), len);
    } catch {
      // ignore
    }
  }

  let cciArr = empty();
  if (need('cci') && len >= 20) {
    try {
      cciArr = padLeft(cci({ period: 20, high, low, close }).map(safeFinite), len);
    } catch {
      // ignore
    }
  }

  let adxArr = empty();
  let pdiArr = empty();
  let mdiArr = empty();
  if (need('adx') && len >= 28) {
    try {
      const res = adx({ period: 14, high, low, close });
      adxArr = padLeft(res.map(r => safeFinite(r.adx)), len);
      pdiArr = padLeft(res.map(r => safeFinite(r.pdi)), len);
      mdiArr = padLeft(res.map(r => safeFinite(r.mdi)), len);
    } catch {
      // ignore
    }
  }

  let mfiArr = empty();
  if (need('mfi') && hasVolume && len >= 15) {
    try {
      mfiArr = padLeft(mfi({ period: 14, high, low, close, volume }).map(safeFinite), len);
    } catch {
      // ignore
    }
  }

  let wrArr = empty();
  if (need('wr') && len >= 14) {
    try {
      wrArr = padLeft(williamsr({ period: 14, high, low, close }).map(safeFinite), len);
    } catch {
      // ignore
    }
  }

  let psarArr = empty();
  if (need('psar') && len >= 5) {
    try {
      psarArr = padLeft(psar({ high, low, step: 0.02, max: 0.2 }).map(safeFinite), len);
    } catch {
      // ignore
    }
  }

  let donchianUpper = empty();
  let donchianMid = empty();
  let donchianLower = empty();
  if (need('donchian') && len >= 20) {
    try {
      const res = donchianchannels({ period: 20, high, low });
      donchianUpper = padLeft(res.map(r => safeFinite(r.upper)), len);
      donchianMid = padLeft(res.map(r => safeFinite(r.middle)), len);
      donchianLower = padLeft(res.map(r => safeFinite(r.lower)), len);
    } catch {
      // ignore
    }
  }

  let keltnerUpper = empty();
  let keltnerMid = empty();
  let keltnerLower = empty();
  if (need('keltner') && len >= 20) {
    try {
      const res = keltnerchannel({ period: 20, multiplier: 2, high, low, close });
      keltnerUpper = padLeft(res.map(r => safeFinite(r.upper)), len);
      keltnerMid = padLeft(res.map(r => safeFinite(r.middle)), len);
      keltnerLower = padLeft(res.map(r => safeFinite(r.lower)), len);
    } catch {
      // ignore
    }
  }

  let ichimokuConv = empty();
  let ichimokuBase = empty();
  let ichimokuSpanA = empty();
  let ichimokuSpanB = empty();
  if (need('ichimoku') && len >= 52) {
    try {
      const res = ichimokukinkouhyou({ high, low, conversionPeriod: 9, basePeriod: 26, spanPeriod: 52, displacement: 26 });
      ichimokuConv = padLeft(res.map(r => safeFinite(r.conversion)), len);
      ichimokuBase = padLeft(res.map(r => safeFinite(r.base)), len);
      ichimokuSpanA = padLeft(res.map(r => safeFinite(r.spanA)), len);
      ichimokuSpanB = padLeft(res.map(r => safeFinite(r.spanB)), len);
    } catch {
      // ignore
    }
  }

  return {
    supertrend: stVal,
    supertrendDir: stDir,
    vwap: vwapArr,
    atr14: atrArr,
    obv: obvArr,
    cci20: cciArr,
    adx14: adxArr,
    pdi14: pdiArr,
    mdi14: mdiArr,
    mfi14: mfiArr,
    wr14: wrArr,
    psar: psarArr,
    donchianUpper,
    donchianMid,
    donchianLower,
    keltnerUpper,
    keltnerMid,
    keltnerLower,
    ichimokuConv,
    ichimokuBase,
    ichimokuSpanA,
    ichimokuSpanB
  };
}

export interface FactorOptions {
  rsiOverbought?: number;
  rsiOversold?: number;
  includePatterns?: boolean;
}

/**
 * 计算单只股票在指定 K 线索引处（默认最新一根）的完整量化因子快照
 */
export function calcFactorSnapshotAt(
  rawCandles: HistoryCandle[],
  targetIndex?: number,
  options?: FactorOptions
): FactorSnapshot | null {
  const rsiOb = options?.rsiOverbought ?? 72;
  const rsiOs = options?.rsiOversold ?? 30;
  const full = sanitizeCandles(rawCandles);
  if (full.length === 0) return null;

  const endIdx =
    targetIndex == null
      ? full.length - 1
      : Math.max(0, Math.min(full.length - 1, targetIndex));
  const candles = full.slice(0, endIdx + 1);
  const len = candles.length;
  const cur = candles[len - 1];
  const prev = len >= 2 ? candles[len - 2] : null;

  const high = candles.map(c => c.high);
  const low = candles.map(c => c.low);
  const close = candles.map(c => c.close);
  const volume = candles.map(c => Math.max(0, c.volume ?? 0));
  const hasVolume = volume.some(v => v > 0);

  // 1. 动量与震荡
  const rsi14 = len >= 15 ? safeFinite(lastOf(rsi({ period: 14, values: close }))) : null;
  const roc5 = len >= 6 ? safeFinite(lastOf(roc({ period: 5, values: close }))) : null;
  const roc20 = len >= 21 ? safeFinite(lastOf(roc({ period: 20, values: close }))) : null;
  const cci20 = len >= 20 ? safeFinite(lastOf(cci({ period: 20, high, low, close }))) : null;
  const wr14 = len >= 14 ? safeFinite(lastOf(williamsr({ period: 14, high, low, close }))) : null;

  let macdHist: number | null = null;
  if (len >= 35) {
    try {
      const mRes = macd({
        values: close,
        fastPeriod: 12,
        slowPeriod: 26,
        signalPeriod: 9,
        SimpleMAOscillator: false,
        SimpleMASignal: false
      });
      macdHist = safeFinite(lastOf(mRes)?.histogram);
    } catch {
      macdHist = null;
    }
  }

  // 2. 均线偏离 & 趋势
  const calcBias = (period: number): number | null => {
    if (len < period) return null;
    const m = safeFinite(lastOf(sma({ period, values: close })));
    return m && m > 0 ? ((cur.close - m) / m) * 100 : null;
  };
  const bias5 = calcBias(5);
  const bias20 = calcBias(20);
  const bias60 = calcBias(60);

  let adx14: number | null = null;
  if (len >= 28) {
    try {
      adx14 = safeFinite(lastOf(adx({ period: 14, high, low, close }))?.adx);
    } catch {
      adx14 = null;
    }
  }

  let supertrendDir: number | null = null;
  if (len >= 12) {
    try {
      supertrendDir = safeFinite(lastOf(supertrend({ period: 10, multiplier: 3, high, low, close }))?.direction);
    } catch {
      supertrendDir = null;
    }
  }

  let rsv20: number | null = null;
  if (len >= 20) {
    const winH = Math.max(...high.slice(-20));
    const winL = Math.min(...low.slice(-20));
    if (winH > winL) {
      rsv20 = ((cur.close - winL) / (winH - winL)) * 100;
    }
  }

  let beta20: number | null = null;
  let rsqr20: number | null = null;
  if (len >= 20) {
    const lr = calcLinearRegression(close.slice(-20));
    if (lr && cur.close > 0) {
      beta20 = (lr.slope / cur.close) * 100;
      rsqr20 = lr.r2;
    }
  }

  // 3. 波动率与布林带
  let atr14: number | null = null;
  let natr14: number | null = null;
  if (len >= 15) {
    try {
      atr14 = safeFinite(lastOf(atr({ period: 14, high, low, close })));
      if (atr14 != null && cur.close > 0) {
        natr14 = (atr14 / cur.close) * 100;
      }
    } catch {
      atr14 = null;
    }
  }

  let bbPercentB: number | null = null;
  let bbWidth: number | null = null;
  if (len >= 20) {
    try {
      const bb = lastOf(bollingerbands({ period: 20, stdDev: 2, values: close }));
      const upper = bb?.upper;
      const lower = bb?.lower;
      const middle = bb?.middle;
      if (
        typeof upper === 'number' &&
        typeof lower === 'number' &&
        typeof middle === 'number' &&
        Number.isFinite(upper) &&
        Number.isFinite(lower) &&
        Number.isFinite(middle)
      ) {
        if (upper > lower) {
          bbPercentB = (cur.close - lower) / (upper - lower);
        }
        if (middle > 0) {
          bbWidth = ((upper - lower) / middle) * 100;
        }
      }
    } catch {
      bbPercentB = null;
    }
  }

  // 4. 量价关系
  let volRatio20: number | null = null;
  if (hasVolume && len >= 20 && cur.volume != null) {
    const avgV = safeFinite(lastOf(sma({ period: 20, values: volume })));
    if (avgV && avgV > 0) {
      volRatio20 = cur.volume / avgV;
    }
  }

  let mfi14: number | null = null;
  if (hasVolume && len >= 15) {
    try {
      mfi14 = safeFinite(lastOf(mfi({ period: 14, high, low, close, volume })));
    } catch {
      mfi14 = null;
    }
  }

  let pvCorr20: number | null = null;
  if (hasVolume && len >= 20) {
    const cSlice = close.slice(-20);
    const vSlice = volume.slice(-20).map(v => Math.log1p(v));
    pvCorr20 = calcPearsonCorr(cSlice, vSlice);
  }

  // 5. K 线结构与跳空
  const kmid = cur.open > 0 ? ((cur.close - cur.open) / cur.open) * 100 : null;
  const klen = cur.open > 0 ? ((cur.high - cur.low) / cur.open) * 100 : null;
  const kup = cur.open > 0 ? ((cur.high - Math.max(cur.open, cur.close)) / cur.open) * 100 : null;
  const klow = cur.open > 0 ? ((Math.min(cur.open, cur.close) - cur.low) / cur.open) * 100 : null;
  const gapPct = prev && prev.close > 0 ? ((cur.open - prev.close) / prev.close) * 100 : null;

  // 5b. 扩展 Alpha158 算子 & 统计风控因子
  const calcRankPct = (win: number): number | null => {
    if (len < win) return null;
    const slice = close.slice(-win);
    const lessOrEq = slice.filter(v => v <= cur.close).length;
    return (lessOrEq / slice.length) * 100;
  };
  const rank20 = calcRankPct(20);
  const rank60 = calcRankPct(60);

  let imax20: number | null = null;
  let imin20: number | null = null;
  let imxd20: number | null = null;
  let cntp20: number | null = null;
  let zscore20: number | null = null;
  let maxDd20: number | null = null;
  let hv20: number | null = null;
  let downsideVol20: number | null = null;

  if (len >= 20) {
    const h20 = high.slice(-20);
    const l20 = low.slice(-20);
    const c20 = close.slice(-20);
    let maxIdx = 0;
    let minIdx = 0;
    for (let i = 1; i < 20; i++) {
      if (h20[i] >= h20[maxIdx]) maxIdx = i;
      if (l20[i] <= l20[minIdx]) minIdx = i;
    }
    imax20 = 19 - maxIdx;
    imin20 = 19 - minIdx;
    imxd20 = (imax20 - imin20) / 20;

    let upDays = 0;
    for (let i = len - 20; i < len; i++) {
      if (i > 0 && close[i] > close[i - 1]) upDays++;
    }
    cntp20 = (upDays / 20) * 100;

    const mean20 = c20.reduce((a, b) => a + b, 0) / 20;
    const var20 = c20.reduce((a, b) => a + (b - mean20) ** 2, 0) / 20;
    const sd20 = Math.sqrt(var20);
    if (sd20 > 1e-12) {
      zscore20 = (cur.close - mean20) / sd20;
    }

    let peak = c20[0];
    let worstDd = 0;
    for (const px of c20) {
      if (px > peak) peak = px;
      const dd = peak > 0 ? ((px - peak) / peak) * 100 : 0;
      if (dd < worstDd) worstDd = dd;
    }
    maxDd20 = worstDd;
  }

  if (len >= 21) {
    const dtSamples: number[] = [];
    for (let i = Math.max(1, len - 20); i < len; i++) {
      const t1 = Date.parse(candles[i - 1].date.replace(' ', 'T'));
      const t2 = Date.parse(candles[i].date.replace(' ', 'T'));
      if (Number.isFinite(t1) && Number.isFinite(t2) && t2 > t1) {
        dtSamples.push(t2 - t1);
      }
    }
    let annPeriods = 252;
    if (dtSamples.length >= 3) {
      dtSamples.sort((a, b) => a - b);
      const medianMs = dtSamples[Math.floor(dtSamples.length / 2)];
      if (medianMs >= 20 * 86400e3) annPeriods = 12;
      else if (medianMs >= 4 * 86400e3) annPeriods = 52;
      else if (medianMs >= 12 * 3600e3) annPeriods = 252;
      else annPeriods = 252 * Math.max(1, Math.round((6.5 * 3600e3) / medianMs));
    }

    const logRets: number[] = [];
    for (let i = len - 20; i < len; i++) {
      if (close[i - 1] > 0 && close[i] > 0) {
        logRets.push(Math.log(close[i] / close[i - 1]));
      }
    }
    if (logRets.length >= 10) {
      const mRet = logRets.reduce((a, b) => a + b, 0) / logRets.length;
      const vRet = logRets.reduce((a, b) => a + (b - mRet) ** 2, 0) / (logRets.length - 1);
      hv20 = Math.sqrt(vRet * annPeriods) * 100;
      const negRets = logRets.filter(r => r < 0);
      if (negRets.length >= 2) {
        const downVar = negRets.reduce((a, b) => a + b * b, 0) / logRets.length;
        downsideVol20 = Math.sqrt(downVar * annPeriods) * 100;
      }
    }
  }

  // 6. 综合评分与可读标签
  let score = 50;
  let scoreWeightCount = 0;
  if (rsi14 != null) {
    scoreWeightCount++;
    if (rsi14 < rsiOs) score += 12; // 超跌弹性
    else if (rsi14 <= 65 && rsi14 >= 45) score += 8; // 健康多头区间
    else if (rsi14 > rsiOb) score -= 10; // 短线过热
  }
  if (bias20 != null) {
    scoreWeightCount++;
    if (bias20 > 0 && bias20 < 8) score += 10;
    else if (bias20 < -10) score -= 6;
    else if (bias20 > 15) score -= 5;
  }
  if (supertrendDir != null) {
    scoreWeightCount++;
    score += supertrendDir > 0 ? 10 : -10;
  }
  if (macdHist != null) {
    scoreWeightCount++;
    score += macdHist > 0 ? 6 : -4;
  }
  if (volRatio20 != null && kmid != null) {
    scoreWeightCount++;
    if (volRatio20 > 1.5 && kmid > 0) score += 8;
    else if (volRatio20 > 1.8 && kmid < -2) score -= 8;
  }
  if (rsqr20 != null && beta20 != null) {
    scoreWeightCount++;
    if (rsqr20 > 0.6 && beta20 > 0) score += 8;
  }

  const quantScore =
    scoreWeightCount > 0 ? Math.max(0, Math.min(100, Math.round(score))) : null;

  const signals: FactorSignalTag[] = [];
  if (rsi14 != null) {
    if (rsi14 < rsiOs) signals.push({ label: 'RSI超卖', tone: 'bull' });
    else if (rsi14 > rsiOb) signals.push({ label: 'RSI超买', tone: 'warn' });
  }
  if (supertrendDir != null) {
    signals.push({
      label: supertrendDir > 0 ? '超级趋势多头' : '超级趋势空头',
      tone: supertrendDir > 0 ? 'bull' : 'bear'
    });
  }
  if (volRatio20 != null && volRatio20 >= 1.8) {
    signals.push({
      label: kmid != null && kmid >= 0 ? '放量上涨' : '放量承压',
      tone: kmid != null && kmid >= 0 ? 'bull' : 'bear'
    });
  }
  if (bbPercentB != null) {
    if (bbPercentB <= 0.05) signals.push({ label: '触及布林下轨', tone: 'bull' });
    else if (bbPercentB >= 0.98) signals.push({ label: '突破布林上轨', tone: 'warn' });
  }
  if (adx14 != null && adx14 >= 28 && rsqr20 != null && rsqr20 >= 0.55) {
    signals.push({ label: '强趋势', tone: beta20 != null && beta20 >= 0 ? 'bull' : 'bear' });
  }
  if (natr14 != null && natr14 >= 4.5) {
    signals.push({ label: '高波动', tone: 'warn' });
  }

  let patternBias = 50;
  // 7. K 线形态识别（仅取最近 5 根计算，检查最后一根是否触发）
  if (options?.includePatterns !== false && len >= 5) {
    const recentCandles = candles.slice(-5).map(c => ({
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close
    }));
    const patternDefs: { fn: (input: { candles: typeof recentCandles }) => boolean[]; label: string; tone: FactorSignalTag['tone'] }[] = [
      { fn: bullishengulfingpattern, label: '看涨吞没', tone: 'bull' },
      { fn: bearishengulfingpattern, label: '看跌吞没', tone: 'bear' },
      { fn: morningstar, label: '早晨之星', tone: 'bull' },
      { fn: eveningstar, label: '黄昏之星', tone: 'bear' },
      { fn: hammer, label: '锤子线', tone: 'bull' },
      { fn: shootingstar, label: '射击之星', tone: 'bear' },
      { fn: doji, label: '十字星', tone: 'neutral' }
    ];
    for (const p of patternDefs) {
      try {
        const res = p.fn({ candles: recentCandles });
        if (res.length > 0 && res[res.length - 1]) {
          signals.push({ label: p.label, tone: p.tone });
          if (p.tone === 'bull') patternBias = Math.min(100, patternBias + 25);
          else if (p.tone === 'bear') patternBias = Math.max(0, patternBias - 25);
        }
      } catch {
        // ignore pattern failure
      }
    }
  }

  const clamp100 = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const radarScores = {
    trend: clamp100(
      50 +
        (supertrendDir != null ? supertrendDir * 18 : 0) +
        (beta20 != null ? Math.max(-20, Math.min(20, beta20 * 15)) : 0) +
        (adx14 != null && adx14 > 25 ? 10 : 0)
    ),
    momentum: clamp100(
      rsi14 != null
        ? rsi14 < rsiOs
          ? 78
          : rsi14 > rsiOb
            ? 32
            : 45 + (rsi14 - 45) * 0.8
        : 50
    ),
    position: clamp100(rsv20 ?? rank20 ?? 50),
    volatility: clamp100(natr14 != null ? 90 - Math.min(80, natr14 * 12) : 50),
    volume: clamp100(
      50 +
        (volRatio20 != null ? Math.max(-20, Math.min(30, (volRatio20 - 1) * 25)) : 0) +
        (pvCorr20 != null ? pvCorr20 * 15 : 0)
    ),
    pattern: clamp100(
      patternBias + (kmid != null ? Math.max(-15, Math.min(15, kmid * 4)) : 0)
    )
  };

  const { supportLevel, resistanceLevel, supportDistPct, resistanceDistPct } = calcSupportResistanceLevels(candles, len - 1);

  return {
    date: cur.date,
    close: cur.close,
    rsi14,
    roc5,
    roc20,
    cci20,
    wr14,
    macdHist,
    bias5,
    bias20,
    bias60,
    adx14,
    supertrendDir,
    rsv20,
    beta20,
    rsqr20,
    atr14,
    natr14,
    bbPercentB,
    bbWidth,
    volRatio20,
    mfi14,
    pvCorr20,
    kmid,
    klen,
    kup,
    klow,
    gapPct,
    rank20,
    rank60,
    imax20,
    imin20,
    imxd20,
    cntp20,
    zscore20,
    maxDd20,
    downsideVol20,
    hv20,
    supportLevel,
    resistanceLevel,
    supportDistPct,
    resistanceDistPct,
    quantScore,
    radarScores,
    signals
  };
}

/**
 * 基于近 120 根 K 线的局部波峰/波谷聚类（Swing High/Low）与 Pivot 兜底计算支撑位与压力位
 */
function calcSupportResistanceLevels(
  candles: HistoryCandle[],
  idx: number
): {
  supportLevel: number | null;
  resistanceLevel: number | null;
  supportDistPct: number | null;
  resistanceDistPct: number | null;
} {
  const cur = candles[idx];
  const spot = cur?.close;
  if (!spot || !Number.isFinite(spot) || spot <= 0 || idx < 5) {
    return { supportLevel: null, resistanceLevel: null, supportDistPct: null, resistanceDistPct: null };
  }

  const start = Math.max(0, idx - 120);
  const k = 3;
  const swingHighs: { price: number; weight: number }[] = [];
  const swingLows: { price: number; weight: number }[] = [];

  for (let i = start + k; i <= idx - k; i++) {
    let isHigh = true;
    let isLow = true;
    const h = candles[i].high;
    const l = candles[i].low;
    for (let j = i - k; j <= i + k; j++) {
      if (j === i) continue;
      if (candles[j].high > h) isHigh = false;
      if (candles[j].low < l) isLow = false;
      if (!isHigh && !isLow) break;
    }
    const recencyWeight = 1 + (i - start) / Math.max(1, idx - start);
    if (isHigh && Number.isFinite(h) && h > 0) swingHighs.push({ price: h, weight: recencyWeight });
    if (isLow && Number.isFinite(l) && l > 0) swingLows.push({ price: l, weight: recencyWeight });
  }

  const clusterLevels = (pts: { price: number; weight: number }[]) => {
    if (!pts.length) return [] as { price: number; score: number }[];
    const sorted = [...pts].sort((a, b) => a.price - b.price);
    const clusters: { sumW: number; sumPW: number; count: number }[] = [];
    for (const p of sorted) {
      const last = clusters[clusters.length - 1];
      if (last) {
        const avg = last.sumPW / last.sumW;
        if (Math.abs(p.price - avg) / avg <= 0.012) {
          last.sumW += p.weight;
          last.sumPW += p.price * p.weight;
          last.count += 1;
          continue;
        }
      }
      clusters.push({ sumW: p.weight, sumPW: p.price * p.weight, count: 1 });
    }
    return clusters.map(c => ({ price: c.sumPW / c.sumW, score: c.sumW }));
  };

  const resClusters = clusterLevels(swingHighs).filter(c => c.price > spot * 1.002);
  const supClusters = clusterLevels(swingLows).filter(c => c.price < spot * 0.998);

  let resistanceLevel: number | null = resClusters.length
    ? resClusters.reduce((best, c) => (c.price < best.price ? c : best), resClusters[0]).price
    : null;
  let supportLevel: number | null = supClusters.length
    ? supClusters.reduce((best, c) => (c.price > best.price ? c : best), supClusters[0]).price
    : null;

  // Pivot 兜底（当突破近期波段高低点时使用前 20 日高低点或 Pivot 点）
  if (resistanceLevel == null || supportLevel == null) {
    const winStart = Math.max(0, idx - 20);
    let hi20 = -Infinity;
    let lo20 = Infinity;
    for (let i = winStart; i <= idx; i++) {
      if (candles[i].high > hi20) hi20 = candles[i].high;
      if (candles[i].low < lo20) lo20 = candles[i].low;
    }
    const prev = candles[Math.max(0, idx - 1)];
    const pivot = (prev.high + prev.low + prev.close) / 3;
    if (resistanceLevel == null) {
      const r1 = 2 * pivot - prev.low;
      resistanceLevel = hi20 > spot * 1.002 ? hi20 : (r1 > spot * 1.002 ? r1 : null);
    }
    if (supportLevel == null) {
      const s1 = 2 * pivot - prev.high;
      supportLevel = lo20 < spot * 0.998 ? lo20 : (s1 < spot * 0.998 ? s1 : null);
    }
  }

  return {
    supportLevel,
    resistanceLevel,
    supportDistPct: supportLevel != null ? ((supportLevel - spot) / spot) * 100 : null,
    resistanceDistPct: resistanceLevel != null ? ((resistanceLevel - spot) / spot) * 100 : null
  };
}

/**
 * 计算个股相对基准指数（如 SPY）的 20 日超额强弱、Beta 与相关性
 */
export function calcRelativeStrength(
  rawStock: HistoryCandle[],
  rawBench: HistoryCandle[]
): RelativeStrengthResult {
  const stock = sanitizeCandles(rawStock);
  const bench = sanitizeCandles(rawBench);
  if (stock.length < 21 || bench.length < 21) {
    return { alpha20: null, betaBench20: null, corrBench20: null };
  }

  // 分时/盘中 K 线存在同一天多根柱子，无法与日频基准做日收益率回归
  const recentDays = new Set<string>();
  const recentCheckStart = Math.max(0, stock.length - 21);
  for (let i = recentCheckStart; i < stock.length; i++) {
    const day = stock[i].date.slice(0, 10);
    if (recentDays.has(day)) {
      return { alpha20: null, betaBench20: null, corrBench20: null };
    }
    recentDays.add(day);
  }

  // 先按共同交易日内连接收盘价，再计算相邻共同日期之间的同周期收益率，避免跨市场休市日错配
  const benchCloseMap = new Map<string, number>();
  for (let i = 0; i < bench.length; i++) {
    if (bench[i].close > 0) {
      benchCloseMap.set(bench[i].date.slice(0, 10), bench[i].close);
    }
  }

  const aligned: { s: number; b: number }[] = [];
  for (let i = 0; i < stock.length; i++) {
    const day = stock[i].date.slice(0, 10);
    const bClose = benchCloseMap.get(day);
    if (bClose != null && stock[i].close > 0) {
      aligned.push({ s: stock[i].close, b: bClose });
    }
  }

  const windowAligned = aligned.slice(-21);
  const sRets: number[] = [];
  const bRets: number[] = [];
  for (let i = 1; i < windowAligned.length; i++) {
    sRets.push((windowAligned[i].s - windowAligned[i - 1].s) / windowAligned[i - 1].s);
    bRets.push((windowAligned[i].b - windowAligned[i - 1].b) / windowAligned[i - 1].b);
  }

  let alpha20: number | null = null;
  let betaBench20: number | null = null;
  let corrBench20: number | null = null;
  if (sRets.length >= 10) {
    // 使用日期对齐后的累计收益差计算 Alpha，避免跨市场休市日历不同步导致周期错位
    let cumS = 1;
    let cumB = 1;
    for (let i = 0; i < sRets.length; i++) {
      cumS *= 1 + sRets[i];
      cumB *= 1 + bRets[i];
    }
    alpha20 = ((cumS - 1) - (cumB - 1)) * 100;

    corrBench20 = calcPearsonCorr(sRets, bRets);
    const meanB = bRets.reduce((a, b) => a + b, 0) / bRets.length;
    const meanS = sRets.reduce((a, b) => a + b, 0) / sRets.length;
    let cov = 0;
    let varB = 0;
    for (let i = 0; i < bRets.length; i++) {
      cov += (bRets[i] - meanB) * (sRets[i] - meanS);
      varB += (bRets[i] - meanB) ** 2;
    }
    if (varB > 1e-12) betaBench20 = cov / varB;
  }

  return { alpha20, betaBench20, corrBench20 };
}

/**
 * 计算账户日度收益序列的机构级绩效指标（夏普、索提诺、卡玛、最大回撤）
 */
export function calcPortfolioRiskMetrics(
  dailyPnls: number[],
  baseCapital: number,
  dailyNetDeposits?: number[],
  riskFreeAnnual = 0.0425
): PortfolioRiskMetrics {
  if (dailyPnls.length < 5 || baseCapital <= 0) {
    return { sharpe: null, sortino: null, calmar: null, maxDrawdownPct: null, maxDrawdownAmt: null };
  }

  const hasDeposits = Array.isArray(dailyNetDeposits) && dailyNetDeposits.length === dailyPnls.length;
  let equity = baseCapital;
  if (hasDeposits) {
    const firstPosDepIdx = dailyNetDeposits.findIndex(d => d > 0);
    const hasPnlBeforeFirstDep =
      firstPosDepIdx < 0 ||
      dailyPnls.slice(0, firstPosDepIdx).some(p => Math.abs(p) > 1e-6);
    if (hasPnlBeforeFirstDep) {
      const windowNetDep = dailyNetDeposits.reduce((a, b) => a + b, 0);
      const inferredStart = baseCapital - windowNetDep;
      equity = inferredStart > 0 ? inferredStart : baseCapital;
    } else {
      equity = 0;
    }
  }
  let cumPnl = 0;
  let peakPnl = 0;
  let maxDdAmt = 0;

  let nav = 1;
  let peakNav = 1;
  let maxDdPct = 0;
  const dailyRets: number[] = [];

  for (let i = 0; i < dailyPnls.length; i++) {
    const pnl = dailyPnls[i];
    const dep = hasDeposits ? dailyNetDeposits[i] : 0;
    // 入金按期初生效、取款按期末生效，避免当日大额取款把分母压小导致收益率失真
    const capitalBase = Math.max(0, equity + Math.max(0, dep));
    equity = equity + dep + pnl;

    if (capitalBase > 0) {
      const r = pnl / capitalBase;
      dailyRets.push(r);
      nav *= Math.max(0.0001, 1 + r);
      if (nav > peakNav) peakNav = nav;
      const ddPct = peakNav > 0 ? ((peakNav - nav) / peakNav) * 100 : 0;
      if (ddPct > maxDdPct) maxDdPct = ddPct;
    }

    cumPnl += pnl;
    if (cumPnl > peakPnl) peakPnl = cumPnl;
    const ddAmt = peakPnl - cumPnl;
    if (ddAmt > maxDdAmt) maxDdAmt = ddAmt;
  }

  if (dailyRets.length < 5) {
    return { sharpe: null, sortino: null, calmar: null, maxDrawdownPct: maxDdPct, maxDrawdownAmt: maxDdAmt };
  }

  const rfDaily = riskFreeAnnual / 252;
  const excessRets = dailyRets.map(r => r - rfDaily);
  const meanExcess = excessRets.reduce((a, b) => a + b, 0) / excessRets.length;
  const varR = excessRets.reduce((a, b) => a + (b - meanExcess) ** 2, 0) / (excessRets.length - 1);
  const stdR = Math.sqrt(varR);
  const sharpe = stdR > 1e-12 ? (meanExcess / stdR) * Math.sqrt(252) : null;

  const downExcess = excessRets.filter(r => r < 0);
  let sortino: number | null = null;
  if (downExcess.length >= 2) {
    const downVar = downExcess.reduce((a, b) => a + b * b, 0) / excessRets.length;
    const downStd = Math.sqrt(downVar);
    if (downStd > 1e-12) {
      sortino = (meanExcess / downStd) * Math.sqrt(252);
    }
  }

  const totalDays = dailyRets.length;
  const annRetPct = nav > 0 ? (Math.pow(nav, 252 / totalDays) - 1) * 100 : 0;
  const calmar = maxDdPct > 0.1 ? annRetPct / maxDdPct : null;

  return {
    sharpe,
    sortino,
    calmar,
    maxDrawdownPct: maxDdPct,
    maxDrawdownAmt: maxDdAmt
  };
}
