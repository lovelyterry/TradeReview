<template>
  <div class="space-y-2.5 sm:space-y-4">
    <!-- 持仓数据表格面板 -->
    <div class="bg-white dark:bg-[#1C1C1E] rounded-[16px] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08] overflow-hidden">
      <!-- 表格 Header 统计行与搜索框 -->
      <div class="p-2.5 sm:p-3.5 bg-[#F2F2F7]/50 dark:bg-[#1C1C1E] border-b-[0.5px] border-[#C6C6C8]/45 dark:border-[#38383A] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <!-- 搜索股票代码检索框 -->
        <div class="relative w-full lg:w-52 xl:w-64 shrink-0">
          <input
            type="text"
            v-model="searchSymbol"
            placeholder="搜索代码"
            class="w-full text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[10px] pl-8 pr-2.5 py-1.5 text-black dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 transition"
          >
          <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-slate-400">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        <div class="w-full lg:w-auto flex flex-wrap items-center justify-between lg:justify-end gap-x-4 gap-y-1.5 text-xs font-mono min-w-0 px-0.5">
          <div v-if="hasAnyQuote" class="flex items-center gap-1.5 whitespace-nowrap">
            <span class="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-sans">持仓浮盈</span>
            <span :class="['font-bold', totalUnrealizedSum >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
              {{ totalUnrealizedSum >= 0 ? '+' : '' }}${{ totalUnrealizedSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
            </span>
          </div>

          <div class="flex items-center gap-1.5 whitespace-nowrap">
            <span class="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-sans">持仓成本</span>
            <span class="font-bold text-slate-800 dark:text-slate-200">
              ${{ totalCostSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
            </span>
          </div>

          <span class="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium font-mono-num whitespace-nowrap">
            在仓 {{ nonCashOpenCount }} · 已平仓 {{ closedOnlyCount }} · 共 {{ sortedPositions.length }} 标的
          </span>

          <span
            v-if="quantFactorsEnabled && isLoadingFactors"
            class="flex items-center text-[11px] font-medium text-indigo-600 dark:text-indigo-400 whitespace-nowrap"
          >
            正在计算风控因子...
          </span>
        </div>
      </div>

      <!-- 移动端持仓卡片列表 -->
      <div v-if="isMobile" class="divide-y divide-slate-100 dark:divide-slate-700/60 font-mono-num">
        <div
          v-for="r in paginatedRows"
          :key="'m-' + r.sym"
          class="px-2.5 py-2.5 space-y-2"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap min-w-0">
              <button
                @click="openDetailModal(r.sym)"
                class="text-sm font-extrabold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition cursor-pointer"
              >
                {{ r.sym }}
              </button>
              <span
                :class="[
                  'text-[10px] px-1.5 py-0.5 rounded-md font-sans font-semibold',
                  r.isOpen && isCashEquivalentSymbol(r.sym)
                    ? 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                    : r.isOpen
                      ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                ]"
              >
                {{ r.isOpen ? (isCashEquivalentSymbol(r.sym) ? '现金类' : `在仓 ${r.weight.toFixed(1)}%`) : '已平仓' }}
              </span>
              <button
                v-if="r.openOptions && r.openOptions.length > 0"
                @click="toggleExpand(r.sym)"
                class="text-[10px] px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400 font-semibold cursor-pointer"
              >
                期权 {{ r.openOptions.length }} {{ expandedSymbols.has(r.sym) ? '▾' : '▸' }}
              </button>
            </div>

            <div class="flex items-baseline justify-end gap-1.5 shrink-0">
              <span class="text-[10px] text-slate-400 font-sans">综合总收益</span>
              <span
                class="text-sm font-extrabold"
                :class="r.combinedPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
              >
                {{ r.combinedPnl >= 0 ? '+' : '-' }}${{ Math.abs(r.combinedPnl).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-1.5 text-[11px] bg-slate-50/80 dark:bg-slate-900/40 rounded-lg p-2">
            <div>
              <div class="text-[10px] text-slate-400 font-sans">数量 / 成本</div>
              <div class="font-semibold text-slate-700 dark:text-slate-200 mt-0.5 truncate">
                {{ r.isOpen && r.qty !== 0 ? `${Number(r.qty.toFixed(2))} · $${r.avg?.toFixed(2) ?? '-'}` : '-' }}
              </div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400 font-sans">现价 / 涨跌</div>
              <div v-if="r.isOpen && r.currentPrice != null" class="font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                ${{ r.currentPrice.toFixed(2) }}
                <span
                  v-if="r.changePercent != null"
                  :class="['text-[10px]', r.changePercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']"
                >
                  {{ calcDisplayChangePct(r.changePercent)! >= 0 ? '+' : '' }}{{ calcDisplayChangePct(r.changePercent)!.toFixed(2) }}%
                </span>
              </div>
              <div v-else class="text-slate-400 mt-0.5">-</div>
            </div>
            <div class="text-right">
              <div class="text-[10px] text-slate-400 font-sans">浮盈亏</div>
              <div
                v-if="r.isOpen && r.unrealizedPnl != null"
                class="font-semibold mt-0.5"
                :class="r.unrealizedPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
              >
                {{ r.unrealizedPnl >= 0 ? '+' : '-' }}${{ Math.abs(r.unrealizedPnl).toFixed(0) }}
                <span v-if="r.unrealizedRoi != null" class="text-[10px]">({{ r.unrealizedRoi >= 0 ? '+' : '' }}{{ r.unrealizedRoi.toFixed(1) }}%)</span>
              </div>
              <div v-else class="text-slate-400 mt-0.5">-</div>
            </div>
          </div>

          <div class="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
            <span>已实现: <b :class="r.realized >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">{{ r.realized >= 0 ? '+' : '-' }}${{ Math.abs(r.realized).toFixed(0) }}</b></span>
            <span>期权: <b :class="r.optPremium >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">{{ r.optPremium >= 0 ? '+' : '-' }}${{ Math.abs(r.optPremium).toFixed(0) }}</b></span>
            <span>股息: <b>${{ (r.divSum + (r.taxSum || 0)).toFixed(0) }}</b></span>
          </div>

          <!-- 移动端展开未到期期权 -->
          <div v-if="expandedSymbols.has(r.sym) && r.openOptions && r.openOptions.length > 0" class="pt-1.5 space-y-1.5">
            <div
              v-for="opt in r.openOptions"
              :key="'mopt-' + opt.symbol"
              class="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-100/80 dark:bg-slate-700/40"
            >
              <div class="min-w-0">
                <span class="font-semibold text-slate-800 dark:text-slate-200">{{ opt.expiryDate || '-' }} ${{ opt.strike ?? '-' }} {{ opt.type }}</span>
                <span class="ml-1.5 text-[10px]" :class="opt.qty > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
                  {{ opt.qty > 0 ? `买 ${opt.qty} 张` : `卖 ${Math.abs(opt.qty)} 张` }}
                </span>
              </div>
              <span
                v-if="getOptionUnrealizedPnl(opt) !== null"
                class="font-semibold shrink-0"
                :class="getOptionUnrealizedPnl(opt)! >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
              >
                {{ getOptionUnrealizedPnl(opt)! >= 0 ? '+' : '' }}${{ getOptionUnrealizedPnl(opt)!.toFixed(0) }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="!paginatedRows.length" class="py-12 text-center text-slate-400 dark:text-slate-500 text-xs">
          暂无符合条件的标的记录
        </div>
      </div>

      <!-- 桌面端表格主体 -->
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[920px] text-left text-xs border-collapse">
          <thead class="bg-slate-100/80 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-semibold tracking-wider uppercase select-none">
            <tr>
              <th @click="handleSort('sym')" class="py-2.5 px-1.5 pl-3 sortable hover:text-slate-900 dark:hover:text-white transition">
                <div class="flex items-center gap-1">
                  <span>代码</span>
                  <span :class="['text-[10px]', sortState.open.key === 'sym' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('sym') }}</span>
                </div>
              </th>
              <th class="py-2.5 px-1.5 text-center w-20">未到期期权</th>
              <th @click="handleSort('qty')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition">
                <div class="flex items-center justify-end gap-1">
                  <span>持仓数量</span>
                  <span :class="['text-[10px]', sortState.open.key === 'qty' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('qty') }}</span>
                </div>
              </th>
              <th @click="handleSort('weight')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition" title="该持仓占当前总持仓本金的百分比">
                <div class="flex items-center justify-end gap-1">
                  <span>仓位占比</span>
                  <span :class="['text-[10px]', sortState.open.key === 'weight' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('weight') }}</span>
                </div>
              </th>
              <th @click="handleSort('avg')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition" title="正股买入的移动平均持仓单价">
                <div class="flex items-center justify-end gap-1">
                  <span>持仓均价</span>
                  <span :class="['text-[10px]', sortState.open.key === 'avg' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('avg') }}</span>
                </div>
              </th>
              <th @click="handleSort('ultimateAvg')" class="py-2.5 px-1.5 text-right text-purple-700 dark:text-purple-400 bg-purple-50/40 dark:bg-purple-900/20 sortable hover:text-purple-900 transition" title="扣除期权权利金与股息后的真实摊薄单价">
                <div class="flex items-center justify-end gap-1">
                  <span>摊薄成本</span>
                  <span :class="['text-[10px]', sortState.open.key === 'ultimateAvg' ? 'text-purple-900 dark:text-purple-200 font-bold' : 'opacity-40']">{{ getSortIcon('ultimateAvg') }}</span>
                </div>
              </th>
              <th @click="handleSort('currentPrice')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition" title="实时/最新市场报价及当日涨跌幅">
                <div class="flex items-center justify-end gap-1">
                  <span>最新价</span>
                  <span :class="['text-[10px]', sortState.open.key === 'currentPrice' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('currentPrice') }}</span>
                </div>
              </th>
              <th @click="handleSort('unrealizedPnl')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition" title="按最新价与持仓均价计算的未实现浮动盈亏">
                <div class="flex items-center justify-end gap-1">
                  <span>浮动盈亏</span>
                  <span :class="['text-[10px]', sortState.open.key === 'unrealizedPnl' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('unrealizedPnl') }}</span>
                </div>
              </th>
              <th @click="handleSort('realized')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition">
                <div class="flex items-center justify-end gap-1">
                  <span>已实现收益</span>
                  <span :class="['text-[10px]', sortState.open.key === 'realized' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('realized') }}</span>
                </div>
              </th>
              <th @click="handleSort('optPremium')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition">
                <div class="flex items-center justify-end gap-1">
                  <span>期权权利金</span>
                  <span :class="['text-[10px]', sortState.open.key === 'optPremium' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('optPremium') }}</span>
                </div>
              </th>
              <th @click="handleSort('divSum')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition">
                <div class="flex items-center justify-end gap-1">
                  <span>累计股息</span>
                  <span :class="['text-[10px]', sortState.open.key === 'divSum' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('divSum') }}</span>
                </div>
              </th>
              <th @click="handleSort('commSum')" class="py-2.5 px-1.5 text-right sortable hover:text-slate-900 dark:hover:text-white transition">
                <div class="flex items-center justify-end gap-1">
                  <span>累计佣金</span>
                  <span :class="['text-[10px]', sortState.open.key === 'commSum' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('commSum') }}</span>
                </div>
              </th>
              <th @click="handleSort('combinedPnl')" class="py-2.5 px-1.5 pr-3 text-right font-bold sortable hover:text-slate-900 dark:hover:text-white transition" title="已实现收益 + 期权已结权利金 + 净股息税费 (净额已含佣金)">
                <div class="flex items-center justify-end gap-1">
                  <span>综合总收益</span>
                  <span :class="['text-[10px]', sortState.open.key === 'combinedPnl' ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">{{ getSortIcon('combinedPnl') }}</span>
                </div>
              </th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-700/50 font-mono-num text-slate-700 dark:text-slate-200">
            <template v-for="r in paginatedRows" :key="r.sym">
              <tr
                :class="[
                  'hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors',
                  expandedSymbols.has(r.sym) ? 'bg-purple-50/20 dark:bg-purple-900/10' : '',
                  !r.isOpen ? 'opacity-80 bg-slate-50/30 dark:bg-slate-900/20' : ''
                ]"
              >
                <!-- 1. 标的代码与在仓状态标识 -->
                <td class="py-2.5 px-1.5 pl-3 font-bold">
                  <div class="flex items-center gap-1.5">
                    <button
                      @click="openDetailModal(r.sym)"
                      class="hover:text-blue-600 dark:hover:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer transition-colors"
                      
                    >
                      <span>{{ r.sym }}</span>
                      
                    </button>
                    <!-- 状态标签 -->
                    <span
                      v-if="!r.isOpen"
                      class="text-[9px] font-sans px-1.5 py-0.5 rounded font-medium bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-400 shrink-0"
                    >
                      已平仓
                    </span>
                  </div>
                  <div
                    v-if="quantFactorsEnabled && r.isOpen && positionFactorMap[r.sym]"
                    class="text-[10px] font-normal text-slate-400 dark:text-slate-500 whitespace-nowrap mt-0.5"
                    title="基于近3月日线：2×ATR(14) 动态止损参考价 · RSI(14) · 趋势信号"
                  >
                    <span v-if="r.atrStopPrice != null">止损 ${{ r.atrStopPrice.toFixed(2) }} · </span>RSI {{ positionFactorMap[r.sym].rsi14 != null ? positionFactorMap[r.sym].rsi14!.toFixed(0) : '-' }} · {{ positionFactorMap[r.sym].supertrendDir === 1 ? '多' : positionFactorMap[r.sym].supertrendDir === -1 ? '空' : '-' }}
                  </div>
                </td>

                <!-- 2. 期权明细展开按钮 -->
                <td class="py-2.5 px-1.5 text-center">
                  <button
                    v-if="(r.openOptions || []).length > 0"
                    @click="toggleExpand(r.sym)"
                    class="text-[10px] text-purple-600 dark:text-purple-400 bg-purple-100/70 dark:bg-purple-900/40 hover:bg-purple-200 dark:hover:bg-purple-800/60 px-2 py-0.5 rounded font-mono font-bold transition-colors cursor-pointer whitespace-nowrap"
                    :title="expandedSymbols.has(r.sym) ? '点击收起期权明细' : '点击展开期权明细'"
                  >
                    {{ (r.openOptions || []).reduce((s, o) => s + Math.abs(o.qty), 0) }} 张
                  </button>
                  <span v-else class="text-[10px] text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-700/50 px-1.5 py-0.5 rounded font-mono whitespace-nowrap">0 张</span>
                </td>

                <!-- 3. 持仓股数与成本 (已平仓持仓数为 0) -->
                <td class="py-2.5 px-1.5 text-right font-semibold">
                  <span v-if="r.isOpen">{{ r.qty.toFixed(2) }}</span>
                  <span v-else class="text-slate-400 dark:text-slate-500 font-normal">0</span>
                </td>

                <td class="py-2.5 px-1.5 text-right font-medium">
                  <span v-if="r.isOpen && isCashEquivalentSymbol(r.sym)" class="text-slate-400 dark:text-slate-500 font-normal">现金类</span>
                  <span v-else-if="r.isOpen" class="text-blue-600 dark:text-blue-400">{{ r.weight.toFixed(2) }}%</span>
                  <span v-else class="text-slate-400 dark:text-slate-500 font-normal">-</span>
                </td>

                <td class="py-2.5 px-1.5 text-right text-slate-700 dark:text-slate-300">
                  <span v-if="r.isOpen && r.avg !== null && r.avg !== undefined">${{ r.avg.toFixed(2) }}</span>
                  <span v-else class="text-slate-400 dark:text-slate-500">-</span>
                </td>

                <td class="py-2.5 px-1.5 text-right">
                  <span v-if="r.isOpen && r.ultimateAvg !== null && r.ultimateAvg !== undefined" class="font-bold text-purple-700 dark:text-purple-400 bg-purple-50/40 dark:bg-purple-900/10 px-1 py-0.5 rounded">
                    ${{ r.ultimateAvg.toFixed(2) }}
                  </span>
                  <span v-else class="text-slate-400 dark:text-slate-500">-</span>
                </td>

                <!-- 最新价 & 当日涨跌幅 -->
                <td class="py-2.5 px-1.5 text-right">
                  <template v-if="r.isOpen && r.currentPrice !== null && r.currentPrice !== undefined">
                    <div class="font-semibold text-slate-800 dark:text-slate-100">${{ r.currentPrice.toFixed(2) }}</div>
                    <div
                      v-if="r.changePercent !== null && r.changePercent !== undefined"
                      :class="['text-[10px] font-medium', r.changePercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']"
                    >
                      {{ calcDisplayChangePct(r.changePercent)! >= 0 ? '+' : '' }}{{ calcDisplayChangePct(r.changePercent)!.toFixed(2) }}%
                    </div>
                  </template>
                  <span v-else class="text-slate-400 dark:text-slate-500">-</span>
                </td>

                <!-- 浮动盈亏 -->
                <td class="py-2.5 px-1.5 text-right">
                  <template v-if="r.isOpen && r.unrealizedPnl !== null && r.unrealizedPnl !== undefined">
                    <div :class="['font-semibold', r.unrealizedPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
                      {{ r.unrealizedPnl >= 0 ? '+' : '' }}${{ r.unrealizedPnl.toFixed(2) }}
                    </div>
                    <div
                      v-if="r.unrealizedRoi !== null && r.unrealizedRoi !== undefined"
                      :class="['text-[10px]', r.unrealizedRoi >= 0 ? 'text-emerald-600/80 dark:text-emerald-400/80' : 'text-rose-600/80 dark:text-rose-400/80']"
                    >
                      {{ r.unrealizedRoi >= 0 ? '+' : '' }}{{ r.unrealizedRoi.toFixed(2) }}%
                    </div>
                  </template>
                  <span v-else class="text-slate-400 dark:text-slate-500">-</span>
                </td>

                <!-- 4. 收益指标 (已平仓标的完整展示已实现收益) -->
                <td :class="['py-2.5 px-1.5 text-right font-medium', r.realized >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
                  {{ r.realized >= 0 ? '+' : '' }}{{ r.realized.toFixed(2) }}
                </td>
                <td :class="['py-2.5 px-1.5 text-right font-medium', r.optPremium >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
                  {{ r.optPremium >= 0 ? '+' : '' }}{{ r.optPremium.toFixed(2) }}
                </td>
                <td class="py-2.5 px-1.5 text-right text-emerald-600 dark:text-emerald-400 font-medium">
                  {{ r.divSum > 0 ? '+' + r.divSum.toFixed(2) : '0.00' }}
                </td>
                <td class="py-2.5 px-1.5 text-right text-slate-500 dark:text-slate-400">
                  -${{ Math.abs(r.commSum).toFixed(2) }}
                </td>
                <td :class="['py-2.5 px-1.5 pr-3 text-right font-bold', r.combinedPnl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
                  {{ r.combinedPnl >= 0 ? '+' : '' }}${{ r.combinedPnl.toFixed(2) }}
                </td>
              </tr>

              <!-- 展开：未到期期权卡片行 (仅在仓期权) -->
              <tr v-if="expandedSymbols.has(r.sym)" class="bg-purple-50/30 dark:bg-purple-950/20 border-b border-purple-200/60 dark:border-purple-800/40">
                <td colspan="13" class="p-4 pl-6">
                  <div class="flex items-center gap-2 mb-2">
                    <span class="inline-block w-2 h-2 rounded-full bg-purple-500"></span>
                    <span class="text-xs font-bold text-purple-900 dark:text-purple-300">
                      {{ r.sym }} 期权持仓 ({{ r.openOptionQty }} 张)
                    </span>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    <div
                      v-for="opt in (r.openOptions || [])"
                      :key="opt.symbol"
                      class="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-purple-200/80 dark:border-purple-800/60 shadow-2xs flex items-center justify-between gap-2"
                    >
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span :class="['px-1.5 py-0.5 rounded text-[10px] font-bold font-mono', opt.type === 'CALL' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' : opt.type === 'PUT' ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' : 'bg-slate-100 text-slate-700']">
                            {{ opt.type }}
                          </span>
                          <span class="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
                            ${{ opt.strike !== null ? opt.strike.toFixed(2) : 'N/A' }}
                          </span>
                        </div>
                        <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono truncate" :title="opt.expiryDate || '未知'">
                          到期: {{ opt.expiryDate || '未知' }}
                        </div>
                      </div>

                      <div class="text-right font-mono shrink-0">
                        <div class="text-xs font-bold whitespace-nowrap" :class="opt.qty < 0 ? 'text-purple-600 dark:text-purple-400' : 'text-blue-600 dark:text-blue-400'">
                          {{ opt.qty > 0 ? `买 ${opt.qty} 张` : `卖 ${Math.abs(opt.qty)} 张` }}
                        </div>
                        <div v-if="opt.netPremium !== undefined" class="text-[11px] font-semibold mt-0.5 whitespace-nowrap" :class="opt.netPremium >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
                          权利金: {{ opt.netPremium >= 0 ? '+' : '' }}${{ opt.netPremium.toFixed(2) }}
                        </div>
                        <template v-if="getOptionLiveQuote(opt.symbol)">
                          <div class="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5 whitespace-nowrap flex items-center justify-end gap-1">
                            <span
                              v-if="getOptionLiveQuote(opt.symbol)?.inTheMoney"
                              class="px-1 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 font-sans font-bold text-[9px]"
                            >
                              ITM
                            </span>
                            <span>现价: ${{ getOptionMarkPrice(opt.symbol)?.toFixed(2) ?? '-' }}</span>
                            <span v-if="getOptionLiveQuote(opt.symbol)?.impliedVolatility != null" class="text-slate-400">
                              IV {{ ((getOptionLiveQuote(opt.symbol)!.impliedVolatility!) * 100).toFixed(1) }}%
                            </span>
                          </div>
                          <div
                            v-if="getOptionLiveQuote(opt.symbol)?.volume != null || getOptionLiveQuote(opt.symbol)?.openInterest != null"
                            class="text-[10px] text-slate-400 mt-0.5 whitespace-nowrap"
                          >
                            量 {{ getOptionLiveQuote(opt.symbol)?.volume ?? '-' }} · OI {{ getOptionLiveQuote(opt.symbol)?.openInterest ?? '-' }}
                          </div>
                          <div
                            v-if="getOptionUnrealizedPnl(opt) !== null"
                            class="text-[10px] font-bold mt-0.5 whitespace-nowrap"
                            :class="getOptionUnrealizedPnl(opt)! >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                          >
                            浮盈: {{ getOptionUnrealizedPnl(opt)! >= 0 ? '+' : '' }}${{ getOptionUnrealizedPnl(opt)!.toFixed(2) }}
                          </div>
                        </template>
                      </div>
                    </div>
                  </div>
                  <div
                    v-if="quantFactorsEnabled && r.isOpen && positionFactorMap[r.sym]"
                    class="text-[10px] font-normal text-slate-400 dark:text-slate-500 whitespace-nowrap mt-0.5"
                    title="基于近3月日线：2×ATR(14) 动态止损参考价 · RSI(14) · 趋势信号"
                  >
                    <span v-if="r.atrStopPrice != null">止损 ${{ r.atrStopPrice.toFixed(2) }} · </span>RSI {{ positionFactorMap[r.sym].rsi14 != null ? positionFactorMap[r.sym].rsi14!.toFixed(0) : '-' }} · {{ positionFactorMap[r.sym].supertrendDir === 1 ? '多' : positionFactorMap[r.sym].supertrendDir === -1 ? '空' : '-' }}
                  </div>
                </td>
              </tr>
            </template>

            <!-- 空状态 -->
            <tr v-if="!paginatedRows.length">
              <td colspan="13" class="py-12 text-center text-slate-400 dark:text-slate-500">
                <div class="space-y-2">
                  <div class="text-2xl">🎯</div>
                  <p>暂无符合条件的标的记录</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页控件 -->
      <Pagination
        :total-items="sortedPositions.length"
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, watch, onMounted } from 'vue';
import { useLedger } from '../../composables/useLedger';
import { useQuotes, useThrottledActiveQuotes } from '../../composables/useQuotes';
import { useSettings } from '../../composables/useSettings';
import { useIsMobile } from '../../composables/useIsMobile';
import { isCashEquivalentSymbol, isNonSecuritiesItem } from '../../utils/parser';
import { calcFactorSnapshotAt, type FactorSnapshot } from '../../utils/factors';
import Pagination from '../common/Pagination.vue';

const {
  openPositions,
  closedPositions,
  sortTable,
  getSortIcon: getSortIconFromLedger,
  sortState,
  openDetailModal,
  activeTab
} = useLedger();

const { chartScaleMode, calcDisplayChangePct, atrStopMultiplier, rsiOverbought, rsiOversold, quantFactorsEnabled } = useSettings();

const {
  quotesMap,
  optionQuotesMap,
  isBackendAvailable,
  refreshQuotes,
  refreshOptionQuotes,
  fetchMultiHistory
} = useQuotes();

const isPositionsActive = computed(() => activeTab.value === 'open-positions');
const { visibleQuotesMap, visibleOptionQuotesMap } = useThrottledActiveQuotes(isPositionsActive, 500);

const isMobile = useIsMobile();
const positionFactorMap = shallowRef<Record<string, FactorSnapshot>>({});
const isLoadingFactors = ref(false);
const hasPositionFactors = computed(() => Object.keys(positionFactorMap.value).length > 0);
let factorLoadSeq = 0;

async function loadPositionFactors() {
  if (!quantFactorsEnabled.value) return;
  const syms = openStockSymbols.value.filter(s => !isCashEquivalentSymbol(s));
  if (!syms.length || !isBackendAvailable()) return;
  const seq = ++factorLoadSeq;
  isLoadingFactors.value = true;
  try {
    const historyMap = await fetchMultiHistory(syms, '3m');
    if (seq !== factorLoadSeq) return;
    const next: Record<string, FactorSnapshot> = {};
    for (const sym of syms) {
      const candles = historyMap[sym];
      if (candles && candles.length > 0) {
        const snap = calcFactorSnapshotAt(candles, undefined, {
          rsiOverbought: rsiOverbought.value,
          rsiOversold: rsiOversold.value
        });
        if (snap) next[sym] = snap;
      }
    }
    positionFactorMap.value = next;
  } catch (err) {
    console.warn('loadPositionFactors failed:', err);
  } finally {
    if (seq === factorLoadSeq) {
      isLoadingFactors.value = false;
    }
  }
}

function getAtrStopPrice(r: { sym: string; qty: number; currentPrice?: number | null }): number | null {
  const f = positionFactorMap.value[r.sym];
  const px = r.currentPrice ?? f?.close;
  if (!f?.atr14 || px == null) return null;
  const dist = atrStopMultiplier.value * f.atr14;
  return r.qty >= 0 ? Math.max(0, px - dist) : px + dist;
}

const openStockSymbols = computed(() =>
  openPositions.value
    .filter(r => r.qty !== 0 && !isNonSecuritiesItem(r.sym))
    .map(r => r.sym)
);

watch(
  [() => openStockSymbols.value.join(','), () => isBackendAvailable(), rsiOverbought, rsiOversold, quantFactorsEnabled],
  () => {
    if (quantFactorsEnabled.value && isBackendAvailable() && openStockSymbols.value.length > 0) {
      void loadPositionFactors();
    }
  },
  { immediate: true }
);

const openOptionRequests = computed(() => {
  const reqs: { symbol: string; underlying: string; expiryDate: string; strike: number; side: string }[] = [];
  for (const pos of openPositions.value) {
    for (const opt of pos.openOptions || []) {
      if (opt.expiryDate && opt.strike !== null && (opt.type === 'CALL' || opt.type === 'PUT')) {
        reqs.push({
          symbol: opt.symbol,
          underlying: pos.sym,
          expiryDate: opt.expiryDate,
          strike: opt.strike,
          side: opt.type
        });
      }
    }
  }
  return reqs;
});

function getOptionLiveQuote(symbol: string) {
  return visibleOptionQuotesMap.value[symbol] || null;
}

function getOptionMarkPrice(symbol: string): number | null {
  const q = getOptionLiveQuote(symbol);
  if (!q) return null;
  if (q.bid != null && q.ask != null && q.bid > 0 && q.ask > 0) {
    return (q.bid + q.ask) / 2;
  }
  return q.price ?? null;
}

function getOptionUnrealizedPnl(opt: { symbol: string; qty: number; netPremium?: number }): number | null {
  const mark = getOptionMarkPrice(opt.symbol);
  if (mark === null || opt.netPremium === undefined) return null;
  return opt.netPremium + mark * opt.qty * 100;
}

async function handleRefreshQuotes() {
  await Promise.all([
    refreshQuotes(openStockSymbols.value),
    refreshOptionQuotes(openOptionRequests.value)
  ]);
}

onMounted(() => {
  if (isBackendAvailable() && openStockSymbols.value.length > 0 && Object.keys(quotesMap.value).length === 0) {
    handleRefreshQuotes();
  }
});

watch(() => openStockSymbols.value.join(','), () => {
  const syms = openStockSymbols.value;
  if (isBackendAvailable() && syms.length > 0) {
    const missing = syms.filter(s => !(s.toUpperCase() in quotesMap.value));
    if (missing.length > 0) {
      refreshQuotes(missing);
    }
  }
});

function getSortIcon(key: string) {
  return getSortIconFromLedger('open', key);
}

function handleSort(key: string) {
  sortTable('open', key);
}

const searchSymbol = ref('');
const currentPage = ref(1);
const pageSize = ref(20);

// 展开/收起行状态集合
const expandedSymbols = ref<Set<string>>(new Set());

function toggleExpand(sym: string) {
  if (expandedSymbols.value.has(sym)) {
    expandedSymbols.value.delete(sym);
  } else {
    expandedSymbols.value.add(sym);
  }
}

// 统一视图数据行接口
interface PositionDisplayRow {
  sym: string;
  isOpen: boolean; // true 为在仓，false 为已平仓
  qty: number;
  weight: number;
  avg: number | null;
  ultimateAvg: number | null;
  currentPrice: number | null;
  changePercent: number | null;
  unrealizedPnl: number | null;
  unrealizedRoi: number | null;
  realized: number;
  optPremium: number;
  divSum: number;
  commSum: number;
  combinedPnl: number;
  firstBuyDate: string;
  lastCloseDate?: string;
  holdingDays: number;
  openOptionQty: number;
  openOptions?: any[];
  atrStopPrice?: number | null;
}

// 历史已平仓标的仅在账单/筛选变更时构建，完全脱离 quotesMap 实时跳动
const closedPositionRows = computed<PositionDisplayRow[]>(() => {
  const openSymSet = new Set(openPositions.value.map(r => r.sym));
  return closedPositions.value
    .filter(c => !openSymSet.has(c.sym) && !isNonSecuritiesItem(c.sym))
    .map(c => {
      let days = 0;
      if (c.firstBuyDate && c.lastCloseDate) {
        const d1 = new Date(c.firstBuyDate).getTime();
        const d2 = new Date(c.lastCloseDate).getTime();
        if (!isNaN(d1) && !isNaN(d2) && d2 >= d1) {
          days = Math.max(1, Math.round((d2 - d1) / 86400000));
        }
      }
      return {
        sym: c.sym,
        isOpen: false,
        qty: 0,
        weight: 0,
        avg: null,
        ultimateAvg: null,
        currentPrice: null,
        changePercent: null,
        unrealizedPnl: null,
        unrealizedRoi: null,
        realized: c.realized,
        optPremium: c.optPremium,
        divSum: c.divSum,
        commSum: c.commSum,
        combinedPnl: c.combinedPnl,
        firstBuyDate: c.firstBuyDate,
        lastCloseDate: c.lastCloseDate,
        holdingDays: days,
        openOptionQty: 0,
        openOptions: []
      };
    });
});

// 合并在仓持仓标的与历史已平仓标的 (已平仓标的持仓数为 0 且排在后面)
const allPositionRows = computed<PositionDisplayRow[]>(() => {
  const quotes = visibleQuotesMap.value;

  // 1. 当前在仓标的
  const openRows: PositionDisplayRow[] = openPositions.value.map(r => {
    const q = quotes[r.sym.toUpperCase()];
    const currentPrice = q ? q.price : null;
    const changePercent = q?.changePercent ?? null;
    let unrealizedPnl: number | null = null;
    let unrealizedRoi: number | null = null;
    if (currentPrice !== null && r.qty !== 0 && r.avg !== null && r.avg !== undefined) {
      unrealizedPnl = (currentPrice - r.avg) * r.qty;
      if (r.avg > 0) {
        const sign = r.qty >= 0 ? 1 : -1;
        if (chartScaleMode.value === 'log' && currentPrice > 0) {
          unrealizedRoi = Math.log(currentPrice / r.avg) * 100 * sign;
        } else {
          unrealizedRoi = ((currentPrice - r.avg) / r.avg) * 100 * sign;
        }
      }
    }

    return {
      sym: r.sym,
      isOpen: true,
      qty: r.qty,
      weight: r.weight,
      avg: r.avg,
      ultimateAvg: r.ultimateAvg,
      currentPrice,
      changePercent,
      unrealizedPnl,
      unrealizedRoi,
      realized: r.realized,
      optPremium: r.optPremium,
      divSum: r.divSum,
      commSum: r.commSum,
      combinedPnl: r.combinedPnl,
      firstBuyDate: r.firstBuyDate,
      holdingDays: r.holdingDays,
      openOptionQty: r.openOptionQty,
      openOptions: r.openOptions,
      atrStopPrice: getAtrStopPrice({ sym: r.sym, qty: r.qty, currentPrice })
    };
  });

  const closedRows = closedPositionRows.value;

  // 默认当前持仓在前，已平仓标的放在后面
  return [...openRows, ...closedRows];
});

// 计算纯已平仓的标的数
const closedOnlyCount = computed(() => {
  const openSymSet = new Set(openPositions.value.map(r => r.sym));
  return closedPositions.value.filter(c => !openSymSet.has(c.sym)).length;
});

// 关键词过滤
const filteredPositions = computed(() => {
  const kw = searchSymbol.value.trim().toLowerCase();
  if (!kw) return allPositionRows.value;
  return allPositionRows.value.filter(r => r.sym.toLowerCase().includes(kw));
});

// 支持按各字段排序 (默认维持在仓在前、已平仓在后)
const sortedPositions = computed(() => {
  const list = [...filteredPositions.value];
  const s = sortState.open;
  if (!s || !s.key) {
    // 默认保持：在仓 (isOpen: true) 优先排在前面，已平仓 (isOpen: false) 排在后面
    return list;
  }

  const key = s.key;
  const dir = s.asc ? 1 : -1;

  list.sort((a: any, b: any) => {
    const va = a[key];
    const vb = b[key];
    if (typeof va === 'number' || typeof vb === 'number') {
      const na = typeof va === 'number' && Number.isFinite(va) ? va : (dir === 1 ? Infinity : -Infinity);
      const nb = typeof vb === 'number' && Number.isFinite(vb) ? vb : (dir === 1 ? Infinity : -Infinity);
      return (na - nb) * dir;
    }
    return String(va || '').localeCompare(String(vb || '')) * dir;
  });

  return list;
});

// 当前非现金等价物在仓标的数
const nonCashOpenCount = computed(() => {
  return openPositions.value.filter(r => !isCashEquivalentSymbol(r.sym)).length;
});

// 当前持仓本金总额计算 (仅统计当前在仓，排除 SGOV/BOXX 等现金等价物)
const totalCostSum = computed(() => {
  return openPositions.value
    .filter(r => !isCashEquivalentSymbol(r.sym))
    .reduce((sum, r) => sum + (r.cost || 0), 0);
});

// 是否有任意持仓获取到了实时行情
const hasAnyQuote = computed(() => {
  return allPositionRows.value.some(
    r => r.isOpen && (r.unrealizedPnl !== null || (r.openOptions || []).some(opt => getOptionUnrealizedPnl(opt) !== null))
  );
});

// 当前持仓浮动盈亏合计（含正股与未平仓期权）
const totalUnrealizedSum = computed(() => {
  return allPositionRows.value.reduce((sum, r) => {
    if (!r.isOpen) return sum;
    let next = sum;
    if (r.unrealizedPnl !== null) {
      next += r.unrealizedPnl;
    }
    for (const opt of r.openOptions || []) {
      const optPnl = getOptionUnrealizedPnl(opt);
      if (optPnl !== null) {
        next += optPnl;
      }
    }
    return next;
  }, 0);
});

// 分页截取
const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return sortedPositions.value.slice(start, start + pageSize.value);
});

watch([pageSize, searchSymbol], () => {
  currentPage.value = 1;
});
</script>
