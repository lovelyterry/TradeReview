<template>
  <div class="app-layout">
    <!-- 移动端 Drawer 遮罩层 -->
    <div class="drawer-backdrop" :class="{ show: isDrawerOpen }" @click="toggleDrawer"></div>

    <!-- 左侧 Sidebar 抽屉导航 -->
    <Sidebar />

    <!-- 右侧 Main 内容区 -->
    <div class="main-content-container">
      <!-- 顶部 Header -->
      <TopHeader
        :filter-open="isFilterOpen"
        @toggle-filter="isFilterOpen = !isFilterOpen"
      />

      <!-- 主内容可滚动区域 -->
      <div class="content-scroll-wrapper">
        <!-- 隐藏的文件选择器 -->
        <input type="file" ref="fileInputRef" accept=".csv,text/csv,application/csv" class="hidden" @change="onFileChange" />

        <!-- 独立股票看盘 / 市场榜单 / 系统设置工作台 (无需导入 CSV 即可直接使用) -->
        <MarketWatchTab v-if="visitedTabs.has('market')" v-show="activeTab === 'market'" />
        <ScreenerTab v-if="visitedTabs.has('screener')" v-show="activeTab === 'screener'" />
        <SettingsTab v-if="visitedTabs.has('settings')" v-show="activeTab === 'settings'" @trigger-upload="triggerFileInput" />

        <!-- 文件拖拽上传入口（未导入账单时在可视区域上下左右居中） -->
        <div
          v-if="!isStandaloneTab && !rawAllTrades.length"
          key="upload-dropzone"
          class="min-h-full flex items-center justify-center py-4"
        >
          <div
            @click="triggerFileInput"
            @dragover.prevent="isDragActive = true"
            @dragleave="isDragActive = false"
            @drop.prevent="onFileDrop"
            :class="[
              'w-full max-w-2xl relative overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer p-5 sm:p-6 group select-none shadow-sm',
              'bg-white dark:bg-slate-800',
              isDragActive
                ? 'border-blue-500 ring-4 ring-blue-500/20 scale-[1.008] shadow-md bg-blue-50/40 dark:bg-blue-900/20'
                : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-md'
            ]"
          >
            <!-- 背景流动高光装饰 -->
            <div class="absolute -right-12 -top-12 w-36 h-36 bg-blue-500/5 dark:bg-blue-400/5 rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform duration-500"></div>

            <div class="flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
              <!-- 左侧：图标与标题文案 -->
              <div class="flex items-center gap-4 text-center sm:text-left">
                <div class="w-11 h-11 rounded-xl bg-blue-500/10 dark:bg-blue-400/10 border border-blue-500/20 dark:border-blue-400/20 text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white dark:group-hover:bg-blue-500 dark:group-hover:border-blue-500 shadow-xs transition-all duration-300 flex items-center justify-center shrink-0">
                  <svg class="w-5 h-5 transition-transform duration-300 group-hover:-translate-y-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <path d="M12 12v6" />
                    <path d="m9 15 3-3 3 3" />
                  </svg>
                </div>

                <div>
                  <h3 class="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-2 justify-center sm:justify-start">
                    <span>选择或拖拽 IBKR CSV 账单</span>
                  </h3>
                </div>
              </div>

              <!-- 右侧：格式 Badge -->
              <div class="flex items-center gap-2 shrink-0">
                <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold border border-slate-200/80 dark:border-slate-700 shadow-2xs group-hover:border-blue-300 dark:group-hover:border-blue-700 transition-colors">
                  <span class="w-2 h-2 rounded-full bg-blue-500"></span>
                  <span>.CSV 文件</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- 主工作区：仅当已上传解析 CSV 账单数据后才展示各个页面内容 -->
        <div v-if="rawAllTrades.length" v-show="!isStandaloneTab" class="space-y-4">
          <!-- 全局筛选面板（由顶栏「筛选」按钮统一控制展开/收起） -->
          <GlobalFilter v-if="isFilterOpen" />

          <!-- Tab 内容视图动态渲染（首次访问挂载后用 v-show 保持状态，避免重复初始化） -->
          <div id="tabContent">
            <TransactionsTab v-if="visitedTabs.has('transactions')" v-show="activeTab === 'transactions'" />
            <OpenPositionsTab v-if="visitedTabs.has('open-positions')" v-show="activeTab === 'open-positions'" />
            <DashboardTab v-if="visitedTabs.has('analytics-behavior')" v-show="activeTab === 'analytics-behavior'" />
          </div>
        </div>
      </div>
    </div>

    <!-- 标的交易明细 Modal 弹窗 -->
    <DetailModal />

    <!-- 移动端底部快捷导航栏 -->
    <MobileBottomNav />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, reactive, defineAsyncComponent, onMounted, onUnmounted } from 'vue';
import { useLedger } from './composables/useLedger';

import TopHeader from './components/layout/TopHeader.vue';
import Sidebar from './components/layout/Sidebar.vue';
import MobileBottomNav from './components/layout/MobileBottomNav.vue';
import MarketWatchTab from './components/tabs/MarketWatchTab.vue';

const GlobalFilter = defineAsyncComponent(() => import('./components/filter/GlobalFilter.vue'));
const DetailModal = defineAsyncComponent(() => import('./components/modal/DetailModal.vue'));
const SettingsTab = defineAsyncComponent(() => import('./components/tabs/SettingsTab.vue'));
const TransactionsTab = defineAsyncComponent(() => import('./components/tabs/TransactionsTab.vue'));
const OpenPositionsTab = defineAsyncComponent(() => import('./components/tabs/OpenPositionsTab.vue'));
const DashboardTab = defineAsyncComponent(() => import('./components/tabs/DashboardTab.vue'));
const ScreenerTab = defineAsyncComponent(() => import('./components/tabs/ScreenerTab.vue'));

const { rawAllTrades, activeTab, isDrawerOpen, toggleDrawer, parseCSVFile, parseCSVText, restoreSavedCSV, switchTab } = useLedger();

const STANDALONE_TABS = new Set(['market', 'screener', 'settings']);
const isStandaloneTab = computed(() => STANDALONE_TABS.has(activeTab.value));

const visitedTabs = reactive(new Set<string>([activeTab.value]));
watch(activeTab, (tab) => {
  visitedTabs.add(tab);
});

const fileInputRef = ref<HTMLInputElement | null>(null);
const isDragActive = ref(false);
const isFilterOpen = ref(false);

function triggerFileInput() {
  fileInputRef.value?.click();
}

function onFileChange(e: Event) {
  const target = e.target as HTMLInputElement;
  if (target.files && target.files.length > 0) {
    parseCSVFile(target.files[0]);
    target.value = '';
  }
}

function onFileDrop(e: DragEvent) {
  isDragActive.value = false;
  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
    parseCSVFile(e.dataTransfer.files[0]);
  }
}

function importExternalCsv(payload: { name?: string; content?: string } | null | undefined) {
  if (!payload?.content) return;
  parseCSVText(payload.content, payload.name || 'import.csv');
  if (STANDALONE_TABS.has(activeTab.value)) {
    switchTab('analytics-behavior');
  }
}

function handleAndroidCsvEvent(e: Event) {
  const detail = (e as CustomEvent<{ name?: string; content?: string }>).detail;
  importExternalCsv(detail);
}

onMounted(() => {
  window.addEventListener('android-open-csv', handleAndroidCsvEvent);
  (window as any).__ANDROID_CSV_READY__ = true;
  let hasPendingExternal = false;
  const bridge = (window as any).__ANDROID_CSV__;
  if (bridge && typeof bridge.consumePending === 'function') {
    try {
      const raw = bridge.consumePending();
      if (raw) {
        importExternalCsv(JSON.parse(raw));
        hasPendingExternal = true;
      }
    } catch {}
  }
  if (!hasPendingExternal) {
    void restoreSavedCSV();
  }
});

onUnmounted(() => {
  delete (window as any).__ANDROID_CSV_READY__;
  window.removeEventListener('android-open-csv', handleAndroidCsvEvent);
});
</script>
