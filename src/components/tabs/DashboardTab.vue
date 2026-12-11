<template>
  <div ref="dashboardExportRef" class="space-y-2.5 sm:space-y-4">
    <!-- 交易日历看板 -->
    <div class="bg-white dark:bg-[#1C1C1E] p-3 sm:p-6 rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none flex flex-col gap-2.5 sm:gap-3">
      <!-- 标题栏（标题 + 年月选择器 + 隐私开关） -->
      <div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-2 border-b border-slate-100 dark:border-slate-700">
        <div class="flex items-center gap-2 sm:gap-3 min-w-0">
          <h3 class="font-bold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2 shrink-0">
            <span>交易复盘</span>
          </h3>
        </div>

        <div class="flex items-stretch gap-2 shrink-0 ml-auto">
          <!-- 年月选择器（支持仅选年度全年视图 / 选中单月日历视图） -->
          <div class="relative">
            <div class="inline-flex items-center gap-0.5 bg-[#767680]/[0.12] dark:bg-[#767680]/[0.24] rounded-[10px] p-[2px]">
              <button
                @click="stepMobileMonth(-1)"
                class="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                :title="calendarScope === 'year' ? '上一年' : '上一月'"
              >
                ‹
              </button>
              <button
                @click="showMobileMonthPicker = !showMobileMonthPicker"
                class="px-2 py-0.5 sm:py-1 rounded-md text-xs font-bold font-mono-num text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                title="点击切换年度视图或选择具体月份"
              >
                <span>{{ calendarScope === 'year' ? `${mobileDisplayYear}年` : `${mobileDisplayYear}年${mobileCalendarMonth}月` }}</span>
              </button>
              <button
                @click="stepMobileMonth(1)"
                class="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                :title="calendarScope === 'year' ? '下一年' : '下一月'"
              >
                ›
              </button>
            </div>

            <!-- 点击外部关闭透明遮罩 -->
            <div
              v-if="showMobileMonthPicker"
              @click="showMobileMonthPicker = false"
              class="fixed inset-0 z-20"
            ></div>

            <!-- 悬浮年月快捷选择面板 -->
            <div
              v-if="showMobileMonthPicker"
              class="absolute right-0 top-full mt-1.5 z-30 w-64 sm:w-72 p-2.5 rounded-[16px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] shadow-[0_12px_36px_rgba(0,0,0,0.18)] space-y-2"
            >
              <div v-if="availableYears.length > 0" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  v-for="y in availableYears"
                  :key="'mpy-' + y"
                  @click="selectCalendarYearOnly(y)"
                  :class="[
                    'flex-1 min-w-[56px] py-1 rounded-lg text-xs font-mono font-semibold transition cursor-pointer',
                    mobileDisplayYear === y && calendarScope === 'year'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : mobileDisplayYear === y
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                        : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  ]"
                >
                  {{ y }}年
                </button>
              </div>

              <div class="grid grid-cols-4 gap-1.5 font-mono-num">
                <button
                  v-for="m in 12"
                  :key="'mpm-' + m"
                  @click="selectMobileMonth(m)"
                  :class="[
                    'py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer relative flex items-center justify-center gap-1',
                    calendarScope === 'month' && mobileCalendarMonth === m
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : currentYearMonths[m]?.count
                        ? 'bg-slate-50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700 hover:border-blue-400'
                        : 'bg-slate-100/60 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500'
                  ]"
                >
                  <span>{{ m }}月</span>
                  <span
                    v-if="currentYearMonths[m]?.count && !(calendarScope === 'month' && mobileCalendarMonth === m)"
                    :class="[
                      'w-1.5 h-1.5 rounded-full',
                      currentYearMonths[m].pnl >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                    ]"
                  ></span>
                </button>
              </div>
            </div>
          </div>

          <!-- 隐私保护模式开关 -->
          <button
            @click="togglePrivacyMode"
            :class="[
              'p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center border select-none shrink-0',
              isPrivacyMode
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-600 shadow-2xs'
                : 'bg-slate-100/90 dark:bg-slate-700/60 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 border-slate-200/80 dark:border-slate-600/60'
            ]"
            :title="isPrivacyMode ? '隐私模式已开启：点击显示具体金额' : '点击开启隐私保护：隐藏具体资产金额'"
          >
            <svg v-if="!isPrivacyMode" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.964-7.178z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <svg v-else class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.964-7.178z" />
              <circle cx="12" cy="12" r="3" />
              <line x1="3" y1="3" x2="21" y2="21" />
            </svg>
          </button>
        </div>
      </div>

      <!-- 合并后的年度/月度汇总与活跃度统计条（随当前年度/月度视图自动切换） -->
      <button
        v-if="selectedCalendarYear && currentYearRow"
        @click="calendarScope === 'month' ? openMonthModal(mobileDisplayYear, mobileCalendarMonth) : openYearModal(selectedCalendarYear)"
        class="w-full px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-slate-700/50 hover:bg-blue-50/80 dark:hover:bg-blue-950/40 border border-slate-200/80 dark:border-slate-600/60 transition cursor-pointer grid grid-cols-2 sm:grid-cols-5 2xl:flex 2xl:items-center 2xl:justify-between gap-x-2.5 gap-y-1.5 text-xs text-left select-none shadow-2xs"
        :title="calendarScope === 'month' ? `点击查看 ${mobileDisplayYear}年${mobileCalendarMonth}月 各标的盈亏明细` : `点击查看 ${selectedCalendarYear} 年度各标的盈亏明细`"
      >
        <div class="flex items-center gap-1 whitespace-nowrap">
          <span
            class="text-slate-500 dark:text-slate-400 font-sans"
            :title="calendarScope === 'month' ? (pnlDisplayMode === 'mtm' ? '当月总盈亏（含浮盈变化）' : '当月已实现净盈亏') : (pnlDisplayMode === 'mtm' ? '年度总盈亏（含浮盈变化）' : '年度已实现净盈亏')"
          >盈利:</span>
          <span :class="['font-mono-num font-bold', calendarStatsTotalPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
            {{ isPrivacyMode ? '****' : formatSignedUsd(calendarStatsTotalPnl) }}
          </span>
        </div>

        <div class="flex items-center gap-1 font-sans whitespace-nowrap">
          <span class="text-slate-500 dark:text-slate-400">股票:</span>
          <span :class="['font-mono-num font-bold', calendarStatsSummary.stockPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
            {{ isPrivacyMode ? '****' : formatSignedUsd(calendarStatsSummary.stockPnl) }}
          </span>
        </div>

        <div class="flex items-center gap-1 font-sans whitespace-nowrap">
          <span class="text-slate-500 dark:text-slate-400">期权:</span>
          <span :class="['font-mono-num font-bold', calendarStatsSummary.optPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
            {{ isPrivacyMode ? '****' : formatSignedUsd(calendarStatsSummary.optPnl) }}
          </span>
        </div>

        <div class="flex items-center gap-1 font-sans whitespace-nowrap">
          <span class="text-slate-500 dark:text-slate-400">股息:</span>
          <span class="font-mono-num font-bold text-amber-600 dark:text-amber-400">
            {{ isPrivacyMode ? '****' : '+$' + formatCurrency(calendarStatsSummary.divPnl) }}
          </span>
        </div>

        <div class="flex items-center gap-1 font-sans whitespace-nowrap">
          <span class="text-slate-500 dark:text-slate-400" title="手续费/佣金合计">佣金:</span>
          <strong class="text-slate-700 dark:text-slate-200 font-mono-num font-bold">-${{ formatCurrency(calendarStatsSummary.commSum) }}</strong>
        </div>

        <div class="flex items-center gap-1 font-sans whitespace-nowrap">
          <span class="text-slate-500 dark:text-slate-400">税费:</span>
          <strong
            class="font-mono-num font-bold"
            :class="Math.abs(calendarStatsSummary.taxPnl) > 0.01 ? 'text-rose-500 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'"
          >
            {{ Math.abs(calendarStatsSummary.taxPnl) > 0.01 ? `-$${formatCurrency(calendarStatsSummary.taxPnl)}` : '$0.00' }}
          </strong>
        </div>

        <span class="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">成交: <strong class="text-slate-800 dark:text-slate-100 font-bold">{{ calendarStatsValidTradesCount }}笔</strong></span>
        <span class="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">标的: <strong class="text-slate-800 dark:text-slate-100 font-bold">{{ calendarStatsUniqueSymbolsCount }}支</strong></span>
        <span class="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap" title="活跃交易日 / 美股开盘日总数">
          活跃: <strong class="text-blue-600 dark:text-blue-400 font-bold">{{ calendarStatsActiveDays }}天</strong>
          <span class="text-slate-400 dark:text-slate-500 font-normal"> / {{ calendarStatsTotalSpanDays }}天</span>
        </span>
        <span class="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap" title="活跃日均成交笔数">
          日均: <strong class="text-slate-800 dark:text-slate-100 font-bold">{{ calendarStatsDailyAvgTrades }}笔/天</strong>
        </span>
      </button>

      <!-- 单月模式：手机与桌面端统一的 7 列月历视图 -->
      <div v-if="calendarScope === 'month'" class="space-y-2">
        <!-- 7 列星期表头 -->
        <div class="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[10px] sm:text-xs font-semibold text-slate-400 dark:text-slate-500 pt-0.5">
          <span v-for="d in ['一', '二', '三', '四', '五', '六', '日']" :key="d">{{ d }}</span>
        </div>

        <!-- 7 列月历网格 -->
        <div v-if="activeFilteredTrades.length" class="grid grid-cols-7 gap-1 sm:gap-1.5 font-mono-num">
          <div
            v-for="blank in mobileCalendarLeadingBlanks"
            :key="'blank-' + blank"
            class="h-11 sm:h-16 rounded-lg"
          ></div>
          <button
            v-for="cell in mobileCalendarCells"
            :key="cell.dateStr"
            @click="cell.count > 0 && openDayModal(cell.dateStr)"
            :style="cell.style"
            :class="[
              'h-11 sm:h-16 rounded-lg flex flex-col items-center justify-center px-0.5 sm:px-1 transition select-none',
              cell.count > 0 ? 'cursor-pointer active:scale-95 hover:brightness-95' : 'cursor-default bg-slate-50 dark:bg-slate-900/40 text-slate-400 dark:text-slate-500',
              cell.textClass
            ]"
          >
            <span class="text-[11px] sm:text-xs leading-none font-semibold">{{ cell.day }}</span>
            <span v-if="cell.count > 0" class="text-[9px] sm:text-[11px] leading-tight mt-0.5 sm:mt-1 font-bold truncate max-w-full">
              {{ isPrivacyMode ? '***' : cell.pnlLabel }}
            </span>
            <span v-if="cell.count > 0" class="hidden sm:block text-[9px] opacity-80 leading-none mt-0.5">
              {{ cell.count }}笔
            </span>
          </button>
        </div>
        <div
          v-else
          class="h-40 w-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-700/80 rounded-xl bg-slate-50/50 dark:bg-slate-900/20"
        >
          <span class="text-xs">暂无交易活动数据，请先上传 IBKR 账单</span>
        </div>
      </div>

      <!-- 年度模式（手机端）：12 个月度盈亏卡片网格 -->
      <div v-else class="sm:hidden">
        <div v-if="activeFilteredTrades.length" class="grid grid-cols-3 gap-1.5 font-mono-num">
          <button
            v-for="mc in monthCapsules"
            :key="'ym-' + mc.month"
            @click="selectMobileMonth(mc.month)"
            :style="mc.capsuleStyle"
            :class="[
              'p-2 rounded-xl border text-left transition active:scale-95 flex flex-col justify-between min-h-[60px] cursor-pointer',
              mc.count
                ? 'border-transparent'
                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-700/60 text-slate-400 dark:text-slate-500'
            ]"
          >
            <div class="flex items-center justify-between w-full">
              <span class="text-[11px] font-sans font-bold">{{ mc.month }}月</span>
              <span v-if="mc.count" class="text-[9px] opacity-75">{{ mc.count }}笔</span>
            </div>
            <div class="text-xs font-extrabold truncate mt-1">
              <template v-if="mc.count">
                {{ isPrivacyMode ? '****' : (mc.pnl >= 0 ? '+' : '-') + '$' + Math.round(Math.abs(mc.pnl)) }}
              </template>
              <template v-else>-</template>
            </div>
          </button>
        </div>
        <div
          v-else
          class="h-40 w-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-700/80 rounded-xl bg-slate-50/50 dark:bg-slate-900/20"
        >
          <span class="text-xs">暂无交易活动数据，请先上传 IBKR 账单</span>
        </div>
      </div>

      <!-- 年度模式（桌面端）：全年日历热力图自适应容器 -->
      <div v-if="calendarScope === 'year'" class="hidden sm:block overflow-x-auto custom-scrollbar pb-2">
        <div class="w-full space-y-1">
          <!-- 月度盈亏概览 -->
          <div v-if="activeFilteredTrades.length" class="flex items-center pl-[32px] pr-[18px] w-full font-mono-num select-none gap-1">
            <button
              v-for="mc in monthCapsules"
              :key="mc.month"
              :style="mc.desktopStyle"
              @click="openMonthModal(selectedCalendarYear || new Date().getFullYear(), mc.month)"
              :class="[
                'text-center transition flex flex-col items-center justify-center py-1 px-0.5 rounded-lg min-w-0 group',
                mc.capsuleClass
              ]"
            >
              <!-- 第一行：月份名 -->
              <span class="text-[11px] font-semibold font-sans leading-tight transition-colors">{{ mc.month }}月</span>
              <!-- 第二行：该月已实现收益 -->
              <span class="text-[11px] font-bold leading-tight truncate max-w-full">
                <template v-if="mc.count">
                  {{ isPrivacyMode ? '****' : (mc.pnl > 0 ? '+' : '') + Math.round(mc.pnl) }}
                </template>
                <template v-else>-</template>
              </span>
            </button>
          </div>

          <!-- 日历热力图 -->
          <div>
            <div
              v-show="activeFilteredTrades.length"
              ref="chartContainerEl"
              class="w-full cursor-pointer"
              :style="{ height: (7 * calendarCellSize + 16) + 'px' }"
            ></div>
            <div
              v-if="!activeFilteredTrades.length"
              class="w-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-700/80 rounded-xl bg-slate-50/50 dark:bg-slate-900/20"
              :style="{ height: (7 * calendarCellSize + 16) + 'px' }"
            >
              <svg class="w-8 h-8 mb-1.5 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span class="text-xs">暂无交易活动数据，请先上传 IBKR 账单</span>
            </div>
          </div>

          <!-- 周度收益刻度 -->
          <div v-if="activeFilteredTrades.length && weekCapsules.length" class="flex items-center pl-[32px] pr-[18px] w-full font-mono-num select-none gap-[2px] pt-1">
            <button
              v-for="w in weekCapsules"
              :key="w.index"
              :style="w.desktopStyle"
              @click="openWeekModal(w)"
              :title="`第 ${w.index} 周 (${w.count} 笔): ${isPrivacyMode ? '****' : (w.pnl >= 0 ? '+' : '') + '$' + Math.round(w.pnl)}`"
              :class="[
                'text-center transition flex flex-col items-center justify-center py-0.5 px-0 rounded-md min-w-0 group',
                w.capsuleClass
              ]"
            >
              <!-- 第一行：周次标识 -->
              <span class="text-[8.5px] font-semibold font-sans leading-tight transition-colors">W{{ w.index }}</span>
              <!-- 第二行：周已实现收益 (紧凑金额，无交易显示0) -->
              <span class="text-[8px] font-bold leading-tight tracking-tighter max-w-full whitespace-nowrap">
                <template v-if="w.count">
                  {{ isPrivacyMode ? '****' : (w.pnl < 0 ? '-' : '') + (Math.abs(w.pnl) >= 10000 ? Math.round(Math.abs(w.pnl) / 1000) + 'k' : Math.abs(w.pnl) >= 1000 ? (Math.abs(w.pnl) / 1000).toFixed(1) + 'k' : Math.round(Math.abs(w.pnl))) }}
                </template>
                <template v-else>0</template>
              </span>
            </button>
          </div>
        </div>
      </div>

      <!-- 底部图例与操作提示 -->
      <div class="pt-1.5 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 dark:text-slate-500">
        <span>点击任意交易日、周次或汇总条可查看盈亏明细</span>
        <div class="flex items-center gap-1 font-sans">
          <span>亏</span>
          <span class="w-2.5 h-2.5 rounded-[3px] bg-rose-500/80"></span>
          <span class="w-2.5 h-2.5 rounded-[3px] bg-rose-400/35"></span>
          <span class="w-2.5 h-2.5 rounded-[3px] bg-slate-200 dark:bg-slate-700"></span>
          <span class="w-2.5 h-2.5 rounded-[3px] bg-emerald-400/35"></span>
          <span class="w-2.5 h-2.5 rounded-[3px] bg-emerald-500/80"></span>
          <span>盈</span>
        </div>
      </div>
    </div>

    <!-- 顶部核心资产与资金回报率 KPI 看板 (投入本金、总市值、资金回报率、净收益) -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
      <!-- 1. 投入本金 (Net Capital) -->
      <div class="bg-white dark:bg-[#1C1C1E] p-3 sm:p-5 rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none flex flex-col justify-between relative overflow-hidden group hover:border-blue-300 dark:hover:border-blue-600 transition-all duration-300">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-blue-500"></span>
            <span>投入本金</span>
          </span>
          <span class="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-mono font-medium border border-blue-200/60 dark:border-blue-800/60">
            Net Capital
          </span>
        </div>

        <div class="my-1.5 sm:my-2.5">
          <div class="text-lg sm:text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-100 tracking-tight truncate">
            {{ isPrivacyMode ? '****' : '$' + formatCurrency(totalNetCapital) }}
          </div>
        </div>

        <div class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 dark:border-slate-700/60 pt-2 font-mono-num">
          <span title="累计外部存入">入: {{ isPrivacyMode ? '****' : '$' + formatCurrency(totalDeposits) }}</span>
          <span title="累计外部取出">出: {{ isPrivacyMode ? '****' : '$' + formatCurrency(totalWithdrawals) }}</span>
        </div>
      </div>

      <!-- 2. 账户总市值 (Account Equity) -->
      <div class="bg-white dark:bg-[#1C1C1E] p-3 sm:p-5 rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none flex flex-col justify-between relative overflow-hidden group hover:border-purple-300 dark:hover:border-purple-600 transition-all duration-300">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-purple-500"></span>
            <span>总市值</span>
          </span>
          <span class="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 font-mono font-medium border border-purple-200/60 dark:border-purple-800/60">
            {{ nonCashOpenPositions.length }} Open
          </span>
        </div>

        <div class="my-1.5 sm:my-2.5">
          <div
            class="text-lg sm:text-2xl font-extrabold font-mono-num text-slate-900 dark:text-slate-100 tracking-tight truncate"
            :title="!isPrivacyMode ? `在仓市值: $${formatCurrency(hasLiveOpenQuotes ? totalOpenMarketValue : totalOpenCost)} · 在仓本金: $${formatCurrency(totalOpenCost)}` : ''"
          >
            {{ isPrivacyMode ? '****' : (accountEquity >= 0 ? '$' : '-$') + formatCurrency(accountEquity) }}
          </div>
        </div>

        <div class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-x-3 gap-y-0.5 border-t border-slate-100 dark:border-slate-700/60 pt-2 font-mono-num">
          <span>在仓: {{ isPrivacyMode ? '****' : '$' + formatCurrency(hasLiveOpenQuotes ? totalOpenMarketValue : totalOpenCost) }}</span>
          <span>仓位: {{ accountEquity > 0 ? (((hasLiveOpenQuotes ? totalOpenMarketValue : totalOpenCost) / accountEquity) * 100).toFixed(1) + '%' : '-' }}</span>
        </div>
      </div>

      <!-- 3. 资金回报率 (Total ROI) -->
      <div class="bg-white dark:bg-[#1C1C1E] p-3 sm:p-5 rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none flex flex-col justify-between relative overflow-hidden group hover:border-indigo-300 dark:hover:border-indigo-600 transition-all duration-300">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-indigo-500"></span>
            <span>资金回报率</span>
          </span>
          <span class="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-mono font-medium border border-indigo-200/60 dark:border-indigo-800/60">
            Total ROI
          </span>
        </div>

        <div class="my-1.5 sm:my-2.5">
          <div
            class="text-lg sm:text-2xl font-extrabold font-mono-num tracking-tight"
            :class="(portfolioRoi || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
          >
            {{ portfolioRoi !== null ? ((portfolioRoi >= 0 ? '+' : '') + portfolioRoi.toFixed(2) + '%') : '-' }}
          </div>
        </div>

        <div class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-x-2 gap-y-0.5 border-t border-slate-100 dark:border-slate-700/60 pt-2 font-mono-num">
          <span title="XIRR 资金加权年化收益率">
            年化: <strong :class="(portfolioXirr || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">{{ portfolioXirr !== null ? ((portfolioXirr >= 0 ? '+' : '') + portfolioXirr.toFixed(2) + '%') : '-' }}</strong>
          </span>
          <span class="text-slate-400 dark:text-slate-500 font-sans text-[10.5px]">
            历时 {{ portfolioHoldingDays }}天
          </span>
        </div>
      </div>

      <!-- 4. 净收益 (Net Profit) -->
      <div class="bg-white dark:bg-[#1C1C1E] p-3 sm:p-5 rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none flex flex-col justify-between relative overflow-hidden group hover:border-emerald-300 dark:hover:border-emerald-600 transition-all duration-300">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full" :class="totalNetProfit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'"></span>
            <span>净收益</span>
          </span>
          <span
            class="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full font-mono font-medium border"
            :class="totalNetProfit >= 0 ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/60' : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200/60 dark:border-rose-800/60'"
          >
            Net Profit
          </span>
        </div>

        <div class="my-1.5 sm:my-2.5">
          <div
            class="text-lg sm:text-2xl font-extrabold font-mono-num tracking-tight truncate"
            :class="totalNetProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
          >
            {{ isPrivacyMode ? '****' : (totalNetProfit >= 0 ? '+' : '-') + '$' + formatCurrency(totalNetProfit) }}
          </div>
        </div>

        <div class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-x-2 gap-y-0.5 border-t border-slate-100 dark:border-slate-700/60 pt-2 font-mono-num tracking-tight">
          <template v-if="hasLiveOpenQuotes">
            <span class="whitespace-nowrap" title="股票已实现 + 已平仓期权 + 股息利息 - 税费/其它费用">已实现: {{ isPrivacyMode ? '****' : (realizedNetProfit >= 0 ? '+' : '-') + '$' + formatCurrency(realizedNetProfit) }}</span>
            <span :class="['whitespace-nowrap', totalUnrealizedPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']" title="在仓正股实时未实现浮盈亏">
              浮盈亏: {{ isPrivacyMode ? '****' : (totalUnrealizedPnl >= 0 ? '+' : '-') + '$' + formatCurrency(totalUnrealizedPnl) }}
            </span>
          </template>
          <template v-else>
            <span title="期权收益">期权: {{ isPrivacyMode ? '****' : (totalOptPremium >= 0 ? '+' : '-') + '$' + formatCurrency(totalOptPremium) }}</span>
            <span title="股息红利">股息: {{ isPrivacyMode ? '****' : '+$' + formatCurrency(totalDivs) }}</span>
          </template>
        </div>
      </div>
    </div>

    <!-- 历史累计收益与回撤曲线 + 仓位分配（桌面端 8:4 并排） -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      <div class="lg:col-span-8 bg-white dark:bg-[#1C1C1E] rounded-[16px] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none border border-black/[0.05] dark:border-white/[0.08] p-2.5 sm:px-4 sm:py-3 flex flex-col min-w-0">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-1.5 min-w-0">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full shrink-0" :style="{ backgroundColor: myAccountColor }"></span>
            <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">收益率曲线</h3>
          </div>
          <div class="flex items-center gap-0.5 p-[2px] rounded-[9px] bg-[#767680]/[0.12] dark:bg-[#767680]/[0.28] w-full sm:w-auto">
            <button
              v-for="opt in EQUITY_RANGE_OPTIONS"
              :key="opt.key"
              type="button"
              @click="equityCurveRange = opt.key"
              :class="[
                'flex-1 sm:flex-initial text-center px-2 py-0.5 rounded-[7px] text-[11px] transition-all duration-200 whitespace-nowrap min-w-0 cursor-pointer active:scale-[0.97]',
                equityCurveRange === opt.key
                  ? 'bg-white dark:bg-[#636366] text-black dark:text-white font-semibold shadow-[0_2px_5px_rgba(0,0,0,0.10),0_0.5px_1px_rgba(0,0,0,0.06)] dark:shadow-[0_2px_4px_rgba(0,0,0,0.4)]'
                  : 'text-[#3C3C43]/65 dark:text-[#EBEBF5]/60 font-normal hover:text-black dark:hover:text-white'
              ]"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <!-- 图注与收益/回撤并列对比（手机端三行通栏，桌面端并排一行三列） -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5 mb-1.5">
          <button
            type="button"
            @click="showMyAccount = !showMyAccount"
            :title="showMyAccount ? '点击隐藏我的账户曲线' : '点击显示我的账户曲线'"
            :class="[
              'px-2.5 py-1 rounded-lg border flex sm:flex-col items-center sm:items-stretch justify-between gap-2 sm:gap-0.5 min-w-0 cursor-pointer transition-all text-left',
              showMyAccount ? '' : 'bg-slate-50/70 dark:bg-slate-900/30 border-slate-200/60 dark:border-slate-800 opacity-50 hover:opacity-80'
            ]"
            :style="showMyAccount ? {
              backgroundColor: hexToRgba(myAccountColor, theme === 'dark' ? 0.1 : 0.05),
              borderColor: hexToRgba(myAccountColor, theme === 'dark' ? 0.32 : 0.25)
            } : undefined"
          >
            <div class="flex items-center gap-1.5 text-[11px] font-bold tracking-tight text-slate-800 dark:text-slate-100 shrink-0">
              <span
                class="w-1.5 h-1.5 rounded-full shrink-0"
                :class="showMyAccount ? '' : 'bg-slate-400'"
                :style="showMyAccount ? { backgroundColor: myAccountColor } : undefined"
              ></span>
              <span>我的账户</span>
            </div>
            <div class="flex items-center justify-end sm:justify-between gap-2 text-[11px] font-mono tabular-nums">
              <span class="inline-flex items-center gap-1 whitespace-nowrap">
                <span
                  class="w-2 h-0.5 rounded-full shrink-0"
                  :class="showMyAccount ? '' : 'bg-slate-400'"
                  :style="showMyAccount ? { backgroundColor: myAccountColor } : undefined"
                ></span>
                <span class="text-slate-500 dark:text-slate-400 font-sans">收益</span>
                <span class="font-bold" :style="{ color: myAccountColor }">
                  {{ equityCurveStats.hasBase ? `${equityCurveStats.finalPct >= 0 ? '+' : ''}${equityCurveStats.finalPct.toFixed(2)}%` : '-' }}
                </span>
              </span>
              <span class="inline-flex items-center gap-1 whitespace-nowrap">
                <span
                  class="w-2 border-t-[1.5px] border-dashed shrink-0"
                  :class="showMyAccount ? '' : 'border-slate-400'"
                  :style="showMyAccount ? { borderColor: myAccountColor } : undefined"
                ></span>
                <span class="text-slate-500 dark:text-slate-400 font-sans">回撤</span>
                <span class="font-bold" :style="{ color: myAccountColor }">
                  {{ equityCurveStats.hasBase ? `${equityCurveStats.maxDrawdownPct.toFixed(2)}%` : '-' }}
                </span>
              </span>
            </div>
          </button>

          <button
            type="button"
            @click="showSp500 = !showSp500"
            :title="showSp500 ? '点击隐藏标普500对比曲线' : '点击显示标普500对比曲线'"
            :class="[
              'px-2.5 py-1 rounded-lg border flex sm:flex-col items-center sm:items-stretch justify-between gap-2 sm:gap-0.5 min-w-0 cursor-pointer transition-all text-left',
              showSp500
                ? 'bg-[#007AFF]/[0.07] dark:bg-[#007AFF]/[0.14] border-[#007AFF]/30 dark:border-[#3898FF]/40 hover:border-[#007AFF]/50'
                : 'bg-slate-50/70 dark:bg-slate-900/30 border-slate-200/60 dark:border-slate-800 opacity-50 hover:opacity-80'
            ]"
          >
            <div class="flex items-center gap-1.5 text-[11px] font-bold tracking-tight text-[#0066D6] dark:text-[#4DA3FF] shrink-0">
              <span :class="['w-1.5 h-1.5 rounded-full shrink-0', showSp500 ? 'bg-[#007AFF]' : 'bg-slate-400']"></span>
              <span>标普500</span>
            </div>
            <div class="flex items-center justify-end sm:justify-between gap-2 text-[11px] font-mono tabular-nums">
              <span class="inline-flex items-center gap-1 whitespace-nowrap">
                <span :class="['w-2 h-0.5 rounded-full shrink-0', showSp500 ? 'bg-[#007AFF]' : 'bg-slate-400']"></span>
                <span class="text-slate-500 dark:text-slate-400 font-sans">收益</span>
                <span class="font-bold text-[#0066D6] dark:text-[#4DA3FF]">
                  {{ equityCurveStats.sp500FinalPct !== null ? `${equityCurveStats.sp500FinalPct >= 0 ? '+' : ''}${equityCurveStats.sp500FinalPct.toFixed(2)}%` : '-' }}
                </span>
              </span>
              <span class="inline-flex items-center gap-1 whitespace-nowrap">
                <span :class="['w-2 border-t-[1.5px] border-dashed shrink-0', showSp500 ? 'border-[#007AFF]' : 'border-slate-400']"></span>
                <span class="text-slate-500 dark:text-slate-400 font-sans">回撤</span>
                <span class="font-bold text-[#007AFF] dark:text-[#66B2FF]">
                  {{ equityCurveStats.sp500FinalPct !== null ? `${equityCurveStats.sp500MaxDrawdownPct.toFixed(2)}%` : '-' }}
                </span>
              </span>
            </div>
          </button>

          <button
            type="button"
            @click="showNdx = !showNdx"
            :title="showNdx ? '点击隐藏纳指100对比曲线' : '点击显示纳指100对比曲线'"
            :class="[
              'px-2.5 py-1 rounded-lg border flex sm:flex-col items-center sm:items-stretch justify-between gap-2 sm:gap-0.5 min-w-0 cursor-pointer transition-all text-left',
              showNdx
                ? 'bg-[#FFB800]/[0.10] dark:bg-[#FFD000]/[0.12] border-[#FFB800]/45 dark:border-[#FFD000]/35 hover:border-[#FFB800]/70'
                : 'bg-slate-50/70 dark:bg-slate-900/30 border-slate-200/60 dark:border-slate-800 opacity-50 hover:opacity-80'
            ]"
          >
            <div class="flex items-center gap-1.5 text-[11px] font-bold tracking-tight text-[#C78800] dark:text-[#FFD43B] shrink-0">
              <span :class="['w-1.5 h-1.5 rounded-full shrink-0', showNdx ? 'bg-[#FFB800] dark:bg-[#FFD000]' : 'bg-slate-400']"></span>
              <span>纳指100</span>
            </div>
            <div class="flex items-center justify-end sm:justify-between gap-2 text-[11px] font-mono tabular-nums">
              <span class="inline-flex items-center gap-1 whitespace-nowrap">
                <span :class="['w-2 h-0.5 rounded-full shrink-0', showNdx ? 'bg-[#FFB800] dark:bg-[#FFD000]' : 'bg-slate-400']"></span>
                <span class="text-slate-500 dark:text-slate-400 font-sans">收益</span>
                <span class="font-bold text-[#C78800] dark:text-[#FFD43B]">
                  {{ equityCurveStats.ndxFinalPct !== null ? `${equityCurveStats.ndxFinalPct >= 0 ? '+' : ''}${equityCurveStats.ndxFinalPct.toFixed(2)}%` : '-' }}
                </span>
              </span>
              <span class="inline-flex items-center gap-1 whitespace-nowrap">
                <span :class="['w-2 border-t-[1.5px] border-dashed shrink-0', showNdx ? 'border-[#FFB800] dark:border-[#FFD000]' : 'border-slate-400']"></span>
                <span class="text-slate-500 dark:text-slate-400 font-sans">回撤</span>
                <span class="font-bold text-[#D99B00] dark:text-[#FFE066]">
                  {{ equityCurveStats.ndxFinalPct !== null ? `${equityCurveStats.ndxMaxDrawdownPct.toFixed(2)}%` : '-' }}
                </span>
              </span>
            </div>
          </button>
        </div>

        <div v-if="!equityCurveStats.dates.length" class="h-48 sm:h-60 flex items-center justify-center text-xs text-slate-400">
          暂无交易流水，无法生成历史收益曲线
        </div>
        <div v-else-if="isEquityCurveLoading" class="h-48 sm:h-60 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
          <div class="w-5 h-5 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
          <span>收益率曲线数据加载中...</span>
        </div>
        <template v-else>
          <div ref="equityChartEl" class="w-full h-48 sm:h-60"></div>
        </template>
      </div>

      <!-- 仓位分配饼图 -->
      <div class="lg:col-span-4 bg-white dark:bg-[#1C1C1E] rounded-[16px] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none border border-black/[0.05] dark:border-white/[0.08] p-2.5 sm:px-4 sm:py-3 flex flex-col min-w-0">
        <div class="flex items-center justify-between gap-2 mb-1">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-purple-500"></span>
            <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100">仓位分配</h3>
          </div>
          <div class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 text-xs font-mono flex items-center gap-1.5">
            <span class="text-slate-500 dark:text-slate-400 font-sans">总仓位:</span>
            <span class="font-bold text-slate-800 dark:text-slate-100">
              {{ accountEquity > 0 ? (((hasLiveOpenQuotes ? totalOpenMarketValue : totalOpenCost) / accountEquity) * 100).toFixed(1) + '%' : '-' }}
            </span>
          </div>
        </div>

        <div v-if="!allocationSlices.length" class="h-48 sm:h-60 flex items-center justify-center text-xs text-slate-400">
          当前暂无在仓持仓或可用权益
        </div>
        <div v-else ref="allocationChartEl" class="w-full h-52 sm:h-64"></div>
      </div>
    </div>

    <!-- 账户风险调整绩效（夏普 / 索提诺 / 卡玛 / 历史最大回撤） -->
    <div
      v-if="quantFactorsEnabled && portfolioRiskMetrics.maxDrawdownPct != null"
      class="bg-white dark:bg-[#1C1C1E] p-3 sm:p-5 rounded-[16px] border border-black/[0.05] dark:border-white/[0.08] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none space-y-2.5"
    >
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-amber-500"></span>
          <span>账户风险调整绩效</span>
        </h3>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-xs font-mono-num">
        <div class="p-2.5 rounded-[12px] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/60 border border-black/[0.04] dark:border-white/[0.06]">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-400 font-sans">夏普比率 (Sharpe)</span>
            <span
              v-if="portfolioRiskMetrics.sharpe != null"
              class="text-[9px] px-1.5 py-0.2 rounded font-sans font-medium"
              :class="portfolioRiskMetrics.sharpe >= 2 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : portfolioRiskMetrics.sharpe >= 1 ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400' : portfolioRiskMetrics.sharpe >= 0 ? 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'"
            >
              {{ portfolioRiskMetrics.sharpe >= 2 ? '卓越' : portfolioRiskMetrics.sharpe >= 1 ? '良好' : portfolioRiskMetrics.sharpe >= 0 ? '一般' : '偏弱' }}
            </span>
          </div>
          <div class="text-sm sm:text-base font-extrabold mt-0.5" :class="(portfolioRiskMetrics.sharpe ?? 0) >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'">
            {{ portfolioRiskMetrics.sharpe != null ? portfolioRiskMetrics.sharpe.toFixed(2) : '-' }}
          </div>
        </div>
        <div class="p-2.5 rounded-[12px] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/60 border border-black/[0.04] dark:border-white/[0.06]">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-400 font-sans">索提诺比率 (Sortino)</span>
            <span
              v-if="portfolioRiskMetrics.sortino != null"
              class="text-[9px] px-1.5 py-0.2 rounded font-sans font-medium"
              :class="portfolioRiskMetrics.sortino >= 2.5 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : portfolioRiskMetrics.sortino >= 1.5 ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400' : portfolioRiskMetrics.sortino >= 0 ? 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'"
            >
              {{ portfolioRiskMetrics.sortino >= 2.5 ? '卓越' : portfolioRiskMetrics.sortino >= 1.5 ? '良好' : portfolioRiskMetrics.sortino >= 0 ? '一般' : '偏弱' }}
            </span>
          </div>
          <div class="text-sm sm:text-base font-extrabold mt-0.5" :class="(portfolioRiskMetrics.sortino ?? 0) >= 1.5 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'">
            {{ portfolioRiskMetrics.sortino != null ? portfolioRiskMetrics.sortino.toFixed(2) : '-' }}
          </div>
        </div>
        <div class="p-2.5 rounded-[12px] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/60 border border-black/[0.04] dark:border-white/[0.06]">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10px] text-slate-400 font-sans">卡玛比率 (Calmar)</span>
            <span
              v-if="portfolioRiskMetrics.calmar != null"
              class="text-[9px] px-1.5 py-0.2 rounded font-sans font-medium"
              :class="portfolioRiskMetrics.calmar >= 2 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : portfolioRiskMetrics.calmar >= 1 ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400' : portfolioRiskMetrics.calmar >= 0 ? 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'"
            >
              {{ portfolioRiskMetrics.calmar >= 2 ? '优秀' : portfolioRiskMetrics.calmar >= 1 ? '稳健' : portfolioRiskMetrics.calmar >= 0 ? '一般' : '偏弱' }}
            </span>
          </div>
          <div class="text-sm sm:text-base font-extrabold mt-0.5 text-slate-800 dark:text-slate-100">
            {{ portfolioRiskMetrics.calmar != null ? portfolioRiskMetrics.calmar.toFixed(2) : '-' }}
          </div>
        </div>
        <div class="p-2.5 rounded-[12px] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/60 border border-black/[0.04] dark:border-white/[0.06]">
          <div class="text-[10px] text-slate-400 font-sans">{{ pnlDisplayMode === 'mtm' ? '最大回撤' : '已实现最大回撤' }}</div>
          <div class="text-sm sm:text-base font-extrabold mt-0.5 text-rose-600 dark:text-rose-400">
            -{{ portfolioRiskMetrics.maxDrawdownPct.toFixed(2) }}%
            <span v-if="!isPrivacyMode && portfolioRiskMetrics.maxDrawdownAmt != null" class="text-[10px] font-normal text-slate-400 ml-1">
              (-${{ Math.round(portfolioRiskMetrics.maxDrawdownAmt).toLocaleString('en-US') }})
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 复盘弹窗 -->
    <div
      v-if="activeRecapModal"
      data-export-ignore="true"
      class="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/40 backdrop-blur-[2px] animate-fadeIn"
      @click.self="activeRecapModal = null"
    >
      <div class="bg-white dark:bg-[#1C1C1E] rounded-[20px] shadow-[0_12px_40px_rgba(0,0,0,0.22)] border border-black/[0.06] dark:border-white/[0.08] max-w-2xl w-full max-h-[92dvh] sm:max-h-[88dvh] flex flex-col overflow-hidden animate-scaleUp">
        <!-- 弹窗 Header -->
        <div class="px-4 sm:px-5 py-3.5 border-b border-[#C6C6C8]/45 dark:border-[#38383A] flex items-center justify-between gap-2 bg-[#F2F2F7]/60 dark:bg-[#1C1C1E]">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
            <h3 class="text-sm font-bold text-slate-800 dark:text-slate-100 font-mono tracking-tight truncate">
              {{ activeRecapModal.title }}
            </h3>
          </div>
          <button
            @click="activeRecapModal = null"
            class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer text-xs"
          >
            ✕
          </button>
        </div>

        <!-- 弹窗 Body (核心财务指标 + 各标的盈亏清单) -->
        <div class="p-3.5 sm:p-5 overflow-y-auto space-y-4 custom-scrollbar">
          <!-- 核心财务指标卡片 -->
          <div class="space-y-2.5">
            <!-- 1. 已实现净收益 (顶部摘要横幅) -->
            <div class="p-3.5 sm:p-4 rounded-xl bg-slate-50/90 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[11px] font-medium text-slate-500 dark:text-slate-400">已实现净收益</div>
                <div
                  class="text-xl sm:text-2xl font-extrabold font-mono-num mt-0.5 tracking-tight break-all"
                  :class="activeRecapModal.totalPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                >
                  {{ isPrivacyMode ? '****' : (activeRecapModal.totalPnl >= 0 ? '+' : '') + '$' + activeRecapModal.totalPnl.toFixed(2) }}
                </div>
              </div>
              <div class="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono shrink-0">
                <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 whitespace-nowrap">
                  成交 <strong class="text-slate-800 dark:text-slate-100 font-bold">{{ activeRecapModal.totalCount }}</strong> 笔
                </span>
                <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 whitespace-nowrap">
                  标的 <strong class="text-slate-800 dark:text-slate-100 font-bold">{{ activeRecapModal.symbolPnLs.length }}</strong> 支
                </span>
              </div>
            </div>

            <!-- 2~6 子项盈亏与费用 -->
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <!-- 2. 股票收益 -->
              <div class="p-2.5 sm:p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-2xs flex flex-col justify-between">
                <div class="text-[11px] text-slate-400">股票收益</div>
                <div
                  class="text-sm sm:text-[15px] font-bold font-mono-num mt-1"
                  :class="activeRecapModal.stockPnl > 0 ? 'text-emerald-600 dark:text-emerald-400' : (activeRecapModal.stockPnl < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400')"
                >
                  {{ isPrivacyMode ? '****' : (activeRecapModal.stockPnl > 0 ? '+' : '') + '$' + activeRecapModal.stockPnl.toFixed(2) }}
                </div>
              </div>

              <!-- 3. 期权收益 -->
              <div class="p-2.5 sm:p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-2xs flex flex-col justify-between">
                <div class="text-[11px] text-slate-400">期权收益</div>
                <div
                  class="text-sm sm:text-[15px] font-bold font-mono-num mt-1"
                  :class="activeRecapModal.optPnl > 0 ? 'text-emerald-600 dark:text-emerald-400' : (activeRecapModal.optPnl < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400')"
                >
                  {{ isPrivacyMode ? '****' : (activeRecapModal.optPnl > 0 ? '+' : '') + '$' + activeRecapModal.optPnl.toFixed(2) }}
                </div>
              </div>

              <!-- 4. 股息收益 -->
              <div class="p-2.5 sm:p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-2xs flex flex-col justify-between">
                <div class="text-[11px] text-slate-400">股息收益</div>
                <div
                  class="text-sm sm:text-[15px] font-bold font-mono-num mt-1"
                  :class="activeRecapModal.divPnl > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'"
                >
                  {{ isPrivacyMode ? '****' : (activeRecapModal.divPnl > 0 ? '+' : '') + '$' + activeRecapModal.divPnl.toFixed(2) }}
                </div>
              </div>

              <!-- 5. 手续费 -->
              <div class="p-2.5 sm:p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-2xs flex flex-col justify-between">
                <div class="text-[11px] text-slate-400">手续费</div>
                <div class="text-sm sm:text-[15px] font-bold font-mono-num mt-1 text-slate-700 dark:text-slate-200">
                  -${{ Math.abs(activeRecapModal.commission).toFixed(2) }}
                </div>
              </div>

              <!-- 6. 预扣税费 -->
              <div class="p-2.5 sm:p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-2xs flex flex-col justify-between col-span-2 sm:col-span-1">
                <div class="text-[11px] text-slate-400">预扣税费</div>
                <div class="text-sm sm:text-[15px] font-bold font-mono-num mt-1 text-slate-700 dark:text-slate-200">
                  {{ isPrivacyMode ? '****' : (activeRecapModal.taxPnl !== 0 ? (activeRecapModal.taxPnl < 0 ? '-$' : '+$') + Math.abs(activeRecapModal.taxPnl).toFixed(2) : '$0.00') }}
                </div>
              </div>
            </div>
          </div>

          <!-- 标的盈亏明细面板 -->
          <div class="border border-slate-200/80 dark:border-slate-700/80 rounded-xl overflow-hidden bg-white dark:bg-slate-800/80 shadow-2xs">
            <div class="px-3.5 py-2.5 bg-slate-50/70 dark:bg-slate-900/40 text-xs font-semibold text-slate-700 dark:text-slate-300 border-b border-slate-200/80 dark:border-slate-700/80 flex justify-between items-center">
              <span>标的盈亏</span>
            </div>
            <div class="max-h-80 overflow-y-auto custom-scrollbar">
              <table class="w-full text-xs text-left border-collapse">
                <thead class="bg-slate-50 dark:bg-slate-900 text-slate-400 text-[10px] font-semibold sticky top-0">
                  <tr>
                    <th class="py-2.5 px-3.5">证券标的</th>
                    <th class="py-2.5 px-2 text-center">交易频次</th>
                    <th class="py-2.5 px-3.5 text-right">已实现盈亏</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60 font-mono-num">
                  <template v-for="item in activeRecapModal.symbolPnLs" :key="item.sym">
                    <!-- 主标的概览行 -->
                    <tr
                      @click="toggleExpandSymbol(item.sym)"
                      class="hover:bg-slate-50/80 dark:hover:bg-slate-700/40 transition-colors cursor-pointer select-none"
                      :class="{ 'bg-slate-50/60 dark:bg-slate-700/30': expandedRecapSym === item.sym }"
                      :style="!isPrivacyMode && Math.abs(item.realizedPnl) > 1e-4 ? {
                        backgroundImage: `linear-gradient(to left, ${item.realizedPnl > 0 ? (theme === 'dark' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.08)') : (theme === 'dark' ? 'rgba(244, 63, 94, 0.14)' : 'rgba(244, 63, 94, 0.08)')} ${Math.min(100, Math.round((Math.abs(item.realizedPnl) / recapMaxAbsPnl) * 100))}%, transparent ${Math.min(100, Math.round((Math.abs(item.realizedPnl) / recapMaxAbsPnl) * 100))}%)`
                      } : undefined"
                    >
                      <!-- 标的代码与展开指示器 -->
                      <td class="py-2.5 px-3.5 font-semibold text-slate-900 dark:text-slate-100">
                        <div class="inline-flex items-center gap-1.5 font-mono font-bold text-xs">
                          <span
                            class="transition-transform duration-150 text-[9px] text-slate-400 inline-block"
                            :class="{ 'rotate-90 text-blue-500': expandedRecapSym === item.sym }"
                          >▶</span>
                          <span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-600">
                            {{ item.sym }}
                          </span>
                        </div>
                      </td>

                      <!-- 交易笔数 -->
                      <td class="py-2.5 px-2 text-center">
                        <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700/60 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                          {{ item.count }} 笔
                        </span>
                      </td>

                      <!-- 已实现盈亏 -->
                      <td
                        class="py-2.5 px-3.5 text-right font-extrabold text-xs sm:text-[13px]"
                        :class="item.realizedPnl > 0 ? 'text-emerald-600 dark:text-emerald-400' : (item.realizedPnl < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400')"
                      >
                        <template v-if="isPrivacyMode">
                          ****
                        </template>
                        <template v-else-if="Math.abs(item.realizedPnl) > 1e-4">
                          {{ item.realizedPnl > 0 ? '+' : '' }}${{ item.realizedPnl.toFixed(2) }}
                        </template>
                        <template v-else>
                          <span class="text-slate-400 font-normal">$0.00</span>
                        </template>
                      </td>
                    </tr>

                    <!-- 展开的成交记录明细列表 -->
                    <tr v-if="expandedRecapSym === item.sym">
                      <td colspan="3" class="p-0 bg-slate-50/70 dark:bg-slate-900/50">
                        <div class="p-3 border-y border-slate-200/80 dark:border-slate-700/80 space-y-2">
                          <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-0.5">
                            <span class="font-medium text-slate-700 dark:text-slate-300">成交记录 ({{ item.trades.length }})</span>
                            <button
                              @click.stop="openDetailModal(item.sym)"
                              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 border border-slate-200/80 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700/60 shadow-2xs transition-all duration-150 cursor-pointer text-[10.5px] font-medium group"
                            >
                              <span>持仓明细</span>
                              <svg class="w-2.5 h-2.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 opacity-60 group-hover:opacity-100" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M7 17L17 7" />
                                <polyline points="7 7 17 7 17 17" />
                              </svg>
                            </button>
                          </div>

                          <!-- 手机端紧凑卡片列表：一屏完整展示，无需左右滑动 -->
                          <div class="sm:hidden rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xs divide-y divide-slate-100 dark:divide-slate-700/40">
                            <div
                              v-for="(t, idx) in (showAllRecapTrades ? item.trades : item.trades.slice(0, 50))"
                              :key="'m-' + idx"
                              class="px-2.5 py-2 space-y-1 text-[11px] font-mono-num"
                            >
                              <div class="flex items-center justify-between gap-2 min-w-0">
                                <div class="flex items-center gap-1.5 min-w-0">
                                  <span
                                    class="px-1.5 py-0.2 rounded text-[10px] font-medium shrink-0 font-sans"
                                    :class="{
                                      'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400': String(t['交易类型']).includes('买') || String(t['交易类型']).includes('Buy'),
                                      'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400': String(t['交易类型']).includes('卖') || String(t['交易类型']).includes('Sell'),
                                      'bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400': String(t['交易类型']).includes('股息') || String(t['交易类型']).includes('Dividend')
                                    }"
                                  >
                                    {{ t['交易类型'] }}
                                  </span>
                                  <span class="font-mono font-semibold text-slate-800 dark:text-slate-100 truncate">
                                    {{ t['代码'] }}
                                  </span>
                                </div>
                                <span
                                  class="font-bold shrink-0"
                                  :class="(t._realizedPnl || 0) > 0 ? 'text-emerald-600 dark:text-emerald-400' : ((t._realizedPnl || 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400')"
                                >
                                  <template v-if="isPrivacyMode">****</template>
                                  <template v-else-if="Math.abs(t._realizedPnl || 0) > 1e-4">
                                    {{ (t._realizedPnl || 0) > 0 ? '+$' : '-$' }}{{ Math.abs(Number(t._realizedPnl)).toFixed(2) }}
                                  </template>
                                  <template v-else>$0.00</template>
                                </span>
                              </div>
                              <div class="flex items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
                                <span class="truncate">
                                  {{ t['日期'] }}
                                  ·
                                  <span :class="(t['数量'] || 0) > 0 ? 'text-emerald-600 dark:text-emerald-400' : ((t['数量'] || 0) < 0 ? 'text-rose-600 dark:text-rose-400' : '')">
                                    {{ t['数量'] != null ? t['数量'] : '-' }}
                                  </span>
                                  @ {{ t['价格'] != null ? '$' + Number(t['价格']).toFixed(2) : '-' }}
                                </span>
                                <span class="shrink-0">
                                  净额:
                                  <strong class="text-slate-700 dark:text-slate-200 font-semibold">
                                    {{ isPrivacyMode ? '****' : (t['净额'] != null ? (t['净额'] >= 0 ? '+$' : '-$') + Math.abs(Number(t['净额'])).toFixed(2) : '-') }}
                                  </strong>
                                </span>
                              </div>
                            </div>
                          </div>

                          <!-- 桌面端完整 7 列表格 -->
                          <div class="hidden sm:block overflow-x-auto rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xs">
                            <table class="w-full text-[11px] text-left">
                              <thead class="bg-slate-50 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-100 dark:border-slate-700">
                                <tr>
                                  <th class="py-1.5 px-2.5">成交时间</th>
                                  <th class="py-1.5 px-2">类型</th>
                                  <th class="py-1.5 px-2">合约/代码</th>
                                  <th class="py-1.5 px-2 text-right">数量</th>
                                  <th class="py-1.5 px-2 text-right">成交价</th>
                                  <th class="py-1.5 px-2 text-right">净额</th>
                                  <th class="py-1.5 px-2.5 text-right">已实现盈亏</th>
                                </tr>
                              </thead>
                              <tbody class="divide-y divide-slate-100 dark:divide-slate-700/40 font-mono-num">
                                <tr
                                  v-for="(t, idx) in (showAllRecapTrades ? item.trades : item.trades.slice(0, 50))"
                                  :key="idx"
                                  class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors"
                                >
                                  <td class="py-1.5 px-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                    {{ t['日期'] }}
                                  </td>
                                  <td class="py-1.5 px-2 whitespace-nowrap">
                                    <span
                                      class="px-1.5 py-0.2 rounded text-[10px] font-medium"
                                      :class="{
                                        'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400': String(t['交易类型']).includes('买') || String(t['交易类型']).includes('Buy'),
                                        'bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400': String(t['交易类型']).includes('卖') || String(t['交易类型']).includes('Sell'),
                                        'bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400': String(t['交易类型']).includes('股息') || String(t['交易类型']).includes('Dividend')
                                      }"
                                    >
                                      {{ t['交易类型'] }}
                                    </span>
                                  </td>
                                  <td class="py-1.5 px-2 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                    {{ t['代码'] }}
                                  </td>
                                  <td class="py-1.5 px-2 text-right font-mono" :class="(t['数量'] || 0) > 0 ? 'text-emerald-600 dark:text-emerald-400' : ((t['数量'] || 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500')">
                                    {{ t['数量'] != null ? t['数量'] : '-' }}
                                  </td>
                                  <td class="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300">
                                    {{ t['价格'] != null ? '$' + Number(t['价格']).toFixed(2) : '-' }}
                                  </td>
                                  <td class="py-1.5 px-2 text-right font-mono text-slate-600 dark:text-slate-300">
                                    {{ isPrivacyMode ? '****' : (t['净额'] != null ? (t['净额'] >= 0 ? '+$' : '-$') + Math.abs(Number(t['净额'])).toFixed(2) : '-') }}
                                  </td>
                                  <td class="py-1.5 px-2.5 text-right font-mono font-bold" :class="(t._realizedPnl || 0) > 0 ? 'text-emerald-600 dark:text-emerald-400' : ((t._realizedPnl || 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400')">
                                    <template v-if="isPrivacyMode">
                                      ****
                                    </template>
                                    <template v-else-if="Math.abs(t._realizedPnl || 0) > 1e-4">
                                      {{ (t._realizedPnl || 0) > 0 ? '+$' : '-$' }}{{ Math.abs(Number(t._realizedPnl)).toFixed(2) }}
                                    </template>
                                    <template v-else>
                                      <span class="text-slate-400 font-normal">$0.00</span>
                                    </template>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                          <div v-if="!showAllRecapTrades && item.trades.length > 50" class="text-center pt-1">
                            <button
                              type="button"
                              @click.stop="showAllRecapTrades = true"
                              class="px-3 py-1 rounded-md text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer transition"
                            >
                              显示全部 {{ item.trades.length }} 笔成交记录（当前仅展示前 50 笔）
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </template>
                  <tr v-if="!activeRecapModal.symbolPnLs.length">
                    <td colspan="3" class="py-8 text-center text-slate-400 font-normal">
                      该周期无交易记录
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { useLedger } from '../../composables/useLedger';
import { useQuotes, useThrottledActiveQuotes, type OptionQuoteRequest, type HistoryCandle } from '../../composables/useQuotes';
import { useECharts } from '../../composables/useECharts';
import { useSettings } from '../../composables/useSettings';
import { useBackHandler } from '../../composables/useBackHandler';
import type { EChartsOption } from 'echarts';
import { getUnderlyingSymbol, isCashEquivalentSymbol, isNonSecuritiesItem, isOptionSymbol } from '../../utils/parser';
import { isTauriEnv } from '../../utils/api';
import { escapeHtml } from '../../utils/sanitize';
import { calcPortfolioRiskMetrics } from '../../utils/factors';
import { computeDailyMtMUnrealizedMap } from '../../utils/equityMtM';
import {
  calculateCalendarHeatmapData,
  calculateMonthlyMatrix,
  countUsTradingDays,
  calculateXirr
} from '../../utils/calculator';
import type { Trade } from '../../types/ledger';

const {
  activeTab,
  activeFilteredTrades,
  openPositions,
  closedPositions,
  accountCapital,
  summary,
  filterState,
  openDetailModal,
  theme
} = useLedger();

const { chartScaleMode, pnlDisplayMode, upColor, downColor, quantFactorsEnabled, getTrendColors, hexToRgba, calcDisplayChangePct } = useSettings();

// 核心资产与本金回报率指标
const totalNetCapital = computed(() => accountCapital.value.netCapital);
const totalDeposits = computed(() => accountCapital.value.deposits);
const totalWithdrawals = computed(() => accountCapital.value.withdrawals);

const totalOptPremium = computed(() => summary.value.totalOptPremium);
const totalDivs = computed(() => summary.value.totalDivs);
const realizedNetProfit = computed(() => summary.value.netProfit);

const { quotesMap, optionQuotesMap, apiReady, isBackendAvailable, refreshQuotes, refreshOptionQuotes, fetchMultiHistory } = useQuotes();
const isDashboardActive = computed(() => activeTab.value === 'analytics-behavior');
const { visibleQuotesMap, visibleOptionQuotesMap } = useThrottledActiveQuotes(isDashboardActive, 800);

function getOptionMarkPrice(symbol: string): number | null {
  const q = visibleOptionQuotesMap.value[symbol];
  if (!q) return null;
  if (q.bid != null && q.ask != null && q.bid > 0 && q.ask > 0) {
    return (q.bid + q.ask) / 2;
  }
  return q.price ?? null;
}

watch(
  openPositions,
  (list) => {
    if (!isBackendAvailable() || !list.length) return;
    const syms = list.filter(p => p.qty !== 0).map(p => p.sym.toUpperCase());
    const missingStocks = syms.filter(s => !(s in quotesMap.value));
    if (missingStocks.length > 0) {
      refreshQuotes(missingStocks).catch(() => {});
    }

    const optReqs: OptionQuoteRequest[] = [];
    for (const p of list) {
      for (const opt of p.openOptions || []) {
        if (opt.expiryDate && opt.strike != null && (opt.type === 'CALL' || opt.type === 'PUT')) {
          if (!(opt.symbol in optionQuotesMap.value)) {
            optReqs.push({
              symbol: opt.symbol,
              underlying: p.sym,
              expiryDate: opt.expiryDate,
              strike: opt.strike,
              side: opt.type
            });
          }
        }
      }
    }
    if (optReqs.length > 0) {
      refreshOptionQuotes(optReqs).catch(() => {});
    }
  },
  { immediate: true }
);

// 排除 SGOV/BOXX 等现金等价物 ETF，仅用于仓位与在仓市值/本金统计
const nonCashOpenPositions = computed(() =>
  openPositions.value.filter(p => !isCashEquivalentSymbol(p.sym))
);

const hasLiveOpenQuotes = computed(() => {
  const quotes = visibleQuotesMap.value;
  const optQuotes = visibleOptionQuotesMap.value;
  return nonCashOpenPositions.value.some(p => {
    if (p.qty !== 0 && p.sym.toUpperCase() in quotes) return true;
    return (p.openOptions || []).some(opt => opt.symbol in optQuotes);
  });
});

function calcPositionsUnrealizedPnl(rows: typeof openPositions.value): number {
  const quotes = visibleQuotesMap.value;
  let total = 0;
  for (const p of rows) {
    if (p.qty !== 0 && p.avg != null) {
      const q = quotes[p.sym.toUpperCase()];
      if (q) total += (q.price - p.avg) * p.qty;
    }
    for (const opt of p.openOptions || []) {
      const mark = getOptionMarkPrice(opt.symbol);
      if (mark !== null && opt.netPremium !== undefined) {
        total += opt.netPremium + mark * opt.qty * 100;
      }
    }
  }
  return total;
}

const totalUnrealizedPnl = computed(() => calcPositionsUnrealizedPnl(openPositions.value));

const totalNetProfit = computed(() => realizedNetProfit.value + totalUnrealizedPnl.value);

function calcPositionMarketValue(
  p: (typeof openPositions.value)[number],
  quotes: Record<string, { price: number }>
): { stockVal: number; optionVal: number; total: number } {
  let stockVal = 0;
  if (p.qty !== 0) {
    const q = quotes[p.sym.toUpperCase()];
    const fallbackMv = (p.cost || 0) * (p.qty >= 0 ? 1 : -1);
    stockVal = q ? q.price * p.qty : fallbackMv;
  }
  let optionVal = 0;
  for (const opt of p.openOptions || []) {
    const mark = getOptionMarkPrice(opt.symbol);
    if (mark !== null) {
      optionVal += mark * opt.qty * 100;
    } else if (opt.netPremium !== undefined) {
      // 期权实时报价不可用时，按建仓净权利金兜底（买方为正市值，卖方为负负债）
      optionVal -= opt.netPremium;
    }
  }
  return { stockVal, optionVal, total: stockVal + optionVal };
}

const totalOpenMarketValue = computed(() => {
  const quotes = visibleQuotesMap.value;
  let total = 0;
  for (const p of nonCashOpenPositions.value) {
    total += calcPositionMarketValue(p, quotes).total;
  }
  return total;
});

const accountEquity = computed(() => {
  return totalNetCapital.value > 0 ? totalNetCapital.value + totalNetProfit.value : 0;
});

const portfolioRoi = computed(() => {
  if (totalNetCapital.value > 0) {
    const simpleRoi = (totalNetProfit.value / totalNetCapital.value) * 100;
    return calcDisplayChangePct(simpleRoi);
  }
  return null;
});

// 资金加权内部年化收益率 (XIRR) —— 仅在仪表盘激活时求解，避免后台 Tab 随报价跳动重跑牛顿迭代
const portfolioXirr = computed<number | null>(() => {
  if (!isDashboardActive.value) return null;
  const cap = accountCapital.value;
  if (!cap.cashFlows || cap.cashFlows.length === 0 || cap.netCapital <= 0) return null;
  const netProfit = totalNetProfit.value;
  const endingValue = cap.netCapital + netProfit;
  if (endingValue <= 0) return null;

  // 构造完整现金流 (在账单最新日期注入当前投资组合期末价值)
  const cfs = [...cap.cashFlows, { date: cap.maxDate || new Date().toISOString().slice(0, 10), amount: endingValue }];
  const res = calculateXirr(cfs);
  return res !== null ? Number((res * 100).toFixed(2)) : null;
});

const portfolioHoldingDays = computed<number>(() => accountCapital.value.holdingDays || 0);

const totalOpenCost = computed(() => {
  return nonCashOpenPositions.value.reduce((acc, p) => acc + (p.cost || 0), 0);
});

function formatCurrency(val: number): string {
  return Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatSignedUsd(val: number): string {
  return (val >= 0 ? '+' : '-') + '$' + formatCurrency(val);
}

// 隐私保护模式：点击后隐藏具体的收益数值，并记住本地偏好
const isPrivacyMode = ref<boolean>(
  localStorage.getItem('ibkr_calendar_privacy') === 'true'
);

function togglePrivacyMode() {
  isPrivacyMode.value = !isPrivacyMode.value;
  localStorage.setItem('ibkr_calendar_privacy', String(isPrivacyMode.value));
}

const chartContainerEl = ref<HTMLElement | null>(null);

// 动态计算日历方块尺寸
const calendarCellSize = ref(17);
let resizeObserver: ResizeObserver | null = null;
let cellResizeTimer: ReturnType<typeof setTimeout> | null = null;

function updateCellSize() {
  const el = chartContainerEl.value;
  if (!el) return;
  const parent = el.parentElement;
  const w = parent?.clientWidth || el.clientWidth || 1000;
  const totalW = Math.max(w, 980);
  // 可用宽度由 53 列等分 (扣除左侧周标 32px 与右侧内边距 18px = 50px)
  const size = Number(((totalW - 50) / 53).toFixed(2));
  if (size >= 10 && Math.abs(calendarCellSize.value - size) >= 0.1) {
    calendarCellSize.value = size;
  }
}

function scheduleUpdateCellSize() {
  if (cellResizeTimer) clearTimeout(cellResizeTimer);
  cellResizeTimer = setTimeout(updateCellSize, 100);
}

function observeCalendarContainer(el: HTMLElement | null) {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (!el || typeof ResizeObserver === 'undefined') return;
  resizeObserver = new ResizeObserver(() => {
    scheduleUpdateCellSize();
  });
  resizeObserver.observe(el.parentElement || el);
  scheduleUpdateCellSize();
}

watch(chartContainerEl, (el) => {
  observeCalendarContainer(el);
});

onMounted(() => {
  updateCellSize();
  if (typeof ResizeObserver === 'undefined') {
    window.addEventListener('resize', scheduleUpdateCellSize);
  }
  observeCalendarContainer(chartContainerEl.value);
});

onUnmounted(() => {
  if (cellResizeTimer) clearTimeout(cellResizeTimer);
  if (typeof ResizeObserver === 'undefined') {
    window.removeEventListener('resize', scheduleUpdateCellSize);
  }
  resizeObserver?.disconnect();
});

// 提取当前筛选结果中包含的所有年份列表 (降序)
const availableYears = computed<number[]>(() => {
  const years = new Set<number>();
  activeFilteredTrades.value.forEach(t => {
    if (t['日期']) {
      const y = parseInt(String(t['日期']).slice(0, 4), 10);
      if (!isNaN(y) && y > 1990 && y < 2100) years.add(y);
    }
  });
  return Array.from(years).sort((a, b) => b - a);
});

// 当前选中的日历查看年份 (默认选最新年份)
const selectedCalendarYear = ref<number | null>(null);

watch(availableYears, (newYears) => {
  if (newYears.length > 0) {
    if (!selectedCalendarYear.value || !newYears.includes(selectedCalendarYear.value)) {
      selectedCalendarYear.value = newYears[0];
    }
  } else {
    selectedCalendarYear.value = null;
  }
}, { immediate: true });

// 1. 日历热力图数据计算（按设置口径：浮动盈亏 vs 仅已实现）
const baseCalendarHeatmapData = computed(() => calculateCalendarHeatmapData(activeFilteredTrades.value));

const equityHistoryMap = shallowRef<Record<string, HistoryCandle[]>>({});
const equityHistoryLoading = ref(false);
let equityHistorySeq = 0;

async function loadEquityHistory() {
  if (!isDashboardActive.value || pnlDisplayMode.value !== 'mtm' || !isBackendAvailable()) return;
  const trades = activeFilteredTrades.value;
  if (!trades.length) return;

  const openSet = new Set<string>();
  for (const p of openPositions.value) {
    if (p.sym) openSet.add(p.sym.toUpperCase());
  }
  const symSet = new Set<string>();
  for (const t of trades) {
    const rawSym = String(t['代码'] || '').trim();
    if (!rawSym || isNonSecuritiesItem(rawSym)) continue;
    const underlying = getUnderlyingSymbol(rawSym).toUpperCase();
    if (underlying && !(underlying in equityHistoryMap.value)) {
      symSet.add(underlying);
    }
  }
  const missing = Array.from(symSet).sort((a, b) => (openSet.has(a) === openSet.has(b) ? 0 : openSet.has(a) ? -1 : 1));
  if (!missing.length) return;

  const seq = ++equityHistorySeq;
  equityHistoryLoading.value = true;
  try {
    for (let i = 0; i < missing.length; i += 12) {
      const batch = missing.slice(i, i + 12);
      const fetched = await fetchMultiHistory(batch, '5y', false);
      if (seq !== equityHistorySeq) return;
      equityHistoryMap.value = { ...equityHistoryMap.value, ...fetched };
    }
  } catch {
    // 历史行情拉取失败时保留已有缓存并自动降级
  } finally {
    if (seq === equityHistorySeq) {
      equityHistoryLoading.value = false;
    }
  }
}

watch(
  [activeFilteredTrades, pnlDisplayMode, isDashboardActive],
  () => {
    if (isDashboardActive.value && pnlDisplayMode.value === 'mtm') {
      void loadEquityHistory();
    }
  },
  { immediate: true }
);

const mtmDailyTimeline = computed(() => {
  const base = baseCalendarHeatmapData.value;
  const baseDetail = base.dayDetailMap || {};
  const tradeDates = Object.keys(baseDetail).sort((a, b) => a.localeCompare(b));
  const isMtm = pnlDisplayMode.value === 'mtm';
  if (!isMtm || !tradeDates.length) {
    return { dates: tradeDates, unrealizedMap: new Map<string, number>() };
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const minDate = tradeDates[0];
  const maxDate = openPositions.value.length > 0 && tradeDates[tradeDates.length - 1] < todayStr
    ? todayStr
    : tradeDates[tradeDates.length - 1];

  const allDateSet = new Set<string>(tradeDates);
  for (const candles of Object.values(equityHistoryMap.value)) {
    for (const c of candles) {
      if (c.date && c.date >= minDate && c.date <= maxDate) {
        allDateSet.add(c.date);
      }
    }
  }
  if (openPositions.value.length > 0 && maxDate === todayStr) {
    allDateSet.add(todayStr);
  }
  const dates = Array.from(allDateSet).sort((a, b) => a.localeCompare(b));

  const liveOptionMarks: Record<string, number | null> = {};
  for (const p of openPositions.value) {
    for (const opt of p.openOptions || []) {
      liveOptionMarks[opt.symbol] = getOptionMarkPrice(opt.symbol);
    }
  }

  const unrealizedMap = computeDailyMtMUnrealizedMap({
    trades: activeFilteredTrades.value,
    timelineDates: dates,
    historyMap: equityHistoryMap.value,
    liveQuotes: visibleQuotesMap.value,
    liveOptionMarks
  });

  const isUnfilteredView =
    !filterState.startDate &&
    !filterState.endDate &&
    filterState.tradeType === 'all' &&
    !filterState.symbol;

  if (isUnfilteredView && hasLiveOpenQuotes.value && dates.length > 0) {
    unrealizedMap.set(dates[dates.length - 1], totalUnrealizedPnl.value);
  }

  return { dates, unrealizedMap };
});

const calendarHeatmapData = computed(() => {
  const base = baseCalendarHeatmapData.value;
  if (pnlDisplayMode.value !== 'mtm' || !mtmDailyTimeline.value.dates.length) {
    return base;
  }

  const { dates, unrealizedMap } = mtmDailyTimeline.value;
  const baseDetail = base.dayDetailMap || {};
  const nextDetailMap: typeof base.dayDetailMap = {};
  const nextData: [string, number][] = [];
  let prevUnr = 0;

  for (const d of dates) {
    const curUnr = unrealizedMap.get(d) ?? 0;
    const mtmDelta = curUnr - prevUnr;
    prevUnr = curUnr;

    const existing = baseDetail[d];
    const realizedNet = existing ? Number(existing.netPnl || 0) : 0;
    const dailyTotalPnl = realizedNet + mtmDelta;

    if (existing) {
      nextDetailMap[d] = {
        ...existing,
        netPnl: dailyTotalPnl
      };
      nextData.push([d, existing.count || 0]);
    } else if (Math.abs(mtmDelta) >= 0.01) {
      nextDetailMap[d] = {
        count: 0,
        netPnl: dailyTotalPnl
      };
      nextData.push([d, 0]);
    }
  }

  return {
    ...base,
    data: nextData,
    range: (dates.length ? [dates[0], dates[dates.length - 1]] : base.range) as [string, string],
    dayDetailMap: nextDetailMap
  };
});

const portfolioRiskMetrics = computed(() => {
  const detailMap = calendarHeatmapData.value.dayDetailMap;
  // 按交易日聚合（把周末期权到期结算等并入前一个工作日，避免非交易日稀释年化）
  const weekdayMap = new Map<string, { pnl: number; dep: number }>();
  const shiftWeekendToFriday = (dateStr: string): string => {
    const dt = new Date(`${dateStr}T12:00:00Z`);
    const wd = dt.getUTCDay();
    if (wd === 6) dt.setUTCDate(dt.getUTCDate() - 1);
    else if (wd === 0) dt.setUTCDate(dt.getUTCDate() - 2);
    return dt.toISOString().slice(0, 10);
  };

  for (const [d, item] of Object.entries(detailMap)) {
    const key = shiftWeekendToFriday(d);
    const cur = weekdayMap.get(key) || { pnl: 0, dep: 0 };
    cur.pnl += Number(item.netPnl || 0);
    weekdayMap.set(key, cur);
  }

  const isAllAccounts = filterState.account === 'all';
  for (const t of activeFilteredTrades.value) {
    const typeStr = String(t['交易类型'] || '');
    const descStr = String(t['说明'] || '');
    const isInternal = isAllAccounts && (descStr.includes('现金转账') || descStr.includes('Internal') || descStr.includes('划转'));
    if (!isInternal && (typeStr.includes('存款') || typeStr.includes('取款') || typeStr === 'Deposit' || typeStr === 'Withdrawal') && t['日期']) {
      const key = shiftWeekendToFriday(String(t['日期']).slice(0, 10));
      const cur = weekdayMap.get(key) || { pnl: 0, dep: 0 };
      cur.dep += Number(t['净额'] ?? t['总额'] ?? 0);
      weekdayMap.set(key, cur);
    }
  }

  const sparseDays = Array.from(weekdayMap.keys()).sort();
  if (sparseDays.length < 2) {
    return { sharpe: null, sortino: null, calmar: null, maxDrawdownPct: null, maxDrawdownAmt: null };
  }
  // 补齐首尾日期之间的无成交工作日（盈亏=0），确保 252 交易日年化基准与夏普/索提诺/卡玛比率准确
  const dailyPnls: number[] = [];
  const dailyDeps: number[] = [];
  let hasDeps = false;
  const curDt = new Date(`${sparseDays[0]}T12:00:00Z`);
  const endDt = new Date(`${sparseDays[sparseDays.length - 1]}T12:00:00Z`);
  while (curDt <= endDt) {
    const wd = curDt.getUTCDay();
    if (wd !== 0 && wd !== 6) {
      const iso = curDt.toISOString().slice(0, 10);
      const item = weekdayMap.get(iso);
      const pnl = item ? item.pnl : 0;
      const dep = item ? item.dep : 0;
      if (Math.abs(dep) > 0) hasDeps = true;
      dailyPnls.push(pnl);
      dailyDeps.push(dep);
    }
    curDt.setUTCDate(curDt.getUTCDate() + 1);
  }
  const baseCap = totalNetCapital.value > 0 ? totalNetCapital.value : Math.max(10000, totalDeposits.value);
  return calcPortfolioRiskMetrics(dailyPnls, baseCap, hasDeps ? dailyDeps : undefined);
});

// 2. 月度 PnL 矩阵计算 (基于 FIFO 成本算法落袋的真实已实现收益)
const monthlyMatrix = computed(() =>
  calculateMonthlyMatrix(activeFilteredTrades.value, closedPositions.value, openPositions.value)
);

// 当前选中年份的各月数据与总计
const currentYearRow = computed(() => {
  if (!selectedCalendarYear.value) return null;
  return monthlyMatrix.value.rows.find(r => r.year === selectedCalendarYear.value) || null;
});

const currentYearMonths = computed<Record<number, { pnl: number; count: number }>>(() => {
  const yr = selectedCalendarYear.value;
  if (!yr) return {};
  if (pnlDisplayMode.value === 'mtm') {
    const map: Record<number, { pnl: number; count: number }> = {};
    const prefix = `${yr}-`;
    for (const [dateStr, d] of Object.entries(calendarHeatmapData.value.dayDetailMap || {})) {
      if (!dateStr.startsWith(prefix)) continue;
      const m = Number(dateStr.slice(5, 7));
      if (!map[m]) map[m] = { pnl: 0, count: 0 };
      map[m].pnl += Number(d.netPnl || 0);
      map[m].count += Number(d.count || 0);
    }
    return map;
  }
  return currentYearRow.value ? currentYearRow.value.months : {};
});

const currentYearTotalPnl = computed(() => {
  if (pnlDisplayMode.value === 'mtm') {
    return Object.values(currentYearMonths.value).reduce((s, m) => s + m.pnl, 0);
  }
  return currentYearRow.value ? currentYearRow.value.totalPnl : 0;
});

// 当前视图作用域统计（年度视图统计全年，月度视图统计选中月）
const calendarStatsPrefix = computed(() => {
  const yr = selectedCalendarYear.value;
  if (!yr) return '';
  if (calendarScope.value === 'month') {
    return `${yr}-${String(mobileCalendarMonth.value).padStart(2, '0')}-`;
  }
  return `${yr}-`;
});

const calendarStatsTrades = computed<Trade[]>(() => {
  const prefix = calendarStatsPrefix.value;
  if (!prefix) return [];
  return activeFilteredTrades.value.filter(t => {
    const sDate = (t as any)._realizedDate ? String((t as any)._realizedDate) : (t['日期'] ? String(t['日期']) : '');
    return sDate.startsWith(prefix);
  });
});

const calendarStatsSummary = computed(() => {
  let stockPnl = 0;
  let optPnl = 0;
  let divPnl = 0;
  let taxPnl = 0;
  let commSum = 0;

  calendarStatsTrades.value.forEach(t => {
    const type = String(t['交易类型'] || '');
    if (['存款', '取款', 'Deposit', 'Withdrawal', '其它费用', 'Other Fees'].includes(type)) return;
    const rawSym = String(t['代码'] || '');
    if (isNonSecuritiesItem(rawSym)) return;
    const s = getUnderlyingSymbol(rawSym);
    if (!s || isNonSecuritiesItem(s)) return;

    commSum += Math.abs(Number(t['佣金'] || 0));
    const pnl = Number((t as any)._realizedPnl || 0);

    if (['外国预扣税', 'Withholding Tax'].includes(type)) {
      taxPnl += pnl;
    } else if (['股息', '替代支付', 'Dividend', 'Payment In Lieu'].includes(type)) {
      divPnl += pnl;
    } else if (isOptionSymbol(rawSym)) {
      optPnl += pnl;
    } else {
      stockPnl += pnl;
    }
  });

  return { stockPnl, optPnl, divPnl, taxPnl, commSum };
});

const calendarStatsTotalPnl = computed(() => {
  if (calendarScope.value === 'month') {
    return mobileMonthSummary.value?.pnl ?? 0;
  }
  return currentYearTotalPnl.value;
});

const calendarStatsValidTrades = computed<Trade[]>(() => {
  const prefix = calendarStatsPrefix.value;
  if (!prefix) return [];
  return activeFilteredTrades.value.filter(t => {
    const type = String(t['交易类型'] || '');
    if (['存款', '取款', 'Deposit', 'Withdrawal', '其它费用', 'Other Fees'].includes(type)) return false;
    const rawSym = String(t['代码'] || '');
    if (isNonSecuritiesItem(rawSym)) return false;
    const s = getUnderlyingSymbol(rawSym);
    if (!s || isNonSecuritiesItem(s)) return false;
    const tDate = String(t['日期'] || '').slice(0, 10);
    return tDate.startsWith(prefix);
  });
});

const calendarStatsValidTradesCount = computed(() => calendarStatsValidTrades.value.length);

const calendarStatsUniqueSymbolsCount = computed(() => {
  const set = new Set<string>();
  calendarStatsValidTrades.value.forEach(t => {
    const s = getUnderlyingSymbol(t['代码']);
    if (s && !isNonSecuritiesItem(s)) set.add(s);
  });
  return set.size;
});

const calendarStatsActiveDays = computed(() => {
  const dates = new Set<string>();
  calendarStatsValidTrades.value.forEach(t => {
    const d = String(t['日期'] || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) dates.add(d);
  });
  return dates.size;
});

const calendarStatsTotalSpanDays = computed(() => {
  let minD = '';
  let maxD = '';
  for (const t of calendarStatsValidTrades.value) {
    const d = String(t['日期'] || '').slice(0, 10);
    if (!d) continue;
    if (!minD || d < minD) minD = d;
    if (!maxD || d > maxD) maxD = d;
  }
  if (!minD) return 0;
  if (minD === maxD) return 1;
  return countUsTradingDays(minD, maxD);
});

const calendarStatsDailyAvgTrades = computed(() => {
  const days = calendarStatsActiveDays.value;
  if (!days) return '0.0';
  return (calendarStatsValidTradesCount.value / days).toFixed(1);
});

// 计算月份所占列宽权重
const monthWidthWeights = computed<Record<number, number>>(() => {
  const yr = selectedCalendarYear.value || new Date().getFullYear();
  const start = new Date(yr, 0, 1);
  const d = new Date(start);
  while (d.getDay() !== 1) {
    d.setDate(d.getDate() - 1);
  }
  const end = new Date(yr, 11, 31);
  while (end.getDay() !== 0) {
    end.setDate(end.getDate() + 1);
  }

  const monthCols: Record<number, number> = {};
  for (let m = 1; m <= 12; m++) monthCols[m] = 0;

  const curr = new Date(d);
  let totalCols = 0;
  while (curr <= end) {
    const thurs = new Date(curr);
    thurs.setDate(thurs.getDate() + 3);
    const m = thurs.getFullYear() === yr ? thurs.getMonth() + 1 : (thurs.getFullYear() < yr ? 1 : 12);
    monthCols[m] = (monthCols[m] || 0) + 1;
    totalCols++;
    curr.setDate(curr.getDate() + 7);
  }

  const weights: Record<number, number> = {};
  for (let m = 1; m <= 12; m++) {
    weights[m] = Number(((monthCols[m] / totalCols) * 100).toFixed(2));
  }
  return weights;
});

// 计算选定年份周度数据
interface WeekColItem {
  index: number;
  year: number;
  startStr: string;
  endStr: string;
  rangeStr: string;
  pnl: number;
  count: number;
  trades: Trade[];
}

const currentYear53Weeks = computed<WeekColItem[]>(() => {
  // 显式建立对 openPositions 和 closedPositions 的响应式依赖，确保 calcCostBasis 完成精准打标后才执行
  const _op = openPositions.value;
  const _cp = closedPositions.value;
  if (!_op && !_cp) return [];

  const yr = selectedCalendarYear.value || new Date().getFullYear();
  const start = new Date(yr, 0, 1);
  const d = new Date(start);
  while (d.getDay() !== 1) {
    d.setDate(d.getDate() - 1);
  }
  const end = new Date(yr, 11, 31);
  while (end.getDay() !== 0) {
    end.setDate(end.getDate() + 1);
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const weeks: WeekColItem[] = [];
  const curr = new Date(d);
  let wIndex = 1;
  while (curr <= end) {
    const sun = new Date(curr);
    sun.setDate(sun.getDate() + 6);
    const startStr = `${curr.getFullYear()}-${pad(curr.getMonth() + 1)}-${pad(curr.getDate())}`;
    const endStr = `${sun.getFullYear()}-${pad(sun.getMonth() + 1)}-${pad(sun.getDate())}`;
    const rangeStr = `${pad(curr.getMonth() + 1)}.${pad(curr.getDate())} - ${pad(sun.getMonth() + 1)}.${pad(sun.getDate())}`;
    weeks.push({
      index: wIndex,
      year: yr,
      startStr,
      endStr,
      rangeStr,
      pnl: 0,
      count: 0,
      trades: []
    });
    curr.setDate(curr.getDate() + 7);
    wIndex++;
  }

  if (weeks.length === 0) return weeks;

  const firstStartMs = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const firstStartStr = weeks[0].startStr;
  const lastEndStr = weeks[weeks.length - 1].endStr;
  const EXCLUDED_TYPES = new Set(['存款', '取款', 'Deposit', 'Withdrawal', '其它费用', 'Other Fees']);
  const MS_PER_WEEK = 7 * 86400000;

  // 单次 O(N) 遍历分桶，替代原有的 53 × N 嵌套全量过滤
  if (pnlDisplayMode.value === 'mtm') {
    const dayDetail = calendarHeatmapData.value.dayDetailMap || {};
    for (const [sDate, detail] of Object.entries(dayDetail)) {
      if (sDate < firstStartStr || sDate > lastEndStr) continue;
      const parts = sDate.split('-');
      if (parts.length !== 3) continue;
      const utcMs = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const idx = Math.floor((utcMs - firstStartMs) / MS_PER_WEEK);
      if (idx >= 0 && idx < weeks.length) {
        const w = weeks[idx];
        w.count += Number(detail.count || 0);
        w.pnl += Number(detail.netPnl || 0);
      }
    }
    for (const t of activeFilteredTrades.value) {
      const type = String(t['交易类型'] || '');
      if (EXCLUDED_TYPES.has(type)) continue;
      const rawSym = String(t['代码'] || '');
      if (isNonSecuritiesItem(rawSym)) continue;
      const s = getUnderlyingSymbol(rawSym);
      if (!s || isNonSecuritiesItem(s)) continue;
      const sDate = (t as any)._realizedDate
        ? String((t as any)._realizedDate).slice(0, 10)
        : String(t['日期'] || '').slice(0, 10);
      if (sDate < firstStartStr || sDate > lastEndStr) continue;
      const parts = sDate.split('-');
      if (parts.length !== 3) continue;
      const utcMs = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const idx = Math.floor((utcMs - firstStartMs) / MS_PER_WEEK);
      if (idx >= 0 && idx < weeks.length) {
        weeks[idx].trades.push(t);
      }
    }
    return weeks;
  }

  for (const t of activeFilteredTrades.value) {
    const type = String(t['交易类型'] || '');
    if (EXCLUDED_TYPES.has(type)) continue;
    const rawSym = String(t['代码'] || '');
    if (isNonSecuritiesItem(rawSym)) continue;
    const s = getUnderlyingSymbol(rawSym);
    if (!s || isNonSecuritiesItem(s)) continue;

    const sDate = (t as any)._realizedDate
      ? String((t as any)._realizedDate).slice(0, 10)
      : String(t['日期'] || '').slice(0, 10);
    if (sDate < firstStartStr || sDate > lastEndStr) continue;

    const parts = sDate.split('-');
    if (parts.length !== 3) continue;
    const utcMs = Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const idx = Math.floor((utcMs - firstStartMs) / MS_PER_WEEK);
    if (idx >= 0 && idx < weeks.length) {
      const w = weeks[idx];
      w.trades.push(t);
      w.count++;
      w.pnl += Number((t as any)._realizedPnl || 0);
    }
  }

  return weeks;
});

// ==================== 恢复 git 原先经典归一化频次算法 (基于 maxCount 连续归一化) ====================
// A. 日度最大频次与归一化
const maxDailyCount = computed(() => {
  const counts = calendarHeatmapData.value.data.map(([_, c]) => c);
  return Math.max(...counts, 1);
});

// 手机端单月视图月份状态
const calendarScope = ref<'year' | 'month'>('year');
const mobileCalendarMonth = ref<number>(new Date().getMonth() + 1);
const showMobileMonthPicker = ref(false);

function selectCalendarYearOnly(y?: number) {
  if (y != null) {
    selectedCalendarYear.value = y;
  }
  calendarScope.value = 'year';
  showMobileMonthPicker.value = false;
}

function selectMobileMonth(m: number) {
  if (calendarScope.value === 'month' && mobileCalendarMonth.value === m) {
    calendarScope.value = 'year';
  } else {
    mobileCalendarMonth.value = m;
    calendarScope.value = 'month';
  }
  showMobileMonthPicker.value = false;
}

watch(calendarScope, (scope) => {
  if (scope === 'year') {
    nextTick(() => {
      resizeCalendarChart();
    });
  }
});

const mobileDisplayYear = computed(() => selectedCalendarYear.value || new Date().getFullYear());
const mobileMonthSummary = computed(() => currentYearMonths.value[mobileCalendarMonth.value] || null);

watch(
  [selectedCalendarYear, currentYearMonths],
  () => {
    const activeMonths = Object.entries(currentYearMonths.value)
      .filter(([_, v]) => v && v.count > 0)
      .map(([m]) => Number(m))
      .sort((a, b) => b - a);
    if (activeMonths.length > 0) {
      mobileCalendarMonth.value = activeMonths[0];
    } else {
      mobileCalendarMonth.value = new Date().getMonth() + 1;
    }
  },
  { immediate: true }
);

function stepMobileMonth(delta: -1 | 1) {
  if (calendarScope.value === 'year') {
    const curIdx = availableYears.value.indexOf(mobileDisplayYear.value);
    if (curIdx < 0) return;
    // availableYears 按降序排列（最新年份在前），delta = -1 表示更早一年（idx + 1），delta = 1 表示更新一年（idx - 1）
    const nextIdx = delta < 0 ? curIdx + 1 : curIdx - 1;
    if (nextIdx >= 0 && nextIdx < availableYears.value.length) {
      selectedCalendarYear.value = availableYears.value[nextIdx];
    }
    return;
  }

  let nextMonth = mobileCalendarMonth.value + delta;
  if (nextMonth < 1) {
    const prevYear = mobileDisplayYear.value - 1;
    if (availableYears.value.includes(prevYear)) {
      selectedCalendarYear.value = prevYear;
      nextTick(() => {
        mobileCalendarMonth.value = 12;
      });
    }
    return;
  }
  if (nextMonth > 12) {
    const nextYear = mobileDisplayYear.value + 1;
    if (availableYears.value.includes(nextYear)) {
      selectedCalendarYear.value = nextYear;
      nextTick(() => {
        mobileCalendarMonth.value = 1;
      });
    }
    return;
  }
  mobileCalendarMonth.value = nextMonth;
}

const mobileCalendarLeadingBlanks = computed(() => {
  const firstDay = new Date(mobileDisplayYear.value, mobileCalendarMonth.value - 1, 1);
  return (firstDay.getDay() + 6) % 7;
});

function formatCompactDayPnl(val: number): string {
  const abs = Math.abs(val);
  const sign = val >= 0 ? '+' : '-';
  if (abs >= 10000) {
    return `${sign}${(abs / 1000).toFixed(1)}k`;
  }
  return `${sign}${Math.round(abs)}`;
}

const mobileCalendarCells = computed(() => {
  const yr = mobileDisplayYear.value;
  const m = mobileCalendarMonth.value;
  const daysInMonth = new Date(yr, m, 0).getDate();
  const dayDetailMap = calendarHeatmapData.value.dayDetailMap || {};
  const maxCount = maxDailyCount.value;
  const cells: Array<{
    day: number;
    dateStr: string;
    count: number;
    pnlLabel: string;
    style: Record<string, string>;
    textClass: string;
  }> = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${yr}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const detail = dayDetailMap[dateStr];
    const count = detail ? detail.count : 0;
    const pnl = detail ? detail.netPnl : 0;

    if (!count) {
      cells.push({
        day: d,
        dateStr,
        count: 0,
        pnlLabel: '',
        style: {},
        textClass: ''
      });
      continue;
    }

    const ratio = Math.min(1, count / maxCount);
    const alpha = Number((0.25 + ratio * 0.72).toFixed(3));
    const baseColor = pnl >= 0 ? upColor.value : downColor.value;
    const highContrast = ratio >= 0.52;

    cells.push({
      day: d,
      dateStr,
      count,
      pnlLabel: formatCompactDayPnl(pnl),
      style: { backgroundColor: hexToRgba(baseColor, alpha) },
      textClass: highContrast
        ? 'text-white'
        : 'text-slate-800 dark:text-slate-100'
    });
  }

  return cells;
});

// B. 周度最大频次与样式 (还原 git 原先基于比例的连续色深逻辑)
const maxWeeklyCount = computed(() => {
  const counts = currentYear53Weeks.value.map(w => w.count);
  return Math.max(...counts, 1);
});

const weekCapsules = computed(() => {
  const weeks = currentYear53Weeks.value;
  const maxC = maxWeeklyCount.value;
  const widthPct = weeks.length > 0 ? `${100 / weeks.length}%` : '0%';
  return weeks.map(w => {
    if (!w.count) {
      return {
        ...w,
        capsuleStyle: {} as Record<string, string>,
        desktopStyle: { width: widthPct } as Record<string, string>,
        capsuleClass: 'cursor-pointer hover:opacity-80 opacity-40 bg-slate-100/70 dark:bg-slate-800/60 text-slate-400'
      };
    }
    const level = Math.min(256, Math.max(1, Math.ceil((w.count / maxC) * 256)));
    const alpha = Number((0.16 + ((level - 1) / 255) * 0.82).toFixed(4));
    const isGain = w.pnl >= 0;
    const capsuleStyle = { backgroundColor: hexToRgba(isGain ? upColor.value : downColor.value, alpha) };
    const capsuleClass = level >= 130
      ? 'cursor-pointer hover:z-10 hover:shadow-xs text-white font-semibold'
      : isGain
        ? 'cursor-pointer hover:z-10 hover:shadow-xs text-emerald-950 dark:text-emerald-100 font-medium'
        : 'cursor-pointer hover:z-10 hover:shadow-xs text-rose-950 dark:text-rose-100 font-medium';
    return {
      ...w,
      capsuleStyle,
      desktopStyle: { width: widthPct, ...capsuleStyle },
      capsuleClass
    };
  });
});

// C. 月度最大频次与样式 (基于月度最多交易频次 256 等分颜色深度)
const maxMonthlyCount = computed(() => {
  const counts = Object.values(currentYearMonths.value).map(m => m.count);
  return Math.max(...counts, 1);
});

const monthCapsules = computed(() => {
  const months = currentYearMonths.value;
  const weights = monthWidthWeights.value;
  const maxC = maxMonthlyCount.value;
  const out = [];
  for (let m = 1; m <= 12; m++) {
    const item = months[m];
    const count = item?.count ?? 0;
    const pnl = item?.pnl ?? 0;
    if (!count) {
      out.push({
        month: m,
        count: 0,
        pnl: 0,
        capsuleStyle: {} as Record<string, string>,
        desktopStyle: { width: `${weights[m]}%` } as Record<string, string>,
        capsuleClass: 'cursor-pointer hover:opacity-80 opacity-40 bg-slate-100/70 dark:bg-slate-800/60 text-slate-400'
      });
      continue;
    }
    const level = Math.min(256, Math.max(1, Math.ceil((count / maxC) * 256)));
    const alpha = Number((0.16 + ((level - 1) / 255) * 0.82).toFixed(4));
    const isGain = pnl >= 0;
    const capsuleStyle = { backgroundColor: hexToRgba(isGain ? upColor.value : downColor.value, alpha) };
    const capsuleClass = level >= 130
      ? 'cursor-pointer hover:z-10 hover:shadow-xs text-white font-semibold'
      : isGain
        ? 'cursor-pointer hover:z-10 hover:shadow-xs text-emerald-950 dark:text-emerald-100 font-medium'
        : 'cursor-pointer hover:z-10 hover:shadow-xs text-rose-950 dark:text-rose-100 font-medium';
    out.push({
      month: m,
      count,
      pnl,
      capsuleStyle,
      desktopStyle: { width: `${weights[m]}%`, ...capsuleStyle },
      capsuleClass
    });
  }
  return out;
});

// ECharts 原生日历配置
const chartOptions = computed<EChartsOption | null>(() => {
  if (!activeFilteredTrades.value.length) return null;

  const rawValues = calendarHeatmapData.value.data;
  let rangeConfig: any = calendarHeatmapData.value.range;
  if (selectedCalendarYear.value) {
    rangeConfig = `${selectedCalendarYear.value}`;
  }

  const maxCount = maxDailyCount.value;
  const dayDetail = calendarHeatmapData.value.dayDetailMap;

  // 保持原本基于 count / maxCount 连续归一化的算法逻辑与色彩
  const normalizedData = rawValues.map(([date, count]) => {
    const dayItem = dayDetail[date];
    const pnl = dayItem ? dayItem.netPnl : 0;
    const ratio = Number((count / maxCount).toFixed(4));
    const signedRatio = pnl >= 0 ? ratio : -ratio;
    return [date, signedRatio];
  });

  // 暗黑模式主题响应式适配（VS Code Dark/Light Modern）
  const isDark = theme.value === 'dark';
  const emptyCellColor = isDark ? '#2d2d2d' : '#f3f3f3';
  const cellBorderColor = isDark ? '#1C1C1E' : '#ffffff';
  const dayLabelColor = isDark ? '#6e7681' : '#8e8e8e';

  return {
    tooltip: {
      show: false
    },
    // 保持原本的 continuous 连续渐变色阶 (支持红绿双轨与频次深度)
    visualMap: {
      min: -1,
      max: 1,
      type: 'continuous',
      show: false,
      inRange: {
        color: [
          downColor.value,
          hexToRgba(downColor.value, 0.35),
          emptyCellColor,
          hexToRgba(upColor.value, 0.35),
          upColor.value
        ]
      }
    },
    calendar: {
      top: 4,
      left: 32,
      cellSize: calendarCellSize.value,
      range: rangeConfig,
      itemStyle: {
        color: emptyCellColor,
        borderWidth: 1.8,
        borderColor: cellBorderColor,
        borderRadius: 2.5
      },
      yearLabel: { show: false },
      monthLabel: { show: false },
      dayLabel: {
        color: dayLabelColor,
        fontSize: 10.5,
        margin: 6,
        fontWeight: 'bold',
        firstDay: 1,
        nameMap: ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
      }
    },
    series: [
      {
        type: 'heatmap',
        coordinateSystem: 'calendar',
        data: normalizedData
      }
    ]
  };
});

// 点击图表元素回调
function onChartClick(params: any) {
  if (params && params.data && params.data[0]) {
    const dateStr = String(params.data[0]);
    openDayModal(dateStr);
  }
}

const { resize: resizeCalendarChart } = useECharts(chartContainerEl, chartOptions, onChartClick);

// 下钻弹窗状态与数据聚合
interface SymbolPnlItem {
  sym: string;
  count: number;
  realizedPnl: number;
  trades: Trade[];
}

interface RecapModalState {
  title: string;
  icon: string;
  totalPnl: number;
  stockPnl: number;
  optPnl: number;
  divPnl: number;
  commission: number;
  taxPnl: number;
  totalCount: number;
  symbolPnLs: SymbolPnlItem[];
}

const activeRecapModal = ref<RecapModalState | null>(null);
const recapMaxAbsPnl = computed(() => {
  const list = activeRecapModal.value?.symbolPnLs;
  if (!list?.length) return 1;
  return Math.max(1, ...list.map(s => Math.abs(s.realizedPnl)));
});
useBackHandler(() => Boolean(activeRecapModal.value), () => {
  activeRecapModal.value = null;
});
const expandedRecapSym = ref<string | null>(null);
const showAllRecapTrades = ref(false);

function toggleExpandSymbol(sym: string) {
  showAllRecapTrades.value = false;
  expandedRecapSym.value = expandedRecapSym.value === sym ? null : sym;
}

// 标的盈亏归因统计
function aggregateSymbolPnLs(trades: Trade[]): {
  totalPnl: number;
  stockPnl: number;
  optPnl: number;
  divPnl: number;
  commission: number;
  taxPnl: number;
  totalCount: number;
  symbolPnLs: SymbolPnlItem[];
} {
  const symMap: Record<string, { count: number; realizedPnl: number; trades: Trade[] }> = {};
  let totalRealized = 0;
  let stockPnl = 0;
  let optPnl = 0;
  let divPnl = 0;
  let commission = 0;
  let taxPnl = 0;

  trades.forEach(t => {
    const type = String(t['交易类型'] || '');
    if (['存款', '取款', 'Deposit', 'Withdrawal', '其它费用', 'Other Fees'].includes(type)) return;

    const rawSym = String(t['代码'] || '');
    if (isNonSecuritiesItem(rawSym)) return;
    const s = getUnderlyingSymbol(rawSym);
    if (!s || isNonSecuritiesItem(s)) return;

    commission += Number(t['佣金'] || 0);

    if (!symMap[s]) {
      symMap[s] = { count: 0, realizedPnl: 0, trades: [] };
    }
    symMap[s].count++;
    symMap[s].trades.push(t);
    const pnl = Number((t as any)._realizedPnl || 0);
    symMap[s].realizedPnl += pnl;
    totalRealized += pnl;

    // 四项收益拆解归因
    if (['外国预扣税', 'Withholding Tax'].includes(type)) {
      taxPnl += pnl;
    } else if (['股息', '替代支付', 'Dividend', 'Payment In Lieu'].includes(type)) {
      divPnl += pnl;
    } else if (isOptionSymbol(rawSym)) {
      optPnl += pnl;
    } else {
      stockPnl += pnl;
    }
  });

  const symbolPnLs: SymbolPnlItem[] = Object.entries(symMap).map(([sym, item]) => ({
    sym,
    count: item.count,
    realizedPnl: item.realizedPnl,
    trades: item.trades.slice().sort((a, b) => {
      const da = String(a['日期'] || '');
      const db = String(b['日期'] || '');
      return db.localeCompare(da);
    })
  })).sort((a, b) => b.realizedPnl - a.realizedPnl);

  return {
    totalPnl: totalRealized,
    stockPnl,
    optPnl,
    divPnl,
    commission,
    taxPnl,
    totalCount: trades.length,
    symbolPnLs
  };
}

// 1. 打开日度复盘 (按实际结算日精准归因)
function openDayModal(dateStr: string) {
  expandedRecapSym.value = null;
  const dayTrades = activeFilteredTrades.value.filter(t => {
    const sDate = (t as any)._realizedDate ? String((t as any)._realizedDate).slice(0, 10) : (t['日期'] ? String(t['日期']).slice(0, 10) : '');
    return sDate === dateStr;
  });

  const result = aggregateSymbolPnLs(dayTrades);
  activeRecapModal.value = {
    title: `${dateStr} 交易复盘`,
    icon: '',
    ...result
  };
}

// 2. 打开周度复盘 (点击热力图下方 53 列中对应的一周，支持 0 笔交易周点击展开)
function openWeekModal(w: WeekColItem) {
  expandedRecapSym.value = null;
  const result = aggregateSymbolPnLs(w.trades || []);
  activeRecapModal.value = {
    title: `${w.year}年 第${w.index}周 (${w.rangeStr}) 周度复盘`,
    icon: '',
    ...result
  };
}

// 3. 打开月度复盘 (按实际结算日归因到对应月份)
function openMonthModal(year: number, month: number) {
  expandedRecapSym.value = null;
  const mPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const monthTrades = activeFilteredTrades.value.filter(t => {
    const sDate = (t as any)._realizedDate ? String((t as any)._realizedDate) : (t['日期'] ? String(t['日期']) : '');
    return sDate.startsWith(mPrefix);
  });

  const result = aggregateSymbolPnLs(monthTrades);
  activeRecapModal.value = {
    title: `${year}年 ${month}月 复盘总结`,
    icon: '',
    ...result
  };
}

// 4. 打开年度复盘 (按实际结算日归因到对应年度)
function openYearModal(year: number) {
  expandedRecapSym.value = null;
  const yPrefix = `${year}-`;
  const yearTrades = activeFilteredTrades.value.filter(t => {
    const sDate = (t as any)._realizedDate ? String((t as any)._realizedDate) : (t['日期'] ? String(t['日期']) : '');
    return sDate.startsWith(yPrefix);
  });

  const result = aggregateSymbolPnLs(yearTrades);
  activeRecapModal.value = {
    title: `${year} 年度投资年报`,
    icon: '',
    ...result
  };
}

// ==========================================
// 5. 历史累计收益曲线与回撤图
// ==========================================
const equityChartEl = ref<HTMLElement | null>(null);
const { setOption: setEquityOption } = useECharts(equityChartEl);

type EquityCurveRange = '1M' | '3M' | '6M' | '1Y' | 'YTD' | 'ALL';
const EQUITY_RANGE_OPTIONS: { key: EquityCurveRange; label: string }[] = [
  { key: '1M', label: '月度' },
  { key: '3M', label: '季度' },
  { key: '6M', label: '半年度' },
  { key: '1Y', label: '年度' },
  { key: 'YTD', label: '本年迄今' },
  { key: 'ALL', label: '全部' }
];
const equityCurveRange = ref<EquityCurveRange>('ALL');
const showMyAccount = ref(true);
const showSp500 = ref(false);
const showNdx = ref(false);
const benchmarkCandlesMap = shallowRef<Record<string, HistoryCandle[]>>({});
const benchmarkLoading = ref(false);

const isEquityCurveLoading = computed(() => {
  const mtmPending = pnlDisplayMode.value === 'mtm' && equityHistoryLoading.value;
  const benchPending = (showSp500.value || showNdx.value) && benchmarkLoading.value;
  return mtmPending || benchPending;
});

watch(isEquityCurveLoading, (loading, prevLoading) => {
  if (!loading && prevLoading && isDashboardActive.value) {
    void nextTick(() => scheduleRenderEquityChart(true));
  }
});

async function loadBenchmarkHistory() {
  if (benchmarkLoading.value) return;
  if (!isDashboardActive.value) return;
  if (!apiReady.value && !isBackendAvailable()) return;

  const targets: string[] = [];
  if (!(('^GSPC') in benchmarkCandlesMap.value)) targets.push('^GSPC');
  if (!(('^NDX') in benchmarkCandlesMap.value)) targets.push('^NDX');
  if (!targets.length) return;

  benchmarkLoading.value = true;
  try {
    const fetched = await fetchMultiHistory(targets, '5y', false);
    const nextMap = { ...benchmarkCandlesMap.value };
    for (const sym of targets) {
      const candles = (fetched[sym] || [])
        .filter(c => c.date && Number.isFinite(c.close) && c.close > 0)
        .sort((a, b) => a.date.localeCompare(b.date));
      if (candles.length > 0) {
        nextMap[sym] = candles;
      }
    }
    benchmarkCandlesMap.value = nextMap;
  } catch {
    // 基准指数拉取失败时静默降级，不影响主收益曲线展示
  } finally {
    benchmarkLoading.value = false;
  }
}

watch(
  [isDashboardActive, apiReady],
  () => {
    if (isDashboardActive.value) {
      void loadBenchmarkHistory();
    }
  },
  { immediate: true }
);

function calcBenchmarkSeries(
  candles: HistoryCandle[],
  navSeries: { date: string; nav: number }[],
  startIdx: number,
  calcPct: (cur: number, ref: number) => number
): {
  pcts: (number | null)[];
  drawdownPcts: (number | null)[];
  finalPct: number | null;
  maxDrawdownPct: number;
} {
  const getCloseOnOrBefore = (dateStr: string): number | null => {
    if (!candles.length || dateStr < candles[0].date) return null;
    let lo = 0;
    let hi = candles.length - 1;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (candles[mid].date <= dateStr) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans >= 0 ? candles[ans].close : null;
  };

  let refClose: number | null = null;
  if (candles.length > 0 && navSeries.length > 0) {
    if (startIdx > 0) {
      refClose = getCloseOnOrBefore(navSeries[startIdx - 1].date);
    }
    if (refClose === null) {
      for (let i = startIdx; i < navSeries.length; i++) {
        const c = getCloseOnOrBefore(navSeries[i].date);
        if (c !== null) {
          refClose = c;
          break;
        }
      }
    }
  }

  const pcts: (number | null)[] = [];
  const drawdownPcts: (number | null)[] = [];
  let peakClose = refClose ?? 0;
  let finalPct: number | null = null;
  let maxDrawdownPct = 0;

  for (let i = startIdx; i < navSeries.length; i++) {
    const curClose = refClose !== null && refClose > 0 ? getCloseOnOrBefore(navSeries[i].date) : null;
    if (curClose !== null && curClose > 0 && refClose !== null && refClose > 0) {
      if (curClose > peakClose) peakClose = curClose;
      const pct = Number(calcPct(curClose, refClose).toFixed(2));
      const ddPct = peakClose > 0 ? ((curClose - peakClose) / peakClose) * 100 : 0;
      if (ddPct < maxDrawdownPct) maxDrawdownPct = ddPct;
      pcts.push(pct);
      drawdownPcts.push(Number(ddPct.toFixed(2)));
      finalPct = pct;
    } else {
      pcts.push(null);
      drawdownPcts.push(null);
    }
  }

  return { pcts, drawdownPcts, finalPct, maxDrawdownPct };
}

function calcEquityRangeCutoffDate(lastDateStr: string, range: EquityCurveRange): string {
  if (range === 'ALL' || !/^\d{4}-\d{2}-\d{2}$/.test(lastDateStr)) return '';
  if (range === 'YTD') return `${lastDateStr.slice(0, 4)}-01-01`;
  const [y, m, d] = lastDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (range === '1M') dt.setUTCMonth(dt.getUTCMonth() - 1);
  else if (range === '3M') dt.setUTCMonth(dt.getUTCMonth() - 3);
  else if (range === '6M') dt.setUTCMonth(dt.getUTCMonth() - 6);
  else if (range === '1Y') dt.setUTCFullYear(dt.getUTCFullYear() - 1);
  return dt.toISOString().slice(0, 10);
}

const equityCurveStats = computed(() => {
  const baseDetail = baseCalendarHeatmapData.value.dayDetailMap || {};
  const isMtm = pnlDisplayMode.value === 'mtm';
  const { dates: timelineDates, unrealizedMap } = mtmDailyTimeline.value;
  const rows: [string, number][] = timelineDates.map(d => [d, Number(baseDetail[d]?.netPnl || 0)]);

  const baseCapital = totalNetCapital.value > 0
    ? totalNetCapital.value
    : (totalDeposits.value > 0 ? totalDeposits.value : 0);

  // 按日期汇总实际出入金流水，与账户风险调整绩效（TWR / NAV）保持同一口径
  const depositEntries: [string, number][] = [];
  const isAllAccounts = filterState.account === 'all';
  for (const t of activeFilteredTrades.value) {
    const typeStr = String(t['交易类型'] || '');
    const descStr = String(t['说明'] || '');
    const isInternal = isAllAccounts && (descStr.includes('现金转账') || descStr.includes('Internal') || descStr.includes('划转'));
    if (!isInternal && (typeStr.includes('存款') || typeStr.includes('取款') || typeStr === 'Deposit' || typeStr === 'Withdrawal') && t['日期']) {
      const dStr = String(t['日期']).slice(0, 10);
      const amt = Number(t['净额'] ?? t['总额'] ?? 0);
      if (dStr && Number.isFinite(amt) && amt !== 0) {
        depositEntries.push([dStr, amt]);
      }
    }
  }
  depositEntries.sort((a, b) => a[0].localeCompare(b[0]));

  const hasDeposits = depositEntries.length > 0;
  const hasBase = baseCapital > 0 || hasDeposits;

  const navSeries: { date: string; nav: number }[] = [];

  let depIdx = 0;
  const firstPosDep = depositEntries.find(e => e[1] > 0);
  const hasRowsBeforeFirstDep =
    !firstPosDep || (rows.length > 0 && rows[0][0] < firstPosDep[0]);
  let equity = baseCapital;
  if (hasDeposits) {
    if (hasRowsBeforeFirstDep) {
      const windowNetDep = depositEntries.reduce((a, b) => a + b[1], 0);
      const inferredStart = baseCapital - windowNetDep;
      equity = inferredStart > 0 ? inferredStart : baseCapital;
    } else {
      equity = 0;
    }
  }
  let prevUnr = 0;
  let nav = 1;

  for (let i = 0; i < rows.length; i++) {
    const [date, realizedPnl] = rows[i];
    const curUnr = isMtm ? (unrealizedMap.get(date) ?? 0) : 0;
    const dailyPnl = (Number(realizedPnl) || 0) + (curUnr - prevUnr);
    prevUnr = curUnr;

    let dep = 0;
    while (depIdx < depositEntries.length && depositEntries[depIdx][0] <= date) {
      dep += depositEntries[depIdx][1];
      depIdx++;
    }

    if (hasBase) {
      // 入金按期初生效、取款按期末生效，避免当日取款压小分母导致收益率畸变
      const capitalBase = Math.max(0, equity + Math.max(0, dep));
      equity = equity + dep + dailyPnl;
      if (capitalBase > 0) {
        const r = dailyPnl / capitalBase;
        nav *= Math.max(0.0001, 1 + r);
      }
      navSeries.push({ date, nav });
    } else {
      navSeries.push({ date, nav: 1 });
    }
  }

  const isLog = chartScaleMode.value === 'log';
  const calcNavPct = (curNav: number, refNav: number) => {
    if (refNav <= 0) return 0;
    if (isLog && curNav > 0) return Math.log(curNav / refNav) * 100;
    return ((curNav - refNav) / refNav) * 100;
  };

  let startIdx = 0;
  if (equityCurveRange.value !== 'ALL' && navSeries.length > 0) {
    const cutoff = calcEquityRangeCutoffDate(navSeries[navSeries.length - 1].date, equityCurveRange.value);
    if (cutoff) {
      const idx = navSeries.findIndex(pt => pt.date >= cutoff);
      startIdx = idx === -1 ? navSeries.length - 1 : idx;
    }
  }

  const refNav = startIdx > 0 ? navSeries[startIdx - 1].nav : 1;
  let peakNav = refNav;
  let maxDrawdownPct = 0;
  const dates: string[] = [];
  const cumPcts: number[] = [];
  const drawdownPcts: number[] = [];

  for (let i = startIdx; i < navSeries.length; i++) {
    const pt = navSeries[i];
    dates.push(pt.date);
    if (hasBase) {
      if (pt.nav > peakNav) peakNav = pt.nav;
      const pct = calcNavPct(pt.nav, refNav);
      // 行业惯例：回撤始终按实际资金缩水比例 (nav - peakNav) / peakNav 计算，避免对数放大导致突破 -100%
      const ddPct = peakNav > 0 ? ((pt.nav - peakNav) / peakNav) * 100 : 0; // <= 0
      if (ddPct < maxDrawdownPct) maxDrawdownPct = ddPct;
      cumPcts.push(Number(pct.toFixed(2)));
      drawdownPcts.push(Number(ddPct.toFixed(2)));
    } else {
      cumPcts.push(0);
      drawdownPcts.push(0);
    }
  }

  const sp500Series = calcBenchmarkSeries(benchmarkCandlesMap.value['^GSPC'] || [], navSeries, startIdx, calcNavPct);
  const ndxSeries = calcBenchmarkSeries(benchmarkCandlesMap.value['^NDX'] || [], navSeries, startIdx, calcNavPct);

  const lastNav = navSeries.length > 0 ? navSeries[navSeries.length - 1].nav : refNav;
  const finalPct = hasBase ? calcNavPct(lastNav, refNav) : 0;

  return {
    dates,
    cumPcts,
    drawdownPcts,
    sp500Pcts: sp500Series.pcts,
    sp500DrawdownPcts: sp500Series.drawdownPcts,
    sp500FinalPct: sp500Series.finalPct,
    sp500MaxDrawdownPct: sp500Series.maxDrawdownPct,
    ndxPcts: ndxSeries.pcts,
    ndxDrawdownPcts: ndxSeries.drawdownPcts,
    ndxFinalPct: ndxSeries.finalPct,
    ndxMaxDrawdownPct: ndxSeries.maxDrawdownPct,
    finalPct,
    maxDrawdownPct,
    hasBase
  };
});

const myAccountColor = computed(() => (equityCurveStats.value.finalPct >= 0 ? upColor.value : downColor.value));

function renderEquityChart() {
  const stats = equityCurveStats.value;
  if (!stats.dates.length || !equityChartEl.value) return;

  const isDark = theme.value === 'dark';
  const { upHex, downHex, upRgbaTop, upRgbaBottom, downRgbaTop, downRgbaBottom } = getTrendColors();
  const lineColor = stats.finalPct >= 0 ? upHex : downHex;
  const areaTop = stats.finalPct >= 0 ? upRgbaTop : downRgbaTop;
  const areaBottom = stats.finalPct >= 0 ? upRgbaBottom : downRgbaBottom;
  const drawdownHex = lineColor;
  const sp500Hex = '#007AFF';
  const ndxHex = isDark ? '#FFD000' : '#F59E0B';
  const hasMyAccount = showMyAccount.value;
  const hasSp500 = showSp500.value && stats.sp500FinalPct !== null;
  const hasNdx = showNdx.value && stats.ndxFinalPct !== null;

  const isNarrow = (equityChartEl.value.clientWidth || 360) < 480;
  // 计算对齐 0% 且上下留白的纵坐标刻度
  const myValidVals = hasMyAccount ? [...stats.cumPcts, ...stats.drawdownPcts] : [];
  const sp500ValidVals = hasSp500
    ? [...stats.sp500Pcts, ...stats.sp500DrawdownPcts].filter((v): v is number => v !== null && Number.isFinite(v))
    : [];
  const ndxValidVals = hasNdx
    ? [...stats.ndxPcts, ...stats.ndxDrawdownPcts].filter((v): v is number => v !== null && Number.isFinite(v))
    : [];
  const allYVals = [...myValidVals, ...sp500ValidVals, ...ndxValidVals, 0].filter(v => Number.isFinite(v));
  const rawMinY = Math.min(...allYVals);
  const rawMaxY = Math.max(...allYVals);
  const rawSpanY = Math.max(1, rawMaxY - rawMinY);
  const candidateSteps = [1, 2, 5, 10, 15, 20, 25, 30, 50, 100];
  const yStep = candidateSteps.find(s => Math.ceil(rawSpanY / s) <= 5) ?? Math.ceil(rawSpanY / 5 / 10) * 10;
  const yMin = Math.floor((rawMinY - yStep * 0.1) / yStep) * yStep;
  const yMax = Math.ceil((rawMaxY + yStep * 0.1) / yStep) * yStep;

  const monoFont = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  const option: EChartsOption = {
    animationDuration: 300,
    animationDurationUpdate: 0,
    tooltip: {
      trigger: 'axis',
      backgroundColor: isDark ? '#1C1C1E' : '#ffffff',
      borderColor: isDark ? '#38383A' : '#E5E5EA',
      textStyle: { color: isDark ? '#FFFFFF' : '#000000', fontSize: 12 },
      formatter: (params: any) => {
        if (!Array.isArray(params) || !params.length) return '';
        const date = escapeHtml(params[0].axisValue);
        const lines = params.map((p: any) => {
          const isDrawdown = p.seriesName.includes('回撤');
          if (p.value == null || !Number.isFinite(Number(p.value))) {
            return `${p.marker} ${p.seriesName}: <b>-</b>`;
          }
          const val = Number(p.value);
          const valStr = `${val >= 0 && !isDrawdown ? '+' : ''}${val.toFixed(2)}%`;
          return `${p.marker} ${p.seriesName}: <b>${valStr}</b>`;
        });
        return `<div style="font-family:monospace;margin-bottom:4px">${date}</div>${lines.join('<br/>')}`;
      }
    },
    legend: {
      show: false
    },
    grid: {
      left: 6,
      right: 12,
      top: 6,
      bottom: 2,
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: stats.dates,
      boundaryGap: false,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: isDark ? '#38383A' : '#E5E5EA' } },
      axisPointer: { lineStyle: { color: isDark ? '#8E8E93' : '#6C6C70', type: 'dashed', width: 1 } },
      axisLabel: { show: false }
    },
    yAxis: {
      type: 'value',
      min: yMin,
      max: yMax,
      interval: yStep,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: isDark ? '#38383A' : '#E5E5EA', type: 'dashed' } },
      axisLabel: {
        color: isDark ? '#8E8E93' : '#6C6C70',
        fontSize: 10.5,
        fontFamily: monoFont,
        margin: 10,
        formatter: (v: number) => {
          const rounded = Math.abs(v) < 1e-9 ? 0 : Math.round(v * 10) / 10;
          if (rounded === 0) return '0%';
          const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
          return `${rounded > 0 ? '+' : ''}${text}%`;
        }
      }
    },
    series: [
      ...(hasMyAccount
        ? [
            {
              name: '累计收益率',
              type: 'line' as const,
              smooth: true,
              showSymbol: false,
              data: stats.cumPcts,
              lineStyle: { width: 2, color: lineColor },
              itemStyle: { color: lineColor },
              markLine: {
                silent: true,
                symbol: 'none',
                lineStyle: { color: isDark ? '#48484A' : '#D1D1D6', type: 'solid' as const, width: 1 },
                label: { show: false },
                data: [{ yAxis: 0 }]
              },
              areaStyle: {
                color: {
                  type: 'linear' as const,
                  x: 0,
                  y: 0,
                  x2: 0,
                  y2: 1,
                  colorStops: [
                    { offset: 0, color: areaTop },
                    { offset: 1, color: areaBottom }
                  ]
                }
              }
            },
            {
              name: '回撤',
              type: 'line' as const,
              smooth: true,
              showSymbol: false,
              data: stats.drawdownPcts,
              lineStyle: { width: 1.5, type: 'dashed' as const, color: drawdownHex, opacity: 0.78 },
              itemStyle: { color: drawdownHex },
              areaStyle: {
                color: hexToRgba(drawdownHex, 0.12)
              }
            }
          ]
        : []),
      ...(hasSp500
        ? [
            {
              name: '标普500',
              type: 'line' as const,
              smooth: true,
              showSymbol: false,
              connectNulls: false,
              data: stats.sp500Pcts,
              lineStyle: { width: 1.75, color: sp500Hex },
              itemStyle: { color: sp500Hex }
            },
            {
              name: '标普500回撤',
              type: 'line' as const,
              smooth: true,
              showSymbol: false,
              connectNulls: false,
              data: stats.sp500DrawdownPcts,
              lineStyle: { width: 1.5, type: 'dashed' as const, color: sp500Hex, opacity: 0.85 },
              itemStyle: { color: sp500Hex }
            }
          ]
        : []),
      ...(hasNdx
        ? [
            {
              name: '纳指100',
              type: 'line' as const,
              smooth: true,
              showSymbol: false,
              connectNulls: false,
              data: stats.ndxPcts,
              lineStyle: { width: 1.75, color: ndxHex },
              itemStyle: { color: ndxHex }
            },
            {
              name: '纳指100回撤',
              type: 'line' as const,
              smooth: true,
              showSymbol: false,
              connectNulls: false,
              data: stats.ndxDrawdownPcts,
              lineStyle: { width: 1.5, type: 'dashed' as const, color: ndxHex, opacity: 0.85 },
              itemStyle: { color: ndxHex }
            }
          ]
        : [])
    ]
  };

  setEquityOption(option, true);
}

let equityRenderTimer: ReturnType<typeof setTimeout> | null = null;
let lastEquityRenderKey = '';

function scheduleRenderEquityChart(force = false) {
  if (!isDashboardActive.value) return;
  const stats = equityCurveStats.value;
  if (!stats.dates.length) return;
  const key = `${stats.dates.length}|${stats.finalPct.toFixed(2)}|${stats.maxDrawdownPct.toFixed(2)}|${showMyAccount.value}|${showSp500.value}|${stats.sp500FinalPct ?? 'none'}|${stats.sp500MaxDrawdownPct.toFixed(2)}|${showNdx.value}|${stats.ndxFinalPct ?? 'none'}|${stats.ndxMaxDrawdownPct.toFixed(2)}|${chartScaleMode.value}|${theme.value}|${upColor.value}|${downColor.value}`;
  if (!force && key === lastEquityRenderKey) return;

  if (equityRenderTimer) clearTimeout(equityRenderTimer);
  equityRenderTimer = setTimeout(() => {
    if (!isDashboardActive.value || !equityChartEl.value) return;
    renderEquityChart();
    lastEquityRenderKey = key;
  }, 120);
}

const allocationChartEl = ref<HTMLElement | null>(null);
const { setOption: setAllocationOption } = useECharts(allocationChartEl, undefined, (params: any) => {
  const sym = params?.data?.symbol;
  if (sym) {
    openDetailModal(sym);
  }
});

const allocationSlices = computed(() => {
  const quotes = visibleQuotesMap.value;
  const items: {
    name: string;
    value: number;
    symbol?: string;
    isCash?: boolean;
    stockVal?: number;
    optionVal?: number;
  }[] = [];
  let openSum = 0;

  for (const p of openPositions.value) {
    const { stockVal, optionVal, total: val } = calcPositionMarketValue(p, quotes);
    // 将多空所有持仓净值都计入 openSum，确保 cashVal = accountEquity - openSum 反映真实账户现金
    if (Math.abs(val) > 0.01) {
      openSum += val;
    }
    if (val > 0.01) {
      items.push({
        name: p.sym,
        value: Number(val.toFixed(2)),
        symbol: p.sym,
        stockVal: Number(stockVal.toFixed(2)),
        optionVal: Number(optionVal.toFixed(2))
      });
    }
  }

  items.sort((a, b) => b.value - a.value);

  // 超过 8 个标的时合并长尾为「其他」
  let result = items;
  if (items.length > 8) {
    const top = items.slice(0, 7);
    const otherVal = items.slice(7).reduce((acc, it) => acc + it.value, 0);
    result = [...top, { name: '其他', value: Number(otherVal.toFixed(2)) }];
  }

  const cashVal = accountEquity.value - openSum;
  if (cashVal > 0.01) {
    result.push({ name: 'USD', value: Number(cashVal.toFixed(2)), isCash: true });
  }

  return result;
});

function renderAllocationChart() {
  const slices = allocationSlices.value;
  if (!slices.length || !allocationChartEl.value) return;

  const isDark = theme.value === 'dark';
  const privacy = isPrivacyMode.value;
  const containerWidth = allocationChartEl.value.clientWidth || 360;
  const containerHeight = allocationChartEl.value.clientHeight || 240;
  const isNarrow = containerWidth < 420;
  const nameW = isNarrow ? 34 : 40;
  const pctW = isNarrow ? 34 : 38;
  const labelTotalW = nameW + pctW;
  const outerR = Math.round(
    Math.min(containerHeight * 0.28, Math.max(36, containerWidth / 2 - labelTotalW - 22))
  );
  const innerR = Math.round(outerR * 0.62);
  const freeLineSpace = Math.max(10, Math.floor(containerWidth / 2 - outerR - labelTotalW - 10));
  const lineLen1 = Math.min(12, Math.max(5, Math.floor(freeLineSpace * 0.45)));
  const lineLen2 = Math.min(16, Math.max(5, freeLineSpace - lineLen1));
  const palette = ['#007AFF', '#5856D6', '#34C759', '#FF9500', '#FF2D55', '#5AC8FA', '#AF52DE', '#FFCC00', '#8E8E93'];
  const openPosCount = nonCashOpenPositions.value.length;
  const posVal = hasLiveOpenQuotes.value ? totalOpenMarketValue.value : totalOpenCost.value;
  const posPctText = accountEquity.value > 0 ? `${((posVal / accountEquity.value) * 100).toFixed(1)}%` : '-';

  const option: EChartsOption = {
    title: {
      text: posPctText,
      subtext: openPosCount > 0 ? `${openPosCount} 标的` : '纯现金',
      left: 'center',
      top: '41%',
      itemGap: 2,
      textStyle: {
        color: isDark ? '#FFFFFF' : '#000000',
        fontSize: innerR < 40 ? 11 : isNarrow ? 12 : 14,
        fontWeight: 800,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
      },
      subtextStyle: {
        color: isDark ? '#8E8E93' : '#6C6C70',
        fontSize: 10
      }
    },
    tooltip: {
      trigger: 'item',
      backgroundColor: isDark ? '#1C1C1E' : '#ffffff',
      borderColor: isDark ? '#38383A' : '#E5E5EA',
      textStyle: { color: isDark ? '#FFFFFF' : '#000000', fontSize: 12 },
      formatter: (p: any) => {
        const val = Number(p.value || 0);
        const valStr = privacy ? '****' : '$' + formatCurrency(val);
        const d = p.data || {};
        let detail = '';
        if (!d.isCash && d.optionVal != null && Math.abs(d.optionVal) > 0.01) {
          const sNum = Number(d.stockVal || 0);
          const sStr = privacy ? '****' : (sNum >= 0 ? '$' : '-$') + formatCurrency(Math.abs(sNum));
          const oNum = Number(d.optionVal || 0);
          const oStr = privacy ? '****' : (oNum >= 0 ? '$' : '-$') + formatCurrency(Math.abs(oNum));
          detail = `<br/><span style="font-size:11px;opacity:0.8">正股: ${sStr} · 期权: ${oStr}</span>`;
        }
        return `${p.marker} <b>${escapeHtml(p.name)}</b><br/>${d.optionVal ? '净市值' : '市值'}: <b>${valStr}</b> (${p.percent}%)${detail}`;
      }
    },
    legend: {
      type: 'plain',
      bottom: 0,
      left: 4,
      right: 4,
      padding: [2, 0, 0, 0],
      itemWidth: 10,
      itemHeight: 10,
      itemGap: isNarrow ? 6 : 8,
      textStyle: { color: isDark ? '#9d9d9d' : '#616161', fontSize: isNarrow ? 10 : 10.5 }
    },
    series: [
      {
        name: '仓位分配',
        type: 'pie',
        radius: [innerR, outerR],
        center: ['50%', '48%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 5,
          borderColor: isDark ? '#1C1C1E' : '#ffffff',
          borderWidth: 2
        },
        emphasis: {
          scale: true,
          scaleSize: 5,
          labelLine: {
            lineStyle: {
              width: 2,
              opacity: 1
            }
          }
        },
        label: {
          show: true,
          alignTo: 'labelLine',
          distanceToLabelLine: 4,
          minMargin: 6,
          overflow: 'none',
          formatter: (p: any) => `{name|${p.name}}{pct|${Number(p.percent).toFixed(1)}%}`,
          rich: {
            name: {
              width: nameW,
              align: 'left',
              lineHeight: 15,
              fontSize: isNarrow ? 10 : 10.5,
              fontWeight: 700,
              color: isDark ? '#FFFFFF' : '#000000'
            },
            pct: {
              width: pctW,
              align: 'left',
              lineHeight: 15,
              fontSize: isNarrow ? 9.5 : 10,
              fontWeight: 600,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              color: isDark ? '#8E8E93' : '#6C6C70'
            }
          }
        },
        labelLine: {
          length: lineLen1,
          length2: lineLen2,
          smooth: 0.2,
          lineStyle: {
            width: 1.2,
            opacity: 0.65
          }
        },
        data: slices.map((s, idx) => ({
          ...s,
          itemStyle: {
            color: s.isCash ? (isDark ? '#48484A' : '#D1D1D6') : palette[idx % palette.length]
          }
        }))
      }
    ]
  };

  setAllocationOption(option, true);
}

let allocationRenderTimer: ReturnType<typeof setTimeout> | null = null;
let lastAllocationRenderKey = '';
const isAllocationInView = ref(false);
let allocationObserver: IntersectionObserver | null = null;

function scheduleRenderAllocationChart(force = false) {
  if (!isDashboardActive.value || !isAllocationInView.value) return;
  const slices = allocationSlices.value;
  const key = `${slices.map(s => `${s.symbol}:${s.value.toFixed(0)}`).join('|')}|${accountEquity.value.toFixed(0)}|${nonCashOpenPositions.value.length}|${theme.value}|${isPrivacyMode.value}`;
  if (!force && key === lastAllocationRenderKey) return;
  if (allocationRenderTimer) clearTimeout(allocationRenderTimer);
  allocationRenderTimer = setTimeout(() => {
    allocationRenderTimer = null;
    if (!isDashboardActive.value || !isAllocationInView.value || !allocationChartEl.value) return;
    renderAllocationChart();
    lastAllocationRenderKey = key;
  }, 350);
}

const dashboardExportRef = ref<HTMLElement | null>(null);

async function handleExportDashboardImage() {
  try {
    const el = dashboardExportRef.value;
    if (!el) return;
    let chartJustRendered = false;
    if (!lastEquityRenderKey) {
      scheduleRenderEquityChart(true);
      chartJustRendered = true;
    }
    if (!isAllocationInView.value) {
      isAllocationInView.value = true;
      renderAllocationChart();
      chartJustRendered = true;
    }
    if (chartJustRendered) {
      await nextTick();
      await new Promise((resolve) => setTimeout(resolve, 380));
    }
    const { toPng } = await import('html-to-image');
    const bg = theme.value === 'dark' ? '#000000' : '#F2F2F7';
    const padPx = 16;
    const contentW = Math.ceil(el.scrollWidth);
    const contentH = Math.ceil(el.scrollHeight);
    const exportW = contentW + padPx * 2;
    const exportH = contentH + padPx * 2;
    const dataUrl = await toPng(el, {
      width: exportW,
      height: exportH,
      pixelRatio: Math.min(2, Math.max(1.5, window.devicePixelRatio || 2)),
      backgroundColor: bg,
      cacheBust: true,
      style: {
        boxSizing: 'border-box',
        width: `${exportW}px`,
        height: `${exportH}px`,
        padding: `${padPx}px`,
        margin: '0'
      },
      filter: (node) => !(node instanceof HTMLElement && node.dataset.exportIgnore === 'true')
    });
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    const filename = `交易复盘_${stamp}.png`;

    if (isTauriEnv()) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const commaIdx = dataUrl.indexOf(',');
        const dataBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        await invoke<string | null>('save_exported_image', { filename, dataBase64 });
        return;
      } catch (tauriErr) {
        if (String(tauriErr) !== 'use_web_fallback') {
          throw tauriErr;
        }
      }
    }

    const showPicker = (window as unknown as {
      showSaveFilePicker?: (opts: {
        suggestedName?: string;
        types?: { description?: string; accept: Record<string, string[]> }[];
      }) => Promise<{ createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }> }>;
    }).showSaveFilePicker;

    if (typeof showPicker === 'function') {
      try {
        const handle = await showPicker({
          suggestedName: filename,
          types: [{ description: 'PNG 图片', accept: { 'image/png': ['.png'] } }]
        });
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      } catch (pickerErr: unknown) {
        if (pickerErr instanceof DOMException && pickerErr.name === 'AbortError') {
          return;
        }
      }
    }

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.error('导出交易复盘图表失败:', err);
  } finally {
    window.dispatchEvent(new CustomEvent('tradereview:export-dashboard-done'));
  }
}

onMounted(() => {
  window.addEventListener('tradereview:export-dashboard', handleExportDashboardImage);
  scheduleRenderEquityChart(true);
  if (allocationChartEl.value && typeof IntersectionObserver !== 'undefined') {
    allocationObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some(e => e.isIntersecting)) {
          isAllocationInView.value = true;
          scheduleRenderAllocationChart(true);
          allocationObserver?.disconnect();
          allocationObserver = null;
        }
      },
      { rootMargin: '200px' }
    );
    allocationObserver.observe(allocationChartEl.value);
  } else {
    isAllocationInView.value = true;
    scheduleRenderAllocationChart(true);
  }
});

watch(isDashboardActive, (active) => {
  if (active) {
    scheduleRenderEquityChart(!lastEquityRenderKey);
    scheduleRenderAllocationChart(!lastAllocationRenderKey);
  } else {
    if (equityRenderTimer) {
      clearTimeout(equityRenderTimer);
      equityRenderTimer = null;
    }
    if (allocationRenderTimer) {
      clearTimeout(allocationRenderTimer);
      allocationRenderTimer = null;
    }
  }
});

watch([equityCurveStats, showMyAccount, showSp500, showNdx, theme, upColor, downColor], () => {
  scheduleRenderEquityChart();
});

watch([allocationSlices, theme, isPrivacyMode], () => {
  scheduleRenderAllocationChart();
});

onUnmounted(() => {
  window.removeEventListener('tradereview:export-dashboard', handleExportDashboardImage);
  allocationObserver?.disconnect();
  allocationObserver = null;
  if (equityRenderTimer) {
    clearTimeout(equityRenderTimer);
    equityRenderTimer = null;
  }
  if (allocationRenderTimer) {
    clearTimeout(allocationRenderTimer);
    allocationRenderTimer = null;
  }
});
</script>

<style scoped>
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleUp {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.animate-fadeIn {
  animation: fadeIn 0.15s ease-out forwards;
}

.animate-scaleUp {
  animation: scaleUp 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
</style>
