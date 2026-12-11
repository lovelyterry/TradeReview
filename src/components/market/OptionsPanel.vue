<template>
  <div
    :class="[
      'flex flex-col gap-2.5',
      activePanel === 'chain' || activePanel === 'unusual' ? 'flex-1 min-h-0' : ''
    ]"
  >
    <!-- 1. 二级功能子标签（仅保留后端数据支持的模块） -->
    <div class="flex items-center justify-between gap-2 flex-wrap">
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          v-for="tab in subTabs"
          :key="tab.id"
          @click="activePanel = tab.id"
          :class="[
            'px-3 py-1 rounded-[9px] text-xs font-semibold shrink-0 transition active:scale-[0.97] cursor-pointer inline-flex items-center gap-1',
            activePanel === tab.id
              ? 'bg-[#FF9500]/15 dark:bg-[#FF9F0A]/20 text-[#C76B00] dark:text-[#FF9F0A]'
              : 'bg-[#767680]/[0.10] dark:bg-[#2C2C2E] text-[#3C3C43]/75 dark:text-[#EBEBF5]/70 hover:text-black dark:hover:text-white'
          ]"
        >
          <span>{{ tab.label }}</span>
          <span
            v-if="tab.id === 'strategy' && strategyLegs.length > 0"
            class="px-1 py-px rounded-full text-[9px] font-mono-num bg-blue-600 text-white leading-tight"
          >
            {{ strategyLegs.length }}
          </span>
        </button>
      </div>
    </div>

    <!-- 2. Call / Put 多空比例进度条（仅期权链页展示，避免挤压分析/异动/策略首屏空间） -->
    <div
      v-if="activePanel === 'chain' && (calls.length > 0 || puts.length > 0)"
      class="px-2.5 py-2 rounded-[12px] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/60 space-y-1.5 shrink-0"
    >
      <div class="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-700/80">
        <div
          class="h-full bg-emerald-500 transition-all duration-300"
          :style="{ width: `${sentimentStats.callPct}%` }"
        ></div>
        <div
          class="h-full bg-rose-500 transition-all duration-300"
          :style="{ width: `${sentimentStats.putPct}%` }"
        ></div>
      </div>
      <div class="flex items-center justify-between text-[11px] font-mono-num">
        <div class="flex items-center gap-1.5">
          <span class="font-bold text-emerald-600 dark:text-emerald-400">Call</span>
          <span class="font-semibold text-slate-800 dark:text-slate-100">{{ formatContractCount(sentimentStats.callTotal) }}</span>
        </div>

        <button
          @click="ratioMetric = ratioMetric === 'volume' ? 'oi' : 'volume'"
          class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition cursor-pointer text-slate-700 dark:text-slate-200 font-semibold"
          title="点击切换按成交量或未平仓量(OI)统计"
        >
          <span>{{ sentimentStats.callRatio }} : {{ sentimentStats.putRatio }}</span>
          <span class="text-[9px] px-1 py-px rounded bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-300 font-sans">
            {{ ratioMetric === 'volume' ? '量' : 'OI' }}
          </span>
        </button>

        <div class="flex items-center gap-1.5">
          <span class="font-semibold text-slate-800 dark:text-slate-100">{{ formatContractCount(sentimentStats.putTotal) }}</span>
          <span class="font-bold text-rose-600 dark:text-rose-400">Put</span>
        </div>
      </div>
    </div>

    <!-- 3. 横向到期日卡片栏（带周度 W 角标与剩余天数） -->
    <div v-if="expirations.length > 0" class="flex items-center gap-1 min-w-0">
      <button
        @click="scrollExpiryStrip(-240)"
        class="hidden sm:inline-flex items-center justify-center w-6 h-8 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 text-xs font-bold shrink-0 cursor-pointer border border-slate-200/70 dark:border-slate-700/70"
        title="向左滚动到期日"
      >
        &lsaquo;
      </button>
      <div
        ref="expiryStripRef"
        class="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0 py-0.5"
      >
        <button
          v-for="item in expirationMetaList"
          :key="item.exp"
          @click="$emit('select-expiry', item.exp)"
          :class="[
            'px-2.5 py-1.5 rounded-lg border text-xs shrink-0 transition cursor-pointer font-mono-num flex items-center gap-1',
            selectedExpiry === item.exp
              ? 'bg-[#007AFF] dark:bg-[#0A84FF] border-transparent text-white shadow-[0_1px_3px_rgba(0,122,255,0.3)] font-bold'
              : 'bg-white dark:bg-[#1C1C1E] border-black/[0.07] dark:border-white/[0.1] text-[#3C3C43] dark:text-[#EBEBF5]/80 hover:border-[#007AFF]/50 dark:hover:border-[#0A84FF]/50'
          ]"
        >
          <span
            v-if="activePanel === 'strategy' && item.isGolden"
            class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
            title="21~45天 卖方 Theta 衰减黄金窗口"
          ></span>
          <span>
            {{ item.shortLabel }}<sup
              v-if="item.isWeekly"
              :class="[
                'text-[9px] ml-0.5 font-sans font-bold',
                selectedExpiry === item.exp ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'
              ]"
            >W</sup>
          </span>
          <span
            :class="[
              'text-[10px]',
              selectedExpiry === item.exp ? 'text-slate-300' : 'text-slate-400 dark:text-slate-500'
            ]"
          >
            ({{ item.dte }}天)
          </span>
        </button>
      </div>
      <button
        @click="scrollExpiryStrip(240)"
        class="hidden sm:inline-flex items-center justify-center w-6 h-8 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 text-xs font-bold shrink-0 cursor-pointer border border-slate-200/70 dark:border-slate-700/70"
        title="向右滚动到期日"
      >
        &rsaquo;
      </button>
    </div>

    <!-- 4. 加载/错误状态 -->
    <div v-if="loading" class="py-16 text-center text-xs text-slate-400">
      正在加载 {{ symbol }} 期权链...
    </div>
    <div v-else-if="error" class="py-16 text-center text-xs text-rose-500">
      {{ error }}
    </div>
    <div v-else-if="calls.length === 0 && puts.length === 0" class="py-16 text-center text-xs text-slate-400">
      当前标的暂无可用期权链数据
    </div>

    <!-- ========================================== -->
    <!-- 子视图 A：期权链 (Futu T 型 & 单边)        -->
    <!-- ========================================== -->
    <template v-else-if="activePanel === 'chain'">
      <!-- 筛选与 ATM IV / 预期波动 / 延时 / 列设置行 -->
      <div class="relative flex items-center justify-between gap-2 flex-wrap py-1">
        <!-- 全部 / 看涨 / 看跌 -->
        <div class="flex items-center gap-3 text-xs font-semibold">
          <button
            v-for="side in sideOptions"
            :key="side.id"
            @click="sideFilter = side.id"
            :class="[
              'pb-1 border-b-2 transition cursor-pointer',
              sideFilter === side.id
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            ]"
          >
            {{ side.label }}
          </button>
        </div>

        <!-- 右侧：ATM IV (±预期波动) + 延时 + 列设置 -->
        <div class="flex items-center gap-2 text-[11px] font-mono-num">
          <span
            v-if="expectedMoveInfo.atmIv != null || expectedMoveInfo.expectedMove != null"
            class="text-slate-700 dark:text-slate-200 font-semibold"
            :title="`基于平值行权价 ${expectedMoveInfo.atmStrike ?? '-'} 估算：ATM IV 与到期预期波动区间`"
          >
            <template v-if="expectedMoveInfo.atmIv != null">
              {{ (expectedMoveInfo.atmIv * 100).toFixed(2) }}%
            </template>
            <template v-if="expectedMoveInfo.expectedMove != null">
              <span class="text-slate-500 dark:text-slate-400 ml-1">
                (±{{ expectedMoveInfo.expectedMove.toFixed(2) }})
              </span>
            </template>
          </span>

          <span
            class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700/80 text-slate-500 dark:text-slate-400 text-[10px] font-sans"
            title="Yahoo Finance 期权链数据通常有约 15 分钟延时"
          >
            延时
          </span>

          <!-- 列配置按钮 -->
          <button
            @click.stop="showColumnConfig = !showColumnConfig"
            :class="[
              'p-1 rounded-md transition cursor-pointer',
              showColumnConfig
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60'
            ]"
            title="自定义期权链显示列"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>

          <!-- 列配置浮层 -->
          <div
            v-if="showColumnConfig"
            @click.stop
            class="absolute right-0 top-8 z-30 w-56 max-w-[calc(100vw-2rem)] p-3 rounded-[16px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] shadow-[0_12px_36px_rgba(0,0,0,0.18)] space-y-2 font-sans"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-800 dark:text-slate-100">自定义显示列</span>
              <button
                @click="resetColumns"
                class="text-[10px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                恢复默认
              </button>
            </div>
            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
              <label
                v-for="col in ALL_COLUMNS"
                :key="col.key"
                class="flex items-center gap-1.5 px-1.5 py-1 rounded hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer select-none text-slate-700 dark:text-slate-200"
              >
                <input
                  type="checkbox"
                  :checked="visibleColumns.includes(col.key)"
                  @change="toggleColumn(col.key)"
                  class="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                />
                <span>{{ col.label }}</span>
              </label>
            </div>
            <div class="text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-700">
              希腊字母由 Black-Scholes 模型基于 IV 实时估算
            </div>
          </div>
        </div>
      </div>

      <!-- T 型对称期权链 (ALL 模式) -->
      <div
        v-if="sideFilter === 'ALL'"
        class="relative flex-1 min-h-[220px] sm:min-h-[280px] flex flex-col border border-black/[0.06] dark:border-white/[0.08] rounded-[14px] overflow-hidden bg-white dark:bg-slate-900/60"
      >
        <div
          class="flex-1 min-h-0 flex flex-col relative"
        >
          <!-- 固定表头：左侧 Call 独立横向滚动 | 中间行权价固定 | 右侧 Put 独立横向滚动 -->
          <div class="flex items-stretch shrink-0 border-b border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900 text-[11px] font-mono-num text-slate-400 z-20">
            <div ref="callHeadRef" class="flex-1 min-w-0 overflow-hidden">
              <table class="w-max min-w-full table-fixed border-collapse ml-auto">
                <colgroup>
                  <col
                    v-for="col in callDisplayColumns"
                    :key="'ch-col-' + col.key"
                    :style="{ width: getTChainColWidth(col.key) + 'px' }"
                  />
                </colgroup>
                <thead>
                  <tr class="h-[34px]">
                    <th
                      v-for="col in callDisplayColumns"
                      :key="'ch-' + col.key"
                      class="px-2 py-0 text-right font-medium whitespace-nowrap"
                    >
                      {{ col.label }}
                    </th>
                  </tr>
                </thead>
              </table>
            </div>

            <div class="w-[72px] sm:w-[82px] shrink-0 h-[34px] flex items-center justify-center font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-x border-slate-200/80 dark:border-slate-700/80 whitespace-nowrap">
              行权价
            </div>

            <div ref="putHeadRef" class="flex-1 min-w-0 overflow-hidden">
              <table class="w-max min-w-full table-fixed border-collapse">
                <colgroup>
                  <col
                    v-for="col in putDisplayColumns"
                    :key="'ph-col-' + col.key"
                    :style="{ width: getTChainColWidth(col.key) + 'px' }"
                  />
                </colgroup>
                <thead>
                  <tr class="h-[34px]">
                    <th
                      v-for="col in putDisplayColumns"
                      :key="'ph-' + col.key"
                      class="px-2 py-0 text-left font-medium whitespace-nowrap"
                    >
                      {{ col.label }}
                    </th>
                  </tr>
                </thead>
              </table>
            </div>
          </div>

          <!-- 纵向共享滚动区：中间行权价水平固定，Call / Put 各自独立左右滑动 -->
          <div
            ref="chainScrollRef"
            class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden relative"
          >
            <div class="flex items-stretch w-full text-[11px] font-mono-num">
              <!-- Call 侧表格 -->
              <div
                ref="callBodyRef"
                v-drag-scroll
                @scroll="syncCallScroll"
                class="flex-1 min-w-0 overflow-x-auto table-scroll-x"
              >
                <table class="w-max min-w-full table-fixed border-collapse ml-auto">
                  <colgroup>
                    <col
                      v-for="col in callDisplayColumns"
                      :key="'cb-col-' + col.key"
                      :style="{ width: getTChainColWidth(col.key) + 'px' }"
                    />
                  </colgroup>
                  <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
                    <template v-for="(row, idx) in visibleTChainRows" :key="'c-row-' + row.strike">
                      <tr v-if="visibleSpotDividerIndex === idx" class="border-0 h-[22px]">
                        <td :colspan="callDisplayColumns.length" class="p-0 relative h-[22px] bg-transparent">
                          <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-400/70 dark:bg-slate-500/80"></div>
                        </td>
                      </tr>
                      <tr class="group h-[34px]">
                        <td
                          v-for="col in callDisplayColumns"
                          :key="'c-' + row.strike + '-' + col.key"
                          @pointerdown="row.call && onChainCellPointerDown(row.call, $event)"
                          @pointermove="onChainCellPointerMove($event)"
                          @pointerup="onChainCellPointerUp"
                          @pointercancel="onChainCellPointerUp"
                          @click="row.call && handleChainCellClick(row.call)"
                          :class="[
                            'px-2 py-0 h-[34px] text-right whitespace-nowrap',
                            row.call ? 'cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-700/50' : '',
                            row.call?.inTheMoney
                              ? 'bg-blue-50/70 dark:bg-slate-800/80'
                              : 'bg-white dark:bg-slate-900/40',
                            getCellColorClass(col.key, 'CALL', row.call)
                          ]"
                        >
                          {{ formatCellValue(col.key, row.call, row.callGreeks) }}
                        </td>
                      </tr>
                    </template>
                    <tr v-if="spotPrice != null && visibleSpotDividerIndex === visibleTChainRows.length" class="border-0 h-[22px]">
                      <td :colspan="callDisplayColumns.length" class="p-0 relative h-[22px] bg-transparent">
                        <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-400/70 dark:bg-slate-500/80"></div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- 中间固定行权价列 -->
              <div class="w-[72px] sm:w-[82px] shrink-0 border-x border-slate-200/70 dark:border-slate-700/70 divide-y divide-slate-100 dark:divide-slate-800/80 bg-slate-50 dark:bg-slate-900/90">
                <template v-for="(row, idx) in visibleTChainRows" :key="'s-row-' + row.strike">
                  <div
                    v-if="visibleSpotDividerIndex === idx"
                    ref="spotDividerRef"
                    class="relative h-[22px] flex justify-center items-center border-0!"
                  >
                    <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-400/70 dark:bg-slate-500/80"></div>
                    <span class="relative z-10 px-2 py-0.5 rounded-full text-[10.5px] font-bold font-mono-num bg-slate-200 dark:bg-slate-300 text-slate-900 shadow-xs whitespace-nowrap">
                      {{ formatSpotPrice(spotPrice!) }}
                    </span>
                  </div>
                  <div
                    :class="[
                      'h-[34px] px-1.5 flex items-center justify-center font-bold whitespace-nowrap',
                      row.isAtm
                        ? 'bg-slate-200/80 dark:bg-slate-700/90 text-slate-900 dark:text-white'
                        : 'bg-slate-50 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100'
                    ]"
                  >
                    {{ formatStrike(row.strike) }}
                  </div>
                </template>
                <div
                  v-if="spotPrice != null && visibleSpotDividerIndex === visibleTChainRows.length"
                  ref="spotDividerRef"
                  class="relative h-[22px] flex justify-center items-center border-0!"
                >
                  <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-400/70 dark:bg-slate-500/80"></div>
                  <span class="relative z-10 px-2 py-0.5 rounded-full text-[10.5px] font-bold font-mono-num bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 border border-transparent dark:border-slate-500/80 shadow-xs whitespace-nowrap">
                    {{ formatSpotPrice(spotPrice) }}
                  </span>
                </div>
              </div>

              <!-- Put 侧表格 -->
              <div
                ref="putBodyRef"
                v-drag-scroll
                @scroll="syncPutScroll"
                class="flex-1 min-w-0 overflow-x-auto table-scroll-x"
              >
                <table class="w-max min-w-full table-fixed border-collapse">
                  <colgroup>
                    <col
                      v-for="col in putDisplayColumns"
                      :key="'pb-col-' + col.key"
                      :style="{ width: getTChainColWidth(col.key) + 'px' }"
                    />
                  </colgroup>
                  <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
                    <template v-for="(row, idx) in visibleTChainRows" :key="'p-row-' + row.strike">
                      <tr v-if="visibleSpotDividerIndex === idx" class="border-0 h-[22px]">
                        <td :colspan="putDisplayColumns.length" class="p-0 relative h-[22px] bg-transparent">
                          <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-400/70 dark:bg-slate-500/80"></div>
                        </td>
                      </tr>
                      <tr class="group h-[34px]">
                        <td
                          v-for="col in putDisplayColumns"
                          :key="'p-' + row.strike + '-' + col.key"
                          @pointerdown="row.put && onChainCellPointerDown(row.put, $event)"
                          @pointermove="onChainCellPointerMove($event)"
                          @pointerup="onChainCellPointerUp"
                          @pointercancel="onChainCellPointerUp"
                          @click="row.put && handleChainCellClick(row.put)"
                          :class="[
                            'px-2 py-0 h-[34px] text-left whitespace-nowrap',
                            row.put ? 'cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-700/50' : '',
                            row.put?.inTheMoney
                              ? 'bg-blue-50/70 dark:bg-slate-800/80'
                              : 'bg-white dark:bg-slate-900/40',
                            getCellColorClass(col.key, 'PUT', row.put)
                          ]"
                        >
                          {{ formatCellValue(col.key, row.put, row.putGreeks) }}
                        </td>
                      </tr>
                    </template>
                    <tr v-if="spotPrice != null && visibleSpotDividerIndex === visibleTChainRows.length" class="border-0 h-[22px]">
                      <td :colspan="putDisplayColumns.length" class="p-0 relative h-[22px] bg-transparent">
                        <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-400/70 dark:bg-slate-500/80"></div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div
              v-if="!showAllStrikes && tChainRows.length > visibleTChainRows.length"
              class="py-2 text-center border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50"
            >
              <button
                type="button"
                @click="showAllStrikes = true"
                class="px-3 py-1 rounded-lg text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer transition"
              >
                展开全部 {{ tChainRows.length }} 档行权价（当前展示现价附近 {{ visibleTChainRows.length }} 档）
              </button>
            </div>
          </div>
        </div>

        <!-- 右下角一键居中定位到现价按钮 -->
        <button
          v-if="spotPrice != null"
          @click="scrollToSpot(true)"
          class="absolute right-3 bottom-3 z-20 w-8 h-8 rounded-full bg-white/90 dark:bg-[#2C2C2E]/90 backdrop-blur-md hover:bg-white dark:hover:bg-[#3A3A3C] text-black dark:text-white border border-black/[0.06] dark:border-white/[0.1] shadow-[0_4px_16px_rgba(0,0,0,0.14)] active:scale-95 flex items-center justify-center transition cursor-pointer"
          title="回到标的现价行"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
      </div>

      <!-- 单边模式（CALL 或 PUT） -->
      <div
        v-else
        class="relative flex-1 min-h-[220px] sm:min-h-[280px] flex flex-col border border-black/[0.06] dark:border-white/[0.08] rounded-[14px] overflow-hidden bg-white dark:bg-slate-900/60"
      >
        <div ref="chainScrollRef" v-drag-scroll class="flex-1 min-h-0 overflow-y-auto table-scroll-x">
          <table class="w-full text-[11px] font-mono-num text-right border-collapse">
            <thead class="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 text-slate-400 border-b border-slate-200 dark:border-slate-700/80">
              <tr>
                <th class="sticky left-0 z-30 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-left font-semibold text-slate-600 dark:text-slate-300">行权价</th>
                <th
                  v-for="col in singleSideColumns"
                  :key="'sh-' + col.key"
                  class="px-2.5 py-2 font-medium whitespace-nowrap"
                >
                  {{ col.label }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              <template v-for="(item, idx) in visibleSingleSideRows" :key="item.contract.strike">
                <tr v-if="visibleSingleSpotDividerIndex === idx" ref="spotDividerRef" class="border-0">
                  <td :colspan="singleSideColumns.length + 1" class="p-0 relative h-5">
                    <div class="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-400/70 dark:bg-slate-500/80"></div>
                    <div class="relative z-10 flex justify-center items-center h-full">
                      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono-num bg-slate-200 dark:bg-slate-300 text-slate-900 shadow-xs">
                        现价 {{ formatSpotPrice(spotPrice!) }}
                      </span>
                    </div>
                  </td>
                </tr>

                <tr
                  @click="openContractDetail(item.contract)"
                  :class="[
                    'cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-700/50',
                    item.contract.inTheMoney
                      ? 'bg-blue-50/70 dark:bg-slate-800/80'
                      : 'bg-white dark:bg-slate-900/40'
                  ]"
                >
                  <td
                    :class="[
                      'sticky left-0 z-10 px-3 py-2 text-left font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap',
                      item.contract.inTheMoney
                        ? 'bg-blue-50 dark:bg-slate-800'
                        : 'bg-white dark:bg-slate-900'
                    ]"
                  >
                    {{ formatStrike(item.contract.strike) }}
                    <span
                      v-if="item.contract.inTheMoney"
                      class="ml-1 text-[9px] px-1 py-px rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-sans font-semibold"
                    >
                      实值
                    </span>
                  </td>
                  <td
                    v-for="col in singleSideColumns"
                    :key="'sc-' + item.contract.strike + '-' + col.key"
                    :class="['px-2.5 py-2 whitespace-nowrap', getCellColorClass(col.key, sideFilter, item.contract)]"
                  >
                    {{ formatCellValue(col.key, item.contract, item.greeks) }}
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
          <div
            v-if="!showAllStrikes && singleSideRows.length > visibleSingleSideRows.length"
            class="py-2 text-center border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50"
          >
            <button
              type="button"
              @click="showAllStrikes = true"
              class="px-3 py-1 rounded-lg text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer transition"
            >
              展开全部 {{ singleSideRows.length }} 档行权价（当前展示现价附近 {{ visibleSingleSideRows.length }} 档）
            </button>
          </div>
        </div>
      </div>

      <!-- 合约详情卡片（点击任意行弹出/展示） -->
      <div
        v-if="selectedContract"
        class="p-3.5 rounded-[14px] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/60 border border-black/[0.05] dark:border-white/[0.08] space-y-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span
              :class="[
                'px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0',
                selectedContract.side === 'CALL'
                  ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300'
              ]"
            >
              {{ selectedContract.side === 'CALL' ? 'CALL 看涨' : 'PUT 看跌' }}
            </span>
            <span class="text-xs font-bold font-mono text-slate-900 dark:text-white truncate">
              {{ selectedContract.contractSymbol || `${symbol} ${selectedContract.expirationDate} ${formatStrike(selectedContract.strike)}` }}
            </span>
            <span
              v-if="selectedContract.inTheMoney"
              class="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-semibold shrink-0"
            >
              实值 ITM
            </span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button
              @click="addLegFromContract(selectedContract, payoffIsLong)"
              class="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-600 hover:bg-blue-700 text-white transition cursor-pointer"
              title="将当前合约加入多腿策略模拟器"
            >
              + 加入策略
            </button>
            <div class="inline-flex bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-md text-[10px] font-semibold">
              <button
                @click="payoffIsLong = true"
                :class="[
                  'px-2 py-0.5 rounded cursor-pointer transition',
                  payoffIsLong ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs' : 'text-slate-500'
                ]"
              >
                买入
              </button>
              <button
                @click="payoffIsLong = false"
                :class="[
                  'px-2 py-0.5 rounded cursor-pointer transition',
                  !payoffIsLong ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-2xs' : 'text-slate-500'
                ]"
              >
                卖出
              </button>
            </div>
            <button
              @click="selectedContract = null"
              class="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-sm px-1 cursor-pointer"
            >
              &times;
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-num">
          <div class="p-2 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
            <div class="text-[10px] text-slate-400 font-sans">最新 / 买一 / 卖一</div>
            <div class="font-bold text-slate-900 dark:text-white mt-0.5">
              {{ formatPrice(selectedContract.price) }}
              <span class="text-[10px] font-normal text-slate-400 ml-1">
                ({{ formatPrice(selectedContract.bid) }}/{{ formatPrice(selectedContract.ask) }})
              </span>
            </div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
            <div class="text-[10px] text-slate-400 font-sans">成交量 / 未平仓 (OI)</div>
            <div class="font-bold text-slate-900 dark:text-white mt-0.5">
              {{ formatCompactInt(selectedContract.volume) }} / {{ formatCompactInt(selectedContract.openInterest) }}
            </div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
            <div class="text-[10px] text-slate-400 font-sans">隐含波动率 (IV)</div>
            <div class="font-bold text-purple-600 dark:text-purple-400 mt-0.5">
              {{ selectedContract.impliedVolatility != null ? `${(selectedContract.impliedVolatility * 100).toFixed(2)}%` : '-' }}
            </div>
          </div>
          <div class="p-2 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
            <div class="text-[10px] text-slate-400 font-sans">盈亏平衡点 (BE)</div>
            <div class="font-bold text-slate-900 dark:text-white mt-0.5">
              {{ selectedContractGreeks?.breakeven != null ? `$${selectedContractGreeks.breakeven.toFixed(2)}` : '-' }}
            </div>
          </div>
        </div>

        <div v-if="selectedContractGreeks" class="grid grid-cols-3 sm:grid-cols-6 gap-2 text-[11px] font-mono-num">
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">Delta</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ fmtGreek(selectedContractGreeks.delta, 3) }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">Gamma</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ fmtGreek(selectedContractGreeks.gamma, 4) }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">Theta /天</span>
            <span class="font-semibold text-rose-600 dark:text-rose-400">{{ fmtGreek(selectedContractGreeks.theta, 3) }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">Vega /1%</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ fmtGreek(selectedContractGreeks.vega, 3) }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">内在价值</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ formatPrice(selectedContractGreeks.intrinsic) }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">时间价值</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ formatPrice(selectedContractGreeks.timeValue) }}</span>
          </div>
        </div>

        <!-- 进阶合约指标：杠杆 / 溢价率 / 价差率 / 卖方年化 / 触及概率 + 二阶 Greeks -->
        <div v-if="selectedContractGreeks" class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-[11px] font-mono-num">
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">有效杠杆 (Ω)</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ selectedContractGreeks.leverage != null ? `${selectedContractGreeks.leverage.toFixed(1)}x` : '-' }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">溢价率</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ selectedContractGreeks.premiumPct != null ? `${selectedContractGreeks.premiumPct.toFixed(2)}%` : '-' }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">买卖价差率</span>
            <span
              :class="[
                'font-semibold',
                (selectedContractGreeks.spreadPct ?? 0) > 10
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-800 dark:text-slate-100'
              ]"
            >
              {{ selectedContractGreeks.spreadPct != null ? `${selectedContractGreeks.spreadPct.toFixed(1)}%` : '-' }}
            </span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">卖方年化</span>
            <span class="font-semibold text-emerald-600 dark:text-emerald-400">
              {{ selectedContractGreeks.sellerAnnualizedYieldPct != null ? `${selectedContractGreeks.sellerAnnualizedYieldPct.toFixed(1)}%` : '-' }}
            </span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60">
            <span class="text-slate-400 font-sans block text-[10px]">触及概率 (PoT)</span>
            <span class="font-semibold text-blue-600 dark:text-blue-400">{{ selectedContractGreeks.potPct != null ? `${selectedContractGreeks.potPct.toFixed(1)}%` : '-' }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60" title="IV 每变化 1% 对 Delta 的影响">
            <span class="text-slate-400 font-sans block text-[10px]">Vanna</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ fmtGreek(selectedContractGreeks.vanna, 4) }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60" title="每日时间流逝对 Delta 的衰减">
            <span class="text-slate-400 font-sans block text-[10px]">Charm /天</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ fmtGreek(selectedContractGreeks.charm, 4) }}</span>
          </div>
          <div class="px-2 py-1.5 rounded bg-white/80 dark:bg-slate-800/60" title="IV 每变化 1% 对 Vega 的二阶影响">
            <span class="text-slate-400 font-sans block text-[10px]">Volga</span>
            <span class="font-semibold text-slate-800 dark:text-slate-100">{{ fmtGreek(selectedContractGreeks.volga, 4) }}</span>
          </div>
        </div>

        <!-- 合约盈亏图 (Payoff Diagram) + 最大盈亏 + 胜率估算 (PoP) -->
        <div v-if="selectedPayoff" class="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
            <span class="text-xs font-bold font-sans text-slate-700 dark:text-slate-200">
              单张盈亏模拟 (100股 · {{ payoffIsLong ? '买方' : '卖方' }})
            </span>
            <div class="flex flex-wrap items-center gap-3">
              <span class="text-slate-500 dark:text-slate-400">
                最大盈利:
                <b class="text-emerald-600 dark:text-emerald-400">
                  {{ selectedPayoff.maxProfit != null ? `+$${selectedPayoff.maxProfit.toFixed(0)}` : '无限' }}
                </b>
              </span>
              <span class="text-slate-500 dark:text-slate-400">
                最大亏损:
                <b class="text-rose-600 dark:text-rose-400">
                  {{ selectedPayoff.maxLoss != null ? `-$${Math.abs(selectedPayoff.maxLoss).toFixed(0)}` : '无限' }}
                </b>
              </span>
              <span v-if="selectedPayoff.popPct != null" class="text-slate-500 dark:text-slate-400">
                盈利概率 (PoP):
                <b class="text-blue-600 dark:text-blue-400">{{ selectedPayoff.popPct.toFixed(1) }}%</b>
              </span>
            </div>
          </div>
          <div class="w-full">
            <div ref="payoffChartEl" class="w-full h-44 sm:h-48"></div>
          </div>
        </div>
      </div>
    </template>

    <!-- ========================================== -->
    <!-- 子视图 B：期权分析 (GEX / IV-HV / 分布 / 期限) -->
    <!-- ========================================== -->
    <template v-else-if="activePanel === 'analysis'">
      <!-- 核心统计指标条（宽屏 6 列单行紧凑展示，让下方 2×2 图表直接落入首屏） -->
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
          <div class="text-[10.5px] text-slate-400 truncate">看跌看涨比</div>
          <div class="text-sm font-bold font-mono-num text-slate-900 dark:text-white mt-0.5 truncate">
            {{ analysisSummary.pcrVolume != null ? analysisSummary.pcrVolume.toFixed(2) : '-' }}
            <span class="text-[11px] font-normal text-slate-400 mx-0.5">/</span>
            {{ analysisSummary.pcrOi != null ? analysisSummary.pcrOi.toFixed(2) : '-' }}
          </div>
          <div class="text-[10px] text-slate-400 mt-0.5 font-mono-num truncate">
            C {{ formatCompactInt(analysisSummary.callOi) }} · P {{ formatCompactInt(analysisSummary.putOi) }}
          </div>
        </div>

        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
          <div class="text-[10.5px] text-slate-400 truncate">最大痛点</div>
          <div class="text-sm font-bold font-mono-num text-amber-600 dark:text-amber-400 mt-0.5 truncate">
            {{ maxPainResult ? `$${formatStrike(maxPainResult.strike)}` : '-' }}
          </div>
          <div v-if="maxPainResult && spotPrice" class="text-[10px] text-slate-400 mt-0.5 font-mono-num truncate">
            距现价 {{ ((maxPainResult.strike - spotPrice) / spotPrice * 100 >= 0 ? '+' : '') }}{{ ((maxPainResult.strike - spotPrice) / spotPrice * 100).toFixed(2) }}%
          </div>
        </div>

        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
          <div class="text-[10.5px] text-slate-400 truncate">预期波动</div>
          <div class="text-sm font-bold font-mono-num text-purple-600 dark:text-purple-400 mt-0.5 truncate">
            {{ expectedMoveInfo.expectedMove != null ? `±$${expectedMoveInfo.expectedMove.toFixed(2)}` : '-' }}
          </div>
          <div v-if="sigmaRanges" class="text-[10px] text-slate-400 mt-0.5 font-mono-num truncate" :title="`2σ(95%): $${sigmaRanges.twoSigmaLow.toFixed(1)} ~ $${sigmaRanges.twoSigmaHigh.toFixed(1)}`">
            1σ: ${{ sigmaRanges.oneSigmaLow.toFixed(1) }}~${{ sigmaRanges.oneSigmaHigh.toFixed(1) }}
          </div>
        </div>

        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
          <div class="text-[10.5px] text-slate-400 truncate">看涨 / 看跌筹码墙</div>
          <div class="text-sm font-bold font-mono-num mt-0.5 flex items-center gap-1 truncate">
            <span class="text-emerald-600 dark:text-emerald-400">{{ gexSummary.callWall != null ? `$${formatStrike(gexSummary.callWall)}` : '-' }}</span>
            <span class="text-[11px] font-normal text-slate-400">/</span>
            <span class="text-rose-600 dark:text-rose-400">{{ gexSummary.putWall != null ? `$${formatStrike(gexSummary.putWall)}` : '-' }}</span>
          </div>
          <div class="text-[10px] text-slate-400 mt-0.5 font-mono-num truncate">
            {{ formatCompactInt(gexSummary.callWallOi) }} / {{ formatCompactInt(gexSummary.putWallOi) }}
          </div>
        </div>

        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10.5px] text-slate-400 truncate">净 Gamma 敞口</span>
            <span v-if="gexSummary.gammaFlip != null" class="text-[9.5px] font-mono-num font-bold text-amber-600 dark:text-amber-400 shrink-0">
              翻转 ${{ gexSummary.gammaFlip.toFixed(0) }}
            </span>
          </div>
          <div
            :class="[
              'text-sm font-bold font-mono-num mt-0.5 truncate',
              gexSummary.totalNetGex >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            ]"
          >
            {{ gexSummary.totalNetGex >= 0 ? '+' : '' }}${{ gexSummary.totalNetGex.toFixed(2) }}M
          </div>
          <div class="text-[10px] text-slate-400 mt-0.5 font-mono-num truncate">
            DEX {{ gexSummary.totalNetDex >= 0 ? '+' : '' }}${{ gexSummary.totalNetDex.toFixed(1) }}M
          </div>
        </div>

        <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 min-w-0">
          <div class="flex items-center justify-between gap-1">
            <span class="text-[10.5px] text-slate-400 truncate">隐波与历史波动率</span>
            <span
              v-if="ivHvValuation"
              :class="[
                'text-[9px] px-1 py-px rounded font-semibold shrink-0',
                ivHvValuation.tone === 'expensive'
                  ? 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300'
                  : ivHvValuation.tone === 'cheap'
                    ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              ]"
            >
              {{ ivHvValuation.tone === 'expensive' ? '偏贵' : ivHvValuation.tone === 'cheap' ? '便宜' : '中性' }}
            </span>
          </div>
          <div class="text-sm font-bold font-mono-num text-slate-900 dark:text-white mt-0.5 truncate">
            {{ expectedMoveInfo.atmIv != null ? `${(expectedMoveInfo.atmIv * 100).toFixed(1)}%` : '-' }}
            <span class="text-[10px] font-normal text-slate-400">/</span>
            <span class="text-blue-600 dark:text-blue-400">{{ hv20 != null ? `${(hv20 * 100).toFixed(1)}%` : (hvLoading ? '...' : '-') }}</span>
          </div>
          <div class="text-[10px] text-slate-400 mt-0.5 font-mono-num truncate">
            <template v-if="skew25Delta">
              25Δ偏度 {{ skew25Delta.skewPts >= 0 ? '+' : '' }}{{ skew25Delta.skewPts.toFixed(1) }}%
            </template>
            <template v-else>
              HV60 {{ hv60 != null ? `${(hv60 * 100).toFixed(1)}%` : '-' }}
            </template>
          </div>
        </div>
      </div>

      <!-- 4 张核心分析图表（桌面端 2×2 整齐网格，统一高度与坐标轴对齐） -->
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <!-- 图表 1：未平仓 / 成交量行权价分布（带现价 & Max Pain 标线） -->
        <div class="p-3 rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 space-y-2">
          <div class="flex items-center justify-between gap-2 h-6">
            <div class="text-xs font-bold text-slate-800 dark:text-slate-100">
              各行权价看涨看跌分布
            </div>
            <div class="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md text-[11px] font-semibold">
              <button
                @click="distChartMetric = 'oi'"
                :class="[
                  'px-2 py-0.5 rounded cursor-pointer transition',
                  distChartMetric === 'oi' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                ]"
              >
                未平仓
              </button>
              <button
                @click="distChartMetric = 'volume'"
                :class="[
                  'px-2 py-0.5 rounded cursor-pointer transition',
                  distChartMetric === 'volume' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                ]"
              >
                成交量
              </button>
            </div>
          </div>
          <div class="w-full">
            <div ref="distChartEl" class="w-full h-56"></div>
          </div>
        </div>

        <!-- 图表 2：Gamma / Delta 敞口分布 -->
        <div class="p-3 rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 space-y-2">
          <div class="flex items-center justify-between gap-2 h-6">
            <div class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
              {{ exposureChartMetric === 'gex' ? 'Gamma 敞口分布' : 'Delta 敞口分布' }}
            </div>
            <div class="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md text-[11px] font-semibold shrink-0">
              <button
                @click="exposureChartMetric = 'gex'"
                :class="[
                  'px-2 py-0.5 rounded cursor-pointer transition',
                  exposureChartMetric === 'gex' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                ]"
              >
                GEX
              </button>
              <button
                @click="exposureChartMetric = 'dex'"
                :class="[
                  'px-2 py-0.5 rounded cursor-pointer transition',
                  exposureChartMetric === 'dex' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                ]"
              >
                DEX
              </button>
            </div>
          </div>
          <div class="w-full">
            <div ref="gexChartEl" class="w-full h-56"></div>
          </div>
        </div>

        <!-- 图表 3：隐含波动率偏度曲线 -->
        <div class="p-3 rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 space-y-2">
          <div class="flex items-center justify-between gap-2 h-6">
            <div class="text-xs font-bold text-slate-800 dark:text-slate-100">
              隐含波动率偏度曲线
            </div>
            <span class="text-[10px] text-slate-400">现价 ±25%</span>
          </div>
          <div class="w-full">
            <div ref="ivChartEl" class="w-full h-56"></div>
          </div>
        </div>

        <!-- 图表 4：波动率期限结构 -->
        <div class="p-3 rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 space-y-2">
          <div class="flex items-center justify-between gap-2 h-6">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                波动率期限结构
              </span>
              <span
                v-if="termStructureState"
                :class="[
                  'text-[10px] px-1.5 py-px rounded font-semibold shrink-0',
                  termStructureState.isBackwardation
                    ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                    : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                ]"
              >
                {{ termStructureState.isBackwardation ? '近月倒挂' : '正常升水' }}
              </span>
            </div>
            <span v-if="termLoading" class="text-[10px] text-slate-400 shrink-0">加载中...</span>
          </div>
          <div class="relative w-full h-56">
            <div class="w-full h-full">
              <div ref="termChartEl" class="w-full h-full"></div>
            </div>
            <div
              v-if="termPoints.length === 0"
              class="absolute inset-0 flex items-center justify-center text-xs text-slate-400 pointer-events-none"
            >
              {{ termLoading ? '正在加载近 6 期期限结构...' : '暂无多期数据' }}
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ========================================== -->
    <!-- 子视图 C：期权异动（活跃合约榜）            -->
    <!-- ========================================== -->
    <template v-else-if="activePanel === 'unusual'">
      <div class="flex items-center justify-between gap-2 flex-wrap shrink-0">
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-semibold">
            <button
              @click="unusualSort = 'volOi'"
              :class="[
                'px-2.5 py-1 rounded-md cursor-pointer transition',
                unusualSort === 'volOi' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              ]"
            >
              Vol/OI 异动
            </button>
            <button
              @click="unusualSort = 'volume'"
              :class="[
                'px-2.5 py-1 rounded-md cursor-pointer transition',
                unusualSort === 'volume' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              ]"
            >
              成交量排行
            </button>
            <button
              @click="unusualSort = 'notional'"
              :class="[
                'px-2.5 py-1 rounded-md cursor-pointer transition',
                unusualSort === 'notional' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              ]"
            >
              成交额估算
            </button>
          </div>

          <div class="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-semibold">
            <button
              @click="unusualSideFilter = 'ALL'"
              :class="[
                'px-2 py-1 rounded-md cursor-pointer transition',
                unusualSideFilter === 'ALL' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              ]"
            >
              全部
            </button>
            <button
              @click="unusualSideFilter = 'CALL'"
              :class="[
                'px-2 py-1 rounded-md cursor-pointer transition',
                unusualSideFilter === 'CALL' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs' : 'text-slate-500'
              ]"
            >
              看涨
            </button>
            <button
              @click="unusualSideFilter = 'PUT'"
              :class="[
                'px-2 py-1 rounded-md cursor-pointer transition',
                unusualSideFilter === 'PUT' ? 'bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-2xs' : 'text-slate-500'
              ]"
            >
              看跌
            </button>
          </div>
        </div>

        <div class="text-[11px] font-mono-num text-slate-400 flex items-center gap-2">
          <span>{{ unusualContracts.length }} 条</span>
          <span class="text-emerald-600 dark:text-emerald-400">C {{ unusualCounts.calls }}</span>
          <span class="text-rose-600 dark:text-rose-400">P {{ unusualCounts.puts }}</span>
        </div>
      </div>

      <div class="flex-1 min-h-[220px] sm:min-h-[280px] flex flex-col border border-black/[0.06] dark:border-white/[0.08] rounded-[14px] overflow-hidden bg-white dark:bg-slate-900/60">
        <div v-drag-scroll class="flex-1 min-h-0 overflow-y-auto table-scroll-x">
          <table class="w-full text-[11px] font-mono-num text-right border-collapse">
            <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 text-slate-400 border-b border-slate-200 dark:border-slate-700/80">
              <tr>
                <th class="px-3 py-2 text-left">方向 / 行权价</th>
                <th class="hidden md:table-cell px-2 py-2">距现价</th>
                <th class="hidden lg:table-cell px-2 py-2 text-center">状态</th>
                <th class="px-2 py-2">最新价</th>
                <th class="hidden sm:table-cell px-2 py-2">买 / 卖</th>
                <th class="px-2 py-2">成交量</th>
                <th class="px-2 py-2">OI</th>
                <th class="px-2 py-2">Vol/OI</th>
                <th class="hidden sm:table-cell px-2 py-2">估算成交额</th>
                <th class="px-3 py-2">IV</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              <tr
                v-for="item in unusualContracts"
                :key="`${item.contract.side}-${item.contract.strike}`"
                @click="openContractDetail(item.contract); activePanel = 'chain'"
                class="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition"
              >
                <td class="px-3 py-2 text-left whitespace-nowrap">
                  <span
                    :class="[
                      'inline-block px-1.5 py-px rounded text-[10px] font-bold mr-1.5',
                      item.contract.side === 'CALL'
                        ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300'
                    ]"
                  >
                    {{ item.contract.side === 'CALL' ? 'C' : 'P' }}
                  </span>
                  <span class="font-bold text-slate-800 dark:text-slate-100">${{ formatStrike(item.contract.strike) }}</span>
                </td>
                <td class="hidden md:table-cell px-2 py-2 text-slate-500">
                  {{ item.distPct != null ? `${item.distPct >= 0 ? '+' : ''}${item.distPct.toFixed(1)}%` : '-' }}
                </td>
                <td class="hidden lg:table-cell px-2 py-2 text-center font-sans">
                  <span
                    :class="[
                      'px-1.5 py-px rounded text-[10px] font-semibold',
                      item.contract.inTheMoney
                        ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    ]"
                  >
                    {{ item.contract.inTheMoney ? '实值' : '虚值' }}
                  </span>
                </td>
                <td class="px-2 py-2 font-semibold text-slate-800 dark:text-slate-100">{{ formatPrice(item.contract.price) }}</td>
                <td class="hidden sm:table-cell px-2 py-2 text-slate-500">
                  {{ formatPrice(item.contract.bid) }} / {{ formatPrice(item.contract.ask) }}
                </td>
                <td class="px-2 py-2 font-bold text-slate-900 dark:text-white">{{ formatCompactInt(item.volume) }}</td>
                <td class="px-2 py-2 text-slate-500">{{ formatCompactInt(item.oi) }}</td>
                <td class="px-2 py-2 font-bold text-amber-600 dark:text-amber-400">
                  {{ item.volOiRatio != null ? `${item.volOiRatio.toFixed(2)}x` : '-' }}
                </td>
                <td class="hidden sm:table-cell px-2 py-2 text-slate-600 dark:text-slate-300">
                  {{ item.notional > 0 ? `$${formatCompactInt(item.notional)}` : '-' }}
                </td>
                <td class="px-3 py-2 text-purple-600 dark:text-purple-400">
                  {{ item.contract.impliedVolatility != null ? `${(item.contract.impliedVolatility * 100).toFixed(1)}%` : '-' }}
                </td>
              </tr>
              <tr v-if="unusualContracts.length === 0">
                <td colspan="10" class="py-12 text-center text-slate-400 font-sans">暂无活跃成交合约</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- ========================================== -->
    <!-- ========================================== -->
    <!-- 子视图 D：期权策略                          -->
    <!-- ========================================== -->
    <template v-else-if="activePanel === 'strategy'">
      <div class="space-y-3">
        <!-- 1. 策略选择栏（单行可拖动，节省纵向空间） -->
        <div class="border-b border-slate-200/80 dark:border-slate-800 pb-2 space-y-1.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xs font-bold text-slate-800 dark:text-slate-100 shrink-0">
                {{ activePresetMeta ? activePresetMeta.label : '自定义策略' }}
              </span>
              <span
                v-if="wheelEarningsWarning"
                class="text-[11px] font-mono-num text-amber-600 dark:text-amber-400 shrink-0"
              >
                跨财报 {{ wheelEarningsWarning }}
              </span>
            </div>

            <div class="flex items-center gap-3 text-[11px] shrink-0">
              <button
                v-if="goldenWheelExpiry && goldenWheelExpiry !== selectedExpiry"
                @click="$emit('select-expiry', goldenWheelExpiry)"
                class="text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 cursor-pointer font-mono-num"
              >
                切至 {{ formatExpiryShort(goldenWheelExpiry) }} ({{ calcDteDays(goldenWheelExpiry) }}天)
              </button>
              <button
                v-if="activeStrategyGuide"
                @click="showStrategyGuide = !showStrategyGuide"
                class="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                {{ showStrategyGuide ? '收起说明' : '策略说明' }}
              </button>
              <button
                v-if="strategyLegs.length > 0"
                @click="clearStrategy"
                class="text-slate-400 hover:text-rose-500 cursor-pointer"
              >
                清空
              </button>
            </div>
          </div>

          <div
            v-drag-scroll
            class="table-scroll-x flex flex-nowrap items-center gap-1.5 py-0.5"
          >
            <button
              v-for="preset in allStrategyPresets"
              :key="preset.id"
              @click="applyStrategyPreset(preset.id)"
              :class="[
                'px-2.5 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap shrink-0 transition cursor-pointer border',
                activeStrategyPreset === preset.id
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500'
              ]"
            >
              {{ preset.label }}
            </button>
          </div>

          <p
            v-if="activeStrategyGuide && showStrategyGuide"
            class="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 pt-0.5"
          >
            {{ activeStrategyGuide.principle }} {{ activeStrategyGuide.tip }} {{ activeStrategyGuide.risk }}
          </p>
        </div>

        <!-- 主体灵活自适应网格：中大屏左图右腿等高拉伸，窄屏自动纵向堆叠 -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <!-- 2. 核心盈亏看板 + 到期盈亏曲线（中大屏占 7 列，弹性撑满高度） -->
        <div
          v-if="multiLegResult"
          class="lg:col-span-7 flex flex-col rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/80 divide-y divide-slate-200/70 dark:divide-slate-800 min-w-0"
        >
          <!-- 顶部关键指标条（核心盈亏 -> 概率 -> 资金效率，字段高度统一对齐） -->
          <div class="px-3.5 py-2.5 grid grid-cols-3 sm:grid-cols-6 gap-x-3 gap-y-2 font-mono-num shrink-0">
            <div>
              <div class="text-[10.5px] text-slate-400 font-sans">最大盈利</div>
              <div class="text-sm font-bold mt-0.5" :style="{ color: upColor }">
                {{ multiLegResult.maxProfit != null ? `+$${multiLegResult.maxProfit.toFixed(0)}` : '无限' }}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">
                {{ multiLegResult.netDebit >= 0 ? `净支 -$${multiLegResult.netDebit.toFixed(0)}` : `净收 +$${Math.abs(multiLegResult.netDebit).toFixed(0)}` }}
              </div>
            </div>
            <div>
              <div class="text-[10.5px] text-slate-400 font-sans">最大亏损</div>
              <div class="text-sm font-bold mt-0.5" :style="{ color: downColor }">
                {{ multiLegResult.maxLoss != null ? `-$${Math.abs(multiLegResult.maxLoss).toFixed(0)}` : '无限' }}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">
                {{ multiLegResult.riskRewardRatio != null ? `盈亏比 ${multiLegResult.riskRewardRatio.toFixed(2)}` : `剩余 ${currentDteDays} 天` }}
              </div>
            </div>
            <div>
              <div class="text-[10.5px] text-slate-400 font-sans">盈亏平衡</div>
              <div class="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate" :title="multiLegResult.breakevens.map(b => `$${b.toFixed(1)}`).join(' / ')">
                {{ multiLegResult.breakevens.length ? multiLegResult.breakevens.map(b => `$${b.toFixed(1)}`).join(' / ') : '-' }}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">到期平衡点</div>
            </div>
            <div>
              <div class="text-[10.5px] text-slate-400 font-sans">盈利概率</div>
              <div class="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {{ multiLegResult.popPct != null ? `${multiLegResult.popPct.toFixed(1)}%` : '-' }}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">理论胜率</div>
            </div>
            <div>
              <div class="text-[10.5px] text-slate-400 font-sans">
                资金占用{{ strategyCapitalStats?.isEstimated ? ' · 估算' : '' }}
              </div>
              <div class="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {{ strategyCapitalStats ? `$${strategyCapitalStats.capital.toLocaleString('en-US', { maximumFractionDigits: 0 })}` : '-' }}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">保证金/本金</div>
            </div>
            <div>
              <div class="text-[10.5px] text-slate-400 font-sans">资金收益率</div>
              <div
                class="text-sm font-bold mt-0.5"
                :style="{ color: strategyCapitalStats?.maxRocPct != null ? upColor : undefined }"
                :class="strategyCapitalStats?.maxRocPct == null ? 'text-slate-900 dark:text-white' : ''"
              >
                {{ strategyCapitalStats?.maxRocPct != null ? `+${strategyCapitalStats.maxRocPct.toFixed(1)}%` : (multiLegResult.maxProfit == null ? '无限' : '-') }}
              </div>
              <div class="text-[10px] text-slate-400 mt-0.5">
                {{ strategyCapitalStats?.annualizedRocPct != null ? `年化 ${strategyCapitalStats.annualizedRocPct.toFixed(1)}%` : `剩余 ${currentDteDays} 天` }}
              </div>
            </div>
          </div>

          <!-- 盈亏曲线主体（弹性占满卡片剩余高度） -->
          <div class="px-3.5 py-2.5 flex-1 flex flex-col gap-1.5 min-h-0">
            <div class="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <div class="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {{ payoffChartMode === 'roc' ? '资金占用收益率曲线' : '到期收益曲线' }}
                </div>
                <div
                  v-if="hoveredPayoffInfo"
                  class="flex flex-wrap items-center gap-x-2 text-[10.5px] font-mono-num text-slate-500 dark:text-slate-400"
                >
                  <span>股价 <b class="text-slate-800 dark:text-slate-100">${{ hoveredPayoffInfo.price.toFixed(2) }}</b></span>
                  <span>
                    到期
                    <b :style="{ color: hoveredPayoffInfo.expiryPnl >= 0 ? upColor : downColor }">
                      {{ hoveredPayoffInfo.expiryPnl >= 0 ? '+' : '-' }}${{ Math.abs(hoveredPayoffInfo.expiryPnl).toFixed(0) }}
                    </b>
                  </span>
                  <span>
                    理论
                    <b :style="{ color: hoveredPayoffInfo.t0Pnl >= 0 ? upColor : downColor }">
                      {{ hoveredPayoffInfo.t0Pnl >= 0 ? '+' : '-' }}${{ Math.abs(hoveredPayoffInfo.t0Pnl).toFixed(0) }}
                    </b>
                  </span>
                  <span v-if="hoveredPayoffInfo.rocPct != null">
                    收益
                    <b :style="{ color: hoveredPayoffInfo.rocPct >= 0 ? upColor : downColor }">
                      {{ hoveredPayoffInfo.rocPct >= 0 ? '+' : '' }}{{ hoveredPayoffInfo.rocPct.toFixed(1) }}%
                    </b>
                  </span>
                </div>
              </div>
              <div class="inline-flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-md text-[11px] font-medium">
                <button
                  @click="payoffChartMode = 'pnl'"
                  :class="[
                    'px-2 py-0.5 rounded cursor-pointer transition',
                    payoffChartMode === 'pnl'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  ]"
                >
                  盈亏金额
                </button>
                <button
                  @click="payoffChartMode = 'roc'"
                  :class="[
                    'px-2 py-0.5 rounded cursor-pointer transition',
                    payoffChartMode === 'roc'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  ]"
                >
                  资金收益率
                </button>
              </div>
            </div>
            <div class="w-full flex-1 flex min-h-[220px] sm:min-h-[260px]">
              <div ref="multiLegChartEl" class="w-full flex-1 min-h-[220px] sm:min-h-[260px]"></div>
            </div>
          </div>

          <!-- 底部希腊字母 + 情景滑块条（等分占满全部水平空间） -->
          <div class="px-3.5 py-2.5 space-y-2 text-[11px]">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-num text-slate-600 dark:text-slate-300">
              <div class="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-slate-50 dark:bg-slate-800/60 min-w-0">
                <span class="text-slate-400 font-sans shrink-0">Delta</span>
                <b class="truncate text-slate-800 dark:text-slate-100">{{ multiLegResult.netDelta.toFixed(3) }}</b>
              </div>
              <div class="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-slate-50 dark:bg-slate-800/60 min-w-0">
                <span class="text-slate-400 font-sans shrink-0">Gamma</span>
                <b class="truncate text-slate-800 dark:text-slate-100">{{ multiLegResult.netGamma.toFixed(4) }}</b>
              </div>
              <div class="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-slate-50 dark:bg-slate-800/60 min-w-0">
                <span class="text-slate-400 font-sans shrink-0">Theta</span>
                <b
                  class="truncate"
                  :class="multiLegResult.netTheta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                >
                  {{ multiLegResult.netTheta >= 0 ? '+' : '' }}{{ multiLegResult.netTheta.toFixed(3) }}
                </b>
              </div>
              <div class="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-slate-50 dark:bg-slate-800/60 min-w-0">
                <span class="text-slate-400 font-sans shrink-0">Vega</span>
                <b class="truncate text-slate-800 dark:text-slate-100">{{ multiLegResult.netVega.toFixed(3) }}</b>
              </div>
            </div>

            <div class="flex items-center gap-2.5">
              <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 min-w-0">
                <label class="grid grid-cols-[2.25rem_minmax(0,1fr)_3.25rem] items-center gap-2 h-6 min-w-0">
                  <span class="text-slate-400">天数</span>
                  <input
                    v-model.number="simDaysElapsed"
                    type="range"
                    :min="0"
                    :max="Math.max(1, currentDteDays)"
                    step="1"
                    class="w-full h-1.5 m-0 accent-blue-600 cursor-pointer"
                  />
                  <span class="font-mono-num text-slate-700 dark:text-slate-200 text-right tabular-nums">+{{ simDaysElapsed }}天</span>
                </label>

                <label class="grid grid-cols-[2.25rem_minmax(0,1fr)_3.25rem] items-center gap-2 h-6 min-w-0">
                  <span class="text-slate-400">IV</span>
                  <input
                    v-model.number="simIvShiftPct"
                    type="range"
                    min="-30"
                    max="30"
                    step="1"
                    class="w-full h-1.5 m-0 accent-blue-600 cursor-pointer"
                  />
                  <span class="font-mono-num text-slate-700 dark:text-slate-200 text-right tabular-nums">
                    {{ simIvShiftPct > 0 ? '+' : '' }}{{ simIvShiftPct }}%
                  </span>
                </label>
              </div>

              <button
                type="button"
                :disabled="simDaysElapsed === 0 && simIvShiftPct === 0"
                @click="simDaysElapsed = 0; simIvShiftPct = 0"
                :class="[
                  'w-8 text-right shrink-0 transition',
                  simDaysElapsed !== 0 || simIvShiftPct !== 0
                    ? 'text-blue-600 dark:text-blue-400 hover:underline cursor-pointer'
                    : 'text-transparent pointer-events-none select-none'
                ]"
              >
                重置
              </button>
            </div>
          </div>
        </div>

        <!-- 右栏：策略腿明细 + 策略展期（中大屏占 5 列；无曲线时占满 12 列） -->
        <div :class="[multiLegResult ? 'lg:col-span-5' : 'lg:col-span-12', 'flex flex-col gap-3 min-w-0']">
        <!-- 3. 策略腿明细（扁平分隔线列表，零嵌套卡片） -->
        <div class="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/80">
          <div class="px-3.5 py-2 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-slate-800 dark:text-slate-100">策略腿</span>
              <span class="text-[11px] font-mono-num text-slate-400">{{ strategyLegs.length }}/4</span>
              <span
                v-if="jadeLizardSafeBadge"
                class="text-[10.5px] font-medium text-emerald-600 dark:text-emerald-400"
              >
                {{ jadeLizardSafeBadge }}
              </span>
            </div>
            <div class="flex items-center gap-2.5 text-[11px]">
              <button
                v-if="strategyLegs.length > 0 && !strategyStockLeg && spotPrice != null"
                @click="addDefaultStockLeg"
                class="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
              >
                + 正股
              </button>
              <button
                v-if="strategyLegs.length > 0 && rollTargetExpirations.length > 0"
                @click="toggleRollPanel"
                :class="[
                  'cursor-pointer font-medium transition',
                  showRollPanel
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                ]"
              >
                {{ showRollPanel ? '收起展期' : '策略展期' }}
              </button>
            </div>
          </div>

          <div v-if="strategyLegs.length === 0" class="py-8 text-center text-xs text-slate-400">
            选择上方策略，或从期权链点选合约加入
          </div>

          <div v-else class="divide-y divide-slate-100 dark:divide-slate-800">
            <!-- 正股腿 -->
            <div
              v-if="strategyStockLeg"
              class="px-3.5 py-2 flex flex-wrap items-center gap-2 text-xs font-mono-num"
            >
              <div class="flex items-center gap-1.5 shrink-0">
                <span class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-sans font-semibold text-slate-600 dark:text-slate-300">正股</span>
                <span class="font-bold text-slate-900 dark:text-white">{{ symbol }}</span>
              </div>
              <label class="flex-1 min-w-[105px] flex items-center justify-between gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] text-slate-500">
                <span class="font-sans shrink-0">股数</span>
                <input
                  v-model.number="strategyStockLeg.shares"
                  type="number"
                  step="100"
                  min="1"
                  class="w-full min-w-0 bg-transparent text-right text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                />
              </label>
              <label class="flex-1 min-w-[110px] flex items-center justify-between gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] text-slate-500">
                <span class="font-sans shrink-0">成本</span>
                <input
                  v-model.number="strategyStockLeg.entryPrice"
                  type="number"
                  step="0.5"
                  min="0.01"
                  class="w-full min-w-0 bg-transparent text-right text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
                />
              </label>
              <button
                @click="strategyStockLeg = null"
                class="text-slate-400 hover:text-rose-500 text-[11px] font-sans cursor-pointer shrink-0 ml-auto"
              >
                移除
              </button>
            </div>

            <!-- 期权腿 -->
            <div
              v-for="leg in strategyLegs"
              :key="leg.id"
              class="px-3.5 py-2 flex flex-wrap items-center gap-2 text-xs font-mono-num"
            >
              <div class="flex items-center gap-1.5 flex-1 min-w-[205px]">
                <button
                  @click="leg.isLong = !leg.isLong"
                  :class="[
                    'w-7 py-0.5 rounded text-[11px] font-bold font-sans cursor-pointer transition text-center shrink-0',
                    leg.isLong
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                  ]"
                  title="切换买入 / 卖出"
                >
                  {{ leg.isLong ? '买' : '卖' }}
                </button>
                <button
                  @click="toggleLegSide(leg.id)"
                  class="px-2 py-0.5 rounded text-[11px] font-medium font-sans cursor-pointer bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition shrink-0"
                  title="切换看涨 / 看跌"
                >
                  {{ leg.contract.side === 'CALL' ? '看涨' : '看跌' }}
                </button>
                <select
                  :value="leg.contract.strike"
                  @change="updateLegStrike(leg.id, Number(($event.target as HTMLSelectElement).value))"
                  class="flex-1 min-w-[100px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer focus:outline-none focus:border-blue-500"
                >
                  <option
                    v-for="opt in (leg.contract.side === 'CALL' ? calls : puts)"
                    :key="opt.strike"
                    :value="opt.strike"
                  >
                    ${{ formatStrike(opt.strike) }} · ${{ formatPrice(getContractMidOrLast(opt)) }}
                  </option>
                </select>
              </div>

              <div class="flex items-center gap-2 flex-1 min-w-[220px]">
                <label class="flex-1 min-w-[95px] flex items-center justify-between gap-1 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] text-slate-400">
                  <span class="font-sans shrink-0">权利金</span>
                  <input
                    :value="getEffectiveLegPremium(leg)"
                    @input="updateLegPremium(leg.id, ($event.target as HTMLInputElement).value)"
                    type="number"
                    step="0.05"
                    min="0"
                    class="w-full min-w-0 bg-transparent text-right text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </label>
                <span class="text-slate-400 text-[11px] whitespace-nowrap shrink-0">
                  IV {{ leg.contract.impliedVolatility != null ? `${(leg.contract.impliedVolatility * 100).toFixed(1)}%` : '-' }}
                </span>
                <div class="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded overflow-hidden shrink-0">
                  <button
                    @click="leg.qty = Math.max(1, leg.qty - 1)"
                    class="px-2 py-0.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >-</button>
                  <span class="px-2 text-[11px] font-semibold whitespace-nowrap">{{ leg.qty }}张</span>
                  <button
                    @click="leg.qty = Math.min(20, leg.qty + 1)"
                    class="px-2 py-0.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >+</button>
                </div>
                <button
                  @click="removeStrategyLeg(leg.id)"
                  class="text-slate-400 hover:text-rose-500 text-sm px-1 cursor-pointer shrink-0"
                  title="移除"
                >&times;</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 4. 策略展期（按需展开，中性克制样式） -->
        <div
          v-if="showRollPanel && strategyLegs.length > 0"
          class="rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/80 divide-y divide-slate-200/70 dark:divide-slate-800"
        >
          <div class="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2">
              <span class="font-bold text-slate-800 dark:text-slate-100">策略展期</span>
              <span class="text-[11px] text-slate-400 font-mono-num">
                {{ formatExpiryShort(selectedExpiry) }} ({{ currentDteDays }}天) → 远月
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-2.5 text-[11px]">
              <select
                v-model="rollTargetExpiry"
                @change="loadRollTargetChain"
                class="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-[11px] font-mono-num text-slate-800 dark:text-slate-100"
              >
                <option v-for="exp in rollTargetExpirations" :key="exp" :value="exp">
                  {{ formatExpiryShort(exp) }} ({{ calcDteDays(exp) }}天 · +{{ Math.max(0, calcDteDays(exp) - currentDteDays) }}天)
                </option>
              </select>
              <div class="inline-flex bg-slate-100 dark:bg-slate-800 rounded p-0.5 font-medium">
                <button
                  v-for="m in rollModes"
                  :key="m.id"
                  @click="rollMode = m.id"
                  :class="[
                    'px-2 py-0.5 rounded cursor-pointer transition',
                    rollMode === m.id
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  ]"
                >
                  {{ m.label }}
                </button>
              </div>
            </div>
          </div>

          <div v-if="rollLoading" class="py-5 text-center text-xs text-slate-400">
            加载 {{ rollTargetExpiry }} 报价中...
          </div>

          <template v-else-if="rollPlan">
            <div class="px-3.5 py-2.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono-num">
              <div>
                <div class="text-[10.5px] text-slate-400 font-sans">平仓旧腿</div>
                <div class="font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                  {{ rollPlan.closeCashflow >= 0 ? `+$${rollPlan.closeCashflow.toFixed(0)}` : `-$${Math.abs(rollPlan.closeCashflow).toFixed(0)}` }}
                </div>
              </div>
              <div>
                <div class="text-[10.5px] text-slate-400 font-sans">开仓新腿</div>
                <div class="font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                  {{ rollPlan.openCashflow >= 0 ? `+$${rollPlan.openCashflow.toFixed(0)}` : `-$${Math.abs(rollPlan.openCashflow).toFixed(0)}` }}
                </div>
              </div>
              <div>
                <div class="text-[10.5px] text-slate-400 font-sans">展期净现金流</div>
                <div
                  :class="[
                    'font-bold mt-0.5',
                    rollPlan.netCashflow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  ]"
                >
                  {{ rollPlan.netCashflow >= 0 ? `+$${rollPlan.netCashflow.toFixed(0)}` : `-$${Math.abs(rollPlan.netCashflow).toFixed(0)}` }}
                </div>
              </div>
              <div>
                <div class="text-[10.5px] text-slate-400 font-sans">延展天数</div>
                <div class="font-bold text-slate-800 dark:text-slate-100 mt-0.5">+{{ rollPlan.addedDays }} 天</div>
              </div>
            </div>

            <div class="divide-y divide-slate-100 dark:divide-slate-800 text-[11px] font-mono-num">
              <div
                v-for="(item, idx) in rollPlan.legTransfers"
                :key="idx"
                class="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-slate-400 font-sans">{{ item.isLong ? '平多→开多' : '平空→开空' }}</span>
                  <span class="font-semibold text-slate-700 dark:text-slate-200">
                    {{ item.side === 'CALL' ? '看涨' : '看跌' }} ${{ formatStrike(item.oldStrike) }} (${{ item.oldPrice.toFixed(2) }})
                  </span>
                  <span class="text-slate-400">→</span>
                  <span class="font-semibold text-blue-600 dark:text-blue-400">
                    {{ formatExpiryShort(rollTargetExpiry) }} ${{ formatStrike(item.newStrike) }} (${{ item.newPrice.toFixed(2) }})
                  </span>
                  <span class="text-slate-400">×{{ item.qty }}张</span>
                </div>
                <span :class="['font-bold', item.netDiff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
                  {{ item.netDiff >= 0 ? `+$${item.netDiff.toFixed(0)}` : `-$${Math.abs(item.netDiff).toFixed(0)}` }}
                </span>
              </div>
            </div>
          </template>
        </div>
        </div>

        <!-- 5. 卖方候选合约表（中大屏横跨整行 12 列，仅选中现金看跌 / 备兑看涨时显示） -->
        <div
          v-if="isWheelPresetActive"
          class="lg:col-span-12 rounded-xl bg-white dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700/80 overflow-hidden"
        >
          <div class="px-3.5 py-2 border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="font-bold text-slate-800 dark:text-slate-100">候选合约</span>
              <span class="text-[11px] font-mono-num text-slate-400">目标 Delta {{ wheelTargetDelta.toFixed(2) }}</span>
              <template v-if="currentStockHolding">
                <span class="text-slate-300 dark:text-slate-700">|</span>
                <span class="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                  持仓 {{ currentStockHolding.qty }} 股
                  <template v-if="currentStockHolding.adjustedCost != null"> · 成本 ${{ currentStockHolding.adjustedCost.toFixed(2) }}</template>
                  · 可卖 {{ currentStockHolding.availableCallSlots }} 张
                </span>
              </template>
            </div>

            <div class="flex flex-wrap items-center gap-2.5 text-[11px]">
              <button
                @click="wheelShowAllOtm = !wheelShowAllOtm"
                class="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
              >
                {{ wheelShowAllOtm ? '仅看目标区间' : '全部虚值' }}
              </button>
              <label class="flex items-center gap-1 text-slate-400">
                <span>价差</span>
                <select
                  v-model.number="wheelMaxSpreadPct"
                  class="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 text-[11px] font-mono-num text-slate-700 dark:text-slate-200"
                >
                  <option :value="10">≤ 10%</option>
                  <option :value="15">≤ 15%</option>
                  <option :value="25">≤ 25%</option>
                  <option :value="999">不限</option>
                </select>
              </label>
              <label
                v-if="wheelMode === 'CC' && currentStockHolding?.adjustedCost != null"
                class="flex items-center gap-1 text-slate-600 dark:text-slate-300 cursor-pointer select-none"
              >
                <input
                  v-model="wheelOnlyAboveCost"
                  type="checkbox"
                  class="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>高于成本</span>
              </label>
            </div>
          </div>

          <div v-if="wheelCandidates.length === 0" class="py-6 text-center text-xs text-slate-400">
            当前筛选条件下无匹配合约
          </div>
          <template v-else>
            <!-- 移动端：灵活多字段卡片布局，无需横向滚动即可展示全部字段 -->
            <div class="md:hidden max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              <div
                v-for="row in wheelCandidates"
                :key="`m-${row.contract.strike}`"
                @click="pickWheelCandidateIntoStrategy(row)"
                :class="[
                  'px-3 py-2.5 cursor-pointer transition font-mono-num',
                  selectedWheelRow?.contract.strike === row.contract.strike
                    ? 'bg-blue-50/75 dark:bg-blue-950/35'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                ]"
              >
                <div class="flex items-center justify-between gap-2 mb-1.5">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="text-xs font-bold text-slate-900 dark:text-white">${{ formatStrike(row.contract.strike) }}</span>
                    <span
                      v-if="row.isBestMatch"
                      class="px-1.5 py-0.5 rounded bg-blue-500/10 text-[10px] font-sans font-semibold text-blue-600 dark:text-blue-400 shrink-0"
                    >
                      推荐
                    </span>
                  </div>
                  <div class="flex items-center gap-2.5 text-[11px] shrink-0">
                    <span class="text-slate-600 dark:text-slate-300">
                      <span class="font-sans text-slate-400 mr-1">权利金</span>
                      <span class="font-semibold text-slate-900 dark:text-white">${{ row.premium.toFixed(2) }}</span>
                    </span>
                    <span class="font-semibold text-emerald-600 dark:text-emerald-400">
                      <span class="font-sans text-slate-400 font-normal mr-1">年化</span>
                      {{ row.annualizedYield != null ? `${row.annualizedYield.toFixed(1)}%` : '-' }}
                    </span>
                  </div>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-[11px]">
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-sans text-slate-400">胜率</span>
                    <span class="text-slate-700 dark:text-slate-200">{{ row.popPct.toFixed(1) }}%</span>
                  </div>
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-sans text-slate-400">安全边际</span>
                    <span class="text-slate-600 dark:text-slate-300">{{ row.cushionPct.toFixed(1) }}%</span>
                  </div>
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-sans text-slate-400">盈亏平衡</span>
                    <span class="text-slate-600 dark:text-slate-300">${{ row.breakeven.toFixed(2) }}</span>
                  </div>
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-sans text-slate-400">Delta</span>
                    <span class="text-slate-700 dark:text-slate-200">{{ row.absDelta.toFixed(2) }}</span>
                  </div>
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-sans text-slate-400">IV</span>
                    <span class="text-slate-500 dark:text-slate-400">{{ row.contract.impliedVolatility != null ? `${(row.contract.impliedVolatility * 100).toFixed(1)}%` : '-' }}</span>
                  </div>
                  <div class="flex items-center justify-between gap-1">
                    <span class="font-sans text-slate-400">价差率</span>
                    <span :class="(row.spreadPct ?? 0) > 10 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'">
                      {{ row.spreadPct != null ? `${row.spreadPct.toFixed(1)}%` : '-' }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 桌面端：完整铺满宽度的 9 列对比表 -->
            <div v-drag-scroll class="hidden md:block max-h-72 lg:max-h-80 overflow-y-auto table-scroll-x">
              <table class="w-full text-[11px] font-mono-num text-right border-collapse">
                <thead class="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900 text-slate-400 border-b border-slate-200 dark:border-slate-800 font-sans">
                  <tr>
                    <th class="sticky left-0 z-30 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-left font-medium whitespace-nowrap">行权价</th>
                    <th class="px-2.5 py-2 font-medium whitespace-nowrap">权利金</th>
                    <th class="px-2.5 py-2 font-medium whitespace-nowrap">年化收益</th>
                    <th class="px-2.5 py-2 font-medium whitespace-nowrap">胜率</th>
                    <th class="px-2.5 py-2 font-medium whitespace-nowrap">安全边际</th>
                    <th class="px-2.5 py-2 font-medium whitespace-nowrap">盈亏平衡</th>
                    <th class="px-2.5 py-2 font-medium whitespace-nowrap">Delta</th>
                    <th class="px-2.5 py-2 font-medium whitespace-nowrap">IV</th>
                    <th class="px-3 py-2 font-medium whitespace-nowrap">价差率</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <tr
                    v-for="row in wheelCandidates"
                    :key="row.contract.strike"
                    @click="pickWheelCandidateIntoStrategy(row)"
                    :class="[
                      'group cursor-pointer transition',
                      selectedWheelRow?.contract.strike === row.contract.strike
                        ? 'bg-blue-50/70 dark:bg-blue-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    ]"
                  >
                    <td
                      :class="[
                        'sticky left-0 z-10 px-3 py-2 text-left whitespace-nowrap',
                        selectedWheelRow?.contract.strike === row.contract.strike
                          ? 'bg-blue-50 dark:bg-slate-800'
                          : 'bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800'
                      ]"
                    >
                      <span class="font-bold text-slate-900 dark:text-white">${{ formatStrike(row.contract.strike) }}</span>
                      <span
                        v-if="row.isBestMatch"
                        class="ml-1.5 text-[10px] font-sans font-semibold text-blue-600 dark:text-blue-400"
                      >
                        推荐
                      </span>
                    </td>
                    <td class="px-2.5 py-2 font-semibold text-slate-900 dark:text-white whitespace-nowrap">${{ row.premium.toFixed(2) }}</td>
                    <td class="px-2.5 py-2 font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {{ row.annualizedYield != null ? `${row.annualizedYield.toFixed(1)}%` : '-' }}
                    </td>
                    <td class="px-2.5 py-2 text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ row.popPct.toFixed(1) }}%</td>
                    <td class="px-2.5 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">{{ row.cushionPct.toFixed(1) }}%</td>
                    <td class="px-2.5 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">${{ row.breakeven.toFixed(2) }}</td>
                    <td class="px-2.5 py-2 text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ row.absDelta.toFixed(2) }}</td>
                    <td class="px-2.5 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {{ row.contract.impliedVolatility != null ? `${(row.contract.impliedVolatility * 100).toFixed(1)}%` : '-' }}
                    </td>
                    <td
                      :class="[
                        'px-3 py-2 whitespace-nowrap',
                        (row.spreadPct ?? 0) > 10 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'
                      ]"
                    >
                      {{ row.spreadPct != null ? `${row.spreadPct.toFixed(1)}%` : '-' }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>
        </div>
      </div>
    </template>

    <!-- T 型期权链长按快捷加腿菜单 -->
    <Teleport to="body">
      <div
        v-if="chainQuickMenu"
        class="fixed inset-0 z-[220]"
        @click="chainQuickMenu = null"
        @contextmenu.prevent="chainQuickMenu = null"
      >
        <div
          @click.stop
          :style="{ left: chainQuickMenu.x + 'px', top: chainQuickMenu.y + 'px' }"
          class="fixed w-44 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl p-1.5 text-xs space-y-1"
        >
          <div class="px-2 py-1 text-[10.5px] font-mono font-semibold text-slate-400 border-b border-slate-100 dark:border-slate-700/70 truncate">
            {{ chainQuickMenu.contract.side === 'CALL' ? 'Call' : 'Put' }} ${{ formatStrike(chainQuickMenu.contract.strike) }}
          </div>
          <button
            type="button"
            @click="addLegFromContract(chainQuickMenu.contract, true); chainQuickMenu = null"
            class="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer transition"
          >
            买入开仓加入策略
          </button>
          <button
            type="button"
            @click="addLegFromContract(chainQuickMenu.contract, false); chainQuickMenu = null"
            class="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition"
          >
            卖出开仓加入策略
          </button>
          <button
            type="button"
            @click="openContractDetail(chainQuickMenu.contract); chainQuickMenu = null"
            class="w-full text-left px-2.5 py-1.5 rounded-lg font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer transition"
          >
            查看合约详情
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import type { EChartsOption } from 'echarts';
import { useLedger } from '@/composables/useLedger';
import { useQuotes, type OptionContractItem } from '@/composables/useQuotes';
import { STRATEGY_GUIDES } from '@/utils/strategyGuides';
import { useECharts } from '@/composables/useECharts';
import { useSettings } from '@/composables/useSettings';
import {
  calc25DeltaSkew,
  calcBlackScholesGreeks,
  calcDteDays,
  calcExpectedMove,
  calcGammaExposure,
  calcHistoricalVolatility,
  calcMaxPain,
  calcMultiLegPayoff,
  calcPayoffCurve,
  calcSigmaRanges,
  findContractByDelta,
  formatCompactInt,
  formatContractCount,
  formatExpiryShort,
  getContractMidOrLast,
  isWeeklyExpiration,
  type OptionGreeks,
  type StrategyLegInput
} from '@/utils/optionsMath';

const props = defineProps<{
  symbol: string;
  spotPrice: number | null;
  expirations: string[];
  selectedExpiry: string;
  calls: OptionContractItem[];
  puts: OptionContractItem[];
  earningsDates?: string[];
  loading: boolean;
  error: string | null;
}>();

defineEmits<{
  (e: 'select-expiry', expiry: string): void;
}>();

const { openPositions, theme } = useLedger();
const { upColor, downColor } = useSettings();
const { fetchMarketChart, fetchOptionChainFull, fetchStockInfo, isBackendAvailable } = useQuotes();

type PanelTab = 'chain' | 'strategy' | 'analysis' | 'unusual';
const subTabs: { id: PanelTab; label: string }[] = [
  { id: 'chain', label: '期权链' },
  { id: 'strategy', label: '期权策略' },
  { id: 'analysis', label: '期权分析' },
  { id: 'unusual', label: '期权异动' }
];
const activePanel = ref<PanelTab>('chain');

const sideOptions: { id: 'ALL' | 'CALL' | 'PUT'; label: string }[] = [
  { id: 'ALL', label: '全部' },
  { id: 'CALL', label: '看涨' },
  { id: 'PUT', label: '看跌' }
];
const sideFilter = ref<'ALL' | 'CALL' | 'PUT'>('ALL');
const ratioMetric = ref<'volume' | 'oi'>('volume');

// 列配置（按富途对称习惯：从内到外 买盘 -> 卖盘 -> 最新价 -> 成交量 -> 未平仓 -> IV -> Greeks -> 衍生指标）
type ColKey =
  | 'bid'
  | 'ask'
  | 'price'
  | 'volume'
  | 'oi'
  | 'iv'
  | 'delta'
  | 'gamma'
  | 'theta'
  | 'vega'
  | 'leverage'
  | 'premiumPct'
  | 'spreadPct'
  | 'sellerYield'
  | 'pot';
const ALL_COLUMNS: { key: ColKey; label: string }[] = [
  { key: 'bid', label: '买盘' },
  { key: 'ask', label: '卖盘' },
  { key: 'price', label: '最新价' },
  { key: 'volume', label: '成交量' },
  { key: 'oi', label: '未平仓' },
  { key: 'iv', label: 'IV' },
  { key: 'delta', label: 'Delta' },
  { key: 'gamma', label: 'Gamma' },
  { key: 'theta', label: 'Theta' },
  { key: 'vega', label: 'Vega' },
  { key: 'leverage', label: '有效杠杆' },
  { key: 'premiumPct', label: '溢价率' },
  { key: 'spreadPct', label: '价差率' },
  { key: 'sellerYield', label: '卖方年化' },
  { key: 'pot', label: '触及概率' }
];

const STORAGE_KEY_OPT_COLS = 'tradereview_option_chain_cols';
const DEFAULT_COLS: ColKey[] = ['bid', 'ask', 'price', 'volume', 'iv'];

function loadSavedCols(): ColKey[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_OPT_COLS);
    if (!raw) return [...DEFAULT_COLS];
    const parsed = JSON.parse(raw) as string[];
    const valid = parsed.filter((k): k is ColKey => ALL_COLUMNS.some((c) => c.key === k));
    return valid.length > 0 ? valid : [...DEFAULT_COLS];
  } catch {
    return [...DEFAULT_COLS];
  }
}

const visibleColumns = ref<ColKey[]>(loadSavedCols());
const showColumnConfig = ref(false);

watch(visibleColumns, (cols) => {
  try {
    localStorage.setItem(STORAGE_KEY_OPT_COLS, JSON.stringify(cols));
  } catch {
    // ignore storage errors
  }
}, { deep: true });

function toggleColumn(key: ColKey) {
  const idx = visibleColumns.value.indexOf(key);
  if (idx >= 0) {
    if (visibleColumns.value.length <= 1) return; // 至少保留一列
    visibleColumns.value = visibleColumns.value.filter((k) => k !== key);
  } else {
    visibleColumns.value = [...visibleColumns.value, key];
  }
}

function resetColumns() {
  visibleColumns.value = [...DEFAULT_COLS];
}

// Put 侧：从内到外（靠行权价依次为 买盘、卖盘、最新价、成交量...）
const putDisplayColumns = computed(() =>
  ALL_COLUMNS.filter((c) => visibleColumns.value.includes(c.key))
);
// Call 侧：与 Put 镜像对称（靠行权价依次为 买盘、卖盘、最新价...，因此从左到右反序）
const callDisplayColumns = computed(() => [...putDisplayColumns.value].reverse());

function getTChainColWidth(key: ColKey): number {
  if (key === 'leverage' || key === 'sellerYield' || key === 'pot' || key === 'premiumPct' || key === 'spreadPct') {
    return 74;
  }
  if (key === 'volume' || key === 'oi' || key === 'price') {
    return 68;
  }
  return 64;
}

// 单边模式列顺序：最新价、买盘、卖盘、成交量、未平仓、IV、Greeks、衍生指标
const singleSideColumns = computed(() => {
  const order: ColKey[] = [
    'price',
    'bid',
    'ask',
    'volume',
    'oi',
    'iv',
    'delta',
    'gamma',
    'theta',
    'vega',
    'leverage',
    'premiumPct',
    'spreadPct',
    'sellerYield',
    'pot'
  ];
  return order
    .filter((k) => visibleColumns.value.includes(k))
    .map((k) => ALL_COLUMNS.find((c) => c.key === k)!);
});

// 到期日滚动
const expiryStripRef = ref<HTMLElement | null>(null);
function scrollExpiryStrip(delta: number) {
  expiryStripRef.value?.scrollBy({ left: delta, behavior: 'smooth' });
}

// 节流后的标的现价：避免 WebSocket 每条 tick 触发整条期权链 Black-Scholes 与 ECharts 重算风暴
const throttledSpotPrice = ref<number | null>(props.spotPrice);
let spotThrottleTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => props.spotPrice,
  (val) => {
    if (val == null || throttledSpotPrice.value == null) {
      throttledSpotPrice.value = val;
      return;
    }
    if (spotThrottleTimer) return;
    spotThrottleTimer = setTimeout(() => {
      spotThrottleTimer = null;
      throttledSpotPrice.value = props.spotPrice;
    }, 1000);
  }
);
const showAllStrikes = ref(false);
watch(
  () => [props.symbol, props.selectedExpiry],
  () => {
    throttledSpotPrice.value = props.spotPrice;
    showAllStrikes.value = false;
  }
);

// 到期日元数据预计算，避免模板 v-for 每次重渲染分配百余个 Date 对象
const expirationMetaList = computed(() =>
  props.expirations.map((exp) => {
    const dte = calcDteDays(exp);
    return {
      exp,
      shortLabel: formatExpiryShort(exp),
      isWeekly: isWeeklyExpiration(exp),
      dte,
      isGolden: dte >= 21 && dte <= 45
    };
  })
);

// 剩余天数
const currentDteDays = computed(() => calcDteDays(props.selectedExpiry));

// Call / Put 情绪比例条统计
const sentimentStats = computed(() => {
  const callTotal = props.calls.reduce(
    (sum, c) => sum + (ratioMetric.value === 'volume' ? (c.volume ?? 0) : (c.openInterest ?? 0)),
    0
  );
  const putTotal = props.puts.reduce(
    (sum, p) => sum + (ratioMetric.value === 'volume' ? (p.volume ?? 0) : (p.openInterest ?? 0)),
    0
  );
  const total = callTotal + putTotal;
  if (total <= 0) {
    return { callTotal, putTotal, callPct: 50, putPct: 50, callRatio: 50, putRatio: 50 };
  }
  const callPct = (callTotal / total) * 100;
  const putPct = 100 - callPct;
  const callRatio = Math.round(callPct);
  const putRatio = 100 - callRatio;
  return { callTotal, putTotal, callPct, putPct, callRatio, putRatio };
});

// ATM IV & 预期波动
const expectedMoveInfo = computed(() =>
  calcExpectedMove(throttledSpotPrice.value, props.calls, props.puts, currentDteDays.value)
);

// Max Pain
const maxPainResult = computed(() => calcMaxPain(props.calls, props.puts));

const GREEK_COL_KEYS = new Set<ColKey>([
  'delta',
  'gamma',
  'theta',
  'vega',
  'leverage',
  'premiumPct',
  'spreadPct',
  'sellerYield',
  'pot'
]);
const needsTableGreeks = computed(() =>
  visibleColumns.value.some((k) => GREEK_COL_KEYS.has(k))
);

// T 型期权链基础行数据（仅按行权价归并排序；希腊字母仅对当前可见行惰性计算，大幅降低大期权链 CPU 开销）
const tChainRows = computed(() => {
  const map = new Map<number, { strike: number; call?: OptionContractItem; put?: OptionContractItem }>();
  for (const c of props.calls) {
    const entry = map.get(c.strike) || { strike: c.strike };
    entry.call = c;
    map.set(c.strike, entry);
  }
  for (const p of props.puts) {
    const entry = map.get(p.strike) || { strike: p.strike };
    entry.put = p;
    map.set(p.strike, entry);
  }
  const rows = Array.from(map.values()).sort((a, b) => a.strike - b.strike);
  const spot = throttledSpotPrice.value;
  let atmStrike: number | null = null;
  if (spot != null && rows.length > 0) {
    let minDiff = Infinity;
    for (const r of rows) {
      const diff = Math.abs(r.strike - spot);
      if (diff < minDiff) {
        minDiff = diff;
        atmStrike = r.strike;
      }
    }
  }

  return rows.map((r) => ({
    ...r,
    isAtm: atmStrike != null && r.strike === atmStrike
  }));
});

// 现价分割线插入位置（第一个 strike >= spotPrice 的行索引）
const spotDividerIndex = computed(() => {
  if (props.spotPrice == null || tChainRows.value.length === 0) return -1;
  const idx = tChainRows.value.findIndex((r) => r.strike >= props.spotPrice!);
  return idx === -1 ? tChainRows.value.length : idx;
});

const visibleTChainRows = computed(() => {
  const rows = tChainRows.value;
  const sliced = (() => {
    if (showAllStrikes.value || rows.length <= 55) return rows;
    const center = spotDividerIndex.value >= 0 ? spotDividerIndex.value : Math.floor(rows.length / 2);
    const start = Math.max(0, center - 25);
    const end = Math.min(rows.length, start + 51);
    return rows.slice(start, end);
  })();

  const spot = throttledSpotPrice.value;
  const dte = currentDteDays.value;
  const calcGreeks = needsTableGreeks.value;
  return sliced.map((r) => ({
    ...r,
    callGreeks:
      calcGreeks && r.call
        ? calcBlackScholesGreeks({
            spot,
            strike: r.strike,
            dteDays: dte,
            iv: r.call.impliedVolatility,
            side: 'CALL',
            optionPrice: getContractMidOrLast(r.call),
            bid: r.call.bid,
            ask: r.call.ask
          })
        : null,
    putGreeks:
      calcGreeks && r.put
        ? calcBlackScholesGreeks({
            spot,
            strike: r.strike,
            dteDays: dte,
            iv: r.put.impliedVolatility,
            side: 'PUT',
            optionPrice: getContractMidOrLast(r.put),
            bid: r.put.bid,
            ask: r.put.ask
          })
        : null
  }));
});

const visibleSpotDividerIndex = computed(() => {
  if (props.spotPrice == null || visibleTChainRows.value.length === 0) return -1;
  const idx = visibleTChainRows.value.findIndex((r) => r.strike >= props.spotPrice!);
  return idx === -1 ? visibleTChainRows.value.length : idx;
});

// 单边模式基础行数据（希腊字母仅对可见行惰性计算）
const singleSideRows = computed(() =>
  sideFilter.value === 'CALL' ? props.calls : props.puts
);

const singleSpotDividerIndex = computed(() => {
  if (props.spotPrice == null || singleSideRows.value.length === 0) return -1;
  const idx = singleSideRows.value.findIndex((contract) => contract.strike >= props.spotPrice!);
  return idx === -1 ? singleSideRows.value.length : idx;
});

const visibleSingleSideRows = computed(() => {
  const list = singleSideRows.value;
  const sliced = (() => {
    if (showAllStrikes.value || list.length <= 55) return list;
    const center = singleSpotDividerIndex.value >= 0 ? singleSpotDividerIndex.value : Math.floor(list.length / 2);
    const start = Math.max(0, center - 25);
    const end = Math.min(list.length, start + 51);
    return list.slice(start, end);
  })();

  const spot = throttledSpotPrice.value;
  const dte = currentDteDays.value;
  const calcGreeks = needsTableGreeks.value;
  return sliced.map((contract) => ({
    contract,
    greeks: calcGreeks
      ? calcBlackScholesGreeks({
          spot,
          strike: contract.strike,
          dteDays: dte,
          iv: contract.impliedVolatility,
          side: contract.side,
          optionPrice: getContractMidOrLast(contract),
          bid: contract.bid,
          ask: contract.ask
        })
      : null
  }));
});

const visibleSingleSpotDividerIndex = computed(() => {
  if (props.spotPrice == null || visibleSingleSideRows.value.length === 0) return -1;
  const idx = visibleSingleSideRows.value.findIndex((r) => r.contract.strike >= props.spotPrice!);
  return idx === -1 ? visibleSingleSideRows.value.length : idx;
});

// 自动滚动到现价分割线居中（T 型报价同步将 Call/Put 贴近中间行权价的列置于可视区）
const chainScrollRef = ref<HTMLElement | null>(null);
const spotDividerRef = ref<HTMLElement | HTMLElement[] | null>(null);
const callHeadRef = ref<HTMLElement | null>(null);
const putHeadRef = ref<HTMLElement | null>(null);
const callBodyRef = ref<HTMLElement | null>(null);
const putBodyRef = ref<HTMLElement | null>(null);

function syncCallScroll() {
  if (callHeadRef.value && callBodyRef.value) {
    callHeadRef.value.scrollLeft = callBodyRef.value.scrollLeft;
  }
}

function syncPutScroll() {
  if (putHeadRef.value && putBodyRef.value) {
    putHeadRef.value.scrollLeft = putBodyRef.value.scrollLeft;
  }
}

function scrollToSpot(smooth = false) {
  const applyScroll = () => {
    const container = chainScrollRef.value;
    if (!container) return;
    const raw = spotDividerRef.value;
    const target = Array.isArray(raw) ? raw[0] : raw;
    const scrollOpts: ScrollToOptions = {
      behavior: smooth ? 'smooth' : 'auto'
    };

    if (target) {
      const targetTop = target.offsetTop;
      scrollOpts.top = Math.max(0, targetTop - container.clientHeight / 2 + target.clientHeight / 2);
    }

    if (scrollOpts.top !== undefined) {
      container.scrollTo(scrollOpts);
    }

    if (sideFilter.value === 'ALL') {
      if (callBodyRef.value) {
        callBodyRef.value.scrollLeft = Math.max(0, callBodyRef.value.scrollWidth - callBodyRef.value.clientWidth);
        syncCallScroll();
      }
      if (putBodyRef.value) {
        putBodyRef.value.scrollLeft = 0;
        syncPutScroll();
      }
    }
  };

  nextTick(() => {
    applyScroll();
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => applyScroll());
    }
  });
}

watch(
  () => [
    props.selectedExpiry,
    props.loading,
    props.calls.length,
    props.puts.length,
    sideFilter.value,
    activePanel.value,
    visibleColumns.value.length
  ],
  () => {
    if (activePanel.value === 'chain' && !props.loading && (props.calls.length > 0 || props.puts.length > 0)) {
      scrollToSpot(false);
    }
  }
);

// 选中合约详情 + 盈亏图 (Payoff Diagram)
const selectedContract = ref<OptionContractItem | null>(null);
const payoffIsLong = ref(true);
const payoffChartEl = ref<HTMLElement | null>(null);
const { setOption: setPayoffOption } = useECharts(payoffChartEl);

function openContractDetail(contract: OptionContractItem) {
  selectedContract.value = contract;
}

const selectedContractGreeks = computed(() => {
  if (!selectedContract.value) return null;
  return calcBlackScholesGreeks({
    spot: throttledSpotPrice.value,
    strike: selectedContract.value.strike,
    dteDays: currentDteDays.value,
    iv: selectedContract.value.impliedVolatility,
    side: selectedContract.value.side,
    optionPrice: getContractMidOrLast(selectedContract.value),
    bid: selectedContract.value.bid,
    ask: selectedContract.value.ask
  });
});

const selectedPayoff = computed(() => {
  if (!selectedContract.value || throttledSpotPrice.value == null || throttledSpotPrice.value <= 0) return null;
  const premium = getContractMidOrLast(selectedContract.value);
  if (premium == null || premium <= 0) return null;
  return calcPayoffCurve({
    spot: throttledSpotPrice.value,
    strike: selectedContract.value.strike,
    dteDays: currentDteDays.value,
    iv: selectedContract.value.impliedVolatility,
    side: selectedContract.value.side,
    premium,
    isLong: payoffIsLong.value
  });
});

function renderPayoffChart() {
  const data = selectedPayoff.value;
  if (!data || !selectedContract.value || activePanel.value !== 'chain') return;

  const isDark = document.documentElement.classList.contains('dark');
  const axisColor = isDark ? '#8E8E93' : '#6C6C70';
  const splitColor = isDark ? 'rgba(142,142,147,0.16)' : 'rgba(142,142,147,0.22)';
  const labels = data.prices.map((p) => p.toFixed(2));

  // 找到最接近现价的 X 轴标签用于竖直标线
  let spotLabel: string | null = null;
  if (props.spotPrice != null) {
    let bestIdx = 0;
    let minDiff = Infinity;
    for (let i = 0; i < data.prices.length; i++) {
      const diff = Math.abs(data.prices[i] - props.spotPrice);
      if (diff < minDiff) {
        minDiff = diff;
        bestIdx = i;
      }
    }
    spotLabel = labels[bestIdx];
  }

  const option: EChartsOption = {
    tooltip: {
      trigger: 'axis',
      valueFormatter: (val) => {
        if (val == null) return '-';
        const n = Number(val);
        return `${n >= 0 ? '+' : ''}$${n.toFixed(0)}`;
      }
    },
    legend: {
      top: 0,
      textStyle: { color: axisColor, fontSize: 10 }
    },
    grid: { left: 52, right: 16, top: 26, bottom: 22 },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: { color: axisColor, fontSize: 10 },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        color: axisColor,
        fontSize: 10,
        formatter: (v: number) => `${v >= 0 ? '+' : ''}$${v}`
      },
      splitLine: { lineStyle: { color: splitColor } }
    },
    series: [
      {
        name: '到期盈亏',
        type: 'line',
        showSymbol: false,
        data: data.expiryPnl,
        lineStyle: { width: 2, color: '#007AFF' },
        itemStyle: { color: '#007AFF' },
        markLine: {
          symbol: 'none',
          silent: true,
          lineStyle: { type: 'dashed', width: 1 },
          data: [
            { yAxis: 0, lineStyle: { color: axisColor } },
            ...(spotLabel
              ? [
                  {
                    xAxis: spotLabel,
                    lineStyle: { color: '#f59e0b' },
                    label: {
                      formatter: `现价 ${props.spotPrice!.toFixed(2)}`,
                      color: '#f59e0b',
                      fontSize: 10
                    }
                  }
                ]
              : [])
          ]
        }
      },
      {
        name: '当前 T+0 理论',
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: data.t0Pnl,
        lineStyle: { width: 1.6, type: 'dashed', color: '#a855f7' },
        itemStyle: { color: '#a855f7' }
      }
    ]
  };
  setPayoffOption(option, true);
}

watch(
  () => [selectedContract.value, payoffIsLong.value, props.spotPrice, activePanel.value, theme.value],
  () => {
    if (selectedContract.value && activePanel.value === 'chain') {
      nextTick(() => renderPayoffChart());
    }
  }
);

watch(
  () => [props.symbol, props.selectedExpiry],
  () => {
    selectedContract.value = null;
  }
);

// 单元格格式化
function formatStrike(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/0$/, '');
}

function formatSpotPrice(val: number): string {
  return val >= 100 ? val.toFixed(3) : val.toFixed(2);
}

function formatPrice(val: number | null | undefined): string {
  if (val == null || !Number.isFinite(val)) return '-';
  return val.toFixed(2);
}

function fmtGreek(val: number | null | undefined, digits: number): string {
  if (val == null || !Number.isFinite(val)) return '-';
  return val.toFixed(digits);
}

function formatCellValue(
  key: ColKey,
  contract?: OptionContractItem | null,
  greeks?: OptionGreeks | null
): string {
  if (!contract) return '-';
  switch (key) {
    case 'price':
      return formatPrice(contract.price);
    case 'bid':
      return formatPrice(contract.bid);
    case 'ask':
      return formatPrice(contract.ask);
    case 'volume':
      return formatCompactInt(contract.volume);
    case 'oi':
      return formatCompactInt(contract.openInterest);
    case 'iv':
      return contract.impliedVolatility != null ? `${(contract.impliedVolatility * 100).toFixed(1)}%` : '-';
    case 'delta':
      return fmtGreek(greeks?.delta, 2);
    case 'gamma':
      return fmtGreek(greeks?.gamma, 3);
    case 'theta':
      return fmtGreek(greeks?.theta, 2);
    case 'vega':
      return fmtGreek(greeks?.vega, 2);
    case 'leverage':
      return greeks?.leverage != null ? `${greeks.leverage.toFixed(1)}x` : '-';
    case 'premiumPct':
      return greeks?.premiumPct != null ? `${greeks.premiumPct.toFixed(1)}%` : '-';
    case 'spreadPct':
      return greeks?.spreadPct != null ? `${greeks.spreadPct.toFixed(1)}%` : '-';
    case 'sellerYield':
      return greeks?.sellerAnnualizedYieldPct != null
        ? `${greeks.sellerAnnualizedYieldPct.toFixed(1)}%`
        : '-';
    case 'pot':
      return greeks?.potPct != null ? `${greeks.potPct.toFixed(0)}%` : '-';
  }
}

function getCellColorClass(
  key: ColKey,
  side: 'CALL' | 'PUT',
  contract?: OptionContractItem | null
): string {
  if (!contract) return 'text-slate-300 dark:text-slate-600';
  if (key === 'price') {
    return side === 'CALL'
      ? 'font-bold text-emerald-600 dark:text-emerald-400'
      : 'font-bold text-rose-600 dark:text-rose-400';
  }
  if (key === 'iv') {
    return 'text-purple-600 dark:text-purple-400';
  }
  if (key === 'theta') {
    return 'text-rose-500 dark:text-rose-400';
  }
  return 'text-slate-700 dark:text-slate-200';
}

// ==========================================
// 期权分析子视图（ECharts 可视化：OI/Vol + GEX + IV Skew + HV + 期限结构）
// ==========================================
const distChartMetric = ref<'oi' | 'volume'>('oi');
watch(
  [() => props.calls, () => props.puts],
  ([calls, puts]) => {
    const hasOi = calls.some((c) => (c.openInterest ?? 0) > 0) || puts.some((p) => (p.openInterest ?? 0) > 0);
    const hasVol = calls.some((c) => (c.volume ?? 0) > 0) || puts.some((p) => (p.volume ?? 0) > 0);
    if (!hasOi && hasVol && distChartMetric.value === 'oi') {
      distChartMetric.value = 'volume';
    } else if (hasOi && distChartMetric.value === 'volume') {
      distChartMetric.value = 'oi';
    }
  },
  { immediate: true }
);
const exposureChartMetric = ref<'gex' | 'dex'>('gex');
const distChartEl = ref<HTMLElement | null>(null);
const gexChartEl = ref<HTMLElement | null>(null);
const ivChartEl = ref<HTMLElement | null>(null);
const termChartEl = ref<HTMLElement | null>(null);
const { setOption: setDistOption } = useECharts(distChartEl);
const { setOption: setGexOption } = useECharts(gexChartEl);
const { setOption: setIvOption } = useECharts(ivChartEl);
const { setOption: setTermOption } = useECharts(termChartEl);

const gexSummary = computed(() => {
  if (activePanel.value !== 'analysis') {
    return {
      callWall: null,
      callWallOi: 0,
      putWall: null,
      putWallOi: 0,
      totalNetGex: 0,
      totalNetDex: 0,
      gammaFlip: null,
      perStrike: []
    };
  }
  return calcGammaExposure(throttledSpotPrice.value, props.calls, props.puts, currentDteDays.value);
});

const skew25Delta = computed(() => {
  if (activePanel.value !== 'analysis') {
    return null;
  }
  return calc25DeltaSkew(throttledSpotPrice.value, props.calls, props.puts, currentDteDays.value);
});

const sigmaRanges = computed(() =>
  calcSigmaRanges(
    throttledSpotPrice.value,
    expectedMoveInfo.value.atmIv,
    currentDteDays.value,
    expectedMoveInfo.value.expectedMove
  )
);

// HV20 / HV60（进入分析 Tab 时按需拉取一次近 6 个月日线）
const hv20 = ref<number | null>(null);
const hv60 = ref<number | null>(null);
const hvLoading = ref(false);
const hvLoadedSymbol = ref('');

async function ensureHistoricalVolatility() {
  if (!isBackendAvailable() || !props.symbol || hvLoadedSymbol.value === props.symbol) return;
  const sym = props.symbol;
  hvLoading.value = true;
  try {
    const candles = await fetchMarketChart(sym, '6m', false, 'forward');
    if (sym !== props.symbol) return;
    const closes = candles.map((c) => c.close).filter((v) => Number.isFinite(v) && v > 0);
    hv20.value = calcHistoricalVolatility(closes, 20);
    hv60.value = calcHistoricalVolatility(closes, 60);
    hvLoadedSymbol.value = sym;
  } catch {
    if (sym === props.symbol) {
      hv20.value = null;
      hv60.value = null;
    }
  } finally {
    if (sym === props.symbol) hvLoading.value = false;
  }
}

const ivHvValuation = computed(() => {
  const iv = expectedMoveInfo.value.atmIv;
  const hv = hv20.value;
  if (iv == null || hv == null || hv <= 0) return null;
  const ratio = iv / hv;
  if (ratio >= 1.15) return { label: `偏贵 ${ratio.toFixed(2)}x · 利卖方`, tone: 'expensive' as const };
  if (ratio <= 0.85) return { label: `偏便宜 ${ratio.toFixed(2)}x · 利买方`, tone: 'cheap' as const };
  return { label: `中性 ${ratio.toFixed(2)}x`, tone: 'neutral' as const };
});

// 波动率期限结构（严格按需点击加载，避免多发请求）
interface TermPoint {
  expiry: string;
  label: string;
  dte: number;
  atmIvPct: number;
}
const termPoints = ref<TermPoint[]>([]);
const termLoading = ref(false);
const termLoadedSymbol = ref('');

const termStructureState = computed(() => {
  if (termPoints.value.length < 2) return null;
  const first = termPoints.value[0].atmIvPct;
  const last = termPoints.value[termPoints.value.length - 1].atmIvPct;
  if (first > last + 1.5) {
    return { isBackwardation: true, label: '近月倒挂 (Backwardation · 事件博弈)' };
  }
  return { isBackwardation: false, label: '正常升水 (Contango)' };
});

async function loadTermStructure() {
  if (!isBackendAvailable() || props.expirations.length < 2) return;
  if (termLoading.value || termLoadedSymbol.value === props.symbol) return;
  const sym = props.symbol;
  const targets = props.expirations.slice(0, 6);
  termLoading.value = true;
  try {
    const results = await Promise.all(
      targets.map(async (exp) => {
        if (exp === props.selectedExpiry && (props.calls.length > 0 || props.puts.length > 0)) {
          const dte = calcDteDays(exp);
          const info = calcExpectedMove(props.spotPrice, props.calls, props.puts, dte);
          return info.atmIv != null
            ? {
                expiry: exp,
                label: `${formatExpiryShort(exp)}(${dte}d)`,
                dte,
                atmIvPct: Number((info.atmIv * 100).toFixed(2))
              }
            : null;
        }
        try {
          const chain = await fetchOptionChainFull(sym, exp);
          const dte = calcDteDays(exp);
          const info = calcExpectedMove(props.spotPrice, chain.calls, chain.puts, dte);
          return info.atmIv != null
            ? {
                expiry: exp,
                label: `${formatExpiryShort(exp)}(${dte}d)`,
                dte,
                atmIvPct: Number((info.atmIv * 100).toFixed(2))
              }
            : null;
        } catch {
          return null;
        }
      })
    );
    if (sym !== props.symbol) return;
    termPoints.value = results
      .filter((p): p is TermPoint => p !== null)
      .sort((a, b) => a.dte - b.dte);
    termLoadedSymbol.value = sym;
    nextTick(() => renderTermChart());
  } finally {
    if (sym === props.symbol) termLoading.value = false;
  }
}

function renderTermChart() {
  if (activePanel.value !== 'analysis' || termPoints.value.length === 0) return;
  const isDark = document.documentElement.classList.contains('dark');
  const axisColor = isDark ? '#8E8E93' : '#6C6C70';
  const splitColor = isDark ? 'rgba(142,142,147,0.14)' : 'rgba(142,142,147,0.22)';

  const option: EChartsOption = {
    tooltip: {
      trigger: 'axis',
      valueFormatter: (val) => (val != null ? `${val}%` : '-')
    },
    grid: { left: 12, right: 16, top: 24, bottom: 20, containLabel: true },
    xAxis: {
      type: 'category',
      data: termPoints.value.map((p) => p.label),
      axisLabel: { color: axisColor, fontSize: 10 },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { color: axisColor, fontSize: 10, formatter: '{value}%' },
      splitLine: { lineStyle: { color: splitColor } }
    },
    series: [
      {
        name: 'ATM IV',
        type: 'line',
        smooth: true,
        symbolSize: 6,
        data: termPoints.value.map((p) => p.atmIvPct),
        lineStyle: { width: 2.2, color: '#8b5cf6' },
        itemStyle: { color: '#8b5cf6' },
        areaStyle: { color: 'rgba(139, 92, 246, 0.12)' }
      }
    ]
  };
  setTermOption(option, true);
}

watch(
  () => props.symbol,
  () => {
    hv20.value = null;
    hv60.value = null;
    hvLoadedSymbol.value = '';
    termPoints.value = [];
    termLoadedSymbol.value = '';
  }
);

const analysisSummary = computed(() => {
  const callVol = props.calls.reduce((s, c) => s + (c.volume ?? 0), 0);
  const putVol = props.puts.reduce((s, p) => s + (p.volume ?? 0), 0);
  const callOi = props.calls.reduce((s, c) => s + (c.openInterest ?? 0), 0);
  const putOi = props.puts.reduce((s, p) => s + (p.openInterest ?? 0), 0);
  return {
    callVol,
    putVol,
    callOi,
    putOi,
    pcrVolume: callVol > 0 ? putVol / callVol : null,
    pcrOi: callOi > 0 ? putOi / callOi : null
  };
});

const focusedAnalysisRows = computed(() => {
  const rows = tChainRows.value;
  if (props.spotPrice != null && rows.length > 36) {
    const inRange = rows.filter(
      (r) => r.strike >= props.spotPrice! * 0.75 && r.strike <= props.spotPrice! * 1.25
    );
    if (inRange.length >= 8) {
      return inRange;
    }
    const atmIdx = rows.findIndex((r) => r.isAtm);
    const start = Math.max(0, (atmIdx >= 0 ? atmIdx : Math.floor(rows.length / 2)) - 18);
    return rows.slice(start, start + 36);
  }
  return rows;
});

function getAnalysisThemeContext() {
  const focused = focusedAnalysisRows.value;
  if (activePanel.value !== 'analysis' || focused.length === 0) return null;
  const isDark = document.documentElement.classList.contains('dark');
  const axisColor = isDark ? '#8E8E93' : '#6C6C70';
  const splitColor = isDark ? 'rgba(142,142,147,0.14)' : 'rgba(142,142,147,0.22)';
  const callColor = upColor.value;
  const putColor = downColor.value;
  const strikes = focused.map((r) => formatStrike(r.strike));
  const atmRow = focused.find((r) => r.isAtm);
  const spotCat = atmRow ? formatStrike(atmRow.strike) : null;
  return { focused, axisColor, splitColor, callColor, putColor, strikes, spotCat };
}

function renderDistChart() {
  const ctx = getAnalysisThemeContext();
  if (!ctx) return;
  const { focused, axisColor, splitColor, callColor, putColor, strikes, spotCat } = ctx;
  const maxPainCat =
    maxPainResult.value && focused.some((r) => r.strike === maxPainResult.value!.strike)
      ? formatStrike(maxPainResult.value.strike)
      : null;

  const distMarkLines: Record<string, unknown>[] = [];
  if (spotCat && maxPainCat && spotCat === maxPainCat) {
    distMarkLines.push({
      xAxis: spotCat,
      lineStyle: { color: '#007AFF', type: 'dashed', width: 1.5 },
      label: {
        formatter: `现价/痛点 ${spotCat}`,
        color: '#007AFF',
        fontSize: 10,
        position: 'insideEndTop'
      }
    });
  } else {
    if (spotCat) {
      distMarkLines.push({
        xAxis: spotCat,
        lineStyle: { color: '#007AFF', type: 'dashed', width: 1.5 },
        label: {
          formatter: `现价 ${props.spotPrice?.toFixed(2) ?? ''}`,
          color: '#007AFF',
          fontSize: 10,
          position: 'insideStartTop'
        }
      });
    }
    if (maxPainCat) {
      distMarkLines.push({
        xAxis: maxPainCat,
        lineStyle: { color: '#f59e0b', type: 'dashed', width: 1.5 },
        label: {
          formatter: `痛点 ${maxPainCat}`,
          color: '#f59e0b',
          fontSize: 10,
          position: 'insideEndTop'
        }
      });
    }
  }

  const callVals = focused.map((r) =>
    distChartMetric.value === 'oi' ? (r.call?.openInterest ?? 0) : (r.call?.volume ?? 0)
  );
  const putVals = focused.map((r) =>
    distChartMetric.value === 'oi' ? (r.put?.openInterest ?? 0) : (r.put?.volume ?? 0)
  );

  const distOption: EChartsOption = {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: {
      top: 0,
      textStyle: { color: axisColor, fontSize: 11 }
    },
    grid: { left: 12, right: 16, top: 34, bottom: 20, containLabel: true },
    xAxis: {
      type: 'category',
      data: strikes,
      axisLabel: { color: axisColor, fontSize: 10, hideOverlap: true },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: {
        color: axisColor,
        fontSize: 10,
        formatter: (v: number) => formatCompactInt(v)
      },
      splitLine: { lineStyle: { color: splitColor } }
    },
    series: [
      {
        name: 'Call',
        type: 'bar',
        data: callVals,
        itemStyle: { color: callColor, borderRadius: [3, 3, 0, 0] },
        markLine: distMarkLines.length > 0 ? { symbol: 'none', silent: true, data: distMarkLines as never } : undefined
      },
      {
        name: 'Put',
        type: 'bar',
        data: putVals,
        itemStyle: { color: putColor, borderRadius: [3, 3, 0, 0] }
      }
    ]
  };
  setDistOption(distOption, true);
}

function renderGexChart() {
  const ctx = getAnalysisThemeContext();
  if (!ctx) return;
  const { focused, axisColor, splitColor, callColor, putColor, strikes, spotCat } = ctx;

  // Net GEX / Net DEX 分布柱状图（含现价 & Gamma Flip 标线）
  const gexMap = new Map(
    gexSummary.value.perStrike.map((p) => [p.strike, exposureChartMetric.value === 'gex' ? p.netGex : p.netDex])
  );
  const gexVals = focused.map((r) => {
    const val = Number((gexMap.get(r.strike) ?? 0).toFixed(3));
    return {
      value: val,
      itemStyle: {
        color: val >= 0 ? callColor : putColor,
        borderRadius: val >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3]
      }
    };
  });

  // 找到离 Gamma Flip 最近的行权价分类标签
  let flipCat: string | null = null;
  if (exposureChartMetric.value === 'gex' && gexSummary.value.gammaFlip != null && focused.length > 0) {
    let bestRow = focused[0];
    let minDiff = Infinity;
    for (const r of focused) {
      const diff = Math.abs(r.strike - gexSummary.value.gammaFlip);
      if (diff < minDiff) {
        minDiff = diff;
        bestRow = r;
      }
    }
    flipCat = formatStrike(bestRow.strike);
  }

  const gexMarkLines: Record<string, unknown>[] = [];
  if (spotCat && flipCat && spotCat === flipCat) {
    gexMarkLines.push({
      xAxis: spotCat,
      lineStyle: { color: '#007AFF', type: 'dashed', width: 1.5 },
      label: { formatter: '现价/Flip', color: '#007AFF', fontSize: 10, position: 'insideEndTop' }
    });
  } else {
    if (spotCat) {
      gexMarkLines.push({
        xAxis: spotCat,
        lineStyle: { color: '#007AFF', type: 'dashed', width: 1.5 },
        label: { formatter: '现价', color: '#007AFF', fontSize: 10, position: 'insideStartTop' }
      });
    }
    if (flipCat) {
      gexMarkLines.push({
        xAxis: flipCat,
        lineStyle: { color: '#f59e0b', type: 'dashed', width: 1.5 },
        label: {
          formatter: `Flip $${gexSummary.value.gammaFlip!.toFixed(1)}`,
          color: '#f59e0b',
          fontSize: 10,
          position: 'insideEndTop'
        }
      });
    }
  }

  const gexOption: EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (val) => {
        if (val == null) return '-';
        const n = Number(val);
        return `${n >= 0 ? '+' : '-'}$${Math.abs(n).toFixed(2)}M`;
      }
    },
    grid: { left: 12, right: 16, top: 30, bottom: 20, containLabel: true },
    xAxis: {
      type: 'category',
      data: strikes,
      axisLabel: { color: axisColor, fontSize: 10, hideOverlap: true },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        color: axisColor,
        fontSize: 10,
        formatter: (v: number) => (v < 0 ? `-$${Math.abs(v)}M` : `$${v}M`)
      },
      splitLine: { lineStyle: { color: splitColor } }
    },
    series: [
      {
        name: exposureChartMetric.value === 'gex' ? 'Net GEX' : 'Net DEX',
        type: 'bar',
        data: gexVals,
        markLine: gexMarkLines.length > 0 ? { symbol: 'none', silent: true, data: gexMarkLines as never } : undefined
      }
    ]
  };
  setGexOption(gexOption, true);
}

function renderIvChart() {
  const ctx = getAnalysisThemeContext();
  if (!ctx) return;
  const { focused, axisColor, splitColor, callColor, putColor, strikes, spotCat } = ctx;

  // IV 微笑曲线（过滤掉 <= 0 或 > 500% 的异常值，带现价参考线）
  const callIv = focused.map((r) => {
    const iv = r.call?.impliedVolatility;
    return iv != null && iv > 0.005 && iv < 5 ? Number((iv * 100).toFixed(2)) : null;
  });
  const putIv = focused.map((r) => {
    const iv = r.put?.impliedVolatility;
    return iv != null && iv > 0.005 && iv < 5 ? Number((iv * 100).toFixed(2)) : null;
  });

  const ivOption: EChartsOption = {
    tooltip: {
      trigger: 'axis',
      valueFormatter: (val) => (val != null ? `${val}%` : '-')
    },
    legend: {
      top: 0,
      textStyle: { color: axisColor, fontSize: 11 }
    },
    grid: { left: 12, right: 16, top: 34, bottom: 20, containLabel: true },
    xAxis: {
      type: 'category',
      data: strikes,
      axisLabel: { color: axisColor, fontSize: 10, hideOverlap: true },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLabel: { color: axisColor, fontSize: 10, formatter: '{value}%' },
      splitLine: { lineStyle: { color: splitColor } }
    },
    series: [
      {
        name: 'Call IV',
        type: 'line',
        smooth: true,
        connectNulls: true,
        showSymbol: true,
        symbolSize: 4,
        data: callIv,
        lineStyle: { width: 2, color: callColor },
        itemStyle: { color: callColor },
        markLine: spotCat
          ? {
              symbol: 'none',
              silent: true,
              data: [
                {
                  xAxis: spotCat,
                  lineStyle: { color: '#007AFF', type: 'dashed', width: 1.5 },
                  label: { formatter: '现价', color: '#007AFF', fontSize: 10, position: 'insideStartTop' }
                }
              ]
            }
          : undefined
      },
      {
        name: 'Put IV',
        type: 'line',
        smooth: true,
        connectNulls: true,
        showSymbol: true,
        symbolSize: 4,
        data: putIv,
        lineStyle: { width: 2, color: putColor },
        itemStyle: { color: putColor }
      }
    ]
  };
  setIvOption(ivOption, true);
}

watch(
  () => [
    activePanel.value,
    props.symbol
  ],
  ([panel]) => {
    if (panel === 'analysis') {
      ensureHistoricalVolatility();
      loadTermStructure();
    }
  }
);

watch(
  () => [
    activePanel.value,
    distChartMetric.value,
    throttledSpotPrice.value,
    props.calls,
    props.puts,
    upColor.value,
    downColor.value,
    theme.value
  ],
  () => {
    if (activePanel.value === 'analysis') {
      nextTick(() => renderDistChart());
    }
  }
);

watch(
  () => [
    activePanel.value,
    exposureChartMetric.value,
    throttledSpotPrice.value,
    props.calls,
    props.puts,
    upColor.value,
    downColor.value,
    theme.value
  ],
  () => {
    if (activePanel.value === 'analysis') {
      nextTick(() => renderGexChart());
    }
  }
);

watch(
  () => [
    activePanel.value,
    throttledSpotPrice.value,
    props.calls,
    props.puts,
    upColor.value,
    downColor.value,
    theme.value
  ],
  () => {
    if (activePanel.value === 'analysis') {
      nextTick(() => {
        renderIvChart();
        if (termPoints.value.length > 0) renderTermChart();
      });
    }
  }
);

// ==========================================
// 期权策略子视图（轮式策略 + 18 种最优 Delta 参数策略 + 展期模拟）
// ==========================================
type RiskTier = 'conservative' | 'neutral' | 'aggressive';
const strategyRiskTier = ref<RiskTier>('neutral');

type PresetId =
  | 'wheel_csp'
  | 'wheel_cc'
  | 'jade_lizard'
  | 'long_call'
  | 'bull_put'
  | 'bull_call'
  | 'protective_put'
  | 'call_backspread'
  | 'long_put'
  | 'bear_call'
  | 'bear_put'
  | 'put_backspread'
  | 'iron_condor'
  | 'iron_butterfly'
  | 'call_butterfly'
  | 'short_straddle'
  | 'short_strangle'
  | 'long_straddle'
  | 'long_strangle'
  | 'collar';

interface StrategyPresetMeta {
  id: PresetId;
  label: string;
  paramDesc: string;
}

const strategyPresetGroups: { group: string; items: StrategyPresetMeta[] }[] = [
  {
    group: '卖方策略',
    items: [
      { id: 'wheel_csp', label: '现金看跌', paramDesc: '卖 0.30Δ 看跌期权，高胜率收租或折价接盘' },
      { id: 'wheel_cc', label: '备兑看涨', paramDesc: '持 100 股正股 + 卖 0.30Δ 看涨期权，防亏本卖飞' },
      { id: 'jade_lizard', label: '翡翠蜥蜴', paramDesc: '卖 0.30Δ 看跌 + 卖 0.25Δ/0.15Δ 看涨价差，总权利金≥价差宽则上方零风险' }
    ]
  },
  {
    group: '牛市策略',
    items: [
      { id: 'long_call', label: '买入看涨', paramDesc: '买 0.50Δ 平值看涨期权，单腿顺势做多' },
      { id: 'bull_put', label: '牛市卖看跌价差', paramDesc: '卖 0.30Δ 看跌 + 买 0.15Δ 看跌，高胜率信用价差' },
      { id: 'bull_call', label: '牛市看涨价差', paramDesc: '买 0.55Δ 看涨 + 卖 0.25Δ 看涨，高盈亏比' },
      { id: 'protective_put', label: '保护性看跌', paramDesc: '持 100 股正股 + 买 0.30Δ 看跌，锁底不封顶' },
      { id: 'call_backspread', label: '看涨比率反价差', paramDesc: '卖 1张 0.50Δ 看涨 + 买 2张 0.25Δ 看涨，低成本博暴涨' }
    ]
  },
  {
    group: '熊市策略',
    items: [
      { id: 'long_put', label: '买入看跌', paramDesc: '买 0.50Δ 平值看跌期权，单腿顺势做空' },
      { id: 'bear_call', label: '熊市卖看涨价差', paramDesc: '卖 0.30Δ 看涨 + 买 0.15Δ 看涨，高胜率信用价差' },
      { id: 'bear_put', label: '熊市看跌价差', paramDesc: '买 0.55Δ 看跌 + 卖 0.25Δ 看跌，高盈亏比' },
      { id: 'put_backspread', label: '看跌比率反价差', paramDesc: '卖 1张 0.50Δ 看跌 + 买 2张 0.25Δ 看跌，低成本博暴跌' }
    ]
  },
  {
    group: '中性策略',
    items: [
      { id: 'iron_condor', label: '铁鹰', paramDesc: '卖 0.20Δ 双边虚值 + 买 0.10Δ 保护翼，高胜率区间震荡' },
      { id: 'iron_butterfly', label: '铁蝶', paramDesc: '卖 0.50Δ 平值双腿 + 买 0.20Δ 保护翼，高权利金' },
      { id: 'call_butterfly', label: '蝶式价差', paramDesc: '买 1张 0.70Δ + 卖 2张 0.50Δ + 买 1张 0.30Δ 看涨，低成本精准押注' },
      { id: 'short_straddle', label: '做空跨式', paramDesc: '卖 0.50Δ 平值看涨 + 看跌，横盘或波动率回落收租' },
      { id: 'short_strangle', label: '做空宽跨式', paramDesc: '卖 0.20Δ 看跌 + 卖 0.20Δ 看涨，宽区间高胜率收租' },
      { id: 'long_straddle', label: '做多跨式', paramDesc: '买 0.50Δ 平值看涨 + 看跌，博弈大波动' },
      { id: 'long_strangle', label: '做多宽跨式', paramDesc: '买 0.25Δ 看涨 + 买 0.25Δ 看跌，低成本博弈大波动' },
      { id: 'collar', label: '领口保护', paramDesc: '持 100 股 + 买 0.25Δ 看跌保护 + 卖 0.30Δ 看涨补贴' }
    ]
  }
];

function selectRiskTier(tier: RiskTier) {
  strategyRiskTier.value = tier;
  wheelTargetDelta.value = tier === 'conservative' ? 0.2 : tier === 'aggressive' ? 0.35 : 0.3;
  wheelShowAllOtm.value = false;
  if (activeStrategyPreset.value) {
    applyStrategyPreset(activeStrategyPreset.value);
  }
}

const activeStrategyPreset = ref<PresetId | null>(null);
const strategyLegs = ref<StrategyLegInput[]>([]);
const strategyStockLeg = ref<{ shares: number; entryPrice: number } | null>(null);
const multiLegChartEl = ref<HTMLElement | null>(null);
const hoveredPayoffIdx = ref<number | null>(null);
const { setOption: setMultiLegOption } = useECharts(
  multiLegChartEl,
  undefined,
  undefined,
  (idx) => {
    hoveredPayoffIdx.value = idx;
  }
);
let legUid = 1;

const hoveredPayoffInfo = computed(() => {
  const idx = hoveredPayoffIdx.value;
  const res = multiLegResult.value;
  if (idx == null || !res || idx < 0 || idx >= res.prices.length) return null;
  const expiryPnl = res.expiryPnl[idx] ?? 0;
  const cap = strategyCapitalStats.value?.capital ?? 0;
  return {
    price: res.prices[idx],
    expiryPnl,
    t0Pnl: res.t0Pnl[idx] ?? 0,
    rocPct: cap > 0 ? (expiryPnl / cap) * 100 : null
  };
});

// T 型期权链长按快捷下单菜单
const chainQuickMenu = ref<{ contract: OptionContractItem; x: number; y: number } | null>(null);
let chainPressTimer: ReturnType<typeof setTimeout> | null = null;
let chainPressStart = { x: 0, y: 0 };
let suppressNextChainClick = false;

function onChainCellPointerDown(contract: OptionContractItem, e: PointerEvent) {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  chainPressStart = { x: e.clientX, y: e.clientY };
  if (chainPressTimer) clearTimeout(chainPressTimer);
  chainPressTimer = setTimeout(() => {
    suppressNextChainClick = true;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    chainQuickMenu.value = {
      contract,
      x: Math.min(vw - 168, Math.max(8, e.clientX - 72)),
      y: Math.min(vh - 130, Math.max(8, e.clientY - 24))
    };
  }, 350);
}

function onChainCellPointerMove(e: PointerEvent) {
  if (!chainPressTimer) return;
  if (Math.abs(e.clientX - chainPressStart.x) > 8 || Math.abs(e.clientY - chainPressStart.y) > 8) {
    clearTimeout(chainPressTimer);
    chainPressTimer = null;
  }
}

function onChainCellPointerUp() {
  if (chainPressTimer) {
    clearTimeout(chainPressTimer);
    chainPressTimer = null;
  }
}

function handleChainCellClick(contract: OptionContractItem) {
  if (suppressNextChainClick) {
    suppressNextChainClick = false;
    return;
  }
  chainQuickMenu.value = null;
  openContractDetail(contract);
}

const allStrategyPresets: StrategyPresetMeta[] = strategyPresetGroups.flatMap((g) => g.items);

const activePresetMeta = computed(() => {
  if (!activeStrategyPreset.value) return null;
  return allStrategyPresets.find((i) => i.id === activeStrategyPreset.value) ?? null;
});

const showStrategyGuide = ref(false);
const activeStrategyGuide = computed(() =>
  activeStrategyPreset.value ? STRATEGY_GUIDES[activeStrategyPreset.value] ?? null : null
);

const isWheelPresetActive = computed(
  () => activeStrategyPreset.value === 'wheel_csp' || activeStrategyPreset.value === 'wheel_cc'
);

function clearStrategy() {
  activeStrategyPreset.value = null;
  strategyLegs.value = [];
  strategyStockLeg.value = null;
}

function addLegFromContract(contract: OptionContractItem, isLong: boolean) {
  activeStrategyPreset.value = null;
  if (strategyLegs.value.length >= 4) {
    strategyLegs.value = strategyLegs.value.slice(1);
  }
  strategyLegs.value.push({
    id: `leg-${legUid++}`,
    contract,
    isLong,
    qty: 1
  });
  activePanel.value = 'strategy';
}

function removeStrategyLeg(id: string) {
  strategyLegs.value = strategyLegs.value.filter((l) => l.id !== id);
  if (strategyLegs.value.length === 0) {
    strategyStockLeg.value = null;
    activeStrategyPreset.value = null;
  }
}

function updateLegStrike(id: string, newStrike: number) {
  const leg = strategyLegs.value.find((l) => l.id === id);
  if (!leg) return;
  const list = leg.contract.side === 'CALL' ? props.calls : props.puts;
  const found = list.find((c) => c.strike === newStrike);
  if (found) {
    leg.contract = found;
    leg.customPremium = null;
  }
}

function toggleLegSide(id: string) {
  const leg = strategyLegs.value.find((l) => l.id === id);
  if (!leg) return;
  const targetList = leg.contract.side === 'CALL' ? props.puts : props.calls;
  if (targetList.length === 0) return;
  let best = targetList[0];
  let minDiff = Math.abs(best.strike - leg.contract.strike);
  for (const c of targetList) {
    const diff = Math.abs(c.strike - leg.contract.strike);
    if (diff < minDiff) {
      minDiff = diff;
      best = c;
    }
  }
  leg.contract = best;
  leg.customPremium = null;
}

function getEffectiveLegPremium(leg: StrategyLegInput): string {
  const val =
    leg.customPremium != null && Number.isFinite(leg.customPremium)
      ? leg.customPremium
      : (getContractMidOrLast(leg.contract) ?? 0);
  return val.toFixed(2);
}

function updateLegPremium(id: string, raw: string) {
  const leg = strategyLegs.value.find((l) => l.id === id);
  if (!leg) return;
  const num = Number(raw);
  if (Number.isFinite(num) && num >= 0) {
    leg.customPremium = num;
  }
}

function addDefaultStockLeg() {
  if (props.spotPrice == null) return;
  strategyStockLeg.value = {
    shares: 100,
    entryPrice: currentStockHolding.value?.adjustedCost ?? props.spotPrice
  };
}

// What-If 情景压力测试参数（模拟经过天数 & IV 变动）
const simDaysElapsed = ref<number>(0);
const simIvShiftPct = ref<number>(0);

const jadeLizardSafeBadge = computed<string | null>(() => {
  if (activeStrategyPreset.value !== 'jade_lizard' || !multiLegResult.value) return null;
  const callLegs = strategyLegs.value.filter((l) => l.contract.side === 'CALL');
  if (callLegs.length !== 2) return null;
  const spreadWidth = Math.abs(callLegs[0].contract.strike - callLegs[1].contract.strike) * 100;
  const totalCredit = -multiLegResult.value.netDebit;
  if (totalCredit >= spreadWidth && spreadWidth > 0) {
    return '✓ 总权利金 ≥ Call价差宽 · 上方零风险';
  }
  return null;
});

function buildPresetLegsForTier(
  preset: PresetId,
  tier: RiskTier
): { legs: StrategyLegInput[]; stockLeg: { shares: number; entryPrice: number } | null } {
  const spot = props.spotPrice;
  if (spot == null || spot <= 0) return { legs: [], stockLeg: null };
  const dte = currentDteDays.value;
  const shift = tier === 'conservative' ? -0.07 : tier === 'aggressive' ? 0.06 : 0;
  const td = (base: number) => Math.max(0.08, Math.min(0.75, base + shift));
  const wheelDelta = tier === 'conservative' ? 0.2 : tier === 'aggressive' ? 0.35 : 0.3;

  const nextLegs: StrategyLegInput[] = [];
  let stockLeg: { shares: number; entryPrice: number } | null = null;
  const push = (contract: OptionContractItem | null, isLong: boolean, qty = 1) => {
    if (contract) {
      nextLegs.push({ id: `leg-${legUid++}`, contract, isLong, qty });
    }
  };
  const stockEntry = currentStockHolding.value?.adjustedCost ?? spot;

  if (preset === 'wheel_csp') {
    push(findContractByDelta(props.puts, spot, dte, wheelDelta, { maxStrike: spot * 1.02 }), false);
  } else if (preset === 'wheel_cc') {
    const costFloor =
      wheelOnlyAboveCost.value && currentStockHolding.value?.adjustedCost != null
        ? currentStockHolding.value.adjustedCost
        : null;
    push(
      findContractByDelta(props.calls, spot, dte, wheelDelta, {
        minStrike: costFloor != null ? Math.max(spot * 0.98, costFloor) : spot * 0.98
      }),
      false
    );
    stockLeg = { shares: 100, entryPrice: stockEntry };
  } else if (preset === 'jade_lizard') {
    const shortPut = findContractByDelta(props.puts, spot, dte, td(0.3), { maxStrike: spot });
    const shortCall = findContractByDelta(props.calls, spot, dte, td(0.25), { minStrike: spot });
    const longCall = findContractByDelta(props.calls, spot, dte, td(0.15), {
      minStrike: shortCall ? shortCall.strike + 0.01 : spot * 1.05,
      excludeStrikes: shortCall ? [shortCall.strike] : []
    });
    push(shortPut, false);
    push(shortCall, false);
    push(longCall, true);
  } else if (preset === 'long_call') {
    push(findContractByDelta(props.calls, spot, dte, td(0.5)), true);
  } else if (preset === 'long_put') {
    push(findContractByDelta(props.puts, spot, dte, td(0.5)), true);
  } else if (preset === 'protective_put') {
    push(findContractByDelta(props.puts, spot, dte, td(0.3), { maxStrike: spot }), true);
    stockLeg = { shares: 100, entryPrice: stockEntry };
  } else if (preset === 'call_backspread') {
    const shortCall = findContractByDelta(props.calls, spot, dte, 0.5);
    const longCall = findContractByDelta(props.calls, spot, dte, td(0.25), {
      minStrike: shortCall ? shortCall.strike + 0.01 : spot,
      excludeStrikes: shortCall ? [shortCall.strike] : []
    });
    push(shortCall, false, 1);
    push(longCall, true, 2);
  } else if (preset === 'put_backspread') {
    const shortPut = findContractByDelta(props.puts, spot, dte, 0.5);
    const longPut = findContractByDelta(props.puts, spot, dte, td(0.25), {
      maxStrike: shortPut ? shortPut.strike - 0.01 : spot,
      excludeStrikes: shortPut ? [shortPut.strike] : []
    });
    push(shortPut, false, 1);
    push(longPut, true, 2);
  } else if (preset === 'bull_put') {
    const shortPut = findContractByDelta(props.puts, spot, dte, td(0.3), { maxStrike: spot });
    const longPut = findContractByDelta(props.puts, spot, dte, td(0.15), {
      maxStrike: shortPut ? shortPut.strike - 0.01 : spot * 0.95,
      excludeStrikes: shortPut ? [shortPut.strike] : []
    });
    push(shortPut, false);
    push(longPut, true);
  } else if (preset === 'bull_call') {
    const longCall = findContractByDelta(props.calls, spot, dte, td(0.55));
    const shortCall = findContractByDelta(props.calls, spot, dte, td(0.25), {
      minStrike: longCall ? longCall.strike + 0.01 : spot,
      excludeStrikes: longCall ? [longCall.strike] : []
    });
    push(longCall, true);
    push(shortCall, false);
  } else if (preset === 'bear_call') {
    const shortCall = findContractByDelta(props.calls, spot, dte, td(0.3), { minStrike: spot });
    const longCall = findContractByDelta(props.calls, spot, dte, td(0.15), {
      minStrike: shortCall ? shortCall.strike + 0.01 : spot * 1.05,
      excludeStrikes: shortCall ? [shortCall.strike] : []
    });
    push(shortCall, false);
    push(longCall, true);
  } else if (preset === 'bear_put') {
    const longPut = findContractByDelta(props.puts, spot, dte, td(0.55));
    const shortPut = findContractByDelta(props.puts, spot, dte, td(0.25), {
      maxStrike: longPut ? longPut.strike - 0.01 : spot,
      excludeStrikes: longPut ? [longPut.strike] : []
    });
    push(longPut, true);
    push(shortPut, false);
  } else if (preset === 'iron_condor') {
    const shortPut = findContractByDelta(props.puts, spot, dte, td(0.2), { maxStrike: spot });
    const longPut = findContractByDelta(props.puts, spot, dte, td(0.1), {
      maxStrike: shortPut ? shortPut.strike - 0.01 : spot * 0.92,
      excludeStrikes: shortPut ? [shortPut.strike] : []
    });
    const shortCall = findContractByDelta(props.calls, spot, dte, td(0.2), { minStrike: spot });
    const longCall = findContractByDelta(props.calls, spot, dte, td(0.1), {
      minStrike: shortCall ? shortCall.strike + 0.01 : spot * 1.08,
      excludeStrikes: shortCall ? [shortCall.strike] : []
    });
    push(longPut, true);
    push(shortPut, false);
    push(shortCall, false);
    push(longCall, true);
  } else if (preset === 'iron_butterfly') {
    const atmPut = findContractByDelta(props.puts, spot, dte, 0.5);
    const atmCall = findContractByDelta(props.calls, spot, dte, 0.5);
    const longPut = findContractByDelta(props.puts, spot, dte, td(0.2), {
      maxStrike: atmPut ? atmPut.strike - 0.01 : spot * 0.95,
      excludeStrikes: atmPut ? [atmPut.strike] : []
    });
    const longCall = findContractByDelta(props.calls, spot, dte, td(0.2), {
      minStrike: atmCall ? atmCall.strike + 0.01 : spot * 1.05,
      excludeStrikes: atmCall ? [atmCall.strike] : []
    });
    push(longPut, true);
    push(atmPut, false);
    push(atmCall, false);
    push(longCall, true);
  } else if (preset === 'call_butterfly') {
    const body = findContractByDelta(props.calls, spot, dte, 0.5);
    const wingOffset = tier === 'conservative' ? 0.25 : tier === 'aggressive' ? 0.12 : 0.2;
    const lower = findContractByDelta(props.calls, spot, dte, 0.5 + wingOffset, {
      maxStrike: body ? body.strike - 0.01 : spot * 0.95,
      excludeStrikes: body ? [body.strike] : []
    });
    const upper = findContractByDelta(props.calls, spot, dte, 0.5 - wingOffset, {
      minStrike: body ? body.strike + 0.01 : spot * 1.05,
      excludeStrikes: body ? [body.strike] : []
    });
    push(lower, true, 1);
    push(body, false, 2);
    push(upper, true, 1);
  } else if (preset === 'short_straddle') {
    push(findContractByDelta(props.calls, spot, dte, 0.5), false);
    push(findContractByDelta(props.puts, spot, dte, 0.5), false);
  } else if (preset === 'short_strangle') {
    push(findContractByDelta(props.puts, spot, dte, td(0.2), { maxStrike: spot }), false);
    push(findContractByDelta(props.calls, spot, dte, td(0.2), { minStrike: spot }), false);
  } else if (preset === 'long_straddle') {
    push(findContractByDelta(props.calls, spot, dte, 0.5), true);
    push(findContractByDelta(props.puts, spot, dte, 0.5), true);
  } else if (preset === 'long_strangle') {
    push(findContractByDelta(props.calls, spot, dte, td(0.25), { minStrike: spot }), true);
    push(findContractByDelta(props.puts, spot, dte, td(0.25), { maxStrike: spot }), true);
  } else if (preset === 'collar') {
    const longPut = findContractByDelta(props.puts, spot, dte, td(0.25), { maxStrike: spot });
    const shortCall = findContractByDelta(props.calls, spot, dte, td(0.3), { minStrike: spot });
    push(longPut, true);
    push(shortCall, false);
    stockLeg = { shares: 100, entryPrice: stockEntry };
  }

  return { legs: nextLegs, stockLeg };
}

function applyStrategyPreset(preset: PresetId) {
  const spot = props.spotPrice;
  if (spot == null || spot <= 0) return;
  activeStrategyPreset.value = preset;
  if (preset === 'wheel_csp') wheelMode.value = 'CSP';
  if (preset === 'wheel_cc') wheelMode.value = 'CC';

  const built = buildPresetLegsForTier(preset, strategyRiskTier.value);
  strategyLegs.value = built.legs;
  strategyStockLeg.value = built.stockLeg;

  if ((preset === 'wheel_csp' || preset === 'wheel_cc') && built.legs[0]) {
    const matched = wheelCandidates.value.find((r) => r.contract.strike === built.legs[0].contract.strike);
    if (matched) selectedWheelRow.value = matched;
  }
}

// ==========================================
// 策略展期模拟 (Roll Calculator)
// ==========================================
type RollMode = 'out' | 'down_out' | 'up_out' | 'delta_reset';
const rollModes: { id: RollMode; label: string; desc: string }[] = [
  { id: 'out', label: '水平展期', desc: '保持原行权价不变，仅向后延长到期日' },
  { id: 'down_out', label: '下移展期', desc: '行权价下移一档 + 延后到期（卖Put救火常用）' },
  { id: 'up_out', label: '上移展期', desc: '行权价上移一档 + 延后到期（卖Call防卖飞常用）' },
  { id: 'delta_reset', label: '重选 0.30Δ', desc: '在目标到期日按 0.30Δ 重新锁定最优行权价' }
];

const showRollPanel = ref(false);
const rollTargetExpiry = ref('');
const rollMode = ref<RollMode>('out');
const rollLoading = ref(false);
const rollTargetCalls = shallowRef<OptionContractItem[]>([]);
const rollTargetPuts = shallowRef<OptionContractItem[]>([]);

const rollTargetExpirations = computed(() =>
  props.expirations.filter((e) => e > props.selectedExpiry)
);

function pickDefaultRollExpiry(): string {
  const list = rollTargetExpirations.value;
  if (list.length === 0) return '';
  const curDte = currentDteDays.value;
  // 优先选比当前多 14~35 天的到期日
  const ideal = list.find((e) => {
    const diff = calcDteDays(e) - curDte;
    return diff >= 14 && diff <= 35;
  });
  return ideal || list[0];
}

async function loadRollTargetChain() {
  if (!isBackendAvailable() || !rollTargetExpiry.value || !props.symbol) return;
  const sym = props.symbol;
  const target = rollTargetExpiry.value;
  rollLoading.value = true;
  try {
    const chain = await fetchOptionChainFull(sym, target);
    if (sym === props.symbol && target === rollTargetExpiry.value) {
      rollTargetCalls.value = chain.calls;
      rollTargetPuts.value = chain.puts;
    }
  } catch {
    if (sym === props.symbol) {
      rollTargetCalls.value = [];
      rollTargetPuts.value = [];
    }
  } finally {
    if (sym === props.symbol) rollLoading.value = false;
  }
}

function toggleRollPanel() {
  showRollPanel.value = !showRollPanel.value;
  if (showRollPanel.value) {
    if (!rollTargetExpiry.value || !rollTargetExpirations.value.includes(rollTargetExpiry.value)) {
      rollTargetExpiry.value = pickDefaultRollExpiry();
    }
    loadRollTargetChain();
  }
}

const rollPlan = computed(() => {
  if (!showRollPanel.value || !rollTargetExpiry.value || strategyLegs.value.length === 0) return null;
  if (rollTargetCalls.value.length === 0 && rollTargetPuts.value.length === 0) return null;
  const spot = props.spotPrice ?? 0;
  const targetDte = calcDteDays(rollTargetExpiry.value);

  let closeCashflow = 0;
  let openCashflow = 0;
  const legTransfers: {
    isLong: boolean;
    side: string;
    qty: number;
    oldStrike: number;
    oldPrice: number;
    newStrike: number;
    newPrice: number;
    netDiff: number;
  }[] = [];

  for (const leg of strategyLegs.value) {
    const isCall = leg.contract.side === 'CALL';
    const targetList = isCall ? rollTargetCalls.value : rollTargetPuts.value;
    if (targetList.length === 0) continue;

    const oldPrice = getContractMidOrLast(leg.contract) ?? 0;
    const sorted = [...targetList].sort((a, b) => a.strike - b.strike);
    let nearestIdx = 0;
    let minDiff = Infinity;
    for (let i = 0; i < sorted.length; i++) {
      const diff = Math.abs(sorted[i].strike - leg.contract.strike);
      if (diff < minDiff) {
        minDiff = diff;
        nearestIdx = i;
      }
    }

    let newContract = sorted[nearestIdx];
    if (rollMode.value === 'down_out') {
      newContract = sorted[Math.max(0, nearestIdx - 1)];
    } else if (rollMode.value === 'up_out') {
      newContract = sorted[Math.min(sorted.length - 1, nearestIdx + 1)];
    } else if (rollMode.value === 'delta_reset' && spot > 0) {
      newContract =
        findContractByDelta(sorted, spot, targetDte, wheelTargetDelta.value) || newContract;
    }

    const newPrice = getContractMidOrLast(newContract) ?? 0;
    // 卖方腿 (isLong=false): 平仓需付钱 (-oldPrice)，开新腿收钱 (+newPrice)
    // 买方腿 (isLong=true): 平仓收钱 (+oldPrice)，开新腿付钱 (-newPrice)
    const legClose = (leg.isLong ? oldPrice : -oldPrice) * 100 * leg.qty;
    const legOpen = (leg.isLong ? -newPrice : newPrice) * 100 * leg.qty;
    closeCashflow += legClose;
    openCashflow += legOpen;

    legTransfers.push({
      isLong: leg.isLong,
      side: leg.contract.side,
      qty: leg.qty,
      oldStrike: leg.contract.strike,
      oldPrice,
      newStrike: newContract.strike,
      newPrice,
      netDiff: legClose + legOpen
    });
  }

  if (legTransfers.length === 0) return null;
  return {
    closeCashflow,
    openCashflow,
    netCashflow: closeCashflow + openCashflow,
    addedDays: Math.max(0, targetDte - currentDteDays.value),
    legTransfers
  };
});

const multiLegResult = computed(() => {
  if (activePanel.value !== 'strategy') return null;
  return calcMultiLegPayoff(
    strategyLegs.value,
    throttledSpotPrice.value,
    currentDteDays.value,
    expectedMoveInfo.value.atmIv,
    0.043,
    strategyStockLeg.value,
    {
      ivShiftPct: simIvShiftPct.value,
      daysElapsed: simDaysElapsed.value
    }
  );
});

const payoffChartMode = ref<'pnl' | 'roc'>('pnl');

const strategyCapitalStats = computed(() => {
  const data = multiLegResult.value;
  if (!data) return null;

  let capital = 0;
  let isEstimated = false;

  if (strategyStockLeg.value) {
    capital = Math.max(
      1,
      strategyStockLeg.value.shares * strategyStockLeg.value.entryPrice + data.netDebit
    );
  } else if (data.maxLoss != null && data.maxLoss < 0) {
    capital = Math.abs(data.maxLoss);
  } else {
    const shortQty = strategyLegs.value
      .filter((l) => !l.isLong)
      .reduce((sum, l) => sum + Math.max(1, Math.round(l.qty)), 0);
    const spot = props.spotPrice ?? 0;
    capital = Math.max(Math.abs(data.netDebit), spot * 100 * 0.2 * Math.max(1, shortQty));
    isEstimated = true;
  }

  if (!Number.isFinite(capital) || capital <= 0) return null;

  const maxRocPct = data.maxProfit != null ? (data.maxProfit / capital) * 100 : null;
  const dte = Math.max(1, currentDteDays.value);
  const annualizedRocPct = maxRocPct != null ? maxRocPct * (365 / dte) : null;

  return {
    capital,
    isEstimated,
    maxRocPct,
    annualizedRocPct
  };
});

function renderMultiLegChart() {
  const data = multiLegResult.value;
  if (!data || !data.prices.length || activePanel.value !== 'strategy') return;

  const isDark = document.documentElement.classList.contains('dark');
  const axisColor = isDark ? '#8E8E93' : '#6C6C70';
  const splitColor = isDark ? 'rgba(142,142,147,0.16)' : 'rgba(142,142,147,0.22)';
  const profitColor = upColor.value;
  const lossColor = downColor.value;
  const theoryColor = isDark ? '#0A84FF' : '#007AFF';
  const spotLineColor = isDark ? '#8E8E93' : '#6C6C70';
  const labels = data.prices.map((p) => p.toFixed(2));
  const capital = strategyCapitalStats.value?.capital ?? 0;
  const isRoc = payoffChartMode.value === 'roc' && capital > 0;
  const dte = Math.max(1, currentDteDays.value);

  const rawExpiry = isRoc
    ? data.expiryPnl.map((v) => Number(((v / capital) * 100).toFixed(2)))
    : data.expiryPnl;
  const expirySeries = rawExpiry.map((v) => (Number.isFinite(v) ? v : 0));
  const t0Series = (isRoc
    ? data.t0Pnl.map((v) => Number(((v / capital) * 100).toFixed(2)))
    : data.t0Pnl
  ).map((v) => (Number.isFinite(v) ? v : 0));

  let hasPos = false;
  let hasNeg = false;
  let minExp = Infinity;
  let maxExp = -Infinity;
  for (const v of expirySeries) {
    if (v > 0) hasPos = true;
    else if (v < 0) hasNeg = true;
    if (v < minExp) minExp = v;
    if (v > maxExp) maxExp = v;
  }
  // 计算 0 轴在 [maxExp, minExp] 包围盒中的归一化位置，使用线性渐变替代 visualMap，避免 ECharts 5.5 getVisualGradient 在边界数据下空指针崩溃
  const useSplitGradient = hasPos && hasNeg && maxExp > minExp;
  const zeroRatio = useSplitGradient ? Math.min(1, Math.max(0, maxExp / (maxExp - minExp))) : 0;
  const singleSideColor = hasNeg && !hasPos ? lossColor : profitColor;
  const splitLineGradient = useSplitGradient
    ? {
        type: 'linear' as const,
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
          { offset: 0, color: profitColor },
          { offset: zeroRatio, color: profitColor },
          { offset: zeroRatio, color: lossColor },
          { offset: 1, color: lossColor }
        ]
      }
    : singleSideColor;

  let spotLabel: string | null = null;
  if (props.spotPrice != null) {
    let bestIdx = 0;
    let minDiff = Infinity;
    for (let i = 0; i < data.prices.length; i++) {
      const diff = Math.abs(data.prices[i] - props.spotPrice);
      if (diff < minDiff) {
        minDiff = diff;
        bestIdx = i;
      }
    }
    spotLabel = labels[bestIdx];
  }

  const theoryName =
    simDaysElapsed.value === 0 && simIvShiftPct.value === 0
      ? '当前 T+0 理论'
      : `T+${simDaysElapsed.value}天 / IV${simIvShiftPct.value >= 0 ? '+' : ''}${simIvShiftPct.value}%`;

  const option: EChartsOption = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [];
        if (list.length === 0) return '';
        const idx = (list[0] as { dataIndex?: number }).dataIndex ?? 0;
        const targetPrice = data.prices[idx];
        const expPnl = data.expiryPnl[idx];
        const curPnl = data.t0Pnl[idx];
        const pctFromSpot =
          props.spotPrice && props.spotPrice > 0
            ? ((targetPrice - props.spotPrice) / props.spotPrice) * 100
            : null;
        const fmtPnl = (v: number) => `${v >= 0 ? '+' : '-'}$${Math.abs(v).toFixed(0)}`;
        const fmtRoc = (v: number) => {
          if (capital <= 0) return '';
          const roc = (v / capital) * 100;
          const ann = roc * (365 / dte);
          return ` (${roc >= 0 ? '+' : ''}${roc.toFixed(1)}% · 年化 ${ann >= 0 ? '+' : ''}${ann.toFixed(0)}%)`;
        };
        const expColor = expPnl >= 0 ? profitColor : lossColor;
        const header = `<b>$${targetPrice.toFixed(2)}</b>${pctFromSpot != null ? ` <span style="opacity:0.7">(${pctFromSpot >= 0 ? '+' : ''}${pctFromSpot.toFixed(1)}%)</span>` : ''}`;
        const row1 = `<div style="margin-top:4px"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${expColor};margin-right:6px"></span>到期: <b style="color:${expColor}">${fmtPnl(expPnl)}</b>${fmtRoc(expPnl)}</div>`;
        const row2 = `<div style="margin-top:2px"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${theoryColor};margin-right:6px"></span>${theoryName}: <b>${fmtPnl(curPnl)}</b>${capital > 0 ? ` (${(curPnl / capital) * 100 >= 0 ? '+' : ''}${((curPnl / capital) * 100).toFixed(1)}%)` : ''}</div>`;
        return header + row1 + row2;
      }
    },
    legend: {
      top: 0,
      textStyle: { color: axisColor, fontSize: 11 }
    },
    grid: { left: 12, right: 16, top: 30, bottom: 20, containLabel: true },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: { color: axisColor, fontSize: 10 },
      axisLine: { lineStyle: { color: splitColor } }
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        color: axisColor,
        fontSize: 10,
        formatter: (v: number) =>
          isRoc ? `${v >= 0 ? '+' : ''}${v.toFixed(0)}%` : `${v >= 0 ? '+' : '-'}$${Math.abs(v)}`
      },
      splitLine: { lineStyle: { color: splitColor } }
    },
    series: [
      {
        name: isRoc ? '到期收益率' : '组合到期盈亏',
        type: 'line',
        showSymbol: false,
        data: expirySeries,
        lineStyle: { width: 2.2, color: splitLineGradient },
        itemStyle: { color: singleSideColor },
        areaStyle: { opacity: 0.14, color: splitLineGradient },
        markLine: {
          symbol: 'none',
          silent: true,
          lineStyle: { type: 'dashed', width: 1.2 },
          data: [
            { yAxis: 0, lineStyle: { color: axisColor, width: 1 } },
            ...(spotLabel
              ? [
                  {
                    xAxis: spotLabel,
                    lineStyle: { color: spotLineColor },
                    label: {
                      formatter: `现价 ${props.spotPrice!.toFixed(2)}`,
                      color: spotLineColor,
                      fontSize: 10,
                      position: 'insideStartTop'
                    }
                  }
                ]
              : [])
          ]
        }
      },
      {
        name: theoryName,
        type: 'line',
        smooth: true,
        showSymbol: false,
        data: t0Series,
        lineStyle: { width: 1.6, type: 'dashed', color: theoryColor },
        itemStyle: { color: theoryColor }
      }
    ]
  };
  setMultiLegOption(option, false);
}

let multiLegRafId: number | null = null;
function scheduleRenderMultiLegChart() {
  if (multiLegRafId !== null) return;
  multiLegRafId = requestAnimationFrame(() => {
    multiLegRafId = null;
    renderMultiLegChart();
  });
}

watch(
  () => [
    activePanel.value,
    strategyLegs.value.map((l) => `${l.id}:${l.isLong}:${l.contract.side}:${l.contract.strike}:${l.qty}:${l.customPremium ?? ''}`).join('|'),
    strategyStockLeg.value ? `${strategyStockLeg.value.shares}:${strategyStockLeg.value.entryPrice}` : '',
    throttledSpotPrice.value,
    props.selectedExpiry,
    simDaysElapsed.value,
    simIvShiftPct.value,
    payoffChartMode.value,
    upColor.value,
    downColor.value,
    theme.value
  ],
  () => {
    if (activePanel.value === 'strategy' && strategyLegs.value.length > 0) {
      nextTick(() => scheduleRenderMultiLegChart());
    }
  },
  { immediate: true }
);

// ==========================================
// 轮式候选优选与策略联动
// ==========================================
const wheelMode = ref<'CSP' | 'CC'>('CSP');
const wheelTargetDelta = ref<number>(0.3);
const wheelShowAllOtm = ref<boolean>(false);
const wheelMaxSpreadPct = ref<number>(15);
const wheelOnlyAboveCost = ref<boolean>(true);
const wheelEarningsDates = ref<string[]>([]);
const wheelEarningsLoadedSym = ref<string>('');

interface WheelCandidateRow {
  contract: OptionContractItem;
  absDelta: number;
  deltaDiff: number;
  premium: number;
  annualizedYield: number | null;
  cushionPct: number;
  breakeven: number;
  popPct: number;
  spreadPct: number | null;
  isBestMatch: boolean;
}
const selectedWheelRow = ref<WheelCandidateRow | null>(null);

function pickWheelCandidateIntoStrategy(row: WheelCandidateRow) {
  selectedWheelRow.value = row;
  strategyLegs.value = [
    {
      id: `leg-${legUid++}`,
      contract: row.contract,
      isLong: false,
      qty: 1
    }
  ];
  if (wheelMode.value === 'CC' && props.spotPrice != null) {
    strategyStockLeg.value = {
      shares: 100,
      entryPrice: currentStockHolding.value?.adjustedCost ?? props.spotPrice
    };
  } else {
    strategyStockLeg.value = null;
  }
}

function syncWheelLegFromBest() {
  nextTick(() => {
    if (isWheelPresetActive.value && wheelCandidates.value.length > 0) {
      pickWheelCandidateIntoStrategy(wheelCandidates.value[0]);
    }
  });
}

function isGoldenWheelDte(exp: string): boolean {
  const dte = calcDteDays(exp);
  return dte >= 21 && dte <= 45;
}

const goldenWheelExpiry = computed(() => props.expirations.find((e) => isGoldenWheelDte(e)) || null);

const currentStockHolding = computed(() => {
  const sym = props.symbol.trim().toUpperCase();
  const pos = openPositions.value.find((p) => p.sym.trim().toUpperCase() === sym);
  if (!pos || (pos.qty <= 0 && (pos.openOptions?.length ?? 0) === 0)) return null;
  const shortCalls = (pos.openOptions || [])
    .filter((o) => o.qty < 0 && o.type === 'CALL')
    .reduce((s, o) => s + Math.abs(o.qty), 0);
  return {
    qty: pos.qty,
    adjustedCost: pos.ultimateAvg ?? pos.allinAvg ?? pos.avg,
    optPremium: pos.optPremium,
    availableCallSlots: Math.max(0, Math.floor(Math.max(0, pos.qty) / 100) - shortCalls)
  };
});

async function ensureWheelEarnings() {
  if (props.earningsDates && props.earningsDates.length > 0) {
    wheelEarningsDates.value = props.earningsDates;
    wheelEarningsLoadedSym.value = props.symbol;
    return;
  }
  if (!isBackendAvailable() || !props.symbol || wheelEarningsLoadedSym.value === props.symbol) return;
  const sym = props.symbol;
  try {
    const info = await fetchStockInfo(sym);
    if (sym === props.symbol) {
      wheelEarningsDates.value = info.earningsDates || [];
      wheelEarningsLoadedSym.value = sym;
    }
  } catch {
    if (sym === props.symbol) wheelEarningsDates.value = [];
  }
}

const wheelEarningsWarning = computed<string | null>(() => {
  if (!props.selectedExpiry || wheelEarningsDates.value.length === 0) return null;
  const todayStr = new Date().toISOString().slice(0, 10);
  for (const d of wheelEarningsDates.value) {
    if (d >= todayStr && d <= props.selectedExpiry) return d;
  }
  return null;
});

const wheelCandidates = computed<WheelCandidateRow[]>(() => {
  if (activePanel.value !== 'strategy' || !isWheelPresetActive.value) return [];
  const spot = throttledSpotPrice.value;
  if (spot == null || spot <= 0) return [];
  const list = wheelMode.value === 'CSP' ? props.puts : props.calls;
  const dte = currentDteDays.value;
  const deltaMin = Math.max(0.05, wheelTargetDelta.value - 0.09);
  const deltaMax = Math.min(0.5, wheelTargetDelta.value + 0.09);
  const costFloor =
    wheelMode.value === 'CC' && wheelOnlyAboveCost.value
      ? currentStockHolding.value?.adjustedCost ?? null
      : null;

  const rows: WheelCandidateRow[] = [];
  for (const contract of list) {
    if (wheelMode.value === 'CSP' && contract.strike > spot * 1.02) continue;
    if (wheelMode.value === 'CC' && contract.strike < spot * 0.98) continue;
    if (costFloor != null && contract.strike < costFloor) continue;

    const premium = getContractMidOrLast(contract);
    if (premium == null || premium <= 0.02) continue;

    const greeks = calcBlackScholesGreeks({
      spot,
      strike: contract.strike,
      dteDays: dte,
      iv: contract.impliedVolatility,
      side: contract.side,
      optionPrice: premium,
      bid: contract.bid,
      ask: contract.ask
    });

    if (greeks.delta == null) continue;
    const absDelta = Math.abs(greeks.delta);
    if (!wheelShowAllOtm.value && (absDelta < deltaMin || absDelta > deltaMax)) continue;
    if (
      wheelMaxSpreadPct.value < 900 &&
      greeks.spreadPct != null &&
      greeks.spreadPct > wheelMaxSpreadPct.value
    ) {
      continue;
    }

    const breakeven =
      wheelMode.value === 'CSP'
        ? Math.max(0, contract.strike - premium)
        : contract.strike + premium;
    const cushionPct =
      wheelMode.value === 'CSP'
        ? ((spot - breakeven) / spot) * 100
        : ((contract.strike - spot) / spot) * 100;
    const popPct = Math.max(0, Math.min(100, (1 - absDelta) * 100));

    rows.push({
      contract,
      absDelta,
      deltaDiff: Math.abs(absDelta - wheelTargetDelta.value),
      premium,
      annualizedYield: greeks.sellerAnnualizedYieldPct,
      cushionPct,
      breakeven,
      popPct,
      spreadPct: greeks.spreadPct,
      isBestMatch: false
    });
  }

  rows.sort((a, b) => a.deltaDiff - b.deltaDiff);
  if (rows.length > 0) rows[0].isBestMatch = true;
  return rows;
});

watch(wheelCandidates, (rows) => {
  if (
    rows.length > 0 &&
    (!selectedWheelRow.value || !rows.some((r) => r.contract.strike === selectedWheelRow.value?.contract.strike))
  ) {
    selectedWheelRow.value = rows[0];
  } else if (rows.length === 0) {
    selectedWheelRow.value = null;
  }
});

watch(activePanel, (tab) => {
  if (tab === 'strategy') {
    ensureWheelEarnings();
    ensureHistoricalVolatility();
    if (strategyLegs.value.length === 0 && (props.calls.length > 0 || props.puts.length > 0)) {
      const defaultPreset: PresetId =
        currentStockHolding.value && currentStockHolding.value.qty >= 100 ? 'wheel_cc' : 'wheel_csp';
      applyStrategyPreset(defaultPreset);
    }
  }
});

// 切换到期日时，若当前已选中某个预设策略，自动按新到期日重新套用最优参数
watch(
  () => [props.selectedExpiry, props.calls.length, props.puts.length],
  () => {
    simDaysElapsed.value = 0;
    simIvShiftPct.value = 0;
    if (
      activePanel.value === 'strategy' &&
      activeStrategyPreset.value &&
      !props.loading &&
      (props.calls.length > 0 || props.puts.length > 0)
    ) {
      applyStrategyPreset(activeStrategyPreset.value);
    }
  }
);

watch(
  () => props.symbol,
  () => {
    wheelEarningsDates.value = [];
    wheelEarningsLoadedSym.value = '';
    selectedWheelRow.value = null;
    strategyLegs.value = [];
    strategyStockLeg.value = null;
    activeStrategyPreset.value = null;
    showRollPanel.value = false;
    rollTargetExpiry.value = '';
    rollTargetCalls.value = [];
    rollTargetPuts.value = [];
    if (activePanel.value === 'strategy') {
      ensureWheelEarnings();
    }
  }
);

// ==========================================
// 期权异动子视图（活跃合约筛选）
// ==========================================
const unusualSort = ref<'volOi' | 'volume' | 'notional'>('volOi');
const unusualSideFilter = ref<'ALL' | 'CALL' | 'PUT'>('ALL');

const allUnusualContracts = computed(() => {
  if (activePanel.value !== 'unusual') return [];
  const spot = throttledSpotPrice.value;
  const all = [...props.calls, ...props.puts]
    .filter((c) => (c.volume ?? 0) > 0)
    .map((contract) => {
      const volume = contract.volume ?? 0;
      const oi = contract.openInterest ?? 0;
      const refPrice = getContractMidOrLast(contract) ?? 0;
      const notional = volume * refPrice * 100;
      const volOiRatio = oi > 0 ? volume / oi : volume >= 50 ? volume : null;
      const distPct = spot != null && spot > 0 ? ((contract.strike - spot) / spot) * 100 : null;
      return { contract, volume, oi, notional, volOiRatio, distPct };
    });

  all.sort((a, b) => {
    if (unusualSort.value === 'volume') return b.volume - a.volume;
    if (unusualSort.value === 'notional') return b.notional - a.notional;
    // Vol/OI 异动优先要求成交量 >= 10，避免 1张/1张 干扰
    const aScore = a.volume >= 10 ? (a.volOiRatio ?? 0) : -1;
    const bScore = b.volume >= 10 ? (b.volOiRatio ?? 0) : -1;
    if (bScore !== aScore) return bScore - aScore;
    return b.volume - a.volume;
  });

  return all;
});

const unusualCounts = computed(() => {
  const top = allUnusualContracts.value.slice(0, 60);
  let calls = 0;
  let puts = 0;
  for (const item of top) {
    if (item.contract.side === 'CALL') calls += 1;
    else puts += 1;
  }
  return { calls, puts };
});

const unusualContracts = computed(() => {
  const filtered =
    unusualSideFilter.value === 'ALL'
      ? allUnusualContracts.value
      : allUnusualContracts.value.filter((i) => i.contract.side === unusualSideFilter.value);
  return filtered.slice(0, 60);
});

// 点击外部关闭列设置弹窗
function handleOutsideClick() {
  if (showColumnConfig.value) {
    showColumnConfig.value = false;
  }
}

onMounted(() => {
  document.addEventListener('click', handleOutsideClick);
  if (activePanel.value === 'chain' && (props.calls.length > 0 || props.puts.length > 0)) {
    scrollToSpot(false);
  }
});

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick);
  if (spotThrottleTimer) clearTimeout(spotThrottleTimer);
  if (multiLegRafId !== null) cancelAnimationFrame(multiLegRafId);
});
</script>
