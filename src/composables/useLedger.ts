import { reactive, ref, shallowRef, computed } from 'vue';
import type { Trade, FilterState, TabName, SortState } from '../types/ledger';
import { parseIBKRRows, TRADE_TYPES, getUnderlyingSymbol } from '../utils/parser';
import { calcCostBasis, computeSummaryStats } from '../utils/calculator';
import { saveCSVToStorage, loadCSVFromStorage, clearCSVFromStorage } from '../utils/csvStorage';
import Papa from 'papaparse';

// 全局单例状态（交易流水数组使用 shallowRef 避免数千条对象的深层 Proxy 开销）
const rawAllTrades = shallowRef<Trade[]>([]);
const rawCSVHeaders = shallowRef<string[]>([]);
const activeFilteredTrades = shallowRef<Trade[]>([]);
const activeTab = ref<TabName>('market');
const isSidebarCollapsed = ref<boolean>(true);
const isDrawerOpen = ref<boolean>(false);
const fileName = ref<string>('');
const theme = ref<'light' | 'dark'>(
  localStorage.getItem('ibkr_theme') === 'dark' ? 'dark' : 'light'
);

function applyThemeDOM(t: 'light' | 'dark') {
  if (t === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

applyThemeDOM(theme.value);

const filterState = reactive<FilterState>({
  account: 'all',
  startDate: '',
  endDate: '',
  tradeType: 'all',
  symbol: '',
  netDirection: 'all',
  minAbsAmount: ''
});

const sortState = reactive<Record<'tx' | 'open', SortState>>({
  tx: { key: null, asc: true },
  open: { key: null, asc: true }
});

// modal 弹窗状态
const isModalOpen = ref(false);
const modalSymbol = ref('');


const accountOptions = computed(() => {
  const accs = new Set(rawAllTrades.value.map(t => t['账户']).filter(Boolean) as string[]);
  return Array.from(accs);
});

const tradeTypeOptions = computed(() => {
  const types = new Set(rawAllTrades.value.map(t => t['交易类型']).filter(Boolean) as string[]);
  return Array.from(types);
});

// 关键：撮合计算必须基于当前范围（或账号）的全量历史记录，避免因时间筛选截断买入而将平仓误判为开空仓
// 将全量 FIFO 撮合与 symbol 文本过滤拆分为两级 computed，避免搜索框输入时重复全量撮合
const basePositions = computed(() => {
  const tradesForBasis = filterState.account === 'all'
    ? rawAllTrades.value
    : rawAllTrades.value.filter(t => t['账户'] === filterState.account);

  return calcCostBasis(tradesForBasis);
});

const positions = computed(() => {
  const res = basePositions.value;
  const symFilter = filterState.symbol.trim().toLowerCase();
  if (symFilter) {
    return {
      openRows: res.openRows.filter(r => r.sym.toLowerCase().includes(symFilter)),
      closedRows: res.closedRows.filter(r => r.sym.toLowerCase().includes(symFilter))
    };
  }
  return res;
});
const openPositions = computed(() => positions.value.openRows);
const closedPositions = computed(() => positions.value.closedRows);

const sharedCollator = new Intl.Collator();

const displayTransactions = computed(() => {
  const list = [...activeFilteredTrades.value];
  const s = sortState.tx;
  if (s.key) {
    const key = s.key;
    const dir = s.asc ? 1 : -1;
    list.sort((a, b) => {
      const va = (a as any)[key] ?? (a.rawRow ? (a.rawRow as any)[key] : "") ?? "";
      const vb = (b as any)[key] ?? (b.rawRow ? (b.rawRow as any)[key] : "") ?? "";
      const na = parseFloat(String(va).replace(/,/g, ""));
      const nb = parseFloat(String(vb).replace(/,/g, ""));
      if (!isNaN(na) && !isNaN(nb) && String(va).trim() !== "" && String(vb).trim() !== "") {
        return (na - nb) * dir;
      }
      return sharedCollator.compare(String(va), String(vb)) * dir;
    });
  }
  return list;
});

const accountCapital = computed(() => {
  const isAll = filterState.account === 'all';
  const trades = isAll
    ? rawAllTrades.value
    : rawAllTrades.value.filter(t => t['账户'] === filterState.account);

  let deposits = 0;
  let withdrawals = 0;
  let minDate = '';
  let maxDate = '';
  const cashFlows: { date: string; amount: number }[] = [];

  trades.forEach(t => {
    const d = String(t['日期'] || '').slice(0, 10);
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      if (!minDate || d < minDate) minDate = d;
      if (!maxDate || d > maxDate) maxDate = d;
    }

    const type = String(t['交易类型'] || '');
    const desc = String(t['说明'] || '');
    const net = Number(t['净额']) || 0;

    // 在查看全部账户时，过滤两个子账户之间的内部现金划转（避免左手倒右手虚增外部存入与取出总额）
    const isInternal = isAll && (desc.includes('现金转账') || desc.includes('Internal') || desc.includes('划转'));

    if (type === '存款' || type === 'Deposit') {
      if (!isInternal) {
        deposits += net;
        cashFlows.push({ date: d, amount: -net });
      }
    } else if (type === '取款' || type === 'Withdrawal') {
      if (!isInternal) {
        withdrawals += net;
        cashFlows.push({ date: d, amount: Math.abs(net) });
      }
    }
  });

  const netCapital = deposits + withdrawals;
  const holdingDays = (minDate && maxDate)
    ? Math.max(1, Math.round((new Date(maxDate).getTime() - new Date(minDate).getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  return {
    deposits,
    withdrawals,
    netCapital,
    holdingDays,
    minDate,
    maxDate,
    cashFlows
  };
});

const summary = computed(() => {
  // 确保全量账单先完成 FIFO 打标，再在日期筛选时复用精确的 _realizedPnl
  void positions.value;
  return computeSummaryStats(
    activeFilteredTrades.value,
    filterState.account === 'all',
    Boolean(filterState.startDate || filterState.endDate)
  );
});


export function useLedger() {

  function processCSVData(rows: string[][], name: string): boolean {
    fileName.value = name;
    const parsed = parseIBKRRows(rows);
    rawAllTrades.value = parsed.trades;
    rawCSVHeaders.value = parsed.headers;
    resetFilters();
    return parsed.trades.length > 0;
  }

  function parseCSVSource(source: File | string, name: string, persist = false) {
    Papa.parse<string[]>(source as any, {
      complete: (results) => {
        const hasTrades = processCSVData(results.data, name);
        if (persist && hasTrades && typeof source === 'string') {
          void saveCSVToStorage(name, source);
        }
      },
      error: (err: unknown) => alert('CSV 解析错误: ' + err)
    });
  }

  async function parseCSVFile(file: File) {
    try {
      const text = await file.text();
      parseCSVSource(text, file.name, true);
    } catch {
      parseCSVSource(file, file.name, false);
    }
  }

  function parseCSVText(text: string, name = 'import.csv') {
    parseCSVSource(text, name, true);
  }

  async function restoreSavedCSV(): Promise<boolean> {
    if (rawAllTrades.value.length > 0) return false;
    const saved = await loadCSVFromStorage();
    if (!saved?.csvText || rawAllTrades.value.length > 0) return false;
    return new Promise((resolve) => {
      Papa.parse<string[]>(saved.csvText, {
        complete: (results) => {
          if (rawAllTrades.value.length > 0) {
            resolve(false);
            return;
          }
          const ok = processCSVData(results.data, saved.name || 'saved.csv');
          resolve(ok);
        },
        error: () => resolve(false)
      });
    });
  }

  async function clearSavedCSV() {
    fileName.value = '';
    rawAllTrades.value = [];
    rawCSVHeaders.value = [];
    activeFilteredTrades.value = [];
    resetFilters();
    await clearCSVFromStorage();
  }

  function applyFilters() {
    const symbolFilter = filterState.symbol.trim().toLowerCase();
    const minAbsVal = filterState.minAbsAmount ? parseFloat(filterState.minAbsAmount) : NaN;

    activeFilteredTrades.value = rawAllTrades.value.filter(t => {
      if (filterState.account !== 'all' && t['账户'] !== filterState.account) return false;
      const tDay = t['日期'] ? String(t['日期']).slice(0, 10) : '';
      if (filterState.startDate && tDay && tDay < filterState.startDate) return false;
      if (filterState.endDate && tDay && tDay > filterState.endDate) return false;

      if (filterState.tradeType === 'trades' && !TRADE_TYPES.has(t['交易类型'])) return false;
      if (filterState.tradeType === 'dividends' && !['股息', '外国预扣税', '替代支付', '贷方利息', '借方利息'].includes(t['交易类型'])) return false;
      if (filterState.tradeType === 'transfers' && !['存款', '取款'].includes(t['交易类型'])) return false;
      if (!['all', 'trades', 'dividends', 'transfers'].includes(filterState.tradeType) && t['交易类型'] !== filterState.tradeType) return false;

      if (symbolFilter) {
        const sym = (t['代码'] || '').toLowerCase();
        const under = getUnderlyingSymbol(t['代码']).toLowerCase();
        if (!sym.includes(symbolFilter) && !under.includes(symbolFilter)) return false;
      }

      const net = t['净额'] !== null && t['净额'] !== undefined ? Number(t['净额']) : 0;
      if (filterState.netDirection === 'positive' && net <= 0) return false;
      if (filterState.netDirection === 'negative' && net >= 0) return false;

      if (!isNaN(minAbsVal) && Math.abs(net) < minAbsVal) return false;

      return true;
    });
  }

  function resetFilters() {
    filterState.account = 'all';
    filterState.startDate = '';
    filterState.endDate = '';
    filterState.tradeType = 'all';
    filterState.symbol = '';
    filterState.netDirection = 'all';
    filterState.minAbsAmount = '';
    applyFilters();
  }

  function setQuickDateRange(type: 'all' | 'ytd' | '3m' | '1m' | '1w' | 'today') {
    if (type === 'all') {
      if (rawAllTrades.value.length > 0) {
        const dates = rawAllTrades.value
          .map(t => String(t['日期'] || '').slice(0, 10))
          .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d));
        if (dates.length > 0) {
          dates.sort();
          filterState.startDate = dates[0];
          filterState.endDate = dates[dates.length - 1];
        } else {
          filterState.startDate = '';
          filterState.endDate = '';
        }
      } else {
        filterState.startDate = '';
        filterState.endDate = '';
      }
    } else {
      const formatLocalYmd = (dt: Date) => {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      };
      const now = new Date();
      filterState.endDate = formatLocalYmd(now);
      const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (type === 'ytd') {
        startDate.setFullYear(now.getFullYear(), 0, 1);
      } else if (type === '3m') {
        startDate.setMonth(now.getMonth() - 3);
      } else if (type === '1m') {
        startDate.setMonth(now.getMonth() - 1);
      } else if (type === '1w') {
        startDate.setDate(now.getDate() - 7);
      }
      filterState.startDate = formatLocalYmd(startDate);
    }
    applyFilters();
  }

  function sortTable(tableType: 'tx' | 'open', key: string) {
    const s = sortState[tableType];
    if (s.key === key) {
      s.asc = !s.asc;
    } else {
      s.key = key;
      s.asc = true;
    }
  }

  function getSortIcon(tableType: 'tx' | 'open', key: string) {
    const s = sortState[tableType];
    if (s.key === key) {
      return s.asc ? '▲' : '▼';
    }
    return '▲';
  }

  function toggleSidebarCollapse() {
    isSidebarCollapsed.value = !isSidebarCollapsed.value;
  }

  function toggleDrawer() {
    isDrawerOpen.value = !isDrawerOpen.value;
  }

  function switchTab(tab: TabName) {
    activeTab.value = tab;
    isDrawerOpen.value = false; // 移动端选择后自动收起 Drawer
  }

  function toggleTheme() {
    theme.value = theme.value === 'light' ? 'dark' : 'light';
    applyThemeDOM(theme.value);
    localStorage.setItem('ibkr_theme', theme.value);
  }

  function openDetailModal(sym: string) {
    modalSymbol.value = sym;
    isModalOpen.value = true;
  }

  function closeDetailModal() {
    isModalOpen.value = false;
  }

  return {
    rawAllTrades,
    rawCSVHeaders,
    activeFilteredTrades,
    activeTab,
    isSidebarCollapsed,
    isDrawerOpen,
    fileName,
    filterState,
    sortState,
    accountOptions,
    tradeTypeOptions,
    openPositions,
    closedPositions,
    displayTransactions,
    summary,
    accountCapital,
    isModalOpen,
    modalSymbol,
    parseCSVFile,
    parseCSVText,
    restoreSavedCSV,
    clearSavedCSV,
    applyFilters,
    resetFilters,
    setQuickDateRange,
    sortTable,
    getSortIcon,
    toggleSidebarCollapse,
    toggleDrawer,
    switchTab,
    theme,
    toggleTheme,
    openDetailModal,
    closeDetailModal
  };
}
