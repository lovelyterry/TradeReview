<template>
  <div class="w-full max-w-2xl mx-auto space-y-7 pb-6">
    <!-- 账单数据 -->
    <div class="space-y-1.5">
      <div class="px-4 text-[13px] font-normal tracking-[-0.08px] text-[#6C6C70] dark:text-[#98989F]">
        账单数据
      </div>
      <div class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] overflow-hidden">
        <div class="px-4 min-h-[48px] py-2 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#007AFF] dark:bg-[#0A84FF] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white shrink-0">IBKR 交割单</span>
              <span
                v-if="rawAllTrades.length"
                class="px-2 py-0.5 rounded-full bg-[#34C759]/15 dark:bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158] text-[11px] font-mono-num font-semibold shrink-0"
              >
                {{ rawAllTrades.length }} 笔
              </span>
              <span
                v-else
                class="text-[13px] text-[#3C3C43]/60 dark:text-[#EBEBF5]/60 truncate"
              >
                未导入
              </span>
            </div>
          </div>
          <button
            type="button"
            @click="$emit('trigger-upload')"
            class="px-3.5 py-1.5 rounded-full bg-[#007AFF]/12 hover:bg-[#007AFF]/20 dark:bg-[#0A84FF]/20 dark:hover:bg-[#0A84FF]/30 text-[#007AFF] dark:text-[#0A84FF] text-[13px] font-semibold transition active:scale-[0.96] shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/>
            </svg>
            <span>{{ fileName ? '更换文件' : '导入文件' }}</span>
          </button>
        </div>
        <div
          v-if="fileName"
          class="ios-inset-divider px-4 py-2 bg-[#F2F2F7]/50 dark:bg-[#2C2C2E]/40 flex items-center gap-2 text-[11.5px] font-mono text-[#6C6C70] dark:text-[#98989F]"
          :title="fileName"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-[#34C759] dark:bg-[#30D158] shrink-0"></span>
          <span class="break-all leading-snug">{{ fileName }}</span>
        </div>
      </div>
    </div>

    <!-- 基础外观 -->
    <div class="space-y-1.5">
      <div class="px-4 text-[13px] font-normal tracking-[-0.08px] text-[#6C6C70] dark:text-[#98989F]">
        基础外观
      </div>
      <div class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] overflow-hidden">
        <div
          @click="toggleTheme"
          class="px-4 min-h-[48px] py-2 flex items-center justify-between gap-3 cursor-pointer active:bg-[#E5E5EA]/60 dark:active:bg-[#2C2C2E] transition-colors select-none"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#5856D6] dark:bg-[#5E5CE6] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">夜间模式</span>
          </div>
          <button
            type="button"
            role="switch"
            :aria-checked="theme === 'dark'"
            :class="[
              'relative inline-flex h-[31px] w-[51px] shrink-0 rounded-full p-[2px] transition-colors duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)] cursor-pointer',
              theme === 'dark' ? 'bg-[#34C759] dark:bg-[#30D158]' : 'bg-[#787880]/20 dark:bg-[#787880]/35'
            ]"
          >
            <span
              :class="[
                'pointer-events-none inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.2),0_0.5px_1px_rgba(0,0,0,0.1)] transform transition-transform duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)]',
                theme === 'dark' ? 'translate-x-[20px]' : 'translate-x-0'
              ]"
            />
          </button>
        </div>
      </div>
    </div>

    <!-- 图表样式与配色 -->
    <div class="space-y-1.5">
      <div class="px-4 text-[13px] font-normal tracking-[-0.08px] text-[#6C6C70] dark:text-[#98989F]">
        图表样式与配色
      </div>
      <div class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] overflow-hidden">
        <!-- 主图图表类型 -->
        <div class="px-4 min-h-[48px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 shrink-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#007AFF] dark:bg-[#0A84FF] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 17l6-6 4 4 8-8" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M17 7h4v4" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">图表类型</span>
          </div>
          <SegmentedControl
            :model-value="chartType"
            @update:model-value="chartType = $event as any"
            :options="chartTypeOptions"
          />
        </div>

        <!-- 蜡烛柱体样式 -->
        <div v-if="chartType === 'candle' || chartType === 'heikin'" class="ios-inset-divider px-4 min-h-[48px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 shrink-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#FF9500] dark:bg-[#FF9F0A] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="8" y1="4" x2="8" y2="7" />
                <rect x="6" y="7" width="4" height="8" rx="1" />
                <line x1="8" y1="15" x2="8" y2="20" />
                <line x1="16" y1="5" x2="16" y2="9" />
                <rect x="14" y="9" width="4" height="7" rx="1" />
                <line x1="16" y1="16" x2="16" y2="20" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">蜡烛样式</span>
          </div>
          <SegmentedControl
            :model-value="candleStyle"
            @update:model-value="candleStyle = $event as any"
            :options="candleStyleOptions"
          />
        </div>

        <!-- 涨跌颜色预设分段选择 -->
        <div class="ios-inset-divider px-4 min-h-[48px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 shrink-0">
            <div class="w-7 h-7 rounded-[7px] bg-gradient-to-br from-[#FF2D55] via-[#AF52DE] to-[#007AFF] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">配色方案</span>
          </div>
          <SegmentedControl
            :model-value="activeColorChoice"
            @update:model-value="onSelectColorChoice"
            :options="colorOptions"
          />
        </div>

        <!-- 自定义涨跌颜色面板（仅自定义模式展开） -->
        <div
          v-if="isCustomColorExpanded"
          class="ios-inset-divider px-4 py-3 bg-[#F2F2F7]/60 dark:bg-[#2C2C2E]/40 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
        >
          <label class="relative flex items-center justify-between gap-3 px-3 py-2.5 rounded-[12px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_1px_4px_rgba(0,0,0,0.05)] dark:shadow-none dark:border dark:border-white/[0.08] cursor-pointer active:scale-[0.98] transition select-none">
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                class="w-7 h-7 rounded-[8px] flex items-center justify-center text-white shadow-2xs shrink-0"
                :style="{ backgroundColor: upColor }"
              >
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 15l7-7 7 7" />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-[13px] font-medium text-black dark:text-white leading-tight">上涨 / 盈利</div>
                <div class="text-[11px] font-mono text-[#8E8E93] uppercase mt-0.5">{{ upColor }}</div>
              </div>
            </div>
            <span
              class="w-6 h-6 rounded-full border-2 border-white dark:border-[#2C2C2E] ring-1 ring-black/10 dark:ring-white/15 shrink-0"
              :style="{ backgroundColor: upColor }"
            ></span>
            <input
              type="color"
              v-model="upColor"
              class="sr-only"
            />
          </label>

          <label class="relative flex items-center justify-between gap-3 px-3 py-2.5 rounded-[12px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_1px_4px_rgba(0,0,0,0.05)] dark:shadow-none dark:border dark:border-white/[0.08] cursor-pointer active:scale-[0.98] transition select-none">
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                class="w-7 h-7 rounded-[8px] flex items-center justify-center text-white shadow-2xs shrink-0"
                :style="{ backgroundColor: downColor }"
              >
                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-[13px] font-medium text-black dark:text-white leading-tight">下跌 / 亏损</div>
                <div class="text-[11px] font-mono text-[#8E8E93] uppercase mt-0.5">{{ downColor }}</div>
              </div>
            </div>
            <span
              class="w-6 h-6 rounded-full border-2 border-white dark:border-[#2C2C2E] ring-1 ring-black/10 dark:ring-white/15 shrink-0"
              :style="{ backgroundColor: downColor }"
            ></span>
            <input
              type="color"
              v-model="downColor"
              class="sr-only"
            />
          </label>
        </div>
      </div>
    </div>

    <!-- 量化因子与风控参数 -->
    <div class="space-y-1.5">
      <div class="px-4 text-[13px] font-normal tracking-[-0.08px] text-[#6C6C70] dark:text-[#98989F]">
        量化因子与风控
      </div>
      <div class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] overflow-hidden">
        <!-- 量化因子总开关 -->
        <div
          @click="quantFactorsEnabled = !quantFactorsEnabled"
          class="px-4 min-h-[48px] py-2 flex items-center justify-between gap-3 cursor-pointer active:bg-[#E5E5EA]/60 dark:active:bg-[#2C2C2E] transition-colors select-none"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#AF52DE] dark:bg-[#BF5AF2] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">启用量化因子分析</span>
          </div>
          <button
            type="button"
            role="switch"
            :aria-checked="quantFactorsEnabled"
            :class="[
              'relative inline-flex h-[31px] w-[51px] shrink-0 rounded-full p-[2px] transition-colors duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)] cursor-pointer',
              quantFactorsEnabled ? 'bg-[#34C759] dark:bg-[#30D158]' : 'bg-[#787880]/20 dark:bg-[#787880]/35'
            ]"
          >
            <span
              :class="[
                'pointer-events-none inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.2),0_0.5px_1px_rgba(0,0,0,0.1)] transform transition-transform duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)]',
                quantFactorsEnabled ? 'translate-x-[20px]' : 'translate-x-0'
              ]"
            />
          </button>
        </div>
        <template v-if="quantFactorsEnabled">
          <div class="ios-inset-divider px-4 min-h-[48px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
            <div class="flex items-center gap-3 shrink-0">
              <div class="w-7 h-7 rounded-[7px] bg-[#FF9500] dark:bg-[#FF9F0A] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z" />
                </svg>
              </div>
              <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">ATR 止损倍数</span>
            </div>
            <SegmentedControl
              :model-value="String(atrStopMultiplier)"
              @update:model-value="atrStopMultiplier = Number($event)"
              :options="atrMultOptions"
            />
          </div>
          <div class="ios-inset-divider px-4 h-[48px] flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 shrink-0">
              <div class="w-7 h-7 rounded-[7px] bg-[#FF3B30] dark:bg-[#FF453A] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 15l7-7 7 7" />
                </svg>
              </div>
              <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">RSI 超买阈值</span>
            </div>
            <div class="inline-flex items-center rounded-[9px] bg-[#767680]/[0.12] dark:bg-[#2C2C2E] p-[2px] font-mono">
              <button
                type="button"
                @click="rsiOverbought = Math.max(55, (rsiOverbought || 72) - 1)"
                class="w-7 h-7 flex items-center justify-center rounded-[7px] text-[#007AFF] dark:text-[#0A84FF] hover:bg-white/70 dark:hover:bg-[#3A3A3C] active:scale-95 transition cursor-pointer text-sm font-semibold"
              >−</button>
              <span class="w-9 text-center text-[13px] font-semibold text-black dark:text-white">{{ rsiOverbought }}</span>
              <button
                type="button"
                @click="rsiOverbought = Math.min(95, (rsiOverbought || 72) + 1)"
                class="w-7 h-7 flex items-center justify-center rounded-[7px] text-[#007AFF] dark:text-[#0A84FF] hover:bg-white/70 dark:hover:bg-[#3A3A3C] active:scale-95 transition cursor-pointer text-sm font-semibold"
              >+</button>
            </div>
          </div>
          <div class="ios-inset-divider px-4 h-[48px] flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 shrink-0">
              <div class="w-7 h-7 rounded-[7px] bg-[#34C759] dark:bg-[#30D158] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
              <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">RSI 超卖阈值</span>
            </div>
            <div class="inline-flex items-center rounded-[9px] bg-[#767680]/[0.12] dark:bg-[#2C2C2E] p-[2px] font-mono">
              <button
                type="button"
                @click="rsiOversold = Math.max(5, (rsiOversold || 30) - 1)"
                class="w-7 h-7 flex items-center justify-center rounded-[7px] text-[#007AFF] dark:text-[#0A84FF] hover:bg-white/70 dark:hover:bg-[#3A3A3C] active:scale-95 transition cursor-pointer text-sm font-semibold"
              >−</button>
              <span class="w-9 text-center text-[13px] font-semibold text-black dark:text-white">{{ rsiOversold }}</span>
              <button
                type="button"
                @click="rsiOversold = Math.min(45, (rsiOversold || 30) + 1)"
                class="w-7 h-7 flex items-center justify-center rounded-[7px] text-[#007AFF] dark:text-[#0A84FF] hover:bg-white/70 dark:hover:bg-[#3A3A3C] active:scale-95 transition cursor-pointer text-sm font-semibold"
              >+</button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- 行情与数据 -->
    <div class="space-y-1.5">
      <div class="px-4 text-[13px] font-normal tracking-[-0.08px] text-[#6C6C70] dark:text-[#98989F]">
        行情与数据
      </div>
      <div class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] overflow-hidden">
        <div class="px-4 min-h-[48px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 shrink-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#34C759] dark:bg-[#30D158] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 3v18h18M7 15l4-4 3 3 5-7" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">图表刻度</span>
          </div>
          <SegmentedControl
            :model-value="chartScaleMode"
            @update:model-value="chartScaleMode = $event as any"
            :options="scaleOptions"
          />
        </div>

        <div class="ios-inset-divider px-4 min-h-[48px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 shrink-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#32ADE6] dark:bg-[#64D2FF] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">复权方式</span>
          </div>
          <SegmentedControl
            :model-value="chartAdjustMode"
            @update:model-value="chartAdjustMode = $event as any"
            :options="adjustOptions"
          />
        </div>

        <div class="ios-inset-divider px-4 min-h-[48px] py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
          <div class="flex items-center gap-3 shrink-0">
            <div class="w-7 h-7 rounded-[7px] bg-[#FF9500] dark:bg-[#FF9F0A] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
              </svg>
            </div>
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white">统计口径</span>
          </div>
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
      <div class="px-4 flex items-center justify-between gap-2">
        <span class="text-[13px] font-normal tracking-[-0.08px] text-[#6C6C70] dark:text-[#98989F]">K 线周期</span>
        <div class="flex items-center gap-3 text-[13px] font-normal">
          <button
            @click="resetChartRanges"
            class="text-[#6C6C70] dark:text-[#98989F] hover:text-black dark:hover:text-white transition cursor-pointer"
          >
            恢复默认
          </button>
          <button
            @click="selectAllChartRanges"
            class="text-[#007AFF] dark:text-[#0A84FF] font-medium hover:opacity-80 transition cursor-pointer"
          >
            全选
          </button>
        </div>
      </div>

      <div class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] p-4 space-y-3.5">
        <div v-for="grp in rangeGroups" :key="grp.id" class="space-y-2">
          <div class="text-[12px] font-normal text-[#6C6C70] dark:text-[#98989F]">{{ grp.title }}</div>
          <div class="grid grid-cols-4 sm:grid-cols-5 gap-2">
            <button
              v-for="opt in grp.items"
              :key="opt.value"
              @click="toggleChartRange(opt.value)"
              :class="[
                'py-1.5 rounded-[10px] text-[12px] font-mono font-semibold transition-all duration-150 active:scale-[0.96] cursor-pointer text-center',
                enabledChartRanges.includes(opt.value)
                  ? 'bg-[#007AFF]/14 dark:bg-[#0A84FF]/22 text-[#007AFF] dark:text-[#0A84FF] ring-1 ring-[#007AFF]/30 dark:ring-[#0A84FF]/35'
                  : 'bg-[#767680]/[0.09] dark:bg-[#2C2C2E] text-[#3C3C43]/75 dark:text-[#EBEBF5]/70 hover:text-black dark:hover:text-white'
              ]"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 清空数据确认弹窗 (iOS 18 Alert 风格) -->
    <Teleport to="body">
      <div
        v-if="showResetConfirmModal"
        @click="showResetConfirmModal = false"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
      >
        <div
          @click.stop
          class="w-full max-w-[270px] rounded-[16px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] shadow-[0_12px_40px_rgba(0,0,0,0.22)] overflow-hidden text-center"
        >
          <div class="px-4 pt-5 pb-4 space-y-1.5">
            <div class="text-[17px] font-semibold tracking-[-0.41px] text-black dark:text-white">清空数据</div>
            <p class="text-[13px] leading-[18px] text-[#3C3C43]/75 dark:text-[#EBEBF5]/70">
              确定清除所有本地数据与设置并恢复初始状态？
            </p>
          </div>
          <div class="grid grid-cols-2 border-t border-[#C6C6C8]/45 dark:border-[#38383A] divide-x divide-[#C6C6C8]/45 dark:divide-[#38383A]">
            <button
              type="button"
              @click="showResetConfirmModal = false"
              class="h-11 text-[16px] font-normal text-[#007AFF] dark:text-[#0A84FF] active:bg-[#E5E5EA]/60 dark:active:bg-[#2C2C2E] transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              @click="handleResetAllSettings"
              class="h-11 text-[16px] font-semibold text-[#FF3B30] dark:text-[#FF453A] active:bg-[#E5E5EA]/60 dark:active:bg-[#2C2C2E] transition-colors cursor-pointer"
            >
              确定
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 应用版本与手动检查升级（底部） -->
    <div class="space-y-1.5">
      <div class="px-4 text-[13px] font-normal tracking-[-0.08px] text-[#6C6C70] dark:text-[#98989F]">
        应用版本
      </div>
      <div class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] px-4 min-h-[48px] py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-7 h-7 rounded-[7px] bg-[#636366] dark:bg-[#48484A] text-white flex items-center justify-center shrink-0 shadow-2xs">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-[15px] font-normal tracking-[-0.24px] text-black dark:text-white shrink-0">当前版本</span>
            <span class="px-2 py-0.5 rounded-[7px] text-[11px] font-mono bg-[#767680]/[0.12] dark:bg-[#2C2C2E] text-[#3C3C43]/75 dark:text-[#EBEBF5]/75">
              v{{ runtimeInfo.version }} · {{ runtimeInfo.os }}/{{ runtimeInfo.arch }}
            </span>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            @click="showResetConfirmModal = true"
            class="px-3.5 py-1.5 rounded-full bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 hover:bg-[#FF3B30]/18 dark:hover:bg-[#FF453A]/25 text-[#FF3B30] dark:text-[#FF453A] text-[13px] font-semibold transition active:scale-[0.96] cursor-pointer shrink-0"
          >
            清空数据
          </button>
          <button
            type="button"
            @click="handleCheckUpdate"
            :disabled="checkingUpdate || downloadingUpdate"
            class="px-3.5 py-1.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] dark:bg-[#0A84FF] dark:hover:bg-[#3898FF] disabled:opacity-50 text-white text-[13px] font-semibold transition active:scale-[0.96] cursor-pointer shrink-0"
          >
            {{ checkingUpdate ? '检查中...' : '检查更新' }}
          </button>
        </div>
      </div>

      <div
        v-if="updateError"
        class="p-3 rounded-[14px] bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 border border-[#FF3B30]/20 text-xs text-[#FF3B30] dark:text-[#FF453A]"
      >
        {{ updateError }}
      </div>

      <div
        v-else-if="releaseInfo"
        class="rounded-[16px] bg-white dark:bg-[#1C1C1E] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] p-4 space-y-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold font-mono text-black dark:text-white">{{ releaseInfo.tagName }}</span>
            <span
              v-if="hasNewerVersion"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#34C759]/15 dark:bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
            >
              发现新版本
            </span>
            <span
              v-else
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#767680]/[0.12] dark:bg-[#2C2C2E] text-[#6C6C70] dark:text-[#98989F]"
            >
              已是最新版本
            </span>
          </div>
          <a
            v-if="releaseInfo.htmlUrl"
            :href="releaseInfo.htmlUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="text-[11px] text-[#007AFF] dark:text-[#0A84FF] hover:underline"
          >
            GitHub Release &rarr;
          </a>
        </div>

        <div
          v-if="releaseInfo.body"
          class="text-[11px] text-[#3C3C43]/75 dark:text-[#EBEBF5]/70 whitespace-pre-wrap max-h-28 overflow-y-auto bg-[#F2F2F7] dark:bg-[#2C2C2E]/60 rounded-xl p-2.5"
        >
          {{ releaseInfo.body }}
        </div>

        <!-- 选择与下载升级包 -->
        <div v-if="releaseInfo.assets.length > 0" class="space-y-2.5">
          <div class="flex flex-col sm:flex-row sm:items-center gap-2">
            <select
              v-model="selectedAssetUrl"
              :disabled="downloadingUpdate"
              class="flex-1 min-w-0 text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[9px] px-2.5 py-2 text-black dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            >
              <option v-for="asset in releaseInfo.assets" :key="asset.name" :value="asset.downloadUrl">
                {{ asset.name }}<template v-if="asset.size > 0"> ({{ formatBytes(asset.size) }})</template>
              </option>
            </select>
            <button
              type="button"
              @click="handleDownloadUpdate"
              :disabled="!selectedAsset || downloadingUpdate"
              class="px-3.5 py-2 rounded-[9px] bg-[#34C759] hover:bg-[#2DB84D] dark:bg-[#30D158] dark:hover:bg-[#34D85E] disabled:opacity-50 text-white text-xs font-semibold transition active:scale-[0.97] cursor-pointer shrink-0"
            >
              {{ downloadingUpdate ? '下载中...' : '下载升级包' }}
            </button>
          </div>

          <!-- 下载进度条 -->
          <div v-if="downloadingUpdate || downloadProgress" class="space-y-1">
            <div class="flex items-center justify-between text-[11px] font-mono text-[#6C6C70] dark:text-[#98989F]">
              <span>
                {{ formatBytes(downloadProgress?.downloaded || 0) }}
                <template v-if="downloadProgress?.total"> / {{ formatBytes(downloadProgress.total) }}</template>
              </span>
              <span>{{ downloadProgress?.percent != null ? downloadProgress.percent + '%' : '下载中' }}</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-[#767680]/20 dark:bg-[#2C2C2E] overflow-hidden">
              <div
                class="h-full bg-[#34C759] dark:bg-[#30D158] transition-all duration-150"
                :style="{ width: (downloadProgress?.percent ?? 0) + '%' }"
              />
            </div>
          </div>

          <!-- 下载完成提示与打开操作 -->
          <div
            v-if="downloadedFilePath"
            class="p-2.5 rounded-xl bg-[#34C759]/10 dark:bg-[#30D158]/15 border border-[#34C759]/25 space-y-2"
          >
            <div class="text-[11px] text-[#248A3D] dark:text-[#30D158] font-mono break-all">
              已保存至: {{ downloadedFilePath }}
            </div>
            <div v-if="isTauriEnv() && runtimeInfo.os !== 'android' && runtimeInfo.os !== 'ios'" class="flex items-center gap-2">
              <button
                type="button"
                @click="openDownloadedPath(downloadedFilePath, false)"
                class="px-2.5 py-1 rounded-[7px] bg-[#34C759] hover:bg-[#2DB84D] dark:bg-[#30D158] text-white text-[11px] font-semibold cursor-pointer"
              >
                打开文件
              </button>
              <button
                type="button"
                @click="openDownloadedPath(downloadedFilePath, true)"
                class="px-2.5 py-1 rounded-[7px] bg-white dark:bg-[#2C2C2E] text-black dark:text-white text-[11px] font-semibold shadow-2xs cursor-pointer"
              >
                打开所在目录
              </button>
            </div>
          </div>
        </div>
        <div v-else class="text-[11px] text-[#86868B]">
          该 Release 暂无可下载的升级包资产。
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
import { clearCSVFromStorage } from '../../utils/csvStorage';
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

const showResetConfirmModal = ref(false);

async function handleResetAllSettings() {
  showResetConfirmModal.value = false;
  await clearCSVFromStorage();
  try {
    localStorage.clear();
  } catch {
    // 忽略
  }
  window.location.reload();
}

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

<style scoped>
.ios-inset-divider {
  position: relative;
}
.ios-inset-divider::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: 56px;
  height: 0.5px;
  background-color: rgba(198, 198, 200, 0.45);
}
:global(.dark) .ios-inset-divider::before {
  background-color: #38383a;
}
</style>
