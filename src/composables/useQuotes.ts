import { ref, shallowRef, watch, onUnmounted, type Ref } from 'vue';
import { normalizeMarketSymbol } from '@/utils/parser';
import {
  apiReady,
  callBackend,
  detectBackend,
  isBackendAvailable,
  isTauriEnv,
  subscribeQuoteStream
} from '@/utils/api';

import type {
  AnalysisAndEsg,
  BalanceRowDto,
  CashflowRowDto,
  CompanyFundamentals,
  CorporateActionItem,
  EarningsData,
  EarningsTrendItem,
  EsgData,
  HistoryCandle,
  HistoryMeta,
  HoldersData,
  IncomeRowDto,
  InsiderAndFunds,
  InsiderRosterItem,
  InsiderTransactionItem,
  InstitutionalHolderItem,
  MajorHolderItem,
  NetInsiderActivityItem,
  OptionChainFull,
  OptionQuote,
  OptionQuoteRequest,
  QuarterlyFinancials,
  RecommendationHistoryItem,
  ScreenerItem,
  SearchResultItem,
  ShareCountItem,
  StockQuote,
  UpgradeDowngradeItem
} from '@/types/market';

export type * from '@/types/market';

const quotesMap = shallowRef<Record<string, StockQuote>>({});
const optionQuotesMap = shallowRef<Record<string, OptionQuote>>({});
const isFetchingQuotes = ref(false);
const lastUpdatedAt = ref<string>('');
const quoteError = ref<string | null>(null);

let streamCleanup: (() => Promise<void>) | null = null;
let streamSeq = 0;
const isStreaming = ref(false);
let lastStreamDate = new Date().toDateString();
const prevCloseRetryAt = new Map<string, number>();

export interface WatchlistCategory {
  id: string;
  name: string;
  symbols: string[];
}

const DEFAULT_WATCHLIST = [
  '^GSPC',
  '^NDX',
  '^DJI',
  '^SOX',
  '^VIX',
  '000001.SS',
  '399001.SZ',
  '399006.SZ',
  '^HSI',
  '^HSCE',
  '^N225',
  '^KS11',
  '^TWII',
  '^FCHI',
  '^GDAXI',
  '^FTSE',
  'GC=F',
  'SI=F',
  'HG=F',
  'CL=F',
  '^TNX',
  '^TYX',
  'CNY=X',
  'JPY=X'
];
const LEGACY_V1_WATCHLIST = ['NVDA', 'AAPL', 'MSFT', 'TSLA', 'SPY', 'QQQ'];
const LEGACY_INDEX_WATCHLIST_SYMS = new Set([
  ...DEFAULT_WATCHLIST,
  'SPY',
  'QQQ',
  'DIA',
  '000300.SS',
  '159915.SZ'
]);
const savedWatchlist = (() => {
  try {
    const raw = localStorage.getItem('ibkr_watchlist');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const isLegacyV1 =
          parsed.length === LEGACY_V1_WATCHLIST.length &&
          parsed.every((s, idx) => s === LEGACY_V1_WATCHLIST[idx]);
        const isLegacyIndexDefault =
          parsed.length >= 21 &&
          parsed.length <= DEFAULT_WATCHLIST.length &&
          parsed.every(s => typeof s === 'string' && LEGACY_INDEX_WATCHLIST_SYMS.has(s)) &&
          parsed.some(s => s === 'SPY' || s === '000300.SS' || s === '159915.SZ');
        return isLegacyV1 || isLegacyIndexDefault ? DEFAULT_WATCHLIST : (parsed as string[]);
      }
    }
  } catch {}
  return DEFAULT_WATCHLIST;
})();

const savedCategories = (() => {
  try {
    const raw = localStorage.getItem('ibkr_watchlist_categories');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (c): c is WatchlistCategory =>
            Boolean(c && typeof c.id === 'string' && typeof c.name === 'string' && Array.isArray(c.symbols))
        );
      }
    }
  } catch {}
  return [] as WatchlistCategory[];
})();

const savedPinned = (() => {
  try {
    const raw = localStorage.getItem('ibkr_watchlist_pinned');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((s): s is string => typeof s === 'string').map(normalizeMarketSymbol).filter(Boolean);
      }
    }
  } catch {}
  return [] as string[];
})();

const ZH_NAMES_STORAGE_KEY = 'ibkr_zh_names_cache';
const savedZhNames = (() => {
  try {
    const raw = localStorage.getItem(ZH_NAMES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
    }
  } catch {}
  return {} as Record<string, string>;
})();

const zhNameMap = ref<Record<string, string>>(savedZhNames);
const zhNamePending = new Set<string>();
const zhNameTried = new Set<string>();

watch(
  zhNameMap,
  (map) => {
    try {
      localStorage.setItem(ZH_NAMES_STORAGE_KEY, JSON.stringify(map));
    } catch {}
  },
  { deep: true }
);

async function fetchZhNames(symbols: string[]) {
  if (!symbols.length) return;
  if (!isBackendAvailable() && !(await detectBackend())) return;
  const missing = Array.from(
    new Set(
      symbols
        .map(s => s.trim().toUpperCase())
        .filter(s => s && !zhNameMap.value[s] && !zhNamePending.has(s) && !zhNameTried.has(s))
    )
  );
  if (!missing.length) return;
  missing.forEach(s => zhNamePending.add(s));
  try {
    const res = await callBackend<Record<string, string>>('fetch_zh_names', { symbols: missing });
    missing.forEach(s => zhNameTried.add(s));
    if (res && Object.keys(res).length > 0) {
      zhNameMap.value = { ...zhNameMap.value, ...res };
    }
  } catch {
    // 中文名字典查询失败时静默降级，不影响行情展示
  } finally {
    missing.forEach(s => zhNamePending.delete(s));
  }
}

const watchlist = ref<string[]>(savedWatchlist);
const watchlistCategories = ref<WatchlistCategory[]>(savedCategories);
const pinnedWatchlistSymbols = ref<string[]>(savedPinned);
const activeMarketSymbol = ref<string>(watchlist.value[0] || 'NVDA');

watch(
  watchlist,
  (list) => {
    localStorage.setItem('ibkr_watchlist', JSON.stringify(list));
  }
);

watch(
  watchlistCategories,
  (cats) => {
    localStorage.setItem('ibkr_watchlist_categories', JSON.stringify(cats));
  },
  { deep: true }
);

watch(
  pinnedWatchlistSymbols,
  (pinned) => {
    localStorage.setItem('ibkr_watchlist_pinned', JSON.stringify(pinned));
  }
);

export { isTauriEnv, isBackendAvailable, apiReady };

async function ensureBackendAvailable(featureName: string): Promise<void> {
  if (isBackendAvailable()) return;
  const ok = await detectBackend();
  if (!ok) {
    throw new Error(`当前为纯静态模式，${featureName}需在 Tauri 桌面/安卓端或连接 Web 后端服务时可用`);
  }
}

// 全局内存 TTL 缓存与并发去重
const ttlCache = new Map<string, { expiresAt: number; value: any }>();
const inFlight = new Map<string, Promise<any>>();
const MAX_TTL_CACHE_ENTRIES = 200;

async function cachedInvoke<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const hit = ttlCache.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }
  const pending = inFlight.get(key);
  if (pending) {
    return pending as Promise<T>;
  }
  const promise = fetcher()
    .then((res) => {
      const writeNow = Date.now();
      if (ttlCache.size >= MAX_TTL_CACHE_ENTRIES && !ttlCache.has(key)) {
        // 先自动清理已过期的条目
        for (const [k, v] of ttlCache) {
          if (v.expiresAt <= writeNow) {
            ttlCache.delete(k);
          }
        }
        // 若仍超出上限，按最早插入/过期顺序淘汰最旧条目
        while (ttlCache.size >= MAX_TTL_CACHE_ENTRIES) {
          const firstKey = ttlCache.keys().next().value;
          if (firstKey === undefined) break;
          ttlCache.delete(firstKey);
        }
      }
      ttlCache.set(key, { expiresAt: writeNow + ttlMs, value: res });
      return res;
    })
    .finally(() => {
      inFlight.delete(key);
    });
  inFlight.set(key, promise);
  return promise;
}

export function useQuotes() {
  async function refreshQuotes(symbols: string[]) {
    if (!isBackendAvailable() && !(await detectBackend())) {
      quoteError.value = '当前为纯静态模式，实时行情需在 Tauri 客户端或连接 Web 后端服务时可用';
      return;
    }

    const uniqueSymbols = Array.from(
      new Set(
        symbols
          .map(s => s.trim().toUpperCase())
          .filter(Boolean)
      )
    );

    if (uniqueSymbols.length === 0) {
      return;
    }

    isFetchingQuotes.value = true;
    quoteError.value = null;

    try {
      const result = await callBackend<Record<string, StockQuote>>('fetch_stock_prices', {
        symbols: uniqueSymbols
      });
      quotesMap.value = { ...quotesMap.value, ...result };
      lastUpdatedAt.value = new Date().toTimeString().slice(0, 8);
    } catch (err) {
      quoteError.value = err instanceof Error ? err.message : String(err);
    } finally {
      isFetchingQuotes.value = false;
    }
  }

  async function refreshOptionQuotes(requests: OptionQuoteRequest[]) {
    if (requests.length === 0) return;
    if (!isBackendAvailable() && !(await detectBackend())) {
      return;
    }
    try {
      const result = await callBackend<Record<string, OptionQuote>>('fetch_option_quotes', {
        requests
      });
      optionQuotesMap.value = { ...optionQuotesMap.value, ...result };
    } catch (err) {
      console.warn('获取期权报价失败:', err);
    }
  }

  async function fetchStockHistory(
    symbol: string,
    range = '1y',
    interval = '1d'
  ): Promise<HistoryCandle[]> {
    await ensureBackendAvailable('历史K线');
    const key = `hist:${symbol.toUpperCase()}:${range}:${interval}`;
    return cachedInvoke(key, 3 * 60_000, () =>
      callBackend<HistoryCandle[]>('fetch_stock_history', { symbol, range, interval })
    );
  }

  async function fetchCompanyFundamentals(symbol: string): Promise<CompanyFundamentals> {
    await ensureBackendAvailable('公司基本面');
    return cachedInvoke(`fund:${symbol.toUpperCase()}`, 5 * 60_000, () =>
      callBackend<CompanyFundamentals>('fetch_company_fundamentals', { symbol })
    );
  }

  async function searchSymbols(query: string): Promise<SearchResultItem[]> {
    if (!query.trim()) return [];
    if (!isBackendAvailable() && !(await detectBackend())) return [];
    const clean = query.trim().toLowerCase();
    return cachedInvoke(
      `search:${clean}`,
      10 * 60_000,
      () => callBackend<SearchResultItem[]>('search_symbols', { query })
    );
  }

  async function fetchOptionChainFull(
    symbol: string,
    expiryDate?: string | null,
    forceRefresh = false
  ): Promise<OptionChainFull> {
    await ensureBackendAvailable('期权链');
    if (forceRefresh) {
      return callBackend<OptionChainFull>('fetch_option_chain_full', {
        symbol,
        expiryDate: expiryDate ?? null
      });
    }
    return cachedInvoke(
      `optchain:${symbol.toUpperCase()}:${expiryDate ?? ''}`,
      60_000,
      () =>
        callBackend<OptionChainFull>('fetch_option_chain_full', {
          symbol,
          expiryDate: expiryDate ?? null
        })
    );
  }

  async function fetchStockHolders(symbol: string): Promise<HoldersData> {
    await ensureBackendAvailable('股东数据');
    return cachedInvoke(`holders:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<HoldersData>('fetch_stock_holders', { symbol })
    );
  }

  async function fetchStockActions(symbol: string): Promise<CorporateActionItem[]> {
    if (!isBackendAvailable() && !(await detectBackend())) return [];
    return cachedInvoke(`actions:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<CorporateActionItem[]>('fetch_stock_actions', { symbol })
    );
  }

  async function fetchMarketChart(
    symbol: string,
    range: string,
    prepost = true,
    adjustMode: 'forward' | 'backward' | 'none' = 'forward'
  ): Promise<HistoryCandle[]> {
    await ensureBackendAvailable('行情K线');
    const autoAdjust = adjustMode !== 'none';
    if (range === '1d') {
      return cachedInvoke(
        `mchart:${symbol.toUpperCase()}:1d:${prepost}:${adjustMode}`,
        45_000,
        () =>
          callBackend<HistoryCandle[]>('fetch_market_chart', {
            symbol,
            range,
            prepost,
            autoAdjust,
            adjustMode
          })
      );
    }
    const key = `mchart:${symbol.toUpperCase()}:${range}:${prepost}:${adjustMode}`;
    return cachedInvoke(key, 2 * 60_000, () =>
      callBackend<HistoryCandle[]>('fetch_market_chart', { symbol, range, prepost, autoAdjust, adjustMode })
    );
  }

  async function fetchHistoryMetadata(symbol: string): Promise<HistoryMeta> {
    if (!isBackendAvailable() && !(await detectBackend())) return {};
    return cachedInvoke(`meta:${symbol.toUpperCase()}`, 30 * 60_000, () =>
      callBackend<HistoryMeta>('fetch_history_metadata', { symbol })
    );
  }

  async function fetchQuarterlyFinancials(symbol: string): Promise<QuarterlyFinancials> {
    await ensureBackendAvailable('季度财报');
    return cachedInvoke(`qfin:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<QuarterlyFinancials>('fetch_quarterly_financials', { symbol })
    );
  }

  async function fetchStockAnalysisAndEsg(symbol: string): Promise<AnalysisAndEsg> {
    await ensureBackendAvailable('业绩与评级');
    return cachedInvoke(`ana:${symbol.toUpperCase()}`, 5 * 60_000, () =>
      callBackend<AnalysisAndEsg>('fetch_stock_analysis_and_esg', { symbol })
    );
  }

  async function fetchInsiderAndFunds(symbol: string): Promise<InsiderAndFunds> {
    await ensureBackendAvailable('内部人交易');
    return cachedInvoke(`ins:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<InsiderAndFunds>('fetch_insider_and_funds', { symbol })
    );
  }

  async function fetchStockInfo(symbol: string): Promise<CompanyFundamentals> {
    await ensureBackendAvailable('标的概况');
    return cachedInvoke(`info:${symbol.toUpperCase()}`, 5 * 60_000, () =>
      callBackend<CompanyFundamentals>('fetch_stock_info', { symbol })
    );
  }

  async function fetchIncomeStatement(symbol: string, quarterly = false): Promise<IncomeRowDto[]> {
    await ensureBackendAvailable('利润表');
    return cachedInvoke(`stmt_inc:${symbol.toUpperCase()}:${quarterly ? 'q' : 'a'}`, 10 * 60_000, () =>
      callBackend<IncomeRowDto[]>('fetch_income_statement', { symbol, quarterly })
    );
  }

  async function fetchBalanceSheet(symbol: string, quarterly = false): Promise<BalanceRowDto[]> {
    await ensureBackendAvailable('资产负债表');
    return cachedInvoke(`stmt_bal:${symbol.toUpperCase()}:${quarterly ? 'q' : 'a'}`, 10 * 60_000, () =>
      callBackend<BalanceRowDto[]>('fetch_balance_sheet', { symbol, quarterly })
    );
  }

  async function fetchCashflowStatement(symbol: string, quarterly = false): Promise<CashflowRowDto[]> {
    await ensureBackendAvailable('现金流量表');
    return cachedInvoke(`stmt_cf:${symbol.toUpperCase()}:${quarterly ? 'q' : 'a'}`, 10 * 60_000, () =>
      callBackend<CashflowRowDto[]>('fetch_cashflow_statement', { symbol, quarterly })
    );
  }

  async function fetchStockEarnings(symbol: string): Promise<EarningsData> {
    await ensureBackendAvailable('业绩汇总');
    return cachedInvoke(`earn:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<EarningsData>('fetch_stock_earnings', { symbol })
    );
  }

  async function fetchStockEarningsTrend(symbol: string): Promise<EarningsTrendItem[]> {
    await ensureBackendAvailable('盈利预测');
    return cachedInvoke(`etrend:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<EarningsTrendItem[]>('fetch_stock_earnings_trend', { symbol })
    );
  }

  async function fetchStockRecommendations(symbol: string): Promise<RecommendationHistoryItem[]> {
    await ensureBackendAvailable('分析师评级');
    return cachedInvoke(`rec:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<RecommendationHistoryItem[]>('fetch_stock_recommendations', { symbol })
    );
  }

  async function fetchStockUpgradesDowngrades(symbol: string): Promise<UpgradeDowngradeItem[]> {
    await ensureBackendAvailable('投行升降级');
    return cachedInvoke(`upg:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<UpgradeDowngradeItem[]>('fetch_stock_upgrades_downgrades', { symbol })
    );
  }

  async function fetchStockEsg(symbol: string): Promise<EsgData> {
    await ensureBackendAvailable('ESG评分');
    return cachedInvoke(`esg:${symbol.toUpperCase()}`, 30 * 60_000, () =>
      callBackend<EsgData>('fetch_stock_esg', { symbol })
    );
  }

  async function fetchStockSharesHistory(symbol: string, quarterly = false): Promise<ShareCountItem[]> {
    await ensureBackendAvailable('股本变化');
    return cachedInvoke(`shares:${symbol.toUpperCase()}:${quarterly ? 'q' : 'a'}`, 30 * 60_000, () =>
      callBackend<ShareCountItem[]>('fetch_stock_shares_history', { symbol, quarterly })
    );
  }

  async function fetchStockMajorHolders(symbol: string): Promise<MajorHolderItem[]> {
    await ensureBackendAvailable('主要股东');
    return cachedInvoke(`mhold:${symbol.toUpperCase()}`, 30 * 60_000, () =>
      callBackend<MajorHolderItem[]>('fetch_stock_major_holders', { symbol })
    );
  }

  async function fetchStockInstitutionalHolders(symbol: string): Promise<InstitutionalHolderItem[]> {
    await ensureBackendAvailable('机构持仓');
    return cachedInvoke(`ihold:${symbol.toUpperCase()}`, 30 * 60_000, () =>
      callBackend<InstitutionalHolderItem[]>('fetch_stock_institutional_holders', { symbol })
    );
  }

  async function fetchStockMutualFundHolders(symbol: string): Promise<InstitutionalHolderItem[]> {
    await ensureBackendAvailable('共同基金持仓');
    return cachedInvoke(`mfhold:${symbol.toUpperCase()}`, 30 * 60_000, () =>
      callBackend<InstitutionalHolderItem[]>('fetch_stock_mutual_fund_holders', { symbol })
    );
  }

  async function fetchStockInsiderTransactions(symbol: string): Promise<InsiderTransactionItem[]> {
    await ensureBackendAvailable('内部人交易');
    return cachedInvoke(`itx:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<InsiderTransactionItem[]>('fetch_stock_insider_transactions', { symbol })
    );
  }

  async function fetchStockInsiderRoster(symbol: string): Promise<InsiderRosterItem[]> {
    await ensureBackendAvailable('高管花名册');
    return cachedInvoke(`iroster:${symbol.toUpperCase()}`, 30 * 60_000, () =>
      callBackend<InsiderRosterItem[]>('fetch_stock_insider_roster', { symbol })
    );
  }

  async function fetchStockNetInsiderActivity(symbol: string): Promise<NetInsiderActivityItem | null> {
    await ensureBackendAvailable('内部人净增减持');
    return cachedInvoke(`inet:${symbol.toUpperCase()}`, 10 * 60_000, () =>
      callBackend<NetInsiderActivityItem | null>('fetch_stock_net_insider_activity', { symbol })
    );
  }

  async function fetchScreener(screenerId: string, offset = 0): Promise<ScreenerItem[]> {
    await ensureBackendAvailable('市场榜单');
    return cachedInvoke(
      `screener:${screenerId}:${offset}`,
      2 * 60_000,
      () => callBackend<ScreenerItem[]>('fetch_screener', { screenerId, offset })
    );
  }

  async function fetchCustomScreener(params: {
    assetType?: string | null;
    minMarketCapB?: number | null;
    maxPe?: number | null;
    maxPeg?: number | null;
    minChangePct?: number | null;
    minPrice?: number | null;
    minVolume?: number | null;
    sector?: string | null;
    sortBy?: string | null;
    sortDir?: string | null;
    offset?: number | null;
  }): Promise<ScreenerItem[]> {
    await ensureBackendAvailable('自定义选股');
    return cachedInvoke(
      `custom_screener:${JSON.stringify(params)}`,
      2 * 60_000,
      () => callBackend<ScreenerItem[]>('fetch_custom_screener', params)
    );
  }

  async function fetchMultiHistory(
    symbols: string[],
    range = '1y',
    autoAdjust = true
  ): Promise<Record<string, HistoryCandle[]>> {
    await ensureBackendAvailable('批量历史行情');
    const sorted = Array.from(new Set(symbols.map(s => s.trim().toUpperCase()).filter(Boolean))).sort();
    return cachedInvoke(
      `multi:${sorted.join(',')}:${range}:${autoAdjust ? 'adj' : 'raw'}`,
      15 * 60_000,
      () =>
        callBackend<Record<string, HistoryCandle[]>>('fetch_multi_history', {
          symbols,
          range,
          autoAdjust
        })
    );
  }

  async function startQuoteStream(symbols: string[]) {
    if (symbols.length === 0) {
      await stopQuoteStream();
      return;
    }
    const seq = ++streamSeq;
    if (!isBackendAvailable() && !(await detectBackend())) return;
    if (seq !== streamSeq) return;
    if (streamCleanup) {
      await streamCleanup();
      streamCleanup = null;
    }
    if (seq !== streamSeq) return;
    lastStreamDate = new Date().toDateString();
    const cleanup = await subscribeQuoteStream(symbols, (batch) => {
      if (seq !== streamSeq) return;
      const today = new Date().toDateString();
      if (today !== lastStreamDate) {
        lastStreamDate = today;
        void refreshQuotes(symbols);
      }

      let changed = false;
      const next = { ...quotesMap.value };
      const missingPrevSyms: string[] = [];
      const now = Date.now();

      for (const payload of batch) {
        const symbol = String(payload.symbol || '').trim().toUpperCase();
        const { price } = payload;
        if (!symbol) continue;
        const prev = next[symbol];
        if (prev && prev.price === price) continue;
        const prevClose = prev?.previousClose ?? null;
        const hasValidPrevClose = prevClose != null && prevClose > 0;
        const changePercent = hasValidPrevClose
          ? ((price - prevClose) / prevClose) * 100
          : null;

        if (!hasValidPrevClose) {
          const lastTry = prevCloseRetryAt.get(symbol) ?? 0;
          if (now - lastTry > 60_000) {
            prevCloseRetryAt.set(symbol, now);
            missingPrevSyms.push(symbol);
          }
        }

        next[symbol] = {
          symbol,
          name: prev?.name,
          price,
          previousClose: prevClose,
          changePercent,
          currency: prev?.currency ?? 'USD',
          marketState: prev?.marketState
        };
        changed = true;
      }
      if (changed) {
        quotesMap.value = next;
        lastUpdatedAt.value = new Date().toTimeString().slice(0, 8);
      }
      if (missingPrevSyms.length > 0) {
        void refreshQuotes(missingPrevSyms);
      }
    });
    if (seq !== streamSeq) {
      await cleanup();
      return;
    }
    streamCleanup = cleanup;
    isStreaming.value = true;
  }

  async function stopQuoteStream() {
    streamSeq++;
    if (streamCleanup) {
      await streamCleanup();
      streamCleanup = null;
    }
    prevCloseRetryAt.clear();
    isStreaming.value = false;
  }

  function openMarketSymbol(sym: string) {
    const s = normalizeMarketSymbol(sym);
    if (!s) return;
    activeMarketSymbol.value = s;
    refreshQuotes([s]);
  }

  function addToWatchlist(sym: string, setActive = true) {
    const s = normalizeMarketSymbol(sym);
    if (!s) return;
    if (!watchlist.value.includes(s)) {
      watchlist.value = [s, ...watchlist.value];
    }
    if (setActive) {
      activeMarketSymbol.value = s;
    }
    refreshQuotes([s]);
  }

  function isInWatchlist(sym: string): boolean {
    const target = normalizeMarketSymbol(sym);
    if (!target) return false;
    return watchlist.value.some(s => normalizeMarketSymbol(s) === target);
  }

  function isPinnedInWatchlist(sym: string): boolean {
    const target = normalizeMarketSymbol(sym);
    if (!target) return false;
    return pinnedWatchlistSymbols.value.includes(target);
  }

  function pinToTopWatchlist(sym: string) {
    const target = normalizeMarketSymbol(sym);
    if (!target) return;
    pinnedWatchlistSymbols.value = [
      target,
      ...pinnedWatchlistSymbols.value.filter(s => s !== target)
    ];
    const existing = watchlist.value.find(s => normalizeMarketSymbol(s) === target) || target;
    watchlist.value = [existing, ...watchlist.value.filter(s => normalizeMarketSymbol(s) !== target)];
  }

  function unpinWatchlistSymbol(sym: string) {
    const target = normalizeMarketSymbol(sym);
    if (!target) return;
    pinnedWatchlistSymbols.value = pinnedWatchlistSymbols.value.filter(s => s !== target);
    const pinnedSet = new Set(pinnedWatchlistSymbols.value);
    const existing = watchlist.value.find(s => normalizeMarketSymbol(s) === target);
    if (!existing) return;
    const withoutTarget = watchlist.value.filter(s => normalizeMarketSymbol(s) !== target);
    const pinnedPart = withoutTarget.filter(s => pinnedSet.has(normalizeMarketSymbol(s)));
    const normalPart = withoutTarget.filter(s => !pinnedSet.has(normalizeMarketSymbol(s)));
    watchlist.value = [...pinnedPart, existing, ...normalPart];
  }

  function moveWatchlistSymbol(sym: string, position: 'front' | 'back') {
    const target = normalizeMarketSymbol(sym);
    if (!target) return;
    const existing = watchlist.value.find(s => normalizeMarketSymbol(s) === target) || target;
    const withoutTarget = watchlist.value.filter(s => normalizeMarketSymbol(s) !== target);
    if (position === 'front') {
      const pinnedSet = new Set(pinnedWatchlistSymbols.value);
      const pinnedPart = withoutTarget.filter(s => pinnedSet.has(normalizeMarketSymbol(s)));
      const normalPart = withoutTarget.filter(s => !pinnedSet.has(normalizeMarketSymbol(s)));
      if (pinnedSet.has(target)) {
        pinnedWatchlistSymbols.value = [target, ...pinnedWatchlistSymbols.value.filter(s => s !== target)];
        watchlist.value = [existing, ...withoutTarget];
      } else {
        watchlist.value = [...pinnedPart, existing, ...normalPart];
      }
    } else {
      pinnedWatchlistSymbols.value = pinnedWatchlistSymbols.value.filter(s => s !== target);
      watchlist.value = [...withoutTarget, existing];
    }
  }

  function removeFromWatchlist(sym: string) {
    const target = normalizeMarketSymbol(sym);
    watchlist.value = watchlist.value.filter(s => normalizeMarketSymbol(s) !== target);
    pinnedWatchlistSymbols.value = pinnedWatchlistSymbols.value.filter(s => s !== target);
    watchlistCategories.value = watchlistCategories.value.map(cat => ({
      ...cat,
      symbols: cat.symbols.filter(s => normalizeMarketSymbol(s) !== target)
    }));
    if (normalizeMarketSymbol(activeMarketSymbol.value) === target && watchlist.value.length > 0) {
      activeMarketSymbol.value = watchlist.value[0];
    }
  }

  function createWatchlistCategory(name: string): WatchlistCategory | null {
    const clean = name.trim();
    if (!clean) return null;
    const existing = watchlistCategories.value.find(c => c.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const cat: WatchlistCategory = {
      id: `cat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      symbols: []
    };
    watchlistCategories.value = [...watchlistCategories.value, cat];
    return cat;
  }

  function renameWatchlistCategory(id: string, name: string) {
    const clean = name.trim();
    if (!clean) return;
    watchlistCategories.value = watchlistCategories.value.map(c =>
      c.id === id ? { ...c, name: clean } : c
    );
  }

  function deleteWatchlistCategory(id: string) {
    watchlistCategories.value = watchlistCategories.value.filter(c => c.id !== id);
  }

  function toggleSymbolInCategory(categoryId: string, sym: string) {
    const target = normalizeMarketSymbol(sym);
    if (!target) return;
    const cat = watchlistCategories.value.find(c => c.id === categoryId);
    if (!cat) return;
    const exists = cat.symbols.some(s => normalizeMarketSymbol(s) === target);
    if (exists) {
      cat.symbols = cat.symbols.filter(s => normalizeMarketSymbol(s) !== target);
    } else {
      cat.symbols = [...cat.symbols, target];
      if (!isInWatchlist(target)) {
        addToWatchlist(target, false);
      }
    }
  }

  return {
    quotesMap,
    optionQuotesMap,
    watchlist,
    watchlistCategories,
    pinnedWatchlistSymbols,
    activeMarketSymbol,
    isInWatchlist,
    isPinnedInWatchlist,
    openMarketSymbol,
    addToWatchlist,
    pinToTopWatchlist,
    unpinWatchlistSymbol,
    moveWatchlistSymbol,
    removeFromWatchlist,
    createWatchlistCategory,
    renameWatchlistCategory,
    deleteWatchlistCategory,
    toggleSymbolInCategory,
    isFetchingQuotes,
    isStreaming,
    lastUpdatedAt,
    quoteError,
    isTauriEnv,
    isBackendAvailable,
    apiReady,
    refreshQuotes,
    refreshOptionQuotes,
    fetchStockHistory,
    fetchCompanyFundamentals,
    searchSymbols,
    fetchOptionChainFull,
    fetchStockHolders,
    fetchStockActions,
    fetchMarketChart,
    fetchHistoryMetadata,
    fetchQuarterlyFinancials,
    fetchStockAnalysisAndEsg,
    fetchInsiderAndFunds,
    fetchStockInfo,
    fetchIncomeStatement,
    fetchBalanceSheet,
    fetchCashflowStatement,
    fetchStockEarnings,
    fetchStockEarningsTrend,
    fetchStockRecommendations,
    fetchStockUpgradesDowngrades,
    fetchStockEsg,
    fetchStockSharesHistory,
    fetchStockMajorHolders,
    fetchStockInstitutionalHolders,
    fetchStockMutualFundHolders,
    fetchStockInsiderTransactions,
    fetchStockInsiderRoster,
    fetchStockNetInsiderActivity,
    fetchScreener,
    fetchCustomScreener,
    fetchMultiHistory,
    zhNameMap,
    fetchZhNames,
    startQuoteStream,
    stopQuoteStream
  };
}

/**
 * 在标签页激活时对高频行情推送做节流，切回标签页时立即同步最新快照，避免后台重复计算。
 */
export function useThrottledActiveQuotes(isActive: Ref<boolean>, throttleMs = 500) {
  const visibleQuotesMap = shallowRef(quotesMap.value);
  const visibleOptionQuotesMap = shallowRef(optionQuotesMap.value);

  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let lastFlushAt = 0;

  const clearTimer = () => {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
  };

  const flush = () => {
    clearTimer();
    visibleQuotesMap.value = quotesMap.value;
    visibleOptionQuotesMap.value = optionQuotesMap.value;
    lastFlushAt = Date.now();
  };

  watch(
    isActive,
    (active) => {
      if (active) {
        flush();
      } else {
        clearTimer();
      }
    },
    { immediate: true }
  );

  watch([quotesMap, optionQuotesMap], () => {
    if (!isActive.value) return;
    const elapsed = Date.now() - lastFlushAt;
    if (elapsed >= throttleMs) {
      flush();
      return;
    }
    if (!flushTimer) {
      flushTimer = setTimeout(() => {
        flushTimer = null;
        if (isActive.value) {
          flush();
        }
      }, throttleMs - elapsed);
    }
  });

  onUnmounted(clearTimer);

  return {
    visibleQuotesMap,
    visibleOptionQuotesMap
  };
}
