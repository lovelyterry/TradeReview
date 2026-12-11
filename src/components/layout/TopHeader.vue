<template>
  <header class="top-app-bar">
    <!-- 左侧：菜单按钮 & 当前 Tab 标题 -->
    <div class="flex items-center gap-2 sm:gap-3 min-w-0">
      <!-- 侧边栏统一开关按钮（三横线图标：移动端展开抽屉，桌面端折叠/展开侧边栏） -->
      <button
        class="p-1.5 -ml-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        @click="handleSidebarToggle"
        title="切换侧边栏"
        aria-label="切换侧边栏"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="4" y1="6" x2="20" y2="6"></line>
          <line x1="4" y1="12" x2="20" y2="12"></line>
          <line x1="4" y1="18" x2="20" y2="18"></line>
        </svg>
      </button>

      <h1 class="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 truncate">
        {{ currentTabInfo.label }}
      </h1>
    </div>

    <!-- 中间：全局代码快搜（跳转个股看盘） -->
    <div ref="globalSearchRef" class="hidden md:block relative flex-1 max-w-sm mx-3">
      <div class="relative">
        <input
          v-model="globalQuery"
          @input="onGlobalSearchInput"
          @keydown.enter="submitGlobalSymbol"
          @keydown.esc="globalResults = []"
          type="text"
          placeholder="快搜看盘标的：NVDA / 0700.HK"
          title="输入标的代码直接跳转至个股看盘"
          class="w-full text-xs bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
        />
        <svg class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>

      <div
        v-if="globalResults.length > 0"
        class="absolute left-0 right-0 top-9 z-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60"
      >
        <button
          v-for="item in globalResults"
          :key="item.symbol"
          @click="jumpToMarketSymbol(item.symbol)"
          class="w-full text-left px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-700/60 transition flex items-center justify-between gap-2 cursor-pointer"
        >
          <div class="min-w-0">
            <div class="text-xs font-bold font-mono text-slate-900 dark:text-white">{{ item.symbol }}</div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">{{ item.name || '-' }}</div>
          </div>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 shrink-0">
            {{ item.exchange || item.kind }}
          </span>
        </button>
      </div>
    </div>

    <!-- 右侧：导出按钮（交易复盘页） + 筛选按钮（账单页专属） -->
    <div v-if="showFilterButton" class="flex items-center gap-2 shrink-0">
      <button
        v-if="showExportButton"
        type="button"
        :disabled="isExportingDashboard"
        @click="handleExportDashboard"
        class="px-2.5 py-1.5 rounded-xl border text-xs font-medium transition flex items-center gap-1.5 shrink-0 cursor-pointer bg-slate-100/90 dark:bg-slate-800/90 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 disabled:opacity-50 disabled:cursor-wait"
        title="导出交易复盘图表 (PNG)"
      >
        <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
        <span>导出</span>
      </button>

      <button
        @click="$emit('toggle-filter')"
        :class="[
          'px-2.5 py-1.5 rounded-xl border text-xs font-medium transition flex items-center gap-1.5 shrink-0 cursor-pointer',
          filterOpen || activeFilterCount > 0
            ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-600 dark:text-blue-400'
            : 'bg-slate-100/90 dark:bg-slate-800/90 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400'
        ]"
        title="展开或收起筛选条件"
      >
        <svg class="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span>筛选</span>
        <span
          v-if="activeFilterCount > 0"
          class="px-1.5 py-px rounded-full bg-blue-600 text-white text-[10px] font-mono-num font-bold leading-tight"
        >
          {{ activeFilterCount }}
        </span>
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue';
import { useLedger } from '../../composables/useLedger';
import { useQuotes, type SearchResultItem } from '../../composables/useQuotes';

defineProps<{
  filterOpen?: boolean;
}>();

defineEmits(['toggle-filter']);

const { activeTab, toggleDrawer, toggleSidebarCollapse, switchTab, rawAllTrades, filterState } = useLedger();

const showExportButton = computed(
  () => rawAllTrades.value.length > 0 && activeTab.value === 'analytics-behavior'
);

const isExportingDashboard = ref(false);
let exportFallbackTimer: ReturnType<typeof setTimeout> | null = null;

function onExportDashboardDone() {
  isExportingDashboard.value = false;
  if (exportFallbackTimer) {
    clearTimeout(exportFallbackTimer);
    exportFallbackTimer = null;
  }
}

function handleExportDashboard() {
  if (isExportingDashboard.value) return;
  isExportingDashboard.value = true;
  if (exportFallbackTimer) clearTimeout(exportFallbackTimer);
  exportFallbackTimer = setTimeout(() => {
    isExportingDashboard.value = false;
    exportFallbackTimer = null;
  }, 15000);
  window.dispatchEvent(new CustomEvent('tradereview:export-dashboard'));
}

const showFilterButton = computed(
  () =>
    rawAllTrades.value.length > 0 &&
    (activeTab.value === 'analytics-behavior' ||
      activeTab.value === 'open-positions' ||
      activeTab.value === 'transactions')
);

const activeFilterCount = computed(() => {
  let count = 0;
  if (filterState.symbol.trim()) count++;
  if (filterState.startDate || filterState.endDate) count++;
  if (filterState.tradeType !== 'all') count++;
  if (filterState.account !== 'all') count++;
  return count;
});

function handleSidebarToggle() {
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    toggleSidebarCollapse();
  } else {
    toggleDrawer();
  }
}
const { isBackendAvailable, searchSymbols, openMarketSymbol } = useQuotes();

const globalSearchRef = ref<HTMLElement | null>(null);
const globalQuery = ref('');
const globalResults = ref<SearchResultItem[]>([]);
let globalSearchTimer: ReturnType<typeof setTimeout> | null = null;

function onGlobalSearchInput() {
  if (globalSearchTimer) clearTimeout(globalSearchTimer);
  const q = globalQuery.value.trim();
  if (!q || !isBackendAvailable()) {
    globalResults.value = [];
    return;
  }
  globalSearchTimer = setTimeout(async () => {
    try {
      globalResults.value = await searchSymbols(q);
    } catch {
      globalResults.value = [];
    }
  }, 260);
}

function jumpToMarketSymbol(sym: string) {
  const clean = sym.trim().toUpperCase();
  if (!clean) return;
  openMarketSymbol(clean);
  globalQuery.value = '';
  globalResults.value = [];
  switchTab('market');
}

function submitGlobalSymbol() {
  if (globalResults.value.length > 0) {
    jumpToMarketSymbol(globalResults.value[0].symbol);
    return;
  }
  const clean = globalQuery.value.trim().toUpperCase();
  if (clean) jumpToMarketSymbol(clean);
}

function handleClickOutside(e: MouseEvent) {
  if (globalSearchRef.value && !globalSearchRef.value.contains(e.target as Node)) {
    globalResults.value = [];
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  window.addEventListener('tradereview:export-dashboard-done', onExportDashboardDone);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  window.removeEventListener('tradereview:export-dashboard-done', onExportDashboardDone);
  if (globalSearchTimer) clearTimeout(globalSearchTimer);
  if (exportFallbackTimer) clearTimeout(exportFallbackTimer);
});

const tabMap: Record<string, { label: string; icon: string }> = {
  market: { label: '个股看盘', icon: '' },
  screener: { label: '市场榜单', icon: '' },
  transactions: { label: '交易明细', icon: '' },
  'analytics-behavior': { label: '交易复盘', icon: '' },
  'open-positions': { label: '持仓详情', icon: '' },
  settings: { label: '系统设置', icon: '' }
};

const currentTabInfo = computed(() => {
  return tabMap[activeTab.value] || { label: '交易复盘', icon: '📊' };
});
</script>
