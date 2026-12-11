import { ref, computed, watch } from 'vue';

export type ChartScaleMode = 'default' | 'log';
export type ChartAdjustMode = 'forward' | 'backward' | 'none';
export type PnlDisplayMode = 'mtm' | 'realized';
export type PriceColorMode = 'green-up' | 'red-up' | 'custom';
export type ChartType = 'candle' | 'heikin' | 'ohlc' | 'line' | 'area';
export type CandleStyle = 'solid' | 'hollow-up' | 'hollow';
export type MainIndicatorMode = 'ma' | 'ema' | 'boll' | 'supertrend' | 'vwap' | 'psar' | 'donchian' | 'keltner' | 'ichimoku' | 'none';
export type SubIndicatorMode = 'none' | 'vol' | 'macd' | 'rsi' | 'kdj' | 'atr' | 'obv' | 'cci' | 'adx' | 'mfi' | 'wr';

export const COLOR_RED = '#e02e48';
export const COLOR_GREEN = '#01a358';
// 默认与富途风格一致：红涨绿跌
export const DEFAULT_UP_COLOR = COLOR_RED;
export const DEFAULT_DOWN_COLOR = COLOR_GREEN;

const STORAGE_KEY_SCALE_MODE = 'ibkr_chart_scale_mode';
const STORAGE_KEY_ADJUST_MODE = 'ibkr_chart_adjust_mode';
const STORAGE_KEY_COLOR_MODE = 'ibkr_price_color_mode';
const STORAGE_KEY_UP_COLOR = 'ibkr_up_color';
const STORAGE_KEY_DOWN_COLOR = 'ibkr_down_color';
const STORAGE_KEY_CHART_TYPE = 'ibkr_chart_type';
const STORAGE_KEY_CANDLE_STYLE = 'ibkr_chart_candle_style';
const STORAGE_KEY_MAIN_IND = 'ibkr_chart_main_indicator';
const STORAGE_KEY_SUB_IND = 'ibkr_chart_sub_indicator';

const chartScaleMode = ref<ChartScaleMode>(
  localStorage.getItem(STORAGE_KEY_SCALE_MODE) === 'default' ? 'default' : 'log'
);
function loadInitialAdjustMode(): ChartAdjustMode {
  const saved = localStorage.getItem(STORAGE_KEY_ADJUST_MODE);
  if (saved === 'forward' || saved === 'backward' || saved === 'none') return saved;
  if (localStorage.getItem('ibkr_chart_auto_adjust') === 'false') return 'none';
  return 'forward';
}
const chartAdjustMode = ref<ChartAdjustMode>(loadInitialAdjustMode());

function loadInitialColors(): { up: string; down: string } {
  const savedUp = localStorage.getItem(STORAGE_KEY_UP_COLOR);
  const savedDown = localStorage.getItem(STORAGE_KEY_DOWN_COLOR);
  if (savedUp && savedDown && /^#[0-9a-fA-F]{6}$/.test(savedUp) && /^#[0-9a-fA-F]{6}$/.test(savedDown)) {
    const u = savedUp.toLowerCase();
    const d = savedDown.toLowerCase();
    if (u === '#ef4444' && d === '#10b981') return { up: COLOR_RED, down: COLOR_GREEN };
    if (u === '#10b981' && d === '#ef4444') return { up: COLOR_GREEN, down: COLOR_RED };
    return { up: u, down: d };
  }
  if (localStorage.getItem(STORAGE_KEY_COLOR_MODE) === 'green-up') {
    return { up: COLOR_GREEN, down: COLOR_RED };
  }
  return { up: DEFAULT_UP_COLOR, down: DEFAULT_DOWN_COLOR };
}

const initialColors = loadInitialColors();
const upColor = ref<string>(initialColors.up);
const downColor = ref<string>(initialColors.down);

const priceColorMode = computed<PriceColorMode>(() => {
  const u = upColor.value.toLowerCase();
  const d = downColor.value.toLowerCase();
  if (u === COLOR_GREEN && d === COLOR_RED) return 'green-up';
  if (u === COLOR_RED && d === COLOR_GREEN) return 'red-up';
  return 'custom';
});

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function applyTrendColorsToDOM(upHex: string, downHex: string) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isGreenUp = upHex.toLowerCase() === COLOR_GREEN && downHex.toLowerCase() === COLOR_RED;
  if (isGreenUp) {
    root.classList.remove('custom-trend-colors');
  } else {
    root.classList.add('custom-trend-colors');
  }
  root.style.setProperty('--trend-up', upHex);
  root.style.setProperty('--trend-up-bg', hexToRgba(upHex, 0.1));
  root.style.setProperty('--trend-up-bg-strong', hexToRgba(upHex, 0.18));
  root.style.setProperty('--trend-up-border', hexToRgba(upHex, 0.35));
  root.style.setProperty('--trend-down', downHex);
  root.style.setProperty('--trend-down-bg', hexToRgba(downHex, 0.1));
  root.style.setProperty('--trend-down-bg-strong', hexToRgba(downHex, 0.18));
  root.style.setProperty('--trend-down-border', hexToRgba(downHex, 0.35));
}

applyTrendColorsToDOM(upColor.value, downColor.value);

watch(chartScaleMode, (val) => {
  localStorage.setItem(STORAGE_KEY_SCALE_MODE, val);
});

watch(chartAdjustMode, (val) => {
  localStorage.setItem(STORAGE_KEY_ADJUST_MODE, val);
});

watch([upColor, downColor], ([u, d]) => {
  localStorage.setItem(STORAGE_KEY_UP_COLOR, u);
  localStorage.setItem(STORAGE_KEY_DOWN_COLOR, d);
  applyTrendColorsToDOM(u, d);
});

/**
 * 将简单百分比涨跌幅（(P1 - P0) / P0 * 100）按当前设置转换为展示用涨跌幅：
 * - default: 简单涨跌幅
 * - log: 对数涨跌幅 ln(P1 / P0) * 100
 */
export function calcDisplayChangePct(simplePct: number | null | undefined): number | null {
  if (simplePct == null || !Number.isFinite(simplePct)) return null;
  if (chartScaleMode.value !== 'log') return simplePct;
  const ratio = 1 + simplePct / 100;
  if (ratio <= 0) return simplePct;
  return Math.log(ratio) * 100;
}

export function getTrendColors() {
  const upHex = upColor.value;
  const downHex = downColor.value;
  return {
    upHex,
    downHex,
    upRgbaTop: hexToRgba(upHex, 0.28),
    upRgbaBottom: hexToRgba(upHex, 0.02),
    downRgbaTop: hexToRgba(downHex, 0.28),
    downRgbaBottom: hexToRgba(downHex, 0.02)
  };
}

export function setPresetColorMode(mode: 'green-up' | 'red-up') {
  if (mode === 'red-up') {
    upColor.value = COLOR_RED;
    downColor.value = COLOR_GREEN;
  } else {
    upColor.value = COLOR_GREEN;
    downColor.value = COLOR_RED;
  }
}

export interface ChartRangeOption {
  value: string;
  label: string;
  group: 'intraday' | 'kline';
  intraday?: boolean;
}

export const ALL_CHART_RANGES: ChartRangeOption[] = [
  // 分时 / 分钟 / 小时（从小到大）
  { value: '1d', label: '分时', group: 'intraday', intraday: true },
  { value: '1m_k', label: '1分', group: 'intraday', intraday: true },
  { value: '2m_k', label: '2分', group: 'intraday', intraday: true },
  { value: '5m_k', label: '5分', group: 'intraday', intraday: true },
  { value: '15m_k', label: '15分', group: 'intraday', intraday: true },
  { value: '30m_k', label: '30分', group: 'intraday', intraday: true },
  { value: '1h_k', label: '60分', group: 'intraday', intraday: true },
  { value: '90m_k', label: '90分', group: 'intraday', intraday: true },
  { value: '5d', label: '5日', group: 'intraday', intraday: true },
  // K 线粒度（日 / 周 / 月 / 季 / 年）
  { value: 'day_k', label: '日K', group: 'kline' },
  { value: 'week_k', label: '周K', group: 'kline' },
  { value: 'month_k', label: '月K', group: 'kline' },
  { value: 'quarter_k', label: '季K', group: 'kline' },
  { value: 'year_k', label: '年K', group: 'kline' }
];

export const DEFAULT_CHART_RANGES = ['1d', '5d', 'day_k', 'week_k', 'month_k', 'quarter_k', 'year_k'];

const STORAGE_KEY_CHART_RANGES = 'ibkr_enabled_chart_ranges';
const validRangeSet = new Set(ALL_CHART_RANGES.map(r => r.value));

function loadSavedChartRanges(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHART_RANGES);
    if (!raw) return [...DEFAULT_CHART_RANGES];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_CHART_RANGES];
    const filtered = parsed.filter((v): v is string => typeof v === 'string' && validRangeSet.has(v));
    return filtered.length > 0 ? filtered : [...DEFAULT_CHART_RANGES];
  } catch {
    return [...DEFAULT_CHART_RANGES];
  }
}

const enabledChartRanges = ref<string[]>(loadSavedChartRanges());

watch(
  enabledChartRanges,
  (list) => {
    localStorage.setItem(STORAGE_KEY_CHART_RANGES, JSON.stringify(list));
  },
  { deep: true }
);

export function toggleChartRange(val: string) {
  if (!validRangeSet.has(val)) return;
  const idx = enabledChartRanges.value.indexOf(val);
  if (idx >= 0) {
    if (enabledChartRanges.value.length <= 1) return; // 至少保留 1 项
    enabledChartRanges.value = enabledChartRanges.value.filter(v => v !== val);
  } else {
    const nextSet = new Set([...enabledChartRanges.value, val]);
    enabledChartRanges.value = ALL_CHART_RANGES.map(r => r.value).filter(v => nextSet.has(v));
  }
}

export function resetChartRanges() {
  enabledChartRanges.value = [...DEFAULT_CHART_RANGES];
}

export function selectAllChartRanges() {
  enabledChartRanges.value = ALL_CHART_RANGES.map(r => r.value);
}

function loadChartType(): ChartType {
  const s = localStorage.getItem(STORAGE_KEY_CHART_TYPE);
  if (s === 'candle' || s === 'heikin' || s === 'ohlc' || s === 'line' || s === 'area') return s;
  return 'candle';
}
const chartType = ref<ChartType>(loadChartType());

function loadCandleStyle(): CandleStyle {
  const s = localStorage.getItem(STORAGE_KEY_CANDLE_STYLE);
  if (s === 'solid' || s === 'hollow-up' || s === 'hollow') return s;
  return 'hollow-up';
}
const candleStyle = ref<CandleStyle>(loadCandleStyle());

function loadMainIndicator(): MainIndicatorMode {
  const s = localStorage.getItem(STORAGE_KEY_MAIN_IND);
  if (
    s === 'ma' ||
    s === 'ema' ||
    s === 'boll' ||
    s === 'supertrend' ||
    s === 'vwap' ||
    s === 'psar' ||
    s === 'donchian' ||
    s === 'keltner' ||
    s === 'ichimoku' ||
    s === 'none'
  ) return s;
  return 'ma';
}
const mainIndicator = ref<MainIndicatorMode>(loadMainIndicator());

function loadSubIndicator(): SubIndicatorMode {
  const s = localStorage.getItem(STORAGE_KEY_SUB_IND);
  if (s === 'none' || s === 'vol' || s === 'macd' || s === 'rsi' || s === 'kdj' || s === 'atr' || s === 'obv' || s === 'cci' || s === 'adx' || s === 'mfi' || s === 'wr') return s;
  return 'vol';
}
const subIndicator = ref<SubIndicatorMode>(loadSubIndicator());

const STORAGE_KEY_ATR_MULT = 'ibkr_factor_atr_mult';
const STORAGE_KEY_RSI_OB = 'ibkr_factor_rsi_overbought';
const STORAGE_KEY_RSI_OS = 'ibkr_factor_rsi_oversold';
const STORAGE_KEY_QUANT_FACTORS = 'ibkr_quant_factors_enabled';
const STORAGE_KEY_PNL_MODE = 'ibkr_pnl_display_mode';

const quantFactorsEnabled = ref<boolean>(localStorage.getItem(STORAGE_KEY_QUANT_FACTORS) !== 'false');
const pnlDisplayMode = ref<PnlDisplayMode>(
  localStorage.getItem(STORAGE_KEY_PNL_MODE) === 'realized' ? 'realized' : 'mtm'
);

function loadNumberSetting(key: string, fallback: number, min: number, max: number): number {
  const raw = Number(localStorage.getItem(key));
  return Number.isFinite(raw) && raw >= min && raw <= max ? raw : fallback;
}

const atrStopMultiplier = ref<number>(loadNumberSetting(STORAGE_KEY_ATR_MULT, 2, 0.5, 6));
const rsiOverbought = ref<number>(loadNumberSetting(STORAGE_KEY_RSI_OB, 72, 55, 95));
const rsiOversold = ref<number>(loadNumberSetting(STORAGE_KEY_RSI_OS, 30, 5, 45));

watch(chartType, (val) => localStorage.setItem(STORAGE_KEY_CHART_TYPE, val));
watch(candleStyle, (val) => localStorage.setItem(STORAGE_KEY_CANDLE_STYLE, val));
watch(mainIndicator, (val) => localStorage.setItem(STORAGE_KEY_MAIN_IND, val));
watch(subIndicator, (val) => localStorage.setItem(STORAGE_KEY_SUB_IND, val));
watch(atrStopMultiplier, (val) => localStorage.setItem(STORAGE_KEY_ATR_MULT, String(val)));
watch(rsiOverbought, (val) => localStorage.setItem(STORAGE_KEY_RSI_OB, String(val)));
watch(rsiOversold, (val) => localStorage.setItem(STORAGE_KEY_RSI_OS, String(val)));
watch(quantFactorsEnabled, (val) => localStorage.setItem(STORAGE_KEY_QUANT_FACTORS, String(val)));
watch(pnlDisplayMode, (val) => localStorage.setItem(STORAGE_KEY_PNL_MODE, val));

export function useSettings() {
  return {
    chartScaleMode,
    chartAdjustMode,
    pnlDisplayMode,
    priceColorMode,
    upColor,
    downColor,
    chartType,
    candleStyle,
    mainIndicator,
    subIndicator,
    atrStopMultiplier,
    rsiOverbought,
    rsiOversold,
    quantFactorsEnabled,
    enabledChartRanges,
    toggleChartRange,
    resetChartRanges,
    selectAllChartRanges,
    setPresetColorMode,
    calcDisplayChangePct,
    getTrendColors,
    hexToRgba
  };
}
