<template>
  <div class="w-full max-w-2xl mx-auto space-y-4">
    <!-- 左栏：基础外观 + 图表样式与配色 -->
    <div class="space-y-4">
      <!-- 账单数据管理 -->
      <div class="space-y-1.5">
        <div class="px-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">账单数据</div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700/60 overflow-hidden">
          <div class="px-4 min-h-12 py-2 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100 shrink-0">IBKR CSV 账单</span>
              <span
                v-if="rawAllTrades.length"
                class="px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-mono-num font-semibold shrink-0"
              >
                {{ rawAllTrades.length }} 笔
              </span>
              <span
                v-else
                class="text-[11px] text-slate-400 dark:text-slate-500 truncate"
              >
                未导入
              </span>
            </div>
            <button
              type="button"
              @click="$emit('trigger-upload')"
              class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/>
              </svg>
              <span>{{ fileName ? '更换文件' : '导入文件' }}</span>
            </button>
          </div>
          <div
            v-if="fileName"
            class="px-4 py-2 bg-slate-50/70 dark:bg-slate-900/30 flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400"
            :title="fileName"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
            <span class="break-all leading-snug">{{ fileName }}</span>
          </div>
        </div>
      </div>

      <!-- 外观 -->
      <div class="space-y-1.5">
        <div class="px-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">基础外观</div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700/60 overflow-hidden">
          <div
            @click="toggleTheme"
            class="px-4 min-h-11 py-2 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-50 dark:active:bg-slate-700/40 transition select-none"
          >
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100">夜间模式</span>
            <button
              type="button"
              role="switch"
              :aria-checked="theme === 'dark'"
              :class="[
                'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer',
                theme === 'dark' ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-600'
              ]"
            >
              <span
                :class="[
                  'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition duration-200',
                  theme === 'dark' ? 'translate-x-5' : 'translate-x-0'
                ]"
              />
            </button>
          </div>
        </div>
      </div>

      <!-- 图表样式与配色 -->
      <div class="space-y-1.5">
        <div class="px-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">图表样式与配色</div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700/60 overflow-hidden">
          <!-- 主图图表类型 -->
          <div class="px-4 py-2.5 space-y-2">
            <span class="block text-[13px] font-medium text-slate-800 dark:text-slate-100">图表类型</span>
            <SegmentedControl
              :model-value="chartType"
              @update:model-value="chartType = $event as any"
              :options="chartTypeOptions"
              full-width
            />
          </div>

          <!-- 蜡烛柱体样式 -->
          <div v-if="chartType === 'candle' || chartType === 'heikin'" class="px-4 min-h-11 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100 shrink-0">蜡烛样式</span>
            <SegmentedControl
              :model-value="candleStyle"
              @update:model-value="candleStyle = $event as any"
              :options="candleStyleOptions"
            />
          </div>

          <!-- 涨跌颜色预设分段选择 -->
          <div class="px-4 min-h-11 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100 shrink-0">配色方案</span>
            <SegmentedControl
              :model-value="activeColorChoice"
              @update:model-value="onSelectColorChoice"
              :options="colorOptions"
            />
          </div>

          <!-- 上涨 / 盈利（仅自定义模式展开） -->
          <label v-if="isCustomColorExpanded" class="px-4 h-11 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-50 dark:active:bg-slate-700/40 transition">
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100">上涨 / 盈利</span>
            <div class="flex items-center gap-2">
              <span class="text-xs font-mono text-slate-400 uppercase">{{ upColor }}</span>
              <span
                class="relative w-6 h-6 rounded-full border border-slate-300/80 dark:border-slate-600 shadow-2xs shrink-0 overflow-hidden"
                :style="{ backgroundColor: upColor }"
              >
                <input
                  type="color"
                  v-model="upColor"
                  class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </span>
            </div>
          </label>

          <!-- 下跌 / 亏损（仅自定义模式展开） -->
          <label v-if="isCustomColorExpanded" class="px-4 h-11 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-50 dark:active:bg-slate-700/40 transition">
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100">下跌 / 亏损</span>
            <div class="flex items-center gap-2">
              <span class="text-xs font-mono text-slate-400 uppercase">{{ downColor }}</span>
              <span
                class="relative w-6 h-6 rounded-full border border-slate-300/80 dark:border-slate-600 shadow-2xs shrink-0 overflow-hidden"
                :style="{ backgroundColor: downColor }"
              >
                <input
                  type="color"
                  v-model="downColor"
                  class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </span>
            </div>
          </label>
        </div>
      </div>

      <!-- 量化因子与风控参数 -->
      <div class="space-y-1.5">
        <div class="px-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">量化因子与风控</div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700/60 overflow-hidden">
          <!-- 量化因子总开关 -->
          <div
            @click="quantFactorsEnabled = !quantFactorsEnabled"
            class="px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-50 dark:active:bg-slate-700/40 transition select-none"
          >
            <div class="min-w-0">
              <div class="text-[13px] font-medium text-slate-800 dark:text-slate-100">启用量化因子分析</div>
            </div>
            <button
              type="button"
              role="switch"
              :aria-checked="quantFactorsEnabled"
              :class="[
                'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer',
                quantFactorsEnabled ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-600'
              ]"
            >
              <span
                :class="[
                  'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition duration-200',
                  quantFactorsEnabled ? 'translate-x-5' : 'translate-x-0'
                ]"
              />
            </button>
          </div>
          <template v-if="quantFactorsEnabled">
            <div class="px-4 min-h-11 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
              <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100 shrink-0">ATR 止损倍数</span>
              <SegmentedControl
                :model-value="String(atrStopMultiplier)"
                @update:model-value="atrStopMultiplier = Number($event)"
                :options="atrMultOptions"
              />
            </div>
            <div class="px-4 h-11 flex items-center justify-between gap-3">
              <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100">RSI 超买阈值</span>
              <input
                type="number"
                v-model.number="rsiOverbought"
                min="55"
                max="95"
                class="w-16 text-right text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200"
              />
            </div>
            <div class="px-4 h-11 flex items-center justify-between gap-3">
              <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100">RSI 超卖阈值</span>
              <input
                type="number"
                v-model.number="rsiOversold"
                min="5"
                max="45"
                class="w-16 text-right text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200"
              />
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- 右栏：行情与数据 + K线周期 -->
    <div class="space-y-4">
      <!-- 行情与数据 -->
      <div class="space-y-1.5">
        <div class="px-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">行情与数据</div>
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700/60 overflow-hidden">
          <div class="px-4 min-h-11 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100 shrink-0">图表刻度</span>
            <SegmentedControl
              :model-value="chartScaleMode"
              @update:model-value="chartScaleMode = $event as any"
              :options="scaleOptions"
            />
          </div>

          <div class="px-4 min-h-11 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100 shrink-0">复权方式</span>
            <SegmentedControl
              :model-value="chartAdjustMode"
              @update:model-value="chartAdjustMode = $event as any"
              :options="adjustOptions"
            />
          </div>

          <div
            class="px-4 min-h-11 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
            title="浮动盈亏：交易日历与收益曲线按每日盯市含浮盈计算；仅已实现：仅统计已平仓落袋盈亏"
          >
            <span class="text-[13px] font-medium text-slate-800 dark:text-slate-100 shrink-0">盈亏统计口径</span>
            <SegmentedControl
              :model-value="pnlDisplayMode"
              @update:model-value="pnlDisplayMode = $event as any"
              :options="pnlModeOptions"
            />
          </div>
        </div>
      </div>

      <!-- K线时间周期显示设置 -->
      <div class="space-y-1.5">
        <div class="px-1 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">K 线周期</span>
            <span class="text-[11px] font-mono text-slate-400">已选 {{ enabledChartRanges.length }}/{{ ALL_CHART_RANGES.length }}</span>
          </div>
          <div class="flex items-center gap-1.5 text-[11px] font-medium">
            <button
              @click="resetChartRanges"
              class="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-600 transition cursor-pointer"
            >
              恢复默认
            </button>
            <button
              @click="selectAllChartRanges"
              class="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition cursor-pointer"
            >
              全选
            </button>
          </div>
        </div>

        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-3.5 space-y-3">
          <div v-for="grp in rangeGroups" :key="grp.id" class="space-y-1.5">
            <div class="text-[10.5px] font-semibold text-slate-400 dark:text-slate-500">{{ grp.title }}</div>
            <div class="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
              <button
                v-for="opt in grp.items"
                :key="opt.value"
                @click="toggleChartRange(opt.value)"
                :class="[
                  'py-1.5 rounded-lg text-[11px] font-mono font-semibold border transition cursor-pointer text-center',
                  enabledChartRanges.includes(opt.value)
                    ? 'bg-blue-600 border-blue-600 text-white shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-blue-400'
                ]"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 应用版本与手动检查升级（底部） -->
      <div class="pt-1 space-y-3 border-t border-slate-100 dark:border-slate-700/70">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100">应用版本与升级</h3>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
              v{{ runtimeInfo.version }} · {{ runtimeInfo.os }}/{{ runtimeInfo.arch }}
            </span>
          </div>
          <button
            type="button"
            @click="handleCheckUpdate"
            :disabled="checkingUpdate || downloadingUpdate"
            class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer shrink-0"
          >
            {{ checkingUpdate ? '检查中...' : '检查更新' }}
          </button>
        </div>

        <div
          v-if="updateError"
          class="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-600 dark:text-rose-400"
        >
          {{ updateError }}
        </div>

        <div
          v-if="releaseInfo"
          class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-4 space-y-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold font-mono text-slate-900 dark:text-white">{{ releaseInfo.tagName }}</span>
              <span
                v-if="hasNewerVersion"
                class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
              >
                发现新版本
              </span>
              <span
                v-else
                class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300"
              >
                已是最新版本
              </span>
            </div>
            <a
              v-if="releaseInfo.htmlUrl"
              :href="releaseInfo.htmlUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
            >
              GitHub Release &rarr;
            </a>
          </div>

          <div
            v-if="releaseInfo.body"
            class="text-[11px] text-slate-500 dark:text-slate-400 whitespace-pre-wrap max-h-28 overflow-y-auto bg-slate-50/80 dark:bg-slate-900/40 rounded-xl p-2.5 border border-slate-100 dark:border-slate-700/60"
          >
            {{ releaseInfo.body }}
          </div>

          <!-- 选择与下载升级包 -->
          <div v-if="releaseInfo.assets.length > 0" class="space-y-2.5">
            <div class="flex flex-col sm:flex-row sm:items-center gap-2">
              <select
                v-model="selectedAssetUrl"
                :disabled="downloadingUpdate"
                class="flex-1 min-w-0 text-xs bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2 text-slate-800 dark:text-slate-100 font-mono focus:outline-none focus:border-blue-500"
              >
                <option v-for="asset in releaseInfo.assets" :key="asset.name" :value="asset.downloadUrl">
                  {{ asset.name }} ({{ formatBytes(asset.size) }})
                </option>
              </select>
              <div class="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  @click="handleDownloadUpdate"
                  :disabled="!selectedAsset || downloadingUpdate"
                  class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer shrink-0"
                >
                  {{ downloadingUpdate ? '下载中...' : '下载升级包' }}
                </button>
                <a
                  v-if="selectedAsset"
                  :href="selectedAsset.downloadUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-blue-600 dark:text-blue-400 text-xs font-semibold transition shrink-0"
                  title="调用系统浏览器直接下载"
                >
                  浏览器下载
                </a>
              </div>
            </div>

            <!-- 下载进度条 -->
            <div v-if="downloadingUpdate || downloadProgress" class="space-y-1">
              <div class="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <span>
                  {{ formatBytes(downloadProgress?.downloaded || 0) }}
                  <template v-if="downloadProgress?.total"> / {{ formatBytes(downloadProgress.total) }}</template>
                </span>
                <span>{{ downloadProgress?.percent != null ? downloadProgress.percent + '%' : '下载中' }}</span>
              </div>
              <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  class="h-full bg-emerald-500 transition-all duration-150"
                  :style="{ width: (downloadProgress?.percent ?? 0) + '%' }"
                />
              </div>
            </div>

            <!-- 下载完成提示与打开操作 -->
            <div
              v-if="downloadedFilePath"
              class="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 space-y-2"
            >
              <div class="text-[11px] text-emerald-700 dark:text-emerald-300 font-mono break-all">
                已保存至: {{ downloadedFilePath }}
              </div>
              <div v-if="isTauriEnv() && runtimeInfo.os !== 'android' && runtimeInfo.os !== 'ios'" class="flex items-center gap-2">
                <button
                  type="button"
                  @click="openDownloadedPath(downloadedFilePath, false)"
                  class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                >
                  打开文件
                </button>
                <button
                  type="button"
                  @click="openDownloadedPath(downloadedFilePath, true)"
                  class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                >
                  打开所在目录
                </button>
              </div>
            </div>
          </div>
          <div v-else class="text-[11px] text-slate-400">
            该 Release 暂无可下载的升级包资产。
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import SegmentedControl from '../common/SegmentedControl.vue';
import { useLedger } from '../../composables/useLedger';
import { ALL_CHART_RANGES, useSettings } from '../../composables/useSettings';
import {
  isTauriEnv,
  getAppRuntimeInfo,
  checkLatestRelease,
  downloadUpdatePackage,
  openDownloadedPath,
  type AppRuntimeInfo,
  type ReleaseInfo,
  type UpdateDownloadProgress
} from '../../utils/api';

defineEmits(['trigger-upload']);

const { theme, toggleTheme, fileName, rawAllTrades } = useLedger();
const {
  chartScaleMode,
  chartAdjustMode,
  pnlDisplayMode,
  priceColorMode,
  upColor,
  downColor,
  chartType,
  candleStyle,
  atrStopMultiplier,
  rsiOverbought,
  rsiOversold,
  quantFactorsEnabled,
  enabledChartRanges,
  toggleChartRange,
  resetChartRanges,
  selectAllChartRanges,
  setPresetColorMode
} = useSettings();

const rangeGroups = computed(() => [
  { id: 'intraday', title: '分时 / 分钟 / 小时', items: ALL_CHART_RANGES.filter(r => r.group === 'intraday') },
  { id: 'kline', title: 'K 线粒度', items: ALL_CHART_RANGES.filter(r => r.group === 'kline') }
]);

const chartTypeOptions = [
  { value: 'candle', label: '蜡烛图' },
  { value: 'heikin', label: '平均K线' },
  { value: 'ohlc', label: '美国线' },
  { value: 'line', label: '折线图' },
  { value: 'area', label: '面积图' }
] as const;

const atrMultOptions = [
  { value: '1.5', label: '1.5×' },
  { value: '2', label: '2.0×' },
  { value: '2.5', label: '2.5×' },
  { value: '3', label: '3.0×' }
] as const;

const candleStyleOptions = [
  { value: 'hollow-up', label: '空心阳线' },
  { value: 'solid', label: '双实心' },
  { value: 'hollow', label: '双空心' }
] as const;

const colorOptions = [
  { value: 'red-up', label: '红涨绿跌' },
  { value: 'green-up', label: '绿涨红跌' },
  { value: 'custom', label: '自定义' }
] as const;

const scaleOptions = [
  { value: 'default', label: '线性' },
  { value: 'log', label: '对数' }
] as const;

const adjustOptions = [
  { value: 'forward', label: '前复权' },
  { value: 'backward', label: '后复权' },
  { value: 'none', label: '不复权' }
] as const;

const pnlModeOptions = [
  { value: 'mtm', label: '浮动盈亏' },
  { value: 'realized', label: '仅已实现' }
] as const;

const isCustomColorExpanded = ref(priceColorMode.value === 'custom');
const activeColorChoice = computed(() => (isCustomColorExpanded.value ? 'custom' : priceColorMode.value));

function onSelectColorChoice(val: string) {
  if (val === 'custom') {
    isCustomColorExpanded.value = true;
    return;
  }
  isCustomColorExpanded.value = false;
  setPresetColorMode(val as 'green-up' | 'red-up');
}

// 应用版本检测与免安装升级包下载
const runtimeInfo = ref<AppRuntimeInfo>({ version: '1.0.0', os: isTauriEnv() ? 'desktop' : 'web', arch: '-' });
const checkingUpdate = ref(false);
const downloadingUpdate = ref(false);
const releaseInfo = ref<ReleaseInfo | null>(null);
const updateError = ref<string | null>(null);
const selectedAssetUrl = ref('');
const downloadProgress = ref<UpdateDownloadProgress | null>(null);
const downloadedFilePath = ref('');

onMounted(() => {
  getAppRuntimeInfo()
    .then(info => {
      runtimeInfo.value = info;
    })
    .catch(() => {});
});

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

const hasNewerVersion = computed(() => {
  if (!releaseInfo.value?.tagName) return false;
  return compareSemver(releaseInfo.value.tagName, runtimeInfo.value.version) > 0;
});

const selectedAsset = computed(() =>
  releaseInfo.value?.assets.find(a => a.downloadUrl === selectedAssetUrl.value) || null
);

function pickBestAssetUrl(assets: ReleaseInfo['assets'], info: AppRuntimeInfo): string {
  if (!assets.length) return '';
  const os = info.os.toLowerCase();
  const arch = info.arch.toLowerCase();
  const match = (kw: string) => assets.find(a => a.name.toLowerCase().includes(kw));

  if (os === 'windows') {
    const archKey = arch === 'aarch64' ? 'windows-arm64' : 'windows-x64';
    return (
      match(`${archKey}-portable.exe`)?.downloadUrl ||
      assets.find(a => a.name.toLowerCase().includes(archKey) && a.name.toLowerCase().endsWith('.exe'))?.downloadUrl ||
      assets.find(a => a.name.toLowerCase().endsWith('.exe'))?.downloadUrl ||
      assets[0].downloadUrl
    );
  }
  if (os === 'android') {
    const abiKey =
      arch === 'aarch64'
        ? 'android-arm64'
        : arch === 'arm'
          ? 'android-armv7'
          : arch === 'x86_64'
            ? 'android-x86_64'
            : 'android-x86';
    return match(abiKey)?.downloadUrl || assets.find(a => a.name.toLowerCase().endsWith('.apk'))?.downloadUrl || assets[0].downloadUrl;
  }
  if (os === 'macos') {
    const archKey = arch === 'aarch64' ? 'aarch64' : 'x64';
    return (
      assets.find(a => a.name.toLowerCase().endsWith('.dmg') && a.name.toLowerCase().includes(archKey))?.downloadUrl ||
      assets.find(a => a.name.toLowerCase().endsWith('.dmg'))?.downloadUrl ||
      assets[0].downloadUrl
    );
  }
  if (os === 'linux') {
    const archKey = arch === 'aarch64' ? 'aarch64' : 'amd64';
    return (
      assets.find(a => a.name.toLowerCase().endsWith('.appimage') && a.name.toLowerCase().includes(archKey))?.downloadUrl ||
      assets.find(a => a.name.toLowerCase().endsWith('.appimage'))?.downloadUrl ||
      assets[0].downloadUrl
    );
  }
  if (os === 'ios') {
    return assets.find(a => a.name.toLowerCase().endsWith('.ipa'))?.downloadUrl || assets[0].downloadUrl;
  }
  return assets[0].downloadUrl;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function handleCheckUpdate() {
  checkingUpdate.value = true;
  updateError.value = null;
  downloadedFilePath.value = '';
  downloadProgress.value = null;
  try {
    const info = await checkLatestRelease();
    releaseInfo.value = info;
    selectedAssetUrl.value = pickBestAssetUrl(info.assets, runtimeInfo.value);
  } catch (err) {
    updateError.value = err instanceof Error ? err.message : String(err);
  } finally {
    checkingUpdate.value = false;
  }
}

async function handleDownloadUpdate() {
  const asset = selectedAsset.value;
  if (!asset || downloadingUpdate.value) return;
  downloadingUpdate.value = true;
  updateError.value = null;
  downloadedFilePath.value = '';
  downloadProgress.value = { downloaded: 0, total: asset.size, percent: 0 };
  try {
    const saved = await downloadUpdatePackage(asset.downloadUrl, asset.name, (p) => {
      downloadProgress.value = p;
    });
    downloadedFilePath.value = saved;
  } catch (err) {
    updateError.value = err instanceof Error ? err.message : String(err);
  } finally {
    downloadingUpdate.value = false;
  }
}
</script>
