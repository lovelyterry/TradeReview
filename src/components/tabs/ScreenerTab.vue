<template>
  <div class="bg-white dark:bg-[#1C1C1E] sm:rounded-[16px] sm:shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none sm:dark:border sm:dark:border-white/[0.08] overflow-hidden">
    <div v-if="!isBackendAvailable()" class="m-3 p-3.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
      需在 Tauri 客户端或连接 Web 后端服务以使用市场榜单与选股。
    </div>

    <!-- 富途风格顶部全球主要指数快览条（独立子组件隔离 quotesMap 高频更新） -->
    <MajorIndicesStrip :major-indices="majorIndices" @select="openScreenerSymbol" />

    <!-- 富途风格顶部市场分类导航栏 -->
    <div class="px-2.5 sm:px-5 border-b-[0.5px] border-[#C6C6C8]/45 dark:border-[#38383A] bg-[#F2F2F7]/70 dark:bg-black/30 flex flex-col lg:flex-row lg:items-center justify-between gap-0 lg:gap-2">
      <div class="w-full lg:w-auto flex items-center justify-between lg:justify-start lg:gap-6 overflow-x-auto no-scrollbar text-xs font-semibold">
        <button
          v-for="cat in screenerCategories"
          :key="cat.id"
          @click="selectCategory(cat.id)"
          :class="[
            'flex-1 lg:flex-initial text-center py-2.5 border-b-2 transition cursor-pointer whitespace-nowrap px-1 lg:px-0',
            activeCategory === cat.id
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          ]"
        >
          {{ cat.label }}
        </button>
      </div>

      <div class="w-full lg:w-auto flex items-center justify-between lg:justify-end gap-2.5 py-1.5 border-t-[0.5px] lg:border-t-0 border-black/[0.06] dark:border-white/[0.08] shrink-0">
        <span v-if="screenerList.length && !screenerLoading" class="text-[11px] font-mono-num text-slate-400">
          第 {{ Math.floor(screenerOffset / 30) + 1 }} 页 · {{ screenerList.length }} 只
        </span>
        <button
          @click="showCustomFilter = !showCustomFilter"
          :class="[
            'px-2.5 py-1 rounded-[9px] text-[11px] font-semibold transition active:scale-[0.97] cursor-pointer flex items-center gap-1',
            showCustomFilter
              ? 'bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]'
              : 'bg-[#767680]/[0.10] dark:bg-[#2C2C2E] text-[#3C3C43] dark:text-[#EBEBF5] hover:bg-[#007AFF]/12 hover:text-[#007AFF] dark:hover:text-[#0A84FF]'
          ]"
        >
          <span>{{ showCustomFilter ? '收起条件选股' : '条件选股器' }}</span>
        </button>
      </div>
    </div>

    <div class="p-2.5 sm:p-4 space-y-3">
      <!-- 二级榜单切换胶囊条（移动端单行横向滑动，桌面端自动换行） -->
      <div class="flex flex-nowrap sm:flex-wrap items-center gap-1.5 pb-0.5 overflow-x-auto no-scrollbar">
        <button
          v-for="sc in visibleScreenerOptions"
          :key="sc.id"
          @click="selectPredefinedScreener(sc.id)"
          :class="[
            'shrink-0 sm:flex-auto lg:flex-initial text-center px-2.5 py-1 rounded-[9px] text-[11px] font-semibold transition active:scale-[0.97] cursor-pointer whitespace-nowrap',
            selectedScreener === sc.id
              ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white shadow-[0_2px_6px_rgba(0,122,255,0.28)]'
              : 'bg-[#767680]/[0.10] dark:bg-[#2C2C2E] text-[#3C3C43]/80 dark:text-[#EBEBF5]/80 hover:text-black dark:hover:text-white'
          ]"
        >
          {{ sc.label }}
        </button>
      </div>

      <!-- 可折叠：自适应网格条件选股栏 -->
      <div
        v-if="showCustomFilter"
        class="p-3 rounded-[14px] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/50 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 items-end text-xs"
      >
        <div class="min-w-0">
          <label class="block text-[10px] text-slate-400 mb-1">资产类型</label>
          <select v-model="customAssetType" class="w-full h-8 px-2 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] font-semibold focus:outline-none focus:border-blue-500">
            <option value="equity">美股</option>
            <option value="etf">美股 ETF</option>
            <option value="fund">共同基金</option>
          </select>
        </div>

        <template v-if="customAssetType === 'equity'">
          <div class="min-w-0">
            <label class="block text-[10px] text-slate-400 mb-1">行业板块</label>
            <select v-model="customSector" class="w-full h-8 px-2 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] focus:outline-none focus:border-blue-500">
              <option value="">全部板块</option>
              <option value="Technology">科技</option>
              <option value="Healthcare">医疗健康</option>
              <option value="FinancialServices">金融服务</option>
              <option value="CommunicationServices">通信服务</option>
              <option value="Industrials">工业</option>
              <option value="Energy">能源</option>
              <option value="Utilities">公用事业</option>
              <option value="RealEstate">房地产</option>
              <option value="BasicMaterials">基础材料</option>
            </select>
          </div>
          <div class="min-w-0">
            <label class="block text-[10px] text-slate-400 mb-1">最小市值 ($B)</label>
            <input v-model.number="customMinCapB" type="number" placeholder="如 10" class="w-full h-8 px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] font-mono focus:outline-none focus:border-blue-500" />
          </div>
          <div class="min-w-0">
            <label class="block text-[10px] text-slate-400 mb-1">最大 PE</label>
            <input v-model.number="customMaxPe" type="number" placeholder="如 25" class="w-full h-8 px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] font-mono focus:outline-none focus:border-blue-500" />
          </div>
          <div class="min-w-0">
            <label class="block text-[10px] text-slate-400 mb-1">最大 PEG</label>
            <input v-model.number="customMaxPeg" type="number" placeholder="如 2" class="w-full h-8 px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] font-mono focus:outline-none focus:border-blue-500" />
          </div>
          <div class="min-w-0">
            <label class="block text-[10px] text-slate-400 mb-1">最小涨跌 (%)</label>
            <input v-model.number="customMinChg" type="number" placeholder="如 2" class="w-full h-8 px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] font-mono focus:outline-none focus:border-blue-500" />
          </div>
          <div class="min-w-0">
            <label class="block text-[10px] text-slate-400 mb-1">最小成交量</label>
            <input v-model.number="customMinVol" type="number" placeholder="如 1000000" class="w-full h-8 px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] font-mono focus:outline-none focus:border-blue-500" />
          </div>
        </template>

        <div class="min-w-0">
          <label class="block text-[10px] text-slate-400 mb-1">最低价格 ($)</label>
          <input v-model.number="customMinPrice" type="number" placeholder="如 10" class="w-full h-8 px-2.5 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] font-mono focus:outline-none focus:border-blue-500" />
        </div>

        <div class="min-w-0">
          <label class="block text-[10px] text-slate-400 mb-1">排序字段</label>
          <select v-model="customSortBy" class="w-full h-8 px-2 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] focus:outline-none focus:border-blue-500">
            <option value="percent_change">涨跌幅</option>
            <option v-if="customAssetType === 'equity'" value="volume">成交量</option>
            <option v-if="customAssetType === 'etf'" value="expense_ratio">费率</option>
            <option value="ticker">代码</option>
          </select>
        </div>

        <div class="min-w-0">
          <label class="block text-[10px] text-slate-400 mb-1">排序方向</label>
          <select v-model="customSortDir" class="w-full h-8 px-2 rounded-[9px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] focus:outline-none focus:border-blue-500">
            <option value="desc">降序</option>
            <option value="asc">升序</option>
          </select>
        </div>

        <div class="col-span-2 sm:col-span-3 md:col-span-2 lg:col-span-2 xl:col-span-2 flex flex-col gap-1.5">
          <button
            @click="runCustomScreener(true)"
            class="w-full h-8 px-3 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold transition cursor-pointer whitespace-nowrap"
          >
            开始选股
          </button>
          <button
            @click="resetCustomScreener"
            class="w-full h-8 px-3.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-300/80 dark:hover:bg-slate-600 transition cursor-pointer whitespace-nowrap"
          >
            重置
          </button>
        </div>
      </div>

      <!-- 榜单结果表 -->
      <div v-if="screenerLoading" class="py-16 text-center text-xs text-slate-400">正在拉取市场榜单...</div>
      <div v-else-if="screenerError" class="py-16 text-center text-xs text-rose-500">{{ screenerError }}</div>
      <div v-else class="space-y-3">
        <!-- 移动端：富途高密度行情列表 -->
        <div v-if="isMobile" class="divide-y divide-black/[0.05] dark:divide-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] rounded-[12px] overflow-hidden font-mono-num">
          <div
            v-for="(item, idx) in sortedScreenerList"
            :key="'msc-' + item.symbol"
            @click="openScreenerSymbol(item.symbol)"
            class="px-3 py-2.5 flex items-center justify-between gap-2.5 active:bg-slate-50 dark:active:bg-slate-700/40 cursor-pointer"
          >
            <div class="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                :class="[
                  'w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center shrink-0',
                  screenerOffset + idx === 0 ? 'bg-blue-600 text-white' :
                  screenerOffset + idx === 1 ? 'bg-blue-500 text-white' :
                  screenerOffset + idx === 2 ? 'bg-blue-400 text-white' :
                  'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                ]"
              >
                {{ screenerOffset + idx + 1 }}
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span class="text-xs font-extrabold text-slate-900 dark:text-white">{{ item.symbol }}</span>
                  <span v-if="item.exchange" class="text-[9px] px-1 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300">{{ item.exchange }}</span>
                </div>
                <div class="text-[11px] font-sans text-slate-500 dark:text-slate-400 truncate mt-0.5">{{ item.name || '-' }}</div>
                <div class="text-[10px] text-slate-400 mt-0.5">
                  量 {{ item.volume != null ? formatShares(item.volume) : '-' }} · 市值 {{ formatMoney(item.marketCap) }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <div class="text-right">
                <div class="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {{ item.price != null ? item.price.toFixed(2) : '-' }}
                </div>
                <span
                  v-if="item.changePercent != null"
                  :class="[
                    'inline-block min-w-[56px] text-center mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold text-white',
                    item.changePercent >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                  ]"
                >
                  {{ calcDisplayChangePct(item.changePercent)! >= 0 ? '+' : '' }}{{ calcDisplayChangePct(item.changePercent)!.toFixed(2) }}%
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- 桌面端：富途风格高密度排行表格 -->
        <div v-else class="overflow-x-auto border border-black/[0.06] dark:border-white/[0.08] rounded-[12px]">
          <table class="w-full min-w-[680px] text-xs font-mono-num text-right border-collapse">
            <thead class="bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/60 text-[#8E8E93] font-sans border-b-[0.5px] border-black/[0.08] dark:border-white/[0.08]">
              <tr>
                <th class="px-3 py-2 text-center w-12">排名</th>
                <th class="px-3 py-2 text-left">代码 / 名称</th>
                <th class="px-3 py-2 text-left">交易所</th>
                <th @click="toggleScreenerSort('price')" class="px-3 py-2 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 select-none">
                  最新价 <span v-if="screenerSortKey === 'price'" class="text-blue-600 dark:text-blue-400">{{ screenerSortDir === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th @click="toggleScreenerSort('changePercent')" class="px-3 py-2 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 select-none">
                  涨跌幅 <span v-if="screenerSortKey === 'changePercent'" class="text-blue-600 dark:text-blue-400">{{ screenerSortDir === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th @click="toggleScreenerSort('volume')" class="px-3 py-2 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 select-none">
                  成交量 <span v-if="screenerSortKey === 'volume'" class="text-blue-600 dark:text-blue-400">{{ screenerSortDir === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th @click="toggleScreenerSort('marketCap')" class="px-3 py-2 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 select-none">
                  总市值 <span v-if="screenerSortKey === 'marketCap'" class="text-blue-600 dark:text-blue-400">{{ screenerSortDir === 'asc' ? '↑' : '↓' }}</span>
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-700/50">
              <tr
                v-for="(item, idx) in sortedScreenerList"
                :key="item.symbol"
                @click="openScreenerSymbol(item.symbol)"
                class="hover:bg-slate-50 dark:hover:bg-slate-700/30 cursor-pointer transition"
              >
                <td class="px-3 py-2 text-center">
                  <span
                    :class="[
                      'inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-bold',
                      screenerOffset + idx === 0 ? 'bg-blue-600 text-white' :
                      screenerOffset + idx === 1 ? 'bg-blue-500 text-white' :
                      screenerOffset + idx === 2 ? 'bg-blue-400 text-white' :
                      'text-slate-400'
                    ]"
                  >
                    {{ screenerOffset + idx + 1 }}
                  </span>
                </td>
                <td class="px-3 py-2 text-left">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="font-bold font-mono text-slate-900 dark:text-white shrink-0">{{ item.symbol }}</span>
                    <span class="font-sans text-slate-500 dark:text-slate-400 truncate max-w-[220px]">{{ item.name || '-' }}</span>
                  </div>
                </td>
                <td class="px-3 py-2 text-left text-slate-400 text-[11px]">{{ item.exchange || '-' }}</td>
                <td class="px-3 py-2 font-bold text-slate-800 dark:text-slate-100">{{ item.price != null ? '$' + item.price.toFixed(2) : '-' }}</td>
                <td class="px-3 py-2">
                  <span
                    v-if="item.changePercent != null"
                    :class="[
                      'inline-block min-w-[64px] text-center px-1.5 py-0.5 rounded text-[11px] font-bold text-white',
                      item.changePercent >= 0 ? 'bg-emerald-500 dark:bg-emerald-600' : 'bg-rose-500 dark:bg-rose-600'
                    ]"
                  >
                    {{ calcDisplayChangePct(item.changePercent)! >= 0 ? '+' : '' }}{{ calcDisplayChangePct(item.changePercent)!.toFixed(2) }}%
                  </span>
                  <span v-else class="text-slate-400">-</span>
                </td>
                <td class="px-3 py-2 text-slate-600 dark:text-slate-300">{{ item.volume != null ? formatShares(item.volume) : '-' }}</td>
                <td class="px-3 py-2 text-slate-700 dark:text-slate-200">{{ formatMoney(item.marketCap) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 分页按钮 -->
        <div class="flex items-center justify-between text-xs pt-1">
          <span class="text-slate-400 font-mono-num">当前偏移: {{ screenerOffset }}</span>
          <div class="flex items-center gap-2">
            <button
              @click="changeScreenerPage(-30)"
              :disabled="screenerOffset === 0 || screenerLoading"
              class="px-3 py-1 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition"
            >
              上一页
            </button>
            <button
              @click="changeScreenerPage(30)"
              :disabled="screenerList.length < 30 || screenerLoading"
              class="px-3 py-1 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition"
            >
              下一页
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, watch, onMounted } from 'vue';
import { formatMoney, formatShares } from '../../utils/formatters';
import { useLedger } from '../../composables/useLedger';
import { useQuotes, type ScreenerItem } from '../../composables/useQuotes';
import { useSettings } from '../../composables/useSettings';
import { useIsMobile } from '../../composables/useIsMobile';
import MajorIndicesStrip, { type IndexItem } from '../market/MajorIndicesStrip.vue';

const { switchTab } = useLedger();
const { isBackendAvailable, apiReady, refreshQuotes, fetchScreener, fetchCustomScreener, openMarketSymbol } = useQuotes();
const { chartScaleMode, calcDisplayChangePct } = useSettings();

const majorIndices: IndexItem[] = [
  { symbol: '^GSPC', label: '标普500', region: '美' },
  { symbol: '^NDX', label: '纳指100', region: '美' },
  { symbol: '^DJI', label: '道琼斯', region: '美' },
  { symbol: '^SOX', label: '费城半导体', region: '美' },
  { symbol: '000001.SS', label: '上证指数', region: 'A' },
  { symbol: '399001.SZ', label: '深证成指', region: 'A' },
  { symbol: '399006.SZ', label: '创业板指', region: 'A' },
  { symbol: '^HSI', label: '恒生指数', region: '港' },
  { symbol: '^HSCE', label: '恒生国企', region: '港' },
  { symbol: '^N225', label: '日经225', region: '日' },
  { symbol: '^KS11', label: '韩国综合', region: '韩' },
  { symbol: '^TWII', label: '台湾加权', region: '台' },
  { symbol: '^FCHI', label: '法国CAC40', region: '法' },
  { symbol: '^GDAXI', label: '德国DAX', region: '德' },
  { symbol: '^FTSE', label: '英国富时', region: '英' }
];

type ScreenerSortKey =
  | 'none'
  | 'price'
  | 'changePercent'
  | 'volume'
  | 'marketCap';

const isMobile = useIsMobile();
const screenerSortKey = ref<ScreenerSortKey>('none');
const screenerSortDir = ref<'asc' | 'desc'>('desc');

function toggleScreenerSort(key: Exclude<ScreenerSortKey, 'none'>) {
  if (screenerSortKey.value !== key) {
    screenerSortKey.value = key;
    screenerSortDir.value = 'desc';
  } else if (screenerSortDir.value === 'desc') {
    screenerSortDir.value = 'asc';
  } else {
    screenerSortKey.value = 'none';
  }
}

const sortedScreenerList = computed(() => {
  const list = screenerList.value;
  if (screenerSortKey.value === 'none') return list;
  const key = screenerSortKey.value;
  const factor = screenerSortDir.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    const va = a[key] as number | null | undefined;
    const vb = b[key] as number | null | undefined;
    return ((va ?? -Infinity) - (vb ?? -Infinity)) * factor;
  });
});

const screenerOptions = [
  { id: 'day_gainers', label: '当日涨幅榜', cat: 'hot' },
  { id: 'day_losers', label: '当日跌幅榜', cat: 'hot' },
  { id: 'most_actives', label: '成交最活跃', cat: 'hot' },
  { id: 'most_shorted_stocks', label: '高空头比例', cat: 'hot' },
  { id: 'growth_technology_stocks', label: '科技成长股', cat: 'style' },
  { id: 'aggressive_small_caps', label: '激进小盘股', cat: 'style' },
  { id: 'small_cap_gainers', label: '小盘涨幅榜', cat: 'style' },
  { id: 'undervalued_growth_stocks', label: '低估成长股', cat: 'style' },
  { id: 'undervalued_large_caps', label: '低估大盘股', cat: 'style' },
  { id: 'top_etfs_us', label: '热门美股ETF', cat: 'etf' },
  { id: 'top_performing_etfs', label: '高收益ETF', cat: 'etf' },
  { id: 'technology_etfs', label: '科技ETF', cat: 'etf' },
  { id: 'bond_etfs', label: '债券ETF', cat: 'etf' },
  { id: 'conservative_foreign_funds', label: '稳健海外基金', cat: 'fund' },
  { id: 'high_yield_bond', label: '高收益债基', cat: 'fund' },
  { id: 'portfolio_anchors', label: '核心配置基金', cat: 'fund' },
  { id: 'solid_large_growth_funds', label: '大盘成长基金', cat: 'fund' },
  { id: 'solid_midcap_growth_funds', label: '中盘成长基金', cat: 'fund' },
  { id: 'top_mutual_funds', label: '热门共同基金', cat: 'fund' }
];

const screenerCategories = [
  { id: 'all', label: '全部榜单' },
  { id: 'hot', label: '热门行情' },
  { id: 'style', label: '风格选股' },
  { id: 'etf', label: 'ETF 榜单' },
  { id: 'fund', label: '基金榜单' }
] as const;

const activeCategory = ref<(typeof screenerCategories)[number]['id']>('all');
const visibleScreenerOptions = computed(() =>
  activeCategory.value === 'all'
    ? screenerOptions
    : screenerOptions.filter(s => s.cat === activeCategory.value)
);

function selectCategory(catId: (typeof screenerCategories)[number]['id']) {
  activeCategory.value = catId;
  const list = visibleScreenerOptions.value;
  if (list.length > 0 && !list.some(s => s.id === selectedScreener.value)) {
    selectPredefinedScreener(list[0].id);
  }
}

const selectedScreener = ref('day_gainers');
const showCustomFilter = ref(false);
const screenerOffset = ref(0);
const screenerLoading = ref(false);
const screenerError = ref<string | null>(null);
const screenerList = ref<ScreenerItem[]>([]);

const customAssetType = ref<'equity' | 'etf' | 'fund'>('equity');
const customMinCapB = ref<number | null>(10);
const customMaxPe = ref<number | null>(30);
const customMaxPeg = ref<number | null>(null);
const customMinChg = ref<number | null>(null);
const customMinPrice = ref<number | null>(null);
const customMinVol = ref<number | null>(null);
const customSector = ref<string>('');
const customSortBy = ref<string>('percent_change');
const customSortDir = ref<'desc' | 'asc'>('desc');

function selectPredefinedScreener(id: string) {
  selectedScreener.value = id;
  screenerOffset.value = 0;
  loadScreener();
}

let screenerLoadSeq = 0;

async function loadScreener() {
  if (!isBackendAvailable()) return;
  const seq = ++screenerLoadSeq;
  screenerLoading.value = true;
  screenerError.value = null;
  try {
    const res = await fetchScreener(selectedScreener.value, screenerOffset.value);
    if (seq !== screenerLoadSeq) return;
    screenerList.value = res;
  } catch (err) {
    if (seq !== screenerLoadSeq) return;
    screenerError.value = err instanceof Error ? err.message : String(err);
  } finally {
    if (seq === screenerLoadSeq) {
      screenerLoading.value = false;
    }
  }
}

function resetCustomScreener() {
  customAssetType.value = 'equity';
  customMinCapB.value = null;
  customMaxPe.value = null;
  customMaxPeg.value = null;
  customMinChg.value = null;
  customMinPrice.value = null;
  customMinVol.value = null;
  customSector.value = '';
  customSortBy.value = 'percent_change';
  customSortDir.value = 'desc';
  selectedScreener.value = 'day_gainers';
  screenerOffset.value = 0;
  loadScreener();
}

async function runCustomScreener(resetPage = true) {
  if (!isBackendAvailable()) return;
  if (resetPage) screenerOffset.value = 0;
  selectedScreener.value = '__custom__';
  const seq = ++screenerLoadSeq;
  screenerLoading.value = true;
  screenerError.value = null;
  const minSimpleChangePct =
    customMinChg.value != null && chartScaleMode.value === 'log'
      ? (Math.exp(customMinChg.value / 100) - 1) * 100
      : customMinChg.value;
  try {
    const res = await fetchCustomScreener({
      assetType: customAssetType.value,
      minMarketCapB: customMinCapB.value,
      maxPe: customMaxPe.value,
      maxPeg: customMaxPeg.value,
      minChangePct: minSimpleChangePct,
      minPrice: customMinPrice.value,
      minVolume: customMinVol.value,
      sector: customSector.value || null,
      sortBy: customSortBy.value,
      sortDir: customSortDir.value,
      offset: screenerOffset.value
    });
    if (seq !== screenerLoadSeq) return;
    screenerList.value = res;
  } catch (err) {
    if (seq !== screenerLoadSeq) return;
    screenerError.value = err instanceof Error ? err.message : String(err);
  } finally {
    if (seq === screenerLoadSeq) {
      screenerLoading.value = false;
    }
  }
}

function changeScreenerPage(delta: number) {
  const next = Math.max(0, screenerOffset.value + delta);
  screenerOffset.value = next;
  if (selectedScreener.value === '__custom__') {
    runCustomScreener(false);
  } else {
    loadScreener();
  }
}

function openScreenerSymbol(sym: string) {
  openMarketSymbol(sym);
  switchTab('market');
}

onMounted(() => {
  if (isBackendAvailable()) {
    loadScreener();
    refreshQuotes(majorIndices.map((i) => i.symbol));
  }
});

watch(apiReady, (ready) => {
  if (ready) {
    if (screenerList.value.length === 0) loadScreener();
    refreshQuotes(majorIndices.map((i) => i.symbol));
  }
});
</script>
