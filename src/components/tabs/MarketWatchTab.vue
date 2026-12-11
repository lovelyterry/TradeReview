<template>
  <div
    class="h-full lg:h-[calc(100dvh-90px)] flex flex-col lg:flex-row gap-2.5 lg:gap-3 overflow-hidden"
    :style="{ '--watchlist-w': `${watchlistWidthPx}px` }"
  >
    <!-- 一级页面（手机端）/ 左侧边栏（桌面端）：富途牛牛风格自选股列表 -->
    <aside
      v-if="!isWatchlistCollapsed || mobileView === 'list'"
      :class="[
        mobileView === 'list' ? 'flex flex-1 min-h-0 w-full' : 'hidden',
        !isWatchlistCollapsed ? 'lg:flex lg:flex-none lg:w-[var(--watchlist-w)]' : 'lg:hidden',
        'shrink-0 bg-white dark:bg-[#1C1C1E] sm:rounded-[16px] sm:shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none sm:dark:border sm:dark:border-white/[0.08] flex-col overflow-hidden'
      ]"
    >
      <!-- 搜索框 -->
      <div ref="searchBoxRef" class="p-2.5 border-b border-slate-100 dark:border-slate-700/70 relative">
        <div class="relative">
          <input
            v-model="searchQuery"
            @input="onSearchInput"
            @keydown.enter="addDirectSymbol"
            @keydown.esc="searchResults = []"
            type="text"
            placeholder="输入代码/名称搜索..."
            class="w-full text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[10px] pl-7 pr-2.5 py-1.5 text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 transition"
          />
          <svg class="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>

        <!-- 搜索结果下拉 -->
        <div
          v-if="searchResults.length > 0"
          class="absolute left-2.5 right-2.5 top-10 z-30 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] rounded-[14px] shadow-[0_12px_36px_rgba(0,0,0,0.18)] max-h-64 overflow-y-auto divide-y divide-[#C6C6C8]/35 dark:divide-[#38383A]"
        >
          <button
            v-for="item in searchResults"
            :key="item.symbol"
            @click="selectSearchResult(item.symbol)"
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

      <!-- 分组过滤（全部 / 持仓 / 自定义分类） -->
      <div ref="catManagerBoxRef" class="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-1 text-[11px] font-semibold relative">
        <div v-drag-scroll class="flex-1 flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
          <button
            @click="watchlistGroup = 'all'"
            :class="[
              'flex-1 text-center px-2 py-1 rounded transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0',
              watchlistGroup === 'all'
                ? 'bg-blue-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/60'
            ]"
          >
            自选 ({{ watchlist.length }})
          </button>
          <button
            v-if="holdingSymbolsSet.size > 0"
            @click="watchlistGroup = 'holding'"
            :class="[
              'flex-1 text-center px-2 py-1 rounded transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0',
              watchlistGroup === 'holding'
                ? 'bg-blue-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/60'
            ]"
          >
            持仓 ({{ holdingSymbolsSet.size }})
          </button>
          <button
            v-for="cat in watchlistCategories"
            :key="cat.id"
            @click="watchlistGroup = cat.id"
            :class="[
              'text-center px-2 py-1 rounded transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0',
              watchlistGroup === cat.id
                ? 'bg-blue-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/60'
            ]"
          >
            {{ cat.name }} ({{ getCategoryCount(cat) }})
          </button>
        </div>
        <button
          type="button"
          @click.stop="isCatManagerOpen = !isCatManagerOpen"
          :class="[
            'px-1.5 py-1 rounded text-xs transition cursor-pointer shrink-0',
            isCatManagerOpen
              ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
              : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60'
          ]"
          title="管理自选分类"
        >
          +
        </button>
        <button
          @click="isWatchlistCollapsed = true"
          class="hidden lg:inline-block px-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs cursor-pointer shrink-0"
          title="收起自选栏"
        >
          &laquo;
        </button>

        <!-- 自选分类管理弹窗 -->
        <div
          v-if="isCatManagerOpen"
          @click.stop
          class="absolute left-2.5 right-2.5 top-full mt-1 z-30 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] rounded-[14px] shadow-[0_12px_36px_rgba(0,0,0,0.18)] p-2.5 space-y-2 font-normal"
        >
          <div class="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <span>自选分类管理</span>
            <button
              type="button"
              @click="isCatManagerOpen = false"
              class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer px-1"
            >
              &times;
            </button>
          </div>
          <div class="flex items-center gap-1.5">
            <input
              v-model="newSidebarCatName"
              @keydown.enter="handleCreateSidebarCategory"
              type="text"
              placeholder="输入新分类名..."
              maxlength="16"
              class="flex-1 min-w-0 text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[9px] px-2 py-1 text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
            />
            <button
              type="button"
              @click="handleCreateSidebarCategory"
              class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              新建
            </button>
          </div>
          <div v-if="watchlistCategories.length > 0" class="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/60">
            <div
              v-for="cat in watchlistCategories"
              :key="cat.id"
              class="py-1.5 flex items-center justify-between gap-1.5 text-xs"
            >
              <template v-if="editingCatId === cat.id">
                <input
                  v-model="editingCatName"
                  @keydown.enter="commitRenameCategory(cat.id)"
                  @keydown.esc="editingCatId = null"
                  type="text"
                  maxlength="16"
                  class="flex-1 min-w-0 text-xs bg-slate-100 dark:bg-slate-900 border border-blue-400 rounded px-1.5 py-0.5 text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                <button
                  type="button"
                  @click="commitRenameCategory(cat.id)"
                  class="text-[11px] text-blue-600 dark:text-blue-400 font-semibold cursor-pointer px-1"
                >
                  保存
                </button>
              </template>
              <template v-else>
                <span class="truncate text-slate-700 dark:text-slate-200 font-medium">
                  {{ cat.name }}
                  <span class="text-[10px] text-slate-400">({{ getCategoryCount(cat) }})</span>
                </span>
                <div class="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    @click="startRenameCategory(cat)"
                    class="text-[11px] text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer px-1"
                  >
                    改名
                  </button>
                  <button
                    type="button"
                    @click="handleDeleteCategory(cat.id)"
                    class="text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer px-1"
                  >
                    删除
                  </button>
                </div>
              </template>
            </div>
          </div>
          <div v-else class="text-[11px] text-slate-400 text-center py-1">
            暂无自定义分类，可在上方新建
          </div>
        </div>
      </div>

      <!-- 富途四列表头（自适应非等宽，窄屏保障名称代码空间） -->
      <div class="px-2.5 sm:px-3 py-1.5 bg-slate-50/60 dark:bg-slate-900/30 border-b border-slate-100 dark:border-slate-700/60 grid grid-cols-[minmax(0,1.8fr)_minmax(38px,0.55fr)_minmax(0,0.85fr)_minmax(54px,0.75fr)] items-center gap-1.5 sm:gap-1.5 text-[10px] font-semibold text-slate-400 select-none">
        <button @click="toggleWatchlistSort('symbol')" class="min-w-0 text-left hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer flex items-center gap-0.5">
          <span class="truncate">名称代码</span>
          <span v-if="watchlistSortKey === 'symbol'" class="text-blue-600 dark:text-blue-400 shrink-0">{{ watchlistSortDir === 'asc' ? '↑' : '↓' }}</span>
        </button>
        <div class="min-w-0 text-center">走势</div>
        <button @click="toggleWatchlistSort('price')" class="min-w-0 text-center hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer flex items-center justify-center gap-0.5">
          <span>价格</span>
          <span v-if="watchlistSortKey === 'price'" class="text-blue-600 dark:text-blue-400 shrink-0">{{ watchlistSortDir === 'asc' ? '↑' : '↓' }}</span>
        </button>
        <button @click="toggleWatchlistSort('change')" class="min-w-0 text-center hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer flex items-center justify-center gap-0.5">
          <span>涨跌幅</span>
          <span v-if="watchlistSortKey === 'change'" class="text-blue-600 dark:text-blue-400 shrink-0">{{ watchlistSortDir === 'asc' ? '↑' : '↓' }}</span>
        </button>
      </div>

      <!-- 自选股列表（富途牛牛高密度布局，支持左右滑动切换分组、长按弹窗管理） -->
      <div
        @touchstart.passive="onListGroupTouchStart"
        @touchmove.passive="onListGroupTouchMove"
        @touchend="onListGroupTouchEnd"
        @touchcancel="onListGroupTouchCancel"
        class="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/50"
      >
        <!-- 全局共享的两套 Sparkline 渐变定义，避免每行重复挂载 <defs> -->
        <svg class="hidden" width="0" height="0" aria-hidden="true">
          <defs>
            <linearGradient id="sp-grad-up" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" :stop-color="upColor" stop-opacity="0.28" />
              <stop offset="100%" :stop-color="upColor" stop-opacity="0.0" />
            </linearGradient>
            <linearGradient id="sp-grad-down" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" :stop-color="downColor" stop-opacity="0.28" />
              <stop offset="100%" :stop-color="downColor" stop-opacity="0.0" />
            </linearGradient>
          </defs>
        </svg>
        <div
          v-for="sym in displayedWatchlist"
          :key="sym"
          @click="onWatchlistRowClick(sym)"
          @contextmenu.prevent="openRowContextMenu(sym, $event)"
          @mousedown="onRowMouseDown(sym, $event)"
          @mousemove="onRowMouseMove($event)"
          @mouseup="clearLongPressTimer"
          @mouseleave="clearLongPressTimer"
          @touchstart.passive="onRowTouchStart(sym, $event)"
          @touchmove.passive="onRowTouchMove($event)"
          @touchend="onRowTouchEnd"
          @touchcancel="onRowTouchCancel"
          :class="[
            'relative px-2.5 sm:px-3 py-2.5 lg:py-2 grid grid-cols-[minmax(0,1.8fr)_minmax(38px,0.55fr)_minmax(0,0.85fr)_minmax(54px,0.75fr)] items-center gap-1.5 sm:gap-1.5 cursor-pointer group border-l-2 select-none transition-transform duration-150',
            activeSymbol === sym
              ? 'bg-blue-50 dark:bg-slate-700 border-l-blue-500'
              : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/40 border-l-transparent'
          ]"
        >
            <!-- 移动端左滑快捷操作条（置顶 / 移出） -->
            <div
              v-if="swipedWatchlistSym === sym"
              @click.stop
              @touchstart.stop
              class="lg:hidden absolute inset-y-0 right-0 z-30 flex items-stretch shadow-lg"
            >
              <button
                type="button"
                @click.stop="togglePinFromSwipe(sym)"
                class="px-3 bg-amber-500 text-white text-[11px] font-semibold flex items-center cursor-pointer"
              >
                {{ isPinnedInWatchlist(sym) ? '取消顶' : '置顶' }}
              </button>
              <button
                v-if="watchlistGroup !== 'holding' && isInWatchlist(sym)"
                type="button"
                @click.stop="removeFromSwipe(sym)"
                class="px-3 bg-rose-500 text-white text-[11px] font-semibold flex items-center cursor-pointer"
              >
                移出
              </button>
              <button
                type="button"
                @click.stop="swipedWatchlistSym = null"
                class="px-2 bg-slate-600 text-white text-[11px] flex items-center cursor-pointer"
              >
                &times;
              </button>
            </div>
          <!-- 左列：地区标 + 代码（主） / 股票名称 + 持仓标（副） -->
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="px-1 py-px rounded-[3px] bg-blue-500/90 text-white text-[9px] font-bold font-mono leading-tight shrink-0">
                {{ (quotesMap[sym]?.currency || 'USD').slice(0, 2) }}
              </span>
              <span class="text-[13px] lg:text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 truncate">
                {{ sym }}
              </span>
            </div>
            <div class="flex items-center gap-1.5 mt-0.5 min-w-0">
              <AutoFitText
                :text="getSymbolDisplayName(sym)"
                class="text-[11px] text-slate-400 flex-1 min-w-0"
              />
              <span
                v-if="isPinnedInWatchlist(sym)"
                class="px-1 py-px rounded text-[9px] font-semibold bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 shrink-0"
              >
                顶
              </span>
            </div>
          </div>

          <!-- 中列：渐变面积缩略走势图 (近1月走势 Sparkline) -->
          <div class="min-w-0 flex items-center justify-center">
            <svg
              v-if="sparklineGeometryMap[sym]"
              viewBox="0 0 56 20"
              class="w-full h-5 overflow-visible"
              preserveAspectRatio="none"
            >
              <polygon
                :points="sparklineGeometryMap[sym].areaPoints"
                :fill="isSparklineUp(sym) ? 'url(#sp-grad-up)' : 'url(#sp-grad-down)'"
              />
              <polyline
                fill="none"
                :stroke="isSparklineUp(sym) ? upColor : downColor"
                stroke-width="1.5"
                vector-effect="non-scaling-stroke"
                stroke-linecap="round"
                stroke-linejoin="round"
                :points="sparklineGeometryMap[sym].points"
              />
            </svg>
            <span v-else class="text-[10px] text-slate-300 dark:text-slate-600">--</span>
          </div>

          <!-- 右一列：现价（带涨跌色） + 涨跌额 -->
          <div class="min-w-0 text-center font-mono-num">
            <div
              :class="[
                'text-[13.5px] lg:text-xs font-bold truncate',
                quotesMap[sym]?.changePercent == null
                  ? 'text-slate-800 dark:text-slate-100'
                  : quotesMap[sym].changePercent! >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              ]"
            >
              {{ quotesMap[sym] ? formatMarketPrice(quotesMap[sym].price, quotesMap[sym].currency) : '--' }}
            </div>
            <div
              v-if="quotesMap[sym]?.previousClose != null"
              class="text-[10.5px] lg:text-[9.5px] text-slate-400 font-medium truncate mt-0.5"
            >
              {{ quotesMap[sym].price - quotesMap[sym].previousClose! >= 0 ? '+' : '-' }}{{ formatMarketPrice(Math.abs(quotesMap[sym].price - quotesMap[sym].previousClose!), quotesMap[sym].currency) }}
            </div>
          </div>

          <!-- 右二列：圆角实色涨跌幅胶囊 -->
          <div class="min-w-0 flex items-center justify-center gap-1">
            <span
              v-if="quotesMap[sym]?.changePercent != null"
              :class="[
                'inline-block text-center py-1 lg:py-0.5 rounded-md text-[11px] sm:text-xs lg:text-[11px] font-mono-num font-bold text-white truncate w-full max-w-[72px] px-1',
                quotesMap[sym].changePercent! >= 0 ? 'bg-emerald-500 dark:bg-emerald-600' : 'bg-rose-500 dark:bg-rose-600'
              ]"
            >
              {{ calcDisplayChangePct(quotesMap[sym].changePercent)! >= 0 ? '+' : '' }}{{ calcDisplayChangePct(quotesMap[sym].changePercent)!.toFixed(2) }}%
            </span>
            <span v-else class="text-[11px] font-mono-num text-slate-400">--</span>
          </div>
        </div>
        <div
          v-if="displayedWatchlist.length === 0"
          class="py-12 px-4 text-center text-xs text-slate-400 dark:text-slate-500"
        >
          {{
            watchlistGroup === 'holding'
              ? '当前暂无持仓股'
              : watchlistGroup === 'all'
                ? '暂无自选股，可通过上方搜索框添加'
                : '该分类暂无股票，可在个股详情右上角「分类」中添加'
          }}
        </div>
      </div>
    </aside>

    <!-- 桌面端左右拖动调整自选列表宽度手柄 -->
    <div
      v-if="!isWatchlistCollapsed"
      @mousedown.prevent="startWatchlistResize"
      @dblclick="resetWatchlistWidth"
      title="左右拖动调整列表宽度（双击恢复默认）"
      class="hidden lg:flex items-center justify-center w-2 -mx-1 cursor-col-resize group select-none shrink-0 z-10"
    >
      <div
        :class="[
          'w-0.5 h-10 rounded-full transition-colors',
          isResizingWatchlist
            ? 'bg-blue-500 h-16'
            : 'bg-slate-200 dark:bg-slate-700 group-hover:bg-blue-400 dark:group-hover:bg-blue-500'
        ]"
      ></div>
    </div>

    <!-- 二级页面（手机端）/ 右侧工作区（桌面端）：富途牛牛个股详情 -->
    <main
      :class="[
        mobileView === 'detail' ? 'flex min-h-0' : 'hidden lg:flex lg:min-h-0',
        'flex-1 min-w-0 bg-white dark:bg-[#1C1C1E] sm:rounded-[16px] sm:shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none sm:dark:border sm:dark:border-white/[0.08] flex-col overflow-hidden'
      ]"
    >
      <!-- 顶部报价头：富途经典高密度个股行情条 -->
      <div class="px-3 sm:px-5 py-2 sm:py-2.5 bg-[#F2F2F7]/60 dark:bg-black/30 border-b-[0.5px] border-[#C6C6C8]/45 dark:border-[#38383A] space-y-2">
        <!-- 第一行：返回/代码/状态与右侧操作按钮（手机端名称单独一行截断，避免挤压） -->
        <div class="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div class="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <button
              @click="mobileView = 'list'"
              class="lg:hidden inline-flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold active:scale-95 transition cursor-pointer shrink-0"
              title="返回自选列表"
            >
              <span>&lsaquo;</span>
              <span>自选</span>
            </button>
            <button
              v-if="isWatchlistCollapsed"
              @click="isWatchlistCollapsed = false"
              class="hidden lg:inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-300/70 transition cursor-pointer shrink-0"
              title="展开自选栏"
            >
              &raquo; 自选
            </button>

            <div class="min-w-0 flex-1">
              <div class="flex items-center sm:items-baseline gap-1.5 sm:gap-2 min-w-0">
                <h2 class="text-base sm:text-xl font-extrabold font-mono text-slate-900 dark:text-white tracking-tight shrink-0">{{ activeSymbol }}</h2>
                <AutoFitText
                  v-if="getSymbolDisplayName(activeSymbol, fundamentals?.name) !== activeSymbol"
                  :text="getSymbolDisplayName(activeSymbol, fundamentals?.name)"
                  class="hidden sm:block text-xs text-slate-500 dark:text-slate-400 min-w-0 max-w-[360px]"
                />
                <span v-if="historyMeta?.timezone" class="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-500 dark:text-slate-300 shrink-0" title="交易所时区">
                  {{ historyMeta.timezone }}
                </span>
                <span
                  v-if="marketStateInfo"
                  :class="['text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0', marketStateInfo.cls]"
                >
                  {{ marketStateInfo.label }}
                </span>
              </div>
              <AutoFitText
                v-if="getSymbolDisplayName(activeSymbol, fundamentals?.name) !== activeSymbol"
                :text="getSymbolDisplayName(activeSymbol, fundamentals?.name)"
                class="sm:hidden text-[11px] text-slate-500 dark:text-slate-400 leading-tight"
              />
            </div>
          </div>

          <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <!-- 上一只 / 下一只快速切股（支持 ↑ ↓ 快捷键） -->
            <div
              v-if="displayedWatchlist.length > 1"
              class="inline-flex items-center rounded-md bg-slate-200/70 dark:bg-slate-700/80 overflow-hidden shrink-0"
            >
              <button
                type="button"
                @click="switchAdjacentSymbol(-1)"
                class="px-1.5 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-600 cursor-pointer transition"
                title="上一只自选股 (↑)"
              >
                &lsaquo;
              </button>
              <span class="w-px h-3.5 bg-slate-300/80 dark:bg-slate-600"></span>
              <button
                type="button"
                @click="switchAdjacentSymbol(1)"
                class="px-1.5 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-600 cursor-pointer transition"
                title="下一只自选股 (↓)"
              >
                &rsaquo;
              </button>
            </div>

            <!-- 富途风格一体化自选 & 分类入口 -->
            <div ref="detailCatBoxRef" class="relative shrink-0">
              <button
                type="button"
                @click.stop="handleDetailWatchlistClick"
                :class="[
                  'inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer shrink-0',
                  isActiveInWatchlist
                    ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-2xs'
                ]"
                :title="isActiveInWatchlist ? '管理自选分类或移出自选' : '加入自选股'"
              >
                <span>{{ isActiveInWatchlist ? '✓' : '+' }}</span>
                <span>{{ isActiveInWatchlist ? '已自选' : '自选' }}</span>
                <span v-if="isActiveInWatchlist && activeSymbolCategoryCount > 0" class="font-mono text-[10px] opacity-80">
                  ({{ activeSymbolCategoryCount }})
                </span>
              </button>

              <div
                v-if="isDetailCatOpen"
                @click.stop
                class="absolute right-0 top-full mt-1.5 z-40 w-56 bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] rounded-[14px] shadow-[0_12px_36px_rgba(0,0,0,0.18)] p-2.5 space-y-2"
              >
                <div class="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                  <span>自选与分类 · {{ activeSymbol }}</span>
                  <button
                    type="button"
                    @click="isDetailCatOpen = false"
                    class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer px-1"
                  >
                    &times;
                  </button>
                </div>
                <div v-if="watchlistCategories.length > 0" class="max-h-40 overflow-y-auto space-y-1">
                  <label
                    v-for="cat in watchlistCategories"
                    :key="cat.id"
                    class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <span class="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        :checked="isSymbolInCategory(cat, activeSymbol)"
                        @change="toggleSymbolInCategory(cat.id, activeSymbol)"
                        class="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span class="truncate">{{ cat.name }}</span>
                    </span>
                    <span class="text-[10px] text-slate-400 font-mono shrink-0">{{ getCategoryCount(cat) }}</span>
                  </label>
                </div>
                <div v-else class="text-[11px] text-slate-400 py-1">
                  暂无分类，可在下方新建并自动加入：
                </div>
                <div class="flex items-center gap-1 pt-1 border-t border-slate-100 dark:border-slate-700/60">
                  <input
                    v-model="newDetailCatName"
                    @keydown.enter="handleCreateAndAssignDetailCategory"
                    type="text"
                    placeholder="新分类名..."
                    maxlength="16"
                    class="flex-1 min-w-0 text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[9px] px-2 py-1 text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                  />
                  <button
                    type="button"
                    @click="handleCreateAndAssignDetailCategory"
                    class="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer shrink-0"
                  >
                    +
                  </button>
                </div>
                <div v-if="isActiveInWatchlist" class="pt-1 border-t border-slate-100 dark:border-slate-700/60">
                  <button
                    type="button"
                    @click="removeActiveFromWatchlist"
                    class="w-full py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    移出自选股
                  </button>
                </div>
              </div>
            </div>

            <button
              v-if="activeSubTab === 'chart'"
              @click="toggleChartFullscreen"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-200/70 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-600 text-[11px] font-medium transition cursor-pointer shrink-0"
              :title="isChartFullscreen ? '退出全屏' : '全屏看图'"
            >
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="15 3 21 3 21 9"></polyline>
                <polyline points="9 21 3 21 3 15"></polyline>
                <line x1="21" y1="3" x2="14" y2="10"></line>
                <line x1="3" y1="21" x2="10" y2="14"></line>
              </svg>
              <span>{{ isChartFullscreen ? '退出' : '全屏' }}</span>
            </button>
          </div>
        </div>

        <!-- 第二行：现价涨跌与高密度盘口摘要 -->
        <div class="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div v-if="activeQuote" class="w-full xl:w-auto flex items-baseline gap-1.5 sm:gap-2 font-mono-num shrink-0 flex-wrap">
              <span v-if="isStreaming" class="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/25 self-center" title="WebSocket 实时流推送中"></span>
              <span
                class="text-xl sm:text-[26px] font-extrabold leading-none"
                :style="{ color: (activeQuote.changePercent ?? 0) >= 0 ? trendPalette.upHex : trendPalette.downHex }"
              >
                {{ formatMarketPrice(activeQuote.price, activeQuote.currency) }}
              </span>
              <span v-if="activeQuote.currency" class="text-[10px] font-semibold text-slate-400">
                {{ activeQuote.currency }}
              </span>
              <span
                v-if="activePriceDiff != null"
                class="text-xs font-bold"
                :style="{ color: activePriceDiff >= 0 ? trendPalette.upHex : trendPalette.downHex }"
              >
                {{ activePriceDiff >= 0 ? '+' : '-' }}{{ formatMarketPrice(Math.abs(activePriceDiff), activeQuote.currency) }}
              </span>
              <span
                v-if="activeQuote.changePercent != null"
                class="text-xs font-bold px-2 py-0.5 rounded"
                :style="{
                  color: activeQuote.changePercent >= 0 ? trendPalette.upHex : trendPalette.downHex,
                  backgroundColor: hexToRgba(activeQuote.changePercent >= 0 ? trendPalette.upHex : trendPalette.downHex, 0.12)
                }"
                :title="chartScaleMode === 'log' ? '当前为对数涨跌幅 ln(现价/昨收)' : '当前为简单涨跌幅'"
              >
                {{ calcDisplayChangePct(activeQuote.changePercent)! >= 0 ? '+' : '' }}{{ calcDisplayChangePct(activeQuote.changePercent)!.toFixed(2) }}%
              </span>
            </div>

          <!-- 高密度盘口摘要（桌面端与手机端共用，支持展开完整后端指标） -->
          <div class="w-full xl:w-auto xl:min-w-[clamp(360px,30vw,460px)] flex flex-col gap-1.5 pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-200/70 dark:border-slate-700/60 shrink-0">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-x-3 sm:gap-x-4 gap-y-1 text-[10.5px] sm:text-[11px] font-mono-num">
              <div
                v-for="item in visibleQuoteSummaryItems"
                :key="item.label"
                class="flex items-center justify-between gap-1.5 min-w-0"
              >
                <span class="text-slate-400 font-sans shrink-0">{{ item.label }}</span>
                <span
                  :class="['font-semibold truncate', item.cls || 'text-slate-700 dark:text-slate-200']"
                  :style="item.color ? { color: item.color } : undefined"
                >{{ item.value }}</span>
              </div>
            </div>
            <button
              @click="isQuoteExpanded = !isQuoteExpanded"
              class="w-full py-0.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700/60 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center gap-1 text-[10px] transition cursor-pointer"
              :title="isQuoteExpanded ? '收起更多盘口指标' : '展开更多盘口指标'"
            >
              <svg
                class="w-3.5 h-3.5 transition-transform duration-200"
                :class="isQuoteExpanded ? 'rotate-180' : ''"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- 底部下划线子导航 -->
      <div class="px-2.5 sm:px-5 border-b-[0.5px] border-[#C6C6C8]/45 dark:border-[#38383A] bg-white dark:bg-[#1C1C1E] flex items-center justify-between gap-4">
        <div class="w-full flex items-center justify-between gap-2 overflow-x-auto no-scrollbar text-xs font-semibold">
          <button
            v-for="tab in subTabs"
            :key="tab.id"
            @click="activeSubTab = tab.id"
            :class="[
              'flex-1 text-center py-2.5 border-b-2 transition cursor-pointer whitespace-nowrap px-2',
              activeSubTab === tab.id
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            ]"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <!-- 主内容区 -->
      <div
        :class="[
          'flex-1 overflow-y-auto',
          activeSubTab === 'chart' || activeSubTab === 'options'
            ? 'p-2 sm:p-4 flex flex-col gap-2 sm:gap-3'
            : 'p-2.5 sm:p-4 space-y-3'
        ]"
      >
        <!-- 未连接后端提示 -->
        <div v-if="!isBackendAvailable()" class="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 shrink-0">
          需在 Tauri 客户端或连接 Web 后端服务以获取实时看盘数据。
        </div>

        <!-- 1. K线行情 -->
        <template v-if="activeSubTab === 'chart'">
          <div class="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100 dark:border-slate-700/60 shrink-0">
            <div class="flex items-center justify-between gap-1.5 sm:gap-2 w-full min-w-0">
              <div class="flex-1 flex items-center flex-nowrap gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar min-w-0">
                <button
                  v-for="r in chartRanges"
                  :key="r.value"
                  @click="chartRange = r.value"
                  :class="[
                    'flex-1 px-2 py-1 sm:py-0.5 rounded text-[11px] leading-tight font-mono font-semibold transition cursor-pointer whitespace-nowrap shrink-0 text-center',
                    chartRange === r.value
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70'
                  ]"
                >
                  {{ r.label }}
                </button>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button
                  v-if="isIntradayRange && chartRange !== '5d'"
                  type="button"
                  @click="showPrePost = !showPrePost"
                  :class="[
                    'px-1.5 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer shrink-0 border',
                    showPrePost
                      ? 'bg-purple-500/12 border-purple-300/70 dark:border-purple-700/70 text-purple-600 dark:text-purple-400'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                  ]"
                  title="切换是否包含盘前盘后数据"
                >
                  盘前盘后
                </button>
                <button
                  v-if="!isIntradayRange && activeSymbolTradeCount > 0"
                  type="button"
                  @click="showTradeMarks = !showTradeMarks"
                  :class="[
                    'px-1.5 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer shrink-0 border',
                    showTradeMarks
                      ? 'bg-blue-500/12 border-blue-300/70 dark:border-blue-700/70 text-blue-600 dark:text-blue-400'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                  ]"
                  title="在 K 线上叠加我的历史买卖点 (B/S)"
                >
                  B/S ({{ activeSymbolTradeCount }})
                </button>
              </div>
            </div>
            <div class="w-full flex flex-wrap items-center justify-between gap-1 min-w-0">
              <!-- 技术指标组：主图、副图与盘前盘后同一行展示，空间不足时一起换行 -->
              <div class="w-full flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                <!-- 主图叠加指标 -->
                <div
                  v-if="chartRange !== '1d' && chartRange !== '5d'"
                  class="flex-1 basis-[280px] flex items-center gap-1.5 min-w-0 max-w-full"
                  title="主图叠加指标"
                >
                  <span class="text-[10px] text-slate-400 shrink-0 select-none">主图</span>
                  <div
                    v-drag-scroll
                    class="table-scroll-x flex-1 flex items-center gap-px p-0.5 rounded-lg bg-slate-100 dark:bg-slate-700/80 border border-slate-200/70 dark:border-slate-600/70 min-w-0 max-w-full"
                  >
                    <button
                      v-for="opt in mainIndicatorOptions"
                      :key="opt.value"
                      type="button"
                      @click="mainIndicator = opt.value as any"
                      :title="opt.title"
                      :class="[
                        'flex-1 text-center px-1.5 py-0.5 leading-tight rounded-md text-[10.5px] font-medium whitespace-nowrap shrink-0 transition cursor-pointer',
                        mainIndicator === opt.value
                          ? 'bg-white dark:bg-slate-800 shadow-2xs font-semibold text-blue-600 dark:text-blue-400'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      ]"
                    >
                      {{ opt.label }}
                    </button>
                  </div>
                </div>

                <!-- 副图叠加指标 -->
                <div
                  class="flex-1 basis-[280px] flex items-center gap-1.5 min-w-0 max-w-full"
                  title="叠加技术副图（成交量常驻）"
                >
                  <span class="text-[10px] text-slate-400 shrink-0 select-none">副图</span>
                  <div
                    v-drag-scroll
                    class="table-scroll-x flex-1 flex items-center gap-px p-0.5 rounded-lg bg-slate-100 dark:bg-slate-700/80 border border-slate-200/70 dark:border-slate-600/70 min-w-0 max-w-full"
                  >
                    <button
                      v-for="opt in subIndicatorOptions"
                      :key="opt.value"
                      type="button"
                      @click="subIndicator = opt.value as any"
                      :class="[
                        'flex-1 text-center px-1.5 py-0.5 leading-tight rounded-md text-[10.5px] font-medium whitespace-nowrap shrink-0 transition cursor-pointer',
                        subIndicator === opt.value
                          ? 'bg-white dark:bg-slate-800 shadow-2xs font-semibold text-blue-600 dark:text-blue-400'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      ]"
                    >
                      {{ opt.label }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Teleport to="body" :disabled="!isChartFullscreen">
            <div
              :class="isChartFullscreen
                ? 'fixed inset-0 z-[200] bg-white dark:bg-black p-2 sm:p-5 flex flex-col'
                : (subIndicator !== 'none' && subIndicator !== 'vol'
                    ? 'flex-1 min-h-[clamp(340px,52dvh,460px)] sm:min-h-[clamp(280px,44dvh,420px)] flex flex-col'
                    : 'flex-1 min-h-[clamp(290px,45dvh,410px)] sm:min-h-[clamp(240px,40dvh,380px)] flex flex-col')"
              :style="isChartFullscreen ? { paddingTop: 'max(12px, env(safe-area-inset-top, 0px), var(--safe-area-top, 0px))', paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px), var(--safe-area-bottom, 0px))' } : undefined"
            >
              <div v-if="isChartFullscreen" class="flex flex-wrap items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-200 dark:border-slate-700 shrink-0">
                <div class="flex items-center gap-3 font-mono text-sm min-w-0">
                  <span class="font-bold text-slate-900 dark:text-white">{{ activeSymbol }}</span>
                  <span v-if="activeQuote" class="font-bold text-slate-800 dark:text-slate-200">{{ formatMarketPrice(activeQuote.price, activeQuote.currency, true) }}</span>
                  <span
                    v-if="activeQuote?.changePercent != null"
                    class="text-xs px-1.5 py-0.5 rounded font-semibold"
                    :style="{
                      color: activeQuote.changePercent >= 0 ? trendPalette.upHex : trendPalette.downHex,
                      backgroundColor: hexToRgba(activeQuote.changePercent >= 0 ? trendPalette.upHex : trendPalette.downHex, 0.12)
                    }"
                  >
                    {{ activeQuote.changePercent >= 0 ? '+' : '' }}{{ calcDisplayChangePct(activeQuote.changePercent)?.toFixed(2) ?? '0.00' }}%
                  </span>
                </div>
                <div class="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
                  <button
                    v-for="r in chartRanges"
                    :key="'fs-' + r.value"
                    type="button"
                    @click="chartRange = r.value"
                    :class="[
                      'px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap cursor-pointer transition',
                      chartRange === r.value
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    ]"
                  >
                    {{ r.label }}
                  </button>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <button
                    @click="toggleChartFullscreen"
                    title="退出全屏"
                    class="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    退出
                  </button>
                </div>
              </div>
              <div v-if="chartLoading" :class="['w-full flex-1 flex items-center justify-center text-xs text-slate-400', subIndicator !== 'none' && subIndicator !== 'vol' ? 'min-h-[clamp(340px,52dvh,460px)] sm:min-h-[clamp(280px,44dvh,420px)]' : 'min-h-[clamp(290px,45dvh,410px)] sm:min-h-[clamp(240px,40dvh,380px)]']">
                正在加载 {{ activeSymbol }} 行情 K 线...
              </div>
              <div v-else-if="chartError" :class="['w-full flex-1 flex items-center justify-center text-xs text-rose-500', subIndicator !== 'none' && subIndicator !== 'vol' ? 'min-h-[clamp(340px,52dvh,460px)] sm:min-h-[clamp(280px,44dvh,420px)]' : 'min-h-[clamp(290px,45dvh,410px)] sm:min-h-[clamp(240px,40dvh,380px)]']">
                {{ chartError }}
              </div>
              <template v-else>
                <div
                  v-if="activeHudCandle"
                  class="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-0.5 px-1 pb-1 text-[10.5px] font-mono-num text-slate-500 dark:text-slate-400 shrink-0"
                >
                  <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span class="font-semibold text-slate-600 dark:text-slate-300">{{ activeHudCandle.date }}</span>
                    <span>开 <b class="text-slate-800 dark:text-slate-100">{{ formatMarketPrice(activeHudCandle.open, activeQuote?.currency) }}</b></span>
                    <span>高 <b :style="{ color: trendPalette.upHex }">{{ formatMarketPrice(activeHudCandle.high, activeQuote?.currency) }}</b></span>
                    <span>低 <b :style="{ color: trendPalette.downHex }">{{ formatMarketPrice(activeHudCandle.low, activeQuote?.currency) }}</b></span>
                    <span>收 <b :style="{ color: activeHudCandle.close >= activeHudCandle.open ? trendPalette.upHex : trendPalette.downHex }">{{ formatMarketPrice(activeHudCandle.close, activeQuote?.currency) }}</b></span>
                    <span v-if="activeHudCandle.volume != null">量 <b class="text-slate-700 dark:text-slate-200">{{ formatShares(activeHudCandle.volume) }}</b></span>
                  </div>
                  <span v-if="isTouchCrosshairActive" class="text-[10px] font-sans text-blue-500 font-semibold">十字查价中</span>
                </div>
                <div class="relative flex-1 flex flex-col min-h-0">
                  <div
                    ref="marketChartEl"
                    @dblclick="resetChartZoom"
                    @touchstart.passive="onChartTouchStart"
                    @touchmove="onChartTouchMove"
                    @touchend="onChartTouchEnd"
                    @touchcancel="onChartTouchEnd"
                    :class="['w-full flex-1', subIndicator !== 'none' && subIndicator !== 'vol' ? 'min-h-[clamp(340px,52dvh,460px)] sm:min-h-[clamp(280px,44dvh,420px)]' : 'min-h-[clamp(290px,45dvh,410px)] sm:min-h-[clamp(240px,40dvh,380px)]']"
                  ></div>
                  <button
                    v-if="isChartPannedBack"
                    type="button"
                    @click="resetChartZoom"
                    class="absolute right-3 bottom-4 z-20 px-2.5 py-1 rounded-full bg-slate-800/90 dark:bg-slate-700/90 text-white text-[10.5px] font-semibold shadow-md hover:bg-slate-900 cursor-pointer transition"
                    title="回到最新 K 线（也可双击图表）"
                  >
                    &rarr; 最新
                  </button>
                </div>
              </template>
            </div>
          </Teleport>

          <!-- 量化因子快照面板 (基于 fast-technical-indicators + Alpha158 单股量价因子) -->
          <div
            v-if="quantFactorsEnabled && activeFactorSnapshot && !isIntradayRange"
            class="mt-2.5 rounded-[14px] border border-black/[0.05] dark:border-white/[0.08] bg-[#F2F2F7]/80 dark:bg-[#2C2C2E]/45 px-3 py-2.5 space-y-2"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-[11px] font-bold text-slate-700 dark:text-slate-200">量化因子诊断</span>
                <span
                  v-if="activeFactorSnapshot.quantScore != null"
                  :class="[
                    'text-[11px] font-mono-num font-extrabold px-2 py-0.5 rounded-md',
                    activeFactorSnapshot.quantScore >= 65
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : activeFactorSnapshot.quantScore <= 35
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-blue-500/12 text-blue-600 dark:text-blue-400'
                  ]"
                >
                  评分 {{ activeFactorSnapshot.quantScore }}/100
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <span
                  v-for="(sig, idx) in activeFactorSnapshot.signals"
                  :key="idx"
                  :class="[
                    'text-[10px] font-semibold px-1.5 py-0.5 rounded',
                    sig.tone === 'bull'
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : sig.tone === 'bear'
                        ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                        : sig.tone === 'warn'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  ]"
                >
                  {{ sig.label }}
                </span>
              </div>
            </div>

            <div class="flex flex-col lg:flex-row lg:items-center gap-3">
              <div class="flex-1 flex flex-wrap gap-1.5 sm:gap-2 text-[11px] font-mono-num min-w-0">
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">RSI(14)</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ activeFactorSnapshot.rsi14 != null ? activeFactorSnapshot.rsi14.toFixed(1) : '-' }}</div>
                </div>
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">MA20偏离</div>
                  <div :class="['font-bold whitespace-nowrap', (activeFactorSnapshot.bias20 ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
                    {{ activeFactorSnapshot.bias20 != null ? `${activeFactorSnapshot.bias20 >= 0 ? '+' : ''}${activeFactorSnapshot.bias20.toFixed(2)}%` : '-' }}
                  </div>
                </div>
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">Z-Score(20)</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ activeFactorSnapshot.zscore20 != null ? activeFactorSnapshot.zscore20.toFixed(2) + 'σ' : '-' }}</div>
                </div>
                <div class="flex-1 min-w-[108px] sm:min-w-[120px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">NATR / HV20</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {{ activeFactorSnapshot.natr14 != null ? activeFactorSnapshot.natr14.toFixed(1) + '%' : '-' }}
                    <span class="text-slate-400 font-normal">/ {{ activeFactorSnapshot.hv20 != null ? activeFactorSnapshot.hv20.toFixed(0) + '%' : '-' }}</span>
                  </div>
                </div>
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">布林 %B</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ activeFactorSnapshot.bbPercentB != null ? (activeFactorSnapshot.bbPercentB * 100).toFixed(0) + '%' : '-' }}</div>
                </div>
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">量比(20)</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ activeFactorSnapshot.volRatio20 != null ? activeFactorSnapshot.volRatio20.toFixed(2) + 'x' : '-' }}</div>
                </div>
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">MFI(14)</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ activeFactorSnapshot.mfi14 != null ? activeFactorSnapshot.mfi14.toFixed(1) : '-' }}</div>
                </div>
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">量价相关</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">{{ activeFactorSnapshot.pvCorr20 != null ? activeFactorSnapshot.pvCorr20.toFixed(2) : '-' }}</div>
                </div>
                <div class="flex-1 min-w-[112px] sm:min-w-[126px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">20D斜率 / R²</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {{ activeFactorSnapshot.beta20 != null ? `${activeFactorSnapshot.beta20 >= 0 ? '+' : ''}${activeFactorSnapshot.beta20.toFixed(2)}%` : '-' }}
                    <span class="text-slate-400 font-normal">/ {{ activeFactorSnapshot.rsqr20 != null ? activeFactorSnapshot.rsqr20.toFixed(2) : '-' }}</span>
                  </div>
                </div>
                <div class="flex-1 min-w-[108px] sm:min-w-[120px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">20D分位 / 涨天</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {{ activeFactorSnapshot.rank20 != null ? activeFactorSnapshot.rank20.toFixed(0) + '%' : '-' }}
                    <span class="text-slate-400 font-normal">/ {{ activeFactorSnapshot.cntp20 != null ? activeFactorSnapshot.cntp20.toFixed(0) + '%' : '-' }}</span>
                  </div>
                </div>
                <div class="flex-1 min-w-[116px] sm:min-w-[130px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">20D回撤 / 下行波动</div>
                  <div class="font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                    {{ activeFactorSnapshot.maxDd20 != null ? activeFactorSnapshot.maxDd20.toFixed(1) + '%' : '-' }}
                    <span class="text-slate-400 font-normal">/ {{ activeFactorSnapshot.downsideVol20 != null ? activeFactorSnapshot.downsideVol20.toFixed(0) + '%' : '-' }}</span>
                  </div>
                </div>
                <div class="flex-1 min-w-[112px] sm:min-w-[124px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">跑赢标普500 (20D)</div>
                  <div :class="['font-bold whitespace-nowrap', (activeRelStrength.alpha20 ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400']">
                    {{ activeRelStrength.alpha20 != null ? `${activeRelStrength.alpha20 >= 0 ? '+' : ''}${activeRelStrength.alpha20.toFixed(2)}%` : '-' }}
                  </div>
                </div>
                <div class="flex-1 min-w-[124px] sm:min-w-[136px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">对标普500 Beta / 相关</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {{ activeRelStrength.betaBench20 != null ? activeRelStrength.betaBench20.toFixed(2) : '-' }}
                    <span class="text-slate-400 font-normal">/ {{ activeRelStrength.corrBench20 != null ? activeRelStrength.corrBench20.toFixed(2) : '-' }}</span>
                  </div>
                </div>
                <div class="flex-1 min-w-[100px] sm:min-w-[112px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">上/下影线</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    {{ activeFactorSnapshot.kup != null ? activeFactorSnapshot.kup.toFixed(1) : '-' }}
                    <span class="text-slate-400 font-normal">/ {{ activeFactorSnapshot.klow != null ? activeFactorSnapshot.klow.toFixed(1) + '%' : '-' }}</span>
                  </div>
                </div>
                <div title="基于近120日局部波谷聚类与 Pivot 计算的近期支撑位" class="flex-1 min-w-[120px] sm:min-w-[134px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">支撑位</div>
                  <div class="font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {{ activeFactorSnapshot.supportLevel != null ? formatMarketPrice(activeFactorSnapshot.supportLevel, activeQuote?.currency) : '-' }}
                    <span v-if="activeFactorSnapshot.supportDistPct != null" class="text-[10px] text-slate-400 font-normal">
                      ({{ activeFactorSnapshot.supportDistPct.toFixed(1) }}%)
                    </span>
                  </div>
                </div>
                <div title="基于近120日局部波峰聚类与 Pivot 计算的近期压力位" class="flex-1 min-w-[120px] sm:min-w-[134px] px-2.5 py-1.5 rounded-[10px] bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.07]">
                  <div class="text-[10px] text-slate-400 font-sans truncate">压力位</div>
                  <div class="font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                    {{ activeFactorSnapshot.resistanceLevel != null ? formatMarketPrice(activeFactorSnapshot.resistanceLevel, activeQuote?.currency) : '-' }}
                    <span v-if="activeFactorSnapshot.resistanceDistPct != null" class="text-[10px] text-slate-400 font-normal">
                      (+{{ activeFactorSnapshot.resistanceDistPct.toFixed(1) }}%)
                    </span>
                  </div>
                </div>
              </div>
              <div ref="factorRadarEl" class="w-full lg:w-48 h-36 shrink-0"></div>
            </div>
          </div>
        </template>

        <!-- 2. 期权链 -->
        <template v-else-if="activeSubTab === 'options'">
          <OptionsPanel
            :symbol="activeSymbol"
            :spot-price="activeQuote?.price ?? null"
            :expirations="optionExpirations"
            :selected-expiry="selectedExpiry"
            :calls="optionCalls"
            :puts="optionPuts"
            :earnings-dates="fundamentals?.earningsDates ?? []"
            :loading="optionsLoading"
            :error="optionsError"
            @select-expiry="selectOptionExpiry"
          />
        </template>

        <!-- 3. 分析 -->
        <template v-else-if="activeSubTab === 'analysis'">
          <div
            v-if="fundLoading && !fundamentals && !hasAnyAnalysisData"
            class="py-16 text-center text-xs text-slate-400"
          >
            正在加载 {{ activeSymbol }} 分析师评级与盈利预测...
          </div>
          <div v-else-if="fundError && !fundamentals && !hasAnyAnalysisData" class="py-16 text-center text-xs text-rose-500">{{ fundError }}</div>
          <div v-else class="space-y-4">
            <div v-if="fundamentals && (fundamentals.targetMeanPrice != null || fundamentals.strongBuy != null)" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300">
                  华尔街分析师目标价与最新评级
                  <span v-if="fundamentals.analystCount != null" class="text-slate-400 font-normal ml-1">({{ fundamentals.analystCount }} 位分析师)</span>
                </div>
                <div class="text-xs font-mono">
                  <span v-if="fundamentals.recommendationText" class="px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 font-bold uppercase mr-2">
                    {{ fundamentals.recommendationText }}
                  </span>
                  <span v-if="fundamentals.recommendationMean != null" class="text-slate-500 dark:text-slate-400">
                    评分: {{ fundamentals.recommendationMean.toFixed(2) }} (1=强买, 5=强卖)
                  </span>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-2.5 text-xs font-mono">
                <div class="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">最低目标价</div>
                  <div class="font-bold text-slate-700 dark:text-slate-200">{{ fundamentals.targetLowPrice != null ? '$' + fundamentals.targetLowPrice.toFixed(2) : '-' }}</div>
                </div>
                <div class="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">平均目标价</div>
                  <div class="font-bold text-blue-600 dark:text-blue-400">{{ fundamentals.targetMeanPrice != null ? '$' + fundamentals.targetMeanPrice.toFixed(2) : '-' }}</div>
                </div>
                <div class="bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">最高目标价</div>
                  <div class="font-bold text-emerald-600 dark:text-emerald-400">{{ fundamentals.targetHighPrice != null ? '$' + fundamentals.targetHighPrice.toFixed(2) : '-' }}</div>
                </div>
              </div>

              <div v-if="fundamentals.strongBuy != null" class="grid grid-cols-5 gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-mono text-center">
                <span class="px-1 sm:px-2 py-0.5 rounded bg-emerald-100/80 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">强买 {{ fundamentals.strongBuy ?? 0 }}</span>
                <span class="px-1 sm:px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400">买入 {{ fundamentals.buy ?? 0 }}</span>
                <span class="px-1 sm:px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-300">持有 {{ fundamentals.hold ?? 0 }}</span>
                <span class="px-1 sm:px-2 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-400">卖出 {{ fundamentals.sell ?? 0 }}</span>
                <span class="px-1 sm:px-2 py-0.5 rounded bg-rose-100/80 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">强卖 {{ fundamentals.strongSell ?? 0 }}</span>
              </div>
            </div>

            <div v-if="analysisData" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <!-- EPS 实际 vs 预期 -->
              <div v-if="analysisData.quarterlyEps.length" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5 min-w-0">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300">季度 EPS 实际 vs 预期</div>
                <div v-drag-scroll class="table-scroll-x">
                <table class="w-full text-xs font-mono text-right border-collapse">
                  <thead class="text-[11px] text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans">
                    <tr><th class="py-1.5 text-left">季度</th><th class="py-1.5">预期 EPS</th><th class="py-1.5">实际 EPS</th><th class="py-1.5">差额</th></tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    <tr v-for="e in analysisData.quarterlyEps" :key="e.period">
                      <td class="py-1.5 text-left font-bold">{{ e.period }}</td>
                      <td class="py-1.5 text-slate-500">{{ e.estimate != null ? '$' + e.estimate.toFixed(2) : '-' }}</td>
                      <td class="py-1.5 font-semibold">{{ e.actual != null ? '$' + e.actual.toFixed(2) : '-' }}</td>
                      <td
                        class="py-1.5 font-bold"
                        :class="e.actual != null && e.estimate != null && e.actual >= e.estimate ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                      >
                        <template v-if="e.actual != null && e.estimate != null">
                          {{ e.actual - e.estimate >= 0 ? '+' : '' }}{{ (e.actual - e.estimate).toFixed(2) }}
                        </template>
                        <template v-else>-</template>
                      </td>
                    </tr>
                  </tbody>
                </table>
                </div>
              </div>

              <!-- 投行历次升降级 + ESG -->
              <div class="space-y-4">
                <div v-if="analysisData.esg || analysisData.esgInvolvement.length" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                  <div class="text-xs font-bold text-slate-700 dark:text-slate-300">ESG 可持续发展评分</div>
                  <div v-if="analysisData.esg" class="grid grid-cols-3 gap-2 text-xs font-mono">
                    <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                      <div class="text-[10px] text-slate-400 font-sans">环境 (E)</div>
                      <div class="font-bold">{{ analysisData.esg.environmental?.toFixed(2) ?? '-' }}</div>
                    </div>
                    <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                      <div class="text-[10px] text-slate-400 font-sans">社会 (S)</div>
                      <div class="font-bold">{{ analysisData.esg.social?.toFixed(2) ?? '-' }}</div>
                    </div>
                    <div class="bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60">
                      <div class="text-[10px] text-slate-400 font-sans">治理 (G)</div>
                      <div class="font-bold">{{ analysisData.esg.governance?.toFixed(2) ?? '-' }}</div>
                    </div>
                  </div>
                  <div v-if="analysisData.esgInvolvement.length" class="flex flex-wrap gap-1.5 pt-1">
                    <span
                      v-for="(inv, i) in analysisData.esgInvolvement"
                      :key="i"
                      class="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 text-[10px] font-mono"
                    >
                      {{ inv.category }}{{ inv.score != null ? `: ${inv.score}` : '' }}
                    </span>
                  </div>
                </div>

                <div v-if="analysisData.upgradesDowngrades.length" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2 min-w-0">
                  <div class="text-xs font-bold text-slate-700 dark:text-slate-300">投行评级变动记录</div>
                  <div v-drag-scroll class="max-h-48 overflow-y-auto table-scroll-x">
                    <table class="w-full text-[11px] font-mono text-left border-collapse">
                      <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans sticky top-0 bg-slate-50 dark:bg-slate-900">
                        <tr><th class="py-1">日期</th><th class="py-1">机构</th><th class="py-1">动作</th><th class="py-1 text-right">评级变化</th></tr>
                      </thead>
                      <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                        <tr v-for="(u, idx) in analysisData.upgradesDowngrades" :key="idx">
                          <td class="py-1 text-slate-400">{{ u.date }}</td>
                          <td class="py-1 font-sans truncate max-w-[110px]" :title="u.firm || ''">{{ u.firm || '-' }}</td>
                          <td class="py-1">{{ u.action || '-' }}</td>
                          <td class="py-1 text-right">{{ u.fromGrade ? `${u.fromGrade} → ` : '' }}{{ u.toGrade || '-' }}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            <!-- 未来盈利预测趋势 & 历史评级分布 -->
            <div v-if="analysisData && (analysisData.earningsTrend.length || analysisData.recommendationsHistory.length)" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div v-if="analysisData.earningsTrend.length" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2 min-w-0">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300">未来盈利预测趋势</div>
                <div v-drag-scroll class="table-scroll-x">
                  <table class="w-full text-[11px] font-mono text-right border-collapse whitespace-nowrap">
                    <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans">
                      <tr><th class="py-1 text-left">周期</th><th class="py-1">预期EPS</th><th class="py-1">区间</th><th class="py-1">增速</th><th class="py-1">分析师</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      <tr v-for="t in analysisData.earningsTrend" :key="t.period">
                        <td class="py-1 text-left font-bold">{{ t.period }}</td>
                        <td class="py-1">{{ t.epsAvg != null ? '$' + t.epsAvg.toFixed(2) : '-' }}</td>
                        <td class="py-1 text-slate-400">{{ t.epsLow != null && t.epsHigh != null ? `${t.epsLow.toFixed(2)}~${t.epsHigh.toFixed(2)}` : '-' }}</td>
                        <td class="py-1" :class="(t.growth ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'">
                          {{ t.growth != null ? (t.growth * 100).toFixed(1) + '%' : '-' }}
                        </td>
                        <td class="py-1">{{ t.numAnalysts ?? '-' }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div v-if="analysisData.recommendationsHistory.length" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2 min-w-0">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300">历史分析师评级分布</div>
                <div v-drag-scroll class="table-scroll-x">
                <table class="w-full text-[11px] font-mono text-right border-collapse">
                  <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans">
                    <tr><th class="py-1 text-left">周期</th><th class="py-1">强买</th><th class="py-1">买入</th><th class="py-1">持有</th><th class="py-1">卖出</th><th class="py-1">强卖</th></tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    <tr v-for="rh in analysisData.recommendationsHistory" :key="rh.period">
                      <td class="py-1 text-left font-bold">{{ rh.period }}</td>
                      <td class="py-1 text-emerald-600">{{ rh.strongBuy ?? 0 }}</td>
                      <td class="py-1 text-emerald-500">{{ rh.buy ?? 0 }}</td>
                      <td class="py-1 text-slate-500">{{ rh.hold ?? 0 }}</td>
                      <td class="py-1 text-rose-500">{{ rh.sell ?? 0 }}</td>
                      <td class="py-1 text-rose-600">{{ rh.strongSell ?? 0 }}</td>
                    </tr>
                  </tbody>
                </table>
                </div>
              </div>
            </div>
          </div>
        </template>

        <!-- 5. 财务 -->
        <template v-else-if="activeSubTab === 'financials'">
          <div class="space-y-4">
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold text-slate-700 dark:text-slate-300">财务报表</span>
                  <div class="inline-flex bg-slate-200/70 dark:bg-slate-700/70 p-0.5 rounded-lg text-[11px] font-semibold">
                    <button @click="selectStatementPeriod('annual')" :class="['px-2 py-0.5 rounded-md cursor-pointer', stmtPeriod === 'annual' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">年度</button>
                    <button @click="selectStatementPeriod('quarterly')" :class="['px-2 py-0.5 rounded-md cursor-pointer', stmtPeriod === 'quarterly' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">季度</button>
                  </div>
                </div>
                <div class="w-full lg:w-auto grid grid-cols-3 lg:inline-flex bg-slate-200/70 dark:bg-slate-700/70 p-0.5 rounded-lg text-[11px] font-semibold">
                  <button @click="selectStatementTab('income')" :class="['px-2.5 py-1 lg:py-0.5 rounded-md cursor-pointer text-center', stmtTab === 'income' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">利润表</button>
                  <button @click="selectStatementTab('balance')" :class="['px-2.5 py-1 lg:py-0.5 rounded-md cursor-pointer text-center', stmtTab === 'balance' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">资产负债表</button>
                  <button @click="selectStatementTab('cashflow')" :class="['px-2.5 py-1 lg:py-0.5 rounded-md cursor-pointer text-center', stmtTab === 'cashflow' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">现金流量表</button>
                </div>
              </div>
              <div v-if="activeStatementLoading" class="py-8 text-center text-xs text-slate-400">正在加载 {{ activeSymbol }} {{ stmtPeriod === 'quarterly' ? '季度' : '年度' }}{{ stmtTab === 'income' ? '利润表' : stmtTab === 'balance' ? '资产负债表' : '现金流量表' }}...</div>
              <div v-else-if="activeStatementEmpty" class="py-8 text-center text-xs text-slate-400">暂无该财务报表数据</div>
              <div v-else v-drag-scroll class="table-scroll-x">
                <table v-if="stmtTab === 'income'" class="w-full min-w-[460px] text-xs font-mono text-right border-collapse whitespace-nowrap">
                  <thead class="text-[11px] text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans">
                    <tr><th class="py-2 text-left">报告期</th><th class="py-2">营收</th><th class="py-2">毛利</th><th class="py-2">营业利润</th><th class="py-2">净利润</th></tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    <tr v-for="r in activeStatements.incomeStatements" :key="r.period">
                      <td class="py-2 text-left font-bold">{{ r.period }}</td>
                      <td class="py-2">{{ formatMoney(r.totalRevenue) }}</td>
                      <td class="py-2">{{ formatMoney(r.grossProfit) }}</td>
                      <td class="py-2">{{ formatMoney(r.operatingIncome) }}</td>
                      <td class="py-2 font-bold" :class="(r.netIncome ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'">{{ formatMoney(r.netIncome) }}</td>
                    </tr>
                  </tbody>
                </table>
                <table v-else-if="stmtTab === 'balance'" class="w-full min-w-[500px] text-xs font-mono text-right border-collapse whitespace-nowrap">
                  <thead class="text-[11px] text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans">
                    <tr><th class="py-2 text-left">报告期</th><th class="py-2">总资产</th><th class="py-2">总负债</th><th class="py-2">股东权益</th><th class="py-2">现金</th><th class="py-2">长期负债</th></tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    <tr v-for="r in activeStatements.balanceSheets" :key="r.period">
                      <td class="py-2 text-left font-bold">{{ r.period }}</td>
                      <td class="py-2">{{ formatMoney(r.totalAssets) }}</td>
                      <td class="py-2">{{ formatMoney(r.totalLiabilities) }}</td>
                      <td class="py-2">{{ formatMoney(r.totalEquity) }}</td>
                      <td class="py-2 text-emerald-600">{{ formatMoney(r.cash) }}</td>
                      <td class="py-2">{{ formatMoney(r.longTermDebt) }}</td>
                    </tr>
                  </tbody>
                </table>
                <table v-else class="w-full min-w-[420px] text-xs font-mono text-right border-collapse whitespace-nowrap">
                  <thead class="text-[11px] text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans">
                    <tr><th class="py-2 text-left">报告期</th><th class="py-2">经营现金流</th><th class="py-2">资本开支</th><th class="py-2">自由现金流</th></tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                    <tr v-for="r in activeStatements.cashflows" :key="r.period">
                      <td class="py-2 text-left font-bold">{{ r.period }}</td>
                      <td class="py-2">{{ formatMoney(r.operatingCashflow) }}</td>
                      <td class="py-2">{{ formatMoney(r.capitalExpenditures) }}</td>
                      <td class="py-2 font-bold text-emerald-600">{{ formatMoney(r.freeCashFlow) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- 年度 / 季度营收与净利润汇总 -->
            <div v-if="analysisData && (analysisData.yearlyEarnings.length || analysisData.quarterlyEarnings.length)" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-slate-700 dark:text-slate-300">营收与净利润汇总</span>
                <div class="inline-flex bg-slate-200/70 dark:bg-slate-700/70 p-0.5 rounded-lg text-[11px] font-semibold">
                  <button @click="earningsPeriod = 'quarterly'" :class="['px-2.5 py-0.5 rounded-md cursor-pointer', earningsPeriod === 'quarterly' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">季度</button>
                  <button @click="earningsPeriod = 'yearly'" :class="['px-2.5 py-0.5 rounded-md cursor-pointer', earningsPeriod === 'yearly' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">年度</button>
                </div>
              </div>
              <div v-drag-scroll class="table-scroll-x">
              <table class="w-full text-xs font-mono text-right border-collapse">
                <thead class="text-[11px] text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans">
                  <tr><th class="py-1.5 text-left">周期</th><th class="py-1.5">营业收入</th><th class="py-1.5">净利润</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  <template v-if="earningsPeriod === 'yearly'">
                    <tr v-for="y in analysisData.yearlyEarnings" :key="y.year">
                      <td class="py-1.5 text-left font-bold">{{ y.year }}</td>
                      <td class="py-1.5">{{ formatMoney(y.revenue) }}</td>
                      <td class="py-1.5 font-bold" :class="(y.earnings ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'">{{ formatMoney(y.earnings) }}</td>
                    </tr>
                  </template>
                  <template v-else>
                    <tr v-for="q in analysisData.quarterlyEarnings" :key="q.period">
                      <td class="py-1.5 text-left font-bold">{{ q.period }}</td>
                      <td class="py-1.5">{{ formatMoney(q.revenue) }}</td>
                      <td class="py-1.5 font-bold" :class="(q.earnings ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'">{{ formatMoney(q.earnings) }}</td>
                    </tr>
                  </template>
                </tbody>
              </table>
              </div>
            </div>
          </div>
        </template>

        <!-- 6. 公司（概况、分红拆股与股东） -->
        <template v-else-if="activeSubTab === 'company'">
          <div v-if="fundLoading && !fundamentals" class="py-16 text-center text-xs text-slate-400">正在加载 {{ activeSymbol }} 公司概况与股东数据...</div>
          <div v-else class="space-y-4">
            <template v-if="fundamentals">
              <!-- 公司标识条 -->
              <div v-if="fundamentals.sector || fundamentals.industry || fundamentals.isin || fundamentals.website" class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <div class="flex flex-wrap items-center gap-3">
                  <span v-if="fundamentals.sector || fundamentals.industry" class="font-sans text-slate-600 dark:text-slate-300 font-semibold">
                    {{ fundamentals.sector }} {{ fundamentals.industry ? `· ${fundamentals.industry}` : '' }}
                  </span>
                  <span v-if="fundamentals.isin" class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200">
                    ISIN: {{ fundamentals.isin }}
                  </span>
                </div>
                <a
                  v-if="sanitizeHttpUrl(fundamentals.website)"
                  :href="sanitizeHttpUrl(fundamentals.website)!"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {{ fundamentals.website }}
                </a>
              </div>

              <!-- 12 项完整估值、均线、股息与日历网格 -->
              <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs font-mono">
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">总市值</div>
                  <div class="font-bold">{{ formatMoney(fundamentals.marketCap) }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">总股本</div>
                  <div class="font-bold">{{ fundamentals.sharesOutstanding != null ? formatShares(fundamentals.sharesOutstanding) : '-' }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">TTM PE</div>
                  <div class="font-bold">{{ fundamentals.peTrailing?.toFixed(2) ?? '-' }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">TTM EPS</div>
                  <div class="font-bold">{{ fundamentals.epsTrailing != null ? '$' + fundamentals.epsTrailing.toFixed(2) : '-' }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">股息率 (TTM / 远期)</div>
                  <div class="font-bold text-emerald-600 dark:text-emerald-400">
                    {{ fundamentals.dividendYield != null ? (fundamentals.dividendYield * 100).toFixed(2) + '%' : '-' }}
                    <span v-if="fundamentals.dividendYieldForward != null" class="text-slate-400 font-normal">
                      / {{ (fundamentals.dividendYieldForward * 100).toFixed(2) }}%
                    </span>
                  </div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">远期每股分红</div>
                  <div class="font-bold">{{ fundamentals.dividendPerShareForward != null ? '$' + fundamentals.dividendPerShareForward.toFixed(2) : '-' }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">50日 / 200日均线</div>
                  <div class="font-bold text-[11px]">{{ fundamentals.fiftyDayAvg?.toFixed(2) ?? '-' }} / {{ fundamentals.twoHundredDayAvg?.toFixed(2) ?? '-' }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">52 周区间</div>
                  <div class="font-bold text-[11px]">
                    {{ fundamentals.fiftyTwoWeekLow != null && fundamentals.fiftyTwoWeekHigh != null ? `$${fundamentals.fiftyTwoWeekLow.toFixed(2)} - $${fundamentals.fiftyTwoWeekHigh.toFixed(2)}` : '-' }}
                  </div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">Beta 系数</div>
                  <div class="font-bold">{{ fundamentals.beta != null ? fundamentals.beta.toFixed(2) : '-' }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">3个月日均成交量</div>
                  <div class="font-bold">{{ fundamentals.averageVolume3m != null ? formatShares(fundamentals.averageVolume3m) : '-' }}</div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">除息日 / 派息日</div>
                  <div class="font-bold text-[11px]">
                    {{ fundamentals.exDividendDate || '-' }}
                    <span v-if="fundamentals.dividendPaymentDate" class="text-slate-400 font-normal">/ {{ fundamentals.dividendPaymentDate }}</span>
                  </div>
                </div>
                <div class="bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                  <div class="text-slate-400 text-[11px] font-sans">财报日历</div>
                  <div class="font-bold text-[11px]">{{ fundamentals.earningsDates.length ? fundamentals.earningsDates.join(', ') : '-' }}</div>
                </div>
              </div>

              <!-- 分红与拆股记录 -->
              <div v-if="actionsList.length > 0" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">近 5 年分红与拆股记录</div>
                <div class="flex flex-wrap gap-2">
                  <div
                    v-for="(act, i) in actionsList.slice(0, 16)"
                    :key="i"
                    class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[11px] font-mono flex items-center gap-1.5"
                  >
                    <span :class="['px-1.5 py-0.2 rounded text-[10px] font-sans font-bold', act.kind === '拆股' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300']">
                      {{ act.kind }}
                    </span>
                    <span class="text-slate-500 dark:text-slate-400">{{ act.date }}</span>
                    <span class="font-bold text-slate-800 dark:text-slate-200">{{ act.detail }}</span>
                  </div>
                </div>
              </div>

              <div v-if="fundamentals.summary" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">公司简介</div>
                <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{{ fundamentals.summary }}</p>
              </div>
            </template>

            <!-- 股权结构与机构持仓 -->
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
              <div class="text-xs font-bold text-slate-700 dark:text-slate-300">股权结构与机构持仓</div>
              <div v-if="holdersLoading" class="py-8 text-center text-xs text-slate-400">加载股东数据中...</div>
              <template v-else-if="holdersData">
                <div v-if="holdersData.majorHolders.length" class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div
                    v-for="(m, idx) in holdersData.majorHolders"
                    :key="idx"
                    class="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60"
                  >
                    <div class="text-[10px] text-slate-400">{{ m.category }}</div>
                    <div class="text-xs font-bold font-mono text-slate-800 dark:text-slate-100 mt-0.5">
                      {{ m.value != null ? (m.value * 100).toFixed(2) + '%' : '-' }}
                    </div>
                  </div>
                </div>

                <div v-if="holdersData.institutionalHolders.length" v-drag-scroll class="max-h-72 overflow-y-auto table-scroll-x">
                  <table class="w-full min-w-[460px] text-[11px] font-mono text-right border-collapse whitespace-nowrap">
                    <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans sticky top-0 bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <th class="py-1.5 text-left">机构名称</th>
                        <th class="py-1.5">持股数</th>
                        <th class="py-1.5">占比</th>
                        <th class="py-1.5">报告日</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      <tr v-for="h in holdersData.institutionalHolders" :key="h.holder">
                        <td class="py-1.5 text-left font-sans font-medium text-slate-700 dark:text-slate-200 truncate max-w-[180px]" :title="h.holder">{{ h.holder }}</td>
                        <td class="py-1.5">{{ h.shares != null ? formatShares(h.shares) : '-' }}</td>
                        <td class="py-1.5 text-blue-600 dark:text-blue-400">{{ h.pctHeld != null ? (h.pctHeld * 100).toFixed(2) + '%' : '-' }}</td>
                        <td class="py-1.5 text-slate-400">{{ h.dateReported }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </template>
            </div>

            <!-- 共同基金持仓 & 高管内部人交易 -->
            <div v-if="insiderAndFunds" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-3 min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-bold text-slate-700 dark:text-slate-300">高管内部人交易</span>
                  <span v-if="insiderAndFunds.netActivity" class="text-[11px] font-mono text-slate-500 flex flex-wrap items-center gap-2">
                    <span v-if="insiderAndFunds.netActivity.period" class="text-[10px] px-1.5 py-px rounded bg-slate-200/70 dark:bg-slate-700/70">{{ insiderAndFunds.netActivity.period }}</span>
                    <span v-if="insiderAndFunds.netActivity.buyCount != null || insiderAndFunds.netActivity.buyShares != null" class="text-emerald-600 dark:text-emerald-400">
                      买 {{ insiderAndFunds.netActivity.buyCount ?? 0 }}笔/{{ formatShares(insiderAndFunds.netActivity.buyShares ?? 0) }}
                    </span>
                    <span v-if="insiderAndFunds.netActivity.sellCount != null || insiderAndFunds.netActivity.sellShares != null" class="text-rose-600 dark:text-rose-400">
                      卖 {{ insiderAndFunds.netActivity.sellCount ?? 0 }}笔/{{ formatShares(insiderAndFunds.netActivity.sellShares ?? 0) }}
                    </span>
                    <span>
                      净:
                      <b :class="(insiderAndFunds.netActivity.netShares ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'">
                        {{ (insiderAndFunds.netActivity.netShares ?? 0) >= 0 ? '+' : '' }}{{ formatShares(Math.abs(insiderAndFunds.netActivity.netShares ?? 0)) }}股
                      </b>
                    </span>
                  </span>
                </div>
                <div v-if="!insiderAndFunds.insiderTransactions.length" class="py-6 text-center text-xs text-slate-400">暂无内部人交易记录</div>
                <div v-else v-drag-scroll class="max-h-72 overflow-y-auto table-scroll-x">
                  <table class="w-full min-w-[460px] text-[11px] font-mono text-right border-collapse whitespace-nowrap">
                    <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans sticky top-0 bg-slate-50 dark:bg-slate-900">
                      <tr><th class="py-1.5 text-left">内部人</th><th class="py-1.5">类型</th><th class="py-1.5">股数</th><th class="py-1.5">金额</th><th class="py-1.5">日期</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      <tr v-for="(tx, i) in insiderAndFunds.insiderTransactions" :key="i">
                        <td class="py-1.5 text-left font-sans truncate max-w-[120px]" :title="`${tx.insider} (${tx.position})`">{{ tx.insider }}</td>
                        <td class="py-1.5">{{ tx.transactionType }}</td>
                        <td class="py-1.5">{{ tx.shares != null ? formatShares(tx.shares) : '-' }}</td>
                        <td class="py-1.5">{{ formatMoney(tx.value) }}</td>
                        <td class="py-1.5 text-slate-400">{{ tx.date }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-3 min-w-0">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300">Top 共同基金持仓</div>
                <div v-if="!insiderAndFunds.mutualFundHolders.length" class="py-6 text-center text-xs text-slate-400">暂无共同基金持仓数据</div>
                <div v-else v-drag-scroll class="max-h-72 overflow-y-auto table-scroll-x">
                  <table class="w-full min-w-[460px] text-[11px] font-mono text-right border-collapse whitespace-nowrap">
                    <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans sticky top-0 bg-slate-50 dark:bg-slate-900">
                      <tr><th class="py-1.5 text-left">基金名称</th><th class="py-1.5">持股数</th><th class="py-1.5">占比</th><th class="py-1.5">报告日</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      <tr v-for="f in insiderAndFunds.mutualFundHolders" :key="f.holder">
                        <td class="py-1.5 text-left font-sans truncate max-w-[150px]" :title="f.holder">{{ f.holder }}</td>
                        <td class="py-1.5">{{ f.shares != null ? formatShares(f.shares) : '-' }}</td>
                        <td class="py-1.5 text-blue-600 dark:text-blue-400">{{ f.pctHeld != null ? (f.pctHeld * 100).toFixed(2) + '%' : '-' }}</td>
                        <td class="py-1.5 text-slate-400">{{ f.dateReported }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <!-- 高管/内部人持股花名册 & 历史总股本变化 -->
            <div v-if="insiderAndFunds?.insiderRoster.length || (analysisData && (analysisData.sharesHistory.length || analysisData.quarterlySharesHistory.length))" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div v-if="insiderAndFunds?.insiderRoster.length" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-3 min-w-0">
                <div class="text-xs font-bold text-slate-700 dark:text-slate-300">高管与内部人持股花名册</div>
                <div v-drag-scroll class="max-h-60 overflow-y-auto table-scroll-x">
                  <table class="w-full min-w-[460px] text-[11px] font-mono text-right border-collapse whitespace-nowrap">
                    <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans sticky top-0 bg-slate-50 dark:bg-slate-900">
                      <tr>
                        <th class="py-1.5 text-left">姓名</th>
                        <th class="py-1.5 text-left">职位</th>
                        <th class="py-1.5">最近交易</th>
                        <th class="py-1.5">最近交易日</th>
                        <th class="py-1.5">直接持股</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      <tr v-for="r in insiderAndFunds.insiderRoster" :key="r.name">
                        <td class="py-1.5 text-left font-sans font-semibold text-slate-800 dark:text-slate-100">{{ r.name }}</td>
                        <td class="py-1.5 text-left font-sans text-slate-500">{{ r.position }}</td>
                        <td class="py-1.5">{{ r.mostRecentTransaction }}</td>
                        <td class="py-1.5 text-slate-400">{{ r.latestTransactionDate }}</td>
                        <td class="py-1.5 font-semibold">{{ r.sharesOwnedDirectly != null ? formatShares(r.sharesOwnedDirectly) : '-' }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div v-if="analysisData && (analysisData.sharesHistory.length || analysisData.quarterlySharesHistory.length)" class="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-slate-700 dark:text-slate-300">历史总股本变化 (回购 / 增发)</span>
                  <div class="inline-flex bg-slate-200/70 dark:bg-slate-700/70 p-0.5 rounded-lg text-[10px] font-semibold">
                    <button @click="selectSharesPeriod('annual')" :class="['px-2 py-0.5 rounded cursor-pointer', sharesPeriod === 'annual' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">年度</button>
                    <button @click="selectSharesPeriod('quarterly')" :class="['px-2 py-0.5 rounded cursor-pointer', sharesPeriod === 'quarterly' ? 'bg-white dark:bg-slate-800 shadow-2xs' : '']">季度</button>
                  </div>
                </div>
                <div v-drag-scroll class="max-h-56 overflow-y-auto table-scroll-x">
                  <table class="w-full min-w-[460px] text-[11px] font-mono text-right border-collapse whitespace-nowrap">
                    <thead class="text-slate-400 border-b border-slate-200 dark:border-slate-700 font-sans sticky top-0 bg-slate-50 dark:bg-slate-900">
                      <tr><th class="py-1 text-left">日期</th><th class="py-1">总股本</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                      <tr v-for="sh in (sharesPeriod === 'quarterly' ? analysisData.quarterlySharesHistory : analysisData.sharesHistory).slice(-12).reverse()" :key="sh.date">
                        <td class="py-1 text-left text-slate-500">{{ sh.date }}</td>
                        <td class="py-1 font-semibold">{{ formatShares(sh.shares) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </template>

      </div>
    </main>

    <!-- 富途风格自选股行长按 / 右键九宫格弹窗 -->
    <Teleport to="body">
      <div
        v-if="rowContextMenu"
        @click="rowContextMenu = null"
        @touchstart.stop
        class="fixed inset-0 z-[249] bg-transparent"
      />
      <div
        v-if="rowContextMenu"
        ref="rowContextMenuRef"
        @click.stop
        @touchstart.stop
        :style="{ left: rowContextMenu.x + 'px', top: rowContextMenu.y + 'px' }"
        class="fixed z-[250] w-[276px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border border-black/[0.06] dark:border-white/[0.1] rounded-[16px] shadow-[0_12px_40px_rgba(0,0,0,0.22)] overflow-hidden text-xs"
      >
        <!-- 主宫格操作区 -->
        <div v-if="!rowContextMenu.showCategories" class="grid grid-cols-4 gap-1 p-2">
          <!-- 删除自选 -->
          <button
            v-if="isInWatchlist(rowContextMenu.sym)"
            type="button"
            @click="handleContextDelete(rowContextMenu.sym)"
            class="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 active:scale-95 transition cursor-pointer"
          >
            <svg class="w-5 h-5 text-rose-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
            <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">删除自选</span>
          </button>

          <!-- 固顶 / 取消固顶 -->
          <button
            v-if="isPinnedInWatchlist(rowContextMenu.sym)"
            type="button"
            @click="handleContextUnpin(rowContextMenu.sym)"
            class="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 active:scale-95 transition cursor-pointer"
          >
            <svg class="w-5 h-5 text-amber-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
            </svg>
            <span class="text-[11px] font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">取消固顶</span>
          </button>
          <button
            v-else
            type="button"
            @click="handleContextPinToTop(rowContextMenu.sym)"
            class="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 active:scale-95 transition cursor-pointer"
          >
            <svg class="w-5 h-5 text-slate-500 dark:text-slate-300" viewBox="0 0 24 24" fill="currentColor">
              <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
            </svg>
            <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">固顶</span>
          </button>

          <!-- 移到最前 -->
          <button
            type="button"
            @click="handleContextMove(rowContextMenu.sym, 'front')"
            class="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 active:scale-95 transition cursor-pointer"
          >
            <svg class="w-5 h-5 text-slate-500 dark:text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 5h14" />
              <path d="M12 19V9" />
              <path d="m7 14 5-5 5 5" />
            </svg>
            <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">移到最前</span>
          </button>

          <!-- 移到最后 -->
          <button
            type="button"
            @click="handleContextMove(rowContextMenu.sym, 'back')"
            class="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 active:scale-95 transition cursor-pointer"
          >
            <svg class="w-5 h-5 text-slate-500 dark:text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 19h14" />
              <path d="M12 5v10" />
              <path d="m7 10 5 5 5-5" />
            </svg>
            <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">移到最后</span>
          </button>

          <!-- 添加到分类 -->
          <button
            type="button"
            @click="rowContextMenu.showCategories = true"
            class="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 active:scale-95 transition cursor-pointer"
          >
            <svg class="w-5 h-5 text-slate-500 dark:text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="7" width="13" height="13" rx="2" />
              <path d="M8 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
            </svg>
            <span class="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">添加到</span>
          </button>
        </div>

        <!-- 子面板：添加到所属分类 -->
        <div v-else class="p-2.5 space-y-2">
          <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-700/70">
            <button
              type="button"
              @click="rowContextMenu.showCategories = false"
              class="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:opacity-80 cursor-pointer flex items-center gap-1"
            >
              <span>&lsaquo;</span>
              <span>返回</span>
            </button>
            <span class="font-mono font-bold text-slate-800 dark:text-slate-100">{{ rowContextMenu.sym }} · 分类</span>
            <button
              type="button"
              @click="rowContextMenu = null"
              class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer px-1 text-sm leading-none"
            >
              &times;
            </button>
          </div>
          <div v-if="watchlistCategories.length > 0" class="max-h-44 overflow-y-auto space-y-1">
            <label
              v-for="cat in watchlistCategories"
              :key="cat.id"
              class="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <span class="flex items-center gap-2 min-w-0">
                <input
                  type="checkbox"
                  :checked="isSymbolInCategory(cat, rowContextMenu.sym)"
                  @change="toggleSymbolInCategory(cat.id, rowContextMenu.sym)"
                  class="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span class="truncate">{{ cat.name }}</span>
              </span>
              <span class="text-[10px] font-mono text-slate-400 shrink-0">{{ getCategoryCount(cat) }}</span>
            </label>
          </div>
          <div v-else class="py-3 text-center text-[11px] text-slate-400">
            暂无自定义分类，请先在自选栏右上角「+」新建
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, triggerRef, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { formatMoney, formatShares } from '../../utils/formatters';
import SegmentedControl from '../common/SegmentedControl.vue';
import AutoFitText from '../common/AutoFitText.vue';
import OptionsPanel from '../market/OptionsPanel.vue';
import { useLedger } from '../../composables/useLedger';
import { useECharts } from '../../composables/useECharts';
import { useSettings, ALL_CHART_RANGES } from '../../composables/useSettings';
import { calcChartFactorSeries, calcFactorSnapshotAt, calcRelativeStrength } from '../../utils/factors';
import { useBackHandler } from '../../composables/useBackHandler';
import {
  useQuotes,
  type SearchResultItem,
  type HistoryCandle,
  type HistoryMeta,
  type CompanyFundamentals,
  type IncomeRowDto,
  type BalanceRowDto,
  type CashflowRowDto,
  type OptionContractItem,
  type CorporateActionItem,
  type EarningsData,
  type EarningsTrendItem,
  type RecommendationHistoryItem,
  type UpgradeDowngradeItem,
  type EsgData,
  type ShareCountItem,
  type MajorHolderItem,
  type InstitutionalHolderItem,
  type InsiderTransactionItem,
  type InsiderRosterItem,
  type NetInsiderActivityItem
} from '../../composables/useQuotes';
import type { EChartsOption } from 'echarts';
import { formatMarketPrice, isCashEquivalentSymbol } from '../../utils/parser';
import { escapeHtml, sanitizeHttpUrl } from '../../utils/sanitize';

function getSymbolDisplayName(sym: string, fallbackName?: string | null): string {
  const key = sym.trim().toUpperCase();
  return zhNameMap.value[key] || fallbackName || quotesMap.value[sym]?.name || sym;
}

const DEFAULT_WATCHLIST_WIDTH = 360;
const MIN_WATCHLIST_WIDTH = 260;
const MAX_WATCHLIST_WIDTH = 560;
const STORAGE_KEY_WATCHLIST_WIDTH = 'ibkr_watchlist_width';

function loadInitialWatchlistWidth(): number {
  try {
    const raw = Number(localStorage.getItem(STORAGE_KEY_WATCHLIST_WIDTH));
    if (Number.isFinite(raw) && raw >= MIN_WATCHLIST_WIDTH && raw <= MAX_WATCHLIST_WIDTH) {
      return raw;
    }
  } catch {}
  return DEFAULT_WATCHLIST_WIDTH;
}

const watchlistWidthPx = ref<number>(loadInitialWatchlistWidth());
const isResizingWatchlist = ref(false);
let resizeStartX = 0;
let resizeStartWidth = DEFAULT_WATCHLIST_WIDTH;

function onWatchlistResizeMove(e: MouseEvent) {
  if (!isResizingWatchlist.value) return;
  const next = Math.round(resizeStartWidth + (e.clientX - resizeStartX));
  watchlistWidthPx.value = Math.min(MAX_WATCHLIST_WIDTH, Math.max(MIN_WATCHLIST_WIDTH, next));
}

function stopWatchlistResize() {
  if (!isResizingWatchlist.value) return;
  isResizingWatchlist.value = false;
  window.removeEventListener('mousemove', onWatchlistResizeMove);
  window.removeEventListener('mouseup', stopWatchlistResize);
  try {
    localStorage.setItem(STORAGE_KEY_WATCHLIST_WIDTH, String(watchlistWidthPx.value));
  } catch {}
}

function startWatchlistResize(e: MouseEvent) {
  isResizingWatchlist.value = true;
  resizeStartX = e.clientX;
  resizeStartWidth = watchlistWidthPx.value;
  window.addEventListener('mousemove', onWatchlistResizeMove);
  window.addEventListener('mouseup', stopWatchlistResize);
}

function resetWatchlistWidth() {
  watchlistWidthPx.value = DEFAULT_WATCHLIST_WIDTH;
  try {
    localStorage.setItem(STORAGE_KEY_WATCHLIST_WIDTH, String(DEFAULT_WATCHLIST_WIDTH));
  } catch {}
}

const { openPositions, rawAllTrades, theme, activeTab } = useLedger();
const {
  chartScaleMode,
  chartAdjustMode,
  upColor,
  downColor,
  chartType,
  candleStyle,
  mainIndicator,
  subIndicator,
  enabledChartRanges,
  rsiOverbought,
  rsiOversold,
  quantFactorsEnabled,
  calcDisplayChangePct,
  getTrendColors,
  hexToRgba
} = useSettings();
const {
  quotesMap,
  watchlist,
  watchlistCategories,
  activeMarketSymbol: activeSymbol,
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
  isBackendAvailable,
  apiReady,
  refreshQuotes,
  searchSymbols,
  fetchMarketChart,
  fetchHistoryMetadata,
  fetchOptionChainFull,
  fetchStockInfo,
  fetchIncomeStatement,
  fetchBalanceSheet,
  fetchCashflowStatement,
  fetchStockActions,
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
  fetchMultiHistory,
  zhNameMap,
  fetchZhNames,
  startQuoteStream,
  stopQuoteStream
} = useQuotes();

// 自选股分组提前声明，避免 immediate watcher 触发 TDZ
const watchlistGroup = ref<string>('all');

const holdingSymbolsSet = computed(() =>
  new Set(
    openPositions.value
      .filter(p => (p.qty !== 0 || (p.openOptions || []).length > 0) && !isCashEquivalentSymbol(p.sym))
      .map(p => p.sym.trim().toUpperCase())
      .filter(Boolean)
  )
);

watch(holdingSymbolsSet, (set) => {
  if (set.size === 0 && watchlistGroup.value === 'holding') {
    watchlistGroup.value = 'all';
  }
  if (set.size > 0 && isBackendAvailable()) {
    const syms = Array.from(set);
    refreshQuotes(syms);
    const missing = syms.filter(s => !sparklineHistoryMap.value[s]);
    if (missing.length > 0) {
      refreshWatchlistSparklines(missing);
    }
  }
}, { immediate: true });

const sparklineHistoryMap = shallowRef<Record<string, HistoryCandle[]>>({});

const watchlistFactorMap = computed(() => {
  if (!quantFactorsEnabled.value) return {};
  const out: Record<string, ReturnType<typeof calcFactorSnapshotAt>> = {};
  const opts = {
    rsiOverbought: rsiOverbought.value,
    rsiOversold: rsiOversold.value
  };
  const activeSym = activeSymbol.value;
  for (const [sym, candles] of Object.entries(sparklineHistoryMap.value)) {
    // 当前激活标的在日K视图下直接复用完整 K 线评分，保证侧栏与主面板评分完全一致并避免重复计算
    if (sym === activeSym && chartRange.value === 'day_k' && activeFactorSnapshot.value) {
      out[sym] = activeFactorSnapshot.value;
      continue;
    }
    if (candles && candles.length >= 15) {
      const snap = calcFactorSnapshotAt(candles, undefined, opts);
      if (snap) out[sym] = snap;
    }
  }
  return out;
});

// 仅在历史 K 线变更时计算 Sparkline 几何点位，完全脱离 quotesMap 实时跳动
const sparklineGeometryMap = computed(() => {
  const out: Record<string, { points: string; areaPoints: string; defaultUp: boolean }> = {};
  const w = 56;
  const h = 20;
  const padY = 2;

  const allSyms = new Set([...watchlist.value, ...holdingSymbolsSet.value]);
  for (const sym of allSyms) {
    const candles = sparklineHistoryMap.value[sym];
    if (!candles || candles.length < 2) continue;
    let min = Infinity;
    let max = -Infinity;
    let count = 0;
    let firstClose = 0;
    let lastClose = 0;
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i].close;
      if (!Number.isFinite(c)) continue;
      if (count === 0) firstClose = c;
      lastClose = c;
      if (c < min) min = c;
      if (c > max) max = c;
      count++;
    }
    if (count < 2) continue;
    const span = max - min || 1;

    const coords: string[] = [];
    let validIdx = 0;
    for (let i = 0; i < candles.length; i++) {
      const val = candles[i].close;
      if (!Number.isFinite(val)) continue;
      const x = ((validIdx / (count - 1)) * w).toFixed(1);
      const y = (h - padY - ((val - min) / span) * (h - padY * 2)).toFixed(1);
      coords.push(`${x},${y}`);
      validIdx++;
    }

    const pts = coords.join(' ');
    out[sym] = {
      points: pts,
      areaPoints: `0,${h} ${pts} ${w},${h}`,
      defaultUp: lastClose >= firstClose
    };
  }
  return out;
});

function isSparklineUp(sym: string): boolean {
  const pct = quotesMap.value[sym]?.changePercent;
  if (pct != null) return pct >= 0;
  return sparklineGeometryMap.value[sym]?.defaultUp ?? true;
}

async function refreshWatchlistSparklines(list: string[]) {
  if (!isBackendAvailable() || list.length === 0) return;
  try {
    const res = await fetchMultiHistory(list, '1m');
    sparklineHistoryMap.value = { ...sparklineHistoryMap.value, ...res };
  } catch {}
}

async function refreshWatchlistQuotes() {
  const syms = Array.from(new Set([...watchlist.value, ...holdingSymbolsSet.value]));
  await refreshQuotes(syms);
  refreshWatchlistSparklines(syms);
  if (isBackendAvailable()) {
    await startQuoteStream(syms).catch(() => {});
  }
}

watch(
  watchlist,
  (list) => {
    if (!isBackendAvailable()) return;
    startQuoteStream(list).catch(() => {});
    const missing = list.filter(s => !sparklineHistoryMap.value[s]);
    if (missing.length > 0) {
      refreshWatchlistSparklines(missing);
    }
  }
);

watch(
  [watchlist, holdingSymbolsSet, activeSymbol, apiReady],
  () => {
    if (!apiReady.value && !isBackendAvailable()) return;
    const candidates = new Set<string>([...watchlist.value, ...holdingSymbolsSet.value, activeSymbol.value]);
    const needZh = Array.from(candidates).filter((s) => {
      const k = s.trim().toUpperCase();
      return k && !zhNameMap.value[k];
    });
    if (needZh.length > 0) {
      void fetchZhNames(needZh);
    }
  },
  { immediate: true }
);

// 搜索
const searchBoxRef = ref<HTMLElement | null>(null);
const searchQuery = ref('');
const searchResults = ref<SearchResultItem[]>([]);
let searchTimer: ReturnType<typeof setTimeout> | null = null;
let searchSeq = 0;

function handleClickOutsideSearch(e: MouseEvent) {
  const target = e.target as Node;
  if (searchBoxRef.value && !searchBoxRef.value.contains(target)) {
    searchResults.value = [];
  }
  if (detailCatBoxRef.value && !detailCatBoxRef.value.contains(target)) {
    isDetailCatOpen.value = false;
  }
  if (catManagerBoxRef.value && !catManagerBoxRef.value.contains(target)) {
    isCatManagerOpen.value = false;
  }
  if (rowContextMenuRef.value && !rowContextMenuRef.value.contains(target)) {
    rowContextMenu.value = null;
  }
}

function onSearchInput() {
  if (searchTimer) clearTimeout(searchTimer);
  const q = searchQuery.value.trim();
  const seq = ++searchSeq;
  if (!q) {
    searchResults.value = [];
    return;
  }
  searchTimer = setTimeout(async () => {
    try {
      const res = await searchSymbols(q);
      if (seq === searchSeq && searchQuery.value.trim()) {
        searchResults.value = res;
      }
    } catch {
      if (seq === searchSeq) {
        searchResults.value = [];
      }
    }
  }, 300);
}

const mobileView = ref<'list' | 'detail'>('list');

useBackHandler(
  () => mobileView.value === 'detail' && typeof window !== 'undefined' && window.innerWidth < 1024,
  () => {
    mobileView.value = 'list';
  }
);

function selectWatchlistSymbol(sym: string) {
  activeSymbol.value = sym;
  mobileView.value = 'detail';
}

// 自选股列表：长按 / 右键操作（置顶、取消置顶、分类、移出自选）
let touchStartX = 0;
let touchStartY = 0;
let suppressClickUntil = 0;
let skipNextMobileDetailJump = false;

function isHoldingSymbol(sym: string): boolean {
  return holdingSymbolsSet.value.has(sym.trim().toUpperCase());
}

function confirmDeleteWatchlistSymbol(sym: string) {
  const target = sym.trim().toUpperCase();
  clearLongPressTimer();
  suppressClickUntil = 0;
  const remaining = watchlist.value.filter(s => s.trim().toUpperCase() !== target);
  if (target === activeSymbol.value.trim().toUpperCase() && remaining.length > 0 && remaining[0].trim().toUpperCase() !== target) {
    skipNextMobileDetailJump = true;
  }
  removeFromWatchlist(sym);
}

let longPressTimer: ReturnType<typeof setTimeout> | null = null;
function clearLongPressTimer() {
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }
}

function onRowMouseDown(sym: string, e: MouseEvent) {
  if (e.button !== 0) return;
  touchStartX = e.clientX;
  touchStartY = e.clientY;
  clearLongPressTimer();
  longPressTimer = setTimeout(() => {
    longPressTimer = null;
    suppressClickUntil = Date.now() + 450;
    openRowContextMenuAt(sym, e.clientX, e.clientY);
  }, 450);
}

function onRowMouseMove(e: MouseEvent) {
  if (!longPressTimer) return;
  if (Math.abs(e.clientX - touchStartX) > 10 || Math.abs(e.clientY - touchStartY) > 10) {
    clearLongPressTimer();
  }
}

function onRowTouchStart(sym: string, e: TouchEvent) {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  touchStartX = t.clientX;
  touchStartY = t.clientY;
  onWatchRowTouchStart(sym, e);
  clearLongPressTimer();
  longPressTimer = setTimeout(() => {
    longPressTimer = null;
    suppressClickUntil = Date.now() + 450;
    openRowContextMenuAt(sym, t.clientX, t.clientY);
  }, 450);
}

function onRowTouchMove(e: TouchEvent) {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  if (watchSwipeStart.sym) {
    onWatchRowTouchMove(watchSwipeStart.sym, e);
  }
  if (!longPressTimer) return;
  if (Math.abs(t.clientX - touchStartX) > 10 || Math.abs(t.clientY - touchStartY) > 10) {
    clearLongPressTimer();
  }
}

function onRowTouchEnd() {
  clearLongPressTimer();
  onWatchRowTouchEnd();
}

function onRowTouchCancel() {
  clearLongPressTimer();
}

function onWatchlistRowClick(sym: string) {
  if (Date.now() < suppressClickUntil) {
    suppressClickUntil = 0;
    return;
  }
  selectWatchlistSymbol(sym);
}

// 左右滑动列表区域切换分组（自选 / 持仓 / 自定义分类）
const watchlistGroupOrder = computed(() => {
  const ids: string[] = ['all'];
  if (holdingSymbolsSet.value.size > 0) ids.push('holding');
  for (const cat of watchlistCategories.value) {
    ids.push(cat.id);
  }
  return ids;
});

let groupSwipeStartX = 0;
let groupSwipeStartY = 0;
let groupSwipeLastX = 0;
let groupSwipeState: 'idle' | 'horizontal' | 'vertical' = 'idle';

function onListGroupTouchStart(e: TouchEvent) {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  groupSwipeStartX = t.clientX;
  groupSwipeStartY = t.clientY;
  groupSwipeLastX = t.clientX;
  groupSwipeState = 'idle';
}

function onListGroupTouchMove(e: TouchEvent) {
  if (e.touches.length !== 1 || groupSwipeState === 'vertical') return;
  const t = e.touches[0];
  groupSwipeLastX = t.clientX;
  if (groupSwipeState === 'idle') {
    const dx = t.clientX - groupSwipeStartX;
    const dy = t.clientY - groupSwipeStartY;
    if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      groupSwipeState = 'horizontal';
      clearLongPressTimer();
    } else if (Math.abs(dy) > 12) {
      groupSwipeState = 'vertical';
    }
  }
}

function onListGroupTouchEnd() {
  if (groupSwipeState === 'horizontal') {
    const dx = groupSwipeLastX - groupSwipeStartX;
    if (Math.abs(dx) >= 45) {
      suppressClickUntil = Date.now() + 250;
      const order = watchlistGroupOrder.value;
      const idx = order.indexOf(watchlistGroup.value);
      if (idx !== -1) {
        if (dx < 0 && idx + 1 < order.length) {
          watchlistGroup.value = order[idx + 1];
        } else if (dx > 0 && idx - 1 >= 0) {
          watchlistGroup.value = order[idx - 1];
        }
      }
    }
  }
  groupSwipeState = 'idle';
}

function onListGroupTouchCancel() {
  groupSwipeState = 'idle';
}

function selectSearchResult(sym: string) {
  openMarketSymbol(sym);
  searchQuery.value = '';
  searchResults.value = [];
  mobileView.value = 'detail';
}

function addDirectSymbol() {
  if (searchResults.value.length > 0) {
    selectSearchResult(searchResults.value[0].symbol);
    return;
  }
  if (searchQuery.value.trim()) {
    openMarketSymbol(searchQuery.value.trim());
    searchQuery.value = '';
    searchResults.value = [];
    mobileView.value = 'detail';
  }
}

const isMarketActive = computed(() => activeTab.value === 'market');
const visibleQuotesMap = shallowRef(quotesMap.value);
watch([quotesMap, isMarketActive], ([q, active]) => {
  if (active) visibleQuotesMap.value = q;
}, { immediate: true });

const activeQuote = computed(() => visibleQuotesMap.value[activeSymbol.value] || null);
const isIntradayRange = computed(() =>
  Boolean(ALL_CHART_RANGES.find(r => r.value === chartRange.value)?.intraday)
);
const marketStateInfo = computed(() => {
  const raw = (activeQuote.value?.marketState || '').toUpperCase();
  if (!raw) return null;
  if (raw.includes('PRE')) return { label: '盘前', cls: 'bg-amber-500/12 text-amber-600 dark:text-amber-400' };
  if (raw.includes('POST')) return { label: '盘后', cls: 'bg-purple-500/12 text-purple-600 dark:text-purple-400' };
  if (raw.includes('REGULAR')) return { label: '盘中', cls: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400' };
  if (raw.includes('CLOSED')) return { label: '休市', cls: 'bg-slate-200/70 dark:bg-slate-700 text-slate-500 dark:text-slate-300' };
  return null;
});

// 个股子标签（对齐富途牛牛 + 后端接口边界）
const subTabs = [
  { id: 'chart', label: '行情' },
  { id: 'options', label: '期权' },
  { id: 'analysis', label: '分析' },
  { id: 'financials', label: '财务' },
  { id: 'company', label: '公司' }
] as const;
const activeSubTab = ref<(typeof subTabs)[number]['id']>('chart');

// ========================
// 1. K线行情 & Actions
// ========================
const mainIndicatorOptions = [
  { value: 'none', label: 'NONE', title: '无主图叠加指标', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'ma', label: 'MA', title: 'Moving Average (移动平均线)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'ema', label: 'EMA', title: 'Exponential Moving Average (指数移动平均线)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'boll', label: 'BOLL', title: 'Bollinger Bands (布林带)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'supertrend', label: 'ST', title: 'SuperTrend (超级趋势)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'vwap', label: 'VWAP', title: 'Volume Weighted Average Price (成交量加权平均价)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'psar', label: 'SAR', title: 'Parabolic SAR (抛物线转向)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'donchian', label: 'DC', title: 'Donchian Channel (唐奇安通道)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'keltner', label: 'KC', title: 'Keltner Channel (肯特纳通道)', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'ichimoku', label: 'ICHI', title: 'Ichimoku Cloud (一目均衡表)', activeClass: 'text-blue-600 dark:text-blue-400' }
] as const;

const subIndicatorOptions = [
  { value: 'none', label: 'NONE', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'vol', label: 'VOL', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'macd', label: 'MACD', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'rsi', label: 'RSI', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'kdj', label: 'KDJ', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'atr', label: 'ATR', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'obv', label: 'OBV', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'cci', label: 'CCI', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'adx', label: 'ADX', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'mfi', label: 'MFI', activeClass: 'text-blue-600 dark:text-blue-400' },
  { value: 'wr', label: 'WR', activeClass: 'text-blue-600 dark:text-blue-400' }
] as const;

const chartRanges = computed(() =>
  ALL_CHART_RANGES.filter(r => enabledChartRanges.value.includes(r.value))
);
const chartRange = ref(
  enabledChartRanges.value.includes('day_k') ? 'day_k' : (enabledChartRanges.value[0] || 'day_k')
);
watch(chartRanges, (list) => {
  if (list.length > 0 && !list.some(r => r.value === chartRange.value)) {
    chartRange.value = list[0].value;
  }
});
const isWatchlistCollapsed = ref(false);
const isChartFullscreen = ref(false);
const isQuoteExpanded = ref(false);

const trendPalette = computed(() => getTrendColors());

const activePrevClose = computed(() => activeQuote.value?.previousClose ?? fundamentals.value?.previousClose ?? null);
const activePriceDiff = computed(() => {
  if (!activeQuote.value || activePrevClose.value == null) return null;
  return activeQuote.value.price - activePrevClose.value;
});

const visibleQuoteSummaryItems = computed(() => {
  const cur = activeQuote.value?.currency;
  const f = fundamentals.value;
  const c = dailySummaryCandle.value ?? latestCandle.value;
  const prev = activePrevClose.value;
  const { upHex, downHex } = trendPalette.value;

  const amplitude =
    c && prev && prev > 0 ? (((c.high - c.low) / prev) * 100).toFixed(2) + '%' : '-';
  const turnover =
    c?.volume != null && f?.sharesOutstanding && f.sharesOutstanding > 0
      ? ((c.volume / f.sharesOutstanding) * 100).toFixed(2) + '%'
      : '-';

  const base: { label: string; value: string; cls?: string; color?: string }[] = [
    { label: '今开', value: c ? formatMarketPrice(c.open, cur) : '-' },
    { label: '最高', value: c ? formatMarketPrice(c.high, cur) : '-', color: upHex },
    { label: '最低', value: c ? formatMarketPrice(c.low, cur) : '-', color: downHex },
    { label: '昨收', value: prev != null ? formatMarketPrice(prev, cur) : '-' },
    { label: '市值', value: f ? formatMoney(f.marketCap) : '-' },
    { label: 'PE(TTM)', value: f?.peTrailing != null ? f.peTrailing.toFixed(2) : '-' },
    { label: '成交量', value: c?.volume != null ? formatShares(c.volume) : '-' },
    { label: '振幅', value: amplitude }
  ];

  if (!isQuoteExpanded.value) return base;

  return [
    ...base,
    { label: '52周高', value: f?.fiftyTwoWeekHigh != null ? formatMarketPrice(f.fiftyTwoWeekHigh, cur) : '-' },
    { label: '52周低', value: f?.fiftyTwoWeekLow != null ? formatMarketPrice(f.fiftyTwoWeekLow, cur) : '-' },
    { label: '总股本', value: f?.sharesOutstanding != null ? formatShares(f.sharesOutstanding) : '-' },
    { label: '换手率', value: turnover },
    { label: 'EPS(TTM)', value: f?.epsTrailing != null ? formatMarketPrice(f.epsTrailing, cur) : '-' },
    {
      label: '股息率',
      value: f?.dividendYield != null ? (f.dividendYield * 100).toFixed(2) + '%' : '-',
      cls: f?.dividendYield != null ? 'text-emerald-600 dark:text-emerald-400' : undefined
    },
    { label: 'Beta', value: f?.beta != null ? f.beta.toFixed(2) : '-' },
    { label: '3月均量', value: f?.averageVolume3m != null ? formatShares(f.averageVolume3m) : '-' }
  ];
});

useBackHandler(isChartFullscreen, () => {
  if (isChartFullscreen.value) {
    toggleChartFullscreen();
  }
});
const chartLoading = ref(false);
const chartError = ref<string | null>(null);
const marketChartEl = ref<HTMLElement | null>(null);
const actionsList = shallowRef<CorporateActionItem[]>([]);
const historyMeta = shallowRef<HistoryMeta | null>(null);
const latestCandle = shallowRef<HistoryCandle | null>(null);
const hoveredCandle = shallowRef<HistoryCandle | null>(null);
const activeHudCandle = computed(() => hoveredCandle.value ?? latestCandle.value);
const dailySummaryCandle = shallowRef<HistoryCandle | null>(null);
let dailySummarySymbol = '';
const lastCandles = shallowRef<HistoryCandle[]>([]);
const spyBenchCandles = shallowRef<HistoryCandle[]>([]);
const factorRadarEl = ref<HTMLElement | null>(null);
const { setOption: setFactorRadarOption } = useECharts(factorRadarEl);

const activeFactorSnapshot = computed(() =>
  quantFactorsEnabled.value
    ? calcFactorSnapshotAt(lastCandles.value, undefined, {
        rsiOverbought: rsiOverbought.value,
        rsiOversold: rsiOversold.value
      })
    : null
);
const activeRelStrength = computed(() =>
  quantFactorsEnabled.value
    ? calcRelativeStrength(lastCandles.value, spyBenchCandles.value)
    : { alpha20: null, betaBench20: null, corrBench20: null }
);

watch(
  [() => isBackendAvailable(), activeSymbol, quantFactorsEnabled],
  async ([ready, , enabled]) => {
    if (!ready || !enabled || spyBenchCandles.value.length > 0) return;
    try {
      const res = await fetchMultiHistory(['^GSPC'], '3m');
      if (res['^GSPC']?.length) {
        spyBenchCandles.value = res['^GSPC'];
      }
    } catch {
      // ignore benchmark fetch error
    }
  },
  { immediate: true }
);

watch(
  [activeFactorSnapshot, theme, isIntradayRange],
  async ([snap, , intraday]) => {
    if (!snap || intraday) return;
    await nextTick();
    const isDark = theme.value === 'dark';
    const r = snap.radarScores;
    setFactorRadarOption(
      {
        radar: {
          radius: '64%',
          indicator: [
            { name: '趋势', max: 100 },
            { name: '动量', max: 100 },
            { name: '位置', max: 100 },
            { name: '稳健', max: 100 },
            { name: '量能', max: 100 },
            { name: '形态', max: 100 }
          ],
          axisName: { color: isDark ? '#8E8E93' : '#6C6C70', fontSize: 10 },
          splitArea: { show: false },
          splitLine: { lineStyle: { color: isDark ? '#38383A' : '#E5E5EA' } },
          axisLine: { lineStyle: { color: isDark ? '#38383A' : '#E5E5EA' } }
        },
        series: [
          {
            type: 'radar',
            symbolSize: 4,
            lineStyle: { width: 1.5, color: '#5856D6' },
            itemStyle: { color: '#5856D6' },
            areaStyle: { color: 'rgba(88, 86, 214, 0.22)' },
            data: [{ value: [r.trend, r.momentum, r.position, r.volatility, r.volume, r.pattern] }]
          }
        ]
      },
      true
    );
  },
  { immediate: true }
);
const { setOption: setMarketOption, getChartInstance: getMarketChartInstance } = useECharts(
  marketChartEl,
  undefined,
  undefined,
  (idx) => {
    hoveredCandle.value =
      idx != null && idx >= 0 && idx < lastCandles.value.length ? lastCandles.value[idx] : null;
  }
);

const showPrePost = ref(true);
const showTradeMarks = ref(true);
const isChartPannedBack = ref(false);
const isTouchCrosshairActive = ref(false);
const swipedWatchlistSym = ref<string | null>(null);

let lastDefaultZoomStart = 0;
function bindDataZoomMonitor() {
  const inst = getMarketChartInstance();
  if (!inst) return;
  inst.off('dataZoom');
  inst.on('dataZoom', (ev: any) => {
    const batch = Array.isArray(ev?.batch) ? ev.batch[0] : ev;
    if (batch && typeof batch.end === 'number') {
      isChartPannedBack.value = batch.end < 98.5;
    }
  });
}

function resetChartZoom() {
  const inst = getMarketChartInstance();
  if (inst) {
    inst.dispatchAction({
      type: 'dataZoom',
      start: lastDefaultZoomStart,
      end: 100
    });
  }
  isChartPannedBack.value = false;
}

let chartTouchTimer: ReturnType<typeof setTimeout> | null = null;
let chartTouchStartPos = { x: 0, y: 0 };
function dispatchChartCrosshairAtTouch(touch: Touch) {
  const inst = getMarketChartInstance();
  const el = marketChartEl.value;
  if (!inst || !el) return;
  const rect = el.getBoundingClientRect();
  const x = Math.max(0, Math.min(rect.width, touch.clientX - rect.left));
  const y = Math.max(0, Math.min(rect.height, touch.clientY - rect.top));
  inst.dispatchAction({ type: 'showTip', x, y });
}

function onChartTouchStart(e: TouchEvent) {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  chartTouchStartPos = { x: t.clientX, y: t.clientY };
  if (chartTouchTimer) clearTimeout(chartTouchTimer);
  chartTouchTimer = setTimeout(() => {
    isTouchCrosshairActive.value = true;
    dispatchChartCrosshairAtTouch(t);
  }, 260);
}

function onChartTouchMove(e: TouchEvent) {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  if (!isTouchCrosshairActive.value) {
    const dx = Math.abs(t.clientX - chartTouchStartPos.x);
    const dy = Math.abs(t.clientY - chartTouchStartPos.y);
    if (dx > 10 || dy > 10) {
      if (chartTouchTimer) {
        clearTimeout(chartTouchTimer);
        chartTouchTimer = null;
      }
    }
    return;
  }
  if (e.cancelable) e.preventDefault();
  dispatchChartCrosshairAtTouch(t);
}

function onChartTouchEnd() {
  if (chartTouchTimer) {
    clearTimeout(chartTouchTimer);
    chartTouchTimer = null;
  }
  if (isTouchCrosshairActive.value) {
    isTouchCrosshairActive.value = false;
    hoveredCandle.value = null;
    getMarketChartInstance()?.dispatchAction({ type: 'hideTip' });
  }
}

let watchSwipeStart = { sym: '', x: 0, y: 0 };
function onWatchRowTouchStart(sym: string, e: TouchEvent) {
  if (e.touches.length !== 1) return;
  watchSwipeStart = { sym, x: e.touches[0].clientX, y: e.touches[0].clientY };
}

function onWatchRowTouchMove(sym: string, e: TouchEvent) {
  if (e.touches.length !== 1 || watchSwipeStart.sym !== sym) return;
  const dx = e.touches[0].clientX - watchSwipeStart.x;
  const dy = Math.abs(e.touches[0].clientY - watchSwipeStart.y);
  if (dy > 20) return;
  if (dx < -48) {
    swipedWatchlistSym.value = sym;
  } else if (dx > 28 && swipedWatchlistSym.value === sym) {
    swipedWatchlistSym.value = null;
  }
}

function onWatchRowTouchEnd() {
  watchSwipeStart.sym = '';
}

function togglePinFromSwipe(sym: string) {
  const cat = activeCategoryId.value;
  if (cat) {
    toggleCategoryPinSymbol(cat, sym);
  } else {
    togglePinWatchlistSymbol(sym);
  }
  swipedWatchlistSym.value = null;
}

function removeFromSwipe(sym: string) {
  swipedWatchlistSym.value = null;
  confirmDeleteWatchlistSymbol(sym);
}

function switchAdjacentSymbol(delta: -1 | 1) {
  const list = displayedWatchlist.value;
  if (!list.length) return;
  const curIdx = list.indexOf(activeSymbol.value);
  const nextIdx = curIdx === -1 ? 0 : (curIdx + delta + list.length) % list.length;
  selectWatchlistSymbol(list[nextIdx]);
}

const activeSymbolStockTrades = computed(() => {
  const sym = activeSymbol.value.trim().toUpperCase();
  if (!sym || !rawAllTrades.value.length) return [];
  return rawAllTrades.value.filter((t) => {
    const code = String(t['代码'] || '').trim().toUpperCase();
    const type = String(t['交易类型'] || '');
    return code === sym && !type.includes('期权');
  });
});
const activeSymbolTradeCount = computed(() => activeSymbolStockTrades.value.length);

let cachedFactorKey = '';
let cachedFactorSeries: ReturnType<typeof calcChartFactorSeries> | null = null;
function getMemoizedChartFactorSeries(candles: HistoryCandle[]) {
  const last = candles[candles.length - 1];
  const mainKey = mainIndicator.value;
  const subKey = subIndicator.value;
  const key = last
    ? `${mainKey}|${subKey}|${candles.length}|${candles[0]?.date}|${last.date}|${last.close}|${last.high}|${last.low}|${last.volume ?? ''}`
    : '0';
  if (cachedFactorSeries && cachedFactorKey === key) {
    return cachedFactorSeries;
  }
  cachedFactorKey = key;
  cachedFactorSeries = calcChartFactorSeries(candles, new Set([mainKey, subKey]));
  return cachedFactorSeries;
}

let liveChartRenderTimer: ReturnType<typeof setTimeout> | null = null;
let liveFactorRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let fullscreenResizeTimer: ReturnType<typeof setTimeout> | null = null;

// 实时报价流驱动当前最后一根 K 线 / 分时末端动态跳动（500ms 节流图表增量更新，3000ms 节流量化因子重算）
watch(
  () => activeQuote.value?.price,
  (newPrice) => {
    if (newPrice == null || !Number.isFinite(newPrice) || chartLoading.value) return;
    if (!lastCandles.value.length) return;
    const lastIdx = lastCandles.value.length - 1;
    const last = lastCandles.value[lastIdx];
    if (Math.abs(last.close - newPrice) < 1e-6) return;
    const updated: HistoryCandle = {
      ...last,
      close: newPrice,
      high: Math.max(last.high, newPrice),
      low: Math.min(last.low, newPrice)
    };
    lastCandles.value[lastIdx] = updated;
    latestCandle.value = updated;

    if (!liveChartRenderTimer) {
      liveChartRenderTimer = setTimeout(() => {
        liveChartRenderTimer = null;
        if (activeTab.value === 'market' && lastCandles.value.length) {
          renderMarketChart(lastCandles.value, true);
        }
      }, 1200);
    }

    if (quantFactorsEnabled.value && !liveFactorRefreshTimer) {
      liveFactorRefreshTimer = setTimeout(() => {
        liveFactorRefreshTimer = null;
        if (activeTab.value === 'market' && lastCandles.value.length) {
          triggerRef(lastCandles);
        }
      }, 3000);
    }
  }
);

// 自选股分组、分类管理与表头排序
const isCatManagerOpen = ref(false);
const catManagerBoxRef = ref<HTMLElement | null>(null);
const newSidebarCatName = ref('');
const editingCatId = ref<string | null>(null);
const editingCatName = ref('');

const detailCatBoxRef = ref<HTMLElement | null>(null);
const isDetailCatOpen = ref(false);
const newDetailCatName = ref('');

const isActiveInWatchlist = computed(() => isInWatchlist(activeSymbol.value));
const activeSymbolCategoryCount = computed(() => {
  const target = activeSymbol.value.trim().toUpperCase();
  if (!target) return 0;
  return watchlistCategories.value.filter(cat =>
    cat.symbols.some(s => s.trim().toUpperCase() === target)
  ).length;
});

function isSymbolInCategory(cat: { symbols: string[] }, sym: string): boolean {
  const target = sym.trim().toUpperCase();
  return cat.symbols.some(s => s.trim().toUpperCase() === target);
}

function getCategoryCount(cat: { symbols: string[] }): number {
  const watchSet = new Set(watchlist.value.map(s => s.trim().toUpperCase()));
  return cat.symbols.filter(s => watchSet.has(s.trim().toUpperCase())).length;
}

const rowContextMenuRef = ref<HTMLElement | null>(null);
const rowContextMenu = ref<{ sym: string; x: number; y: number; showCategories: boolean } | null>(null);

function openRowContextMenuAt(sym: string, clientX: number, clientY: number) {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 800;
  rowContextMenu.value = {
    sym,
    x: Math.max(10, Math.min(clientX - 138, w - 286)),
    y: Math.max(10, Math.min(clientY + 10, h - 220)),
    showCategories: false
  };
}

function openRowContextMenu(sym: string, e: MouseEvent) {
  openRowContextMenuAt(sym, e.clientX, e.clientY);
}

function handleContextPinToTop(sym: string) {
  pinToTopWatchlist(sym);
  if (watchlistSortKey.value !== 'none') {
    watchlistSortKey.value = 'none';
  }
  rowContextMenu.value = null;
}

function handleContextUnpin(sym: string) {
  unpinWatchlistSymbol(sym);
  if (watchlistSortKey.value !== 'none') {
    watchlistSortKey.value = 'none';
  }
  rowContextMenu.value = null;
}

function handleContextMove(sym: string, position: 'front' | 'back') {
  moveWatchlistSymbol(sym, position);
  if (watchlistSortKey.value !== 'none') {
    watchlistSortKey.value = 'none';
  }
  rowContextMenu.value = null;
}

function handleContextDelete(sym: string) {
  rowContextMenu.value = null;
  confirmDeleteWatchlistSymbol(sym);
}

function handleDetailWatchlistClick() {
  const sym = activeSymbol.value;
  if (!sym) return;
  if (!isActiveInWatchlist.value) {
    addToWatchlist(sym, false);
    if (watchlistCategories.value.length > 0) {
      isDetailCatOpen.value = true;
    }
  } else {
    isDetailCatOpen.value = !isDetailCatOpen.value;
  }
}

function removeActiveFromWatchlist() {
  const sym = activeSymbol.value;
  if (!sym) return;
  confirmDeleteWatchlistSymbol(sym);
  isDetailCatOpen.value = false;
}

function handleCreateSidebarCategory() {
  const created = createWatchlistCategory(newSidebarCatName.value);
  if (created) {
    newSidebarCatName.value = '';
  }
}

function startRenameCategory(cat: { id: string; name: string }) {
  editingCatId.value = cat.id;
  editingCatName.value = cat.name;
}

function commitRenameCategory(id: string) {
  renameWatchlistCategory(id, editingCatName.value);
  editingCatId.value = null;
  editingCatName.value = '';
}

function handleDeleteCategory(id: string) {
  deleteWatchlistCategory(id);
  if (watchlistGroup.value === id) {
    watchlistGroup.value = 'all';
  }
}

function handleCreateAndAssignDetailCategory() {
  const created = createWatchlistCategory(newDetailCatName.value);
  if (created) {
    if (!isSymbolInCategory(created, activeSymbol.value)) {
      toggleSymbolInCategory(created.id, activeSymbol.value);
    }
    newDetailCatName.value = '';
  }
}

watch(watchlistCategories, (cats) => {
  if (
    watchlistGroup.value !== 'all' &&
    watchlistGroup.value !== 'holding' &&
    !cats.some(c => c.id === watchlistGroup.value)
  ) {
    watchlistGroup.value = 'all';
  }
});

const watchlistSortKey = ref<'none' | 'symbol' | 'price' | 'change'>('none');
const watchlistSortDir = ref<'asc' | 'desc'>('desc');

function toggleWatchlistSort(key: 'symbol' | 'price' | 'change') {
  if (watchlistSortKey.value !== key) {
    watchlistSortKey.value = key;
    watchlistSortDir.value = key === 'symbol' ? 'asc' : 'desc';
  } else if (watchlistSortDir.value === 'desc') {
    watchlistSortDir.value = 'asc';
  } else {
    watchlistSortKey.value = 'none';
  }
  if (watchlistSortKey.value === 'price' || watchlistSortKey.value === 'change') {
    sortQuotesSnapshot.value = quotesMap.value;
  }
}

const sortQuotesSnapshot = shallowRef(quotesMap.value);
let sortQuotesTimer: ReturnType<typeof setTimeout> | null = null;
watch([quotesMap, isMarketActive], ([val, active]) => {
  if (!active) return;
  if (watchlistSortKey.value !== 'price' && watchlistSortKey.value !== 'change') {
    return;
  }
  if (sortQuotesTimer) return;
  sortQuotesTimer = setTimeout(() => {
    sortQuotesTimer = null;
    if (isMarketActive.value) {
      sortQuotesSnapshot.value = quotesMap.value;
    }
  }, 1500);
});

const displayedWatchlist = computed(() => {
  let list: string[];
  if (watchlistGroup.value === 'holding') {
    list = Array.from(holdingSymbolsSet.value);
  } else if (watchlistGroup.value === 'all') {
    list = [...watchlist.value];
  } else {
    const cat = watchlistCategories.value.find(c => c.id === watchlistGroup.value);
    if (cat) {
      const catSet = new Set(cat.symbols.map(s => s.trim().toUpperCase()));
      list = watchlist.value.filter(s => catSet.has(s.trim().toUpperCase()));
    } else {
      list = [...watchlist.value];
    }
  }

  if (watchlistSortKey.value === 'none') return list;
  const factor = watchlistSortDir.value === 'asc' ? 1 : -1;
  const snap = sortQuotesSnapshot.value;
  return list.sort((a, b) => {
    if (watchlistSortKey.value === 'symbol') {
      return a.localeCompare(b) * factor;
    }
    const va = watchlistSortKey.value === 'price' ? snap[a]?.price : snap[a]?.changePercent;
    const vb = watchlistSortKey.value === 'price' ? snap[b]?.price : snap[b]?.changePercent;
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    return (va - vb) * factor;
  });
});

async function toggleChartFullscreen() {
  isChartFullscreen.value = !isChartFullscreen.value;
  await nextTick();
  window.dispatchEvent(new Event('resize'));
  // 确保 ECharts 在 Teleport 迁移 DOM 后按新容器尺寸重算
  if (fullscreenResizeTimer) clearTimeout(fullscreenResizeTimer);
  fullscreenResizeTimer = setTimeout(() => {
    fullscreenResizeTimer = null;
    window.dispatchEvent(new Event('resize'));
  }, 60);
}

watch([mainIndicator, subIndicator, chartType, candleStyle], () => {
  if (lastCandles.value.length > 0) {
    renderMarketChart(lastCandles.value);
  }
});

watch(theme, () => {
  if (lastCandles.value.length > 0) {
    renderMarketChart(lastCandles.value);
  }
});

watch([chartScaleMode, upColor, downColor], () => {
  if (lastCandles.value.length > 0) {
    renderMarketChart(lastCandles.value);
  }
});

function calcMA(dayCount: number, candles: HistoryCandle[]) {
  const result: (number | '-')[] = new Array(candles.length);
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= dayCount) sum -= candles[i - dayCount].close;
    result[i] = i < dayCount - 1 ? '-' : Number((sum / dayCount).toFixed(2));
  }
  return result;
}

function calcEMA(dayCount: number, values: number[], decimals = 2): number[] {
  if (!values.length) return [];
  const k = 2 / (dayCount + 1);
  const res: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    res.push(values[i] * k + res[i - 1] * (1 - k));
  }
  return decimals < 0 ? res : res.map(v => Number(v.toFixed(decimals)));
}

function calcBOLL(candles: HistoryCandle[], period = 20, mult = 2) {
  const n = candles.length;
  const mid: (number | '-')[] = new Array(n);
  const upper: (number | '-')[] = new Array(n);
  const lower: (number | '-')[] = new Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i < period - 1) {
      mid[i] = '-';
      upper[i] = '-';
      lower[i] = '-';
    } else {
      const mean = sum / period;
      let varSum = 0;
      for (let j = i - period + 1; j <= i; j++) {
        const diff = candles[j].close - mean;
        varSum += diff * diff;
      }
      const std = Math.sqrt(varSum / period);
      mid[i] = Number(mean.toFixed(2));
      upper[i] = Number((mean + mult * std).toFixed(2));
      lower[i] = Number((mean - mult * std).toFixed(2));
    }
  }
  return { mid, upper, lower };
}

function calcMACD(closes: number[]) {
  const ema12 = calcEMA(12, closes, -1);
  const ema26 = calcEMA(26, closes, -1);
  const difRaw = closes.map((_, i) => ema12[i] - ema26[i]);
  const deaRaw = calcEMA(9, difRaw, -1);
  const dif = difRaw.map(v => Number(v.toFixed(3)));
  const dea = deaRaw.map(v => Number(v.toFixed(3)));
  const macd = difRaw.map((d, i) => Number(((d - deaRaw[i]) * 2).toFixed(3)));
  return { dif, dea, macd };
}

function calcRSI(closes: number[], period = 14): (number | '-')[] {
  const res: (number | '-')[] = [];
  if (closes.length <= period) return closes.map(() => '-');
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum -= diff;
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  for (let i = 0; i < closes.length; i++) {
    if (i < period) {
      res.push('-');
      continue;
    }
    if (i > period) {
      const diff = closes[i] - closes[i - 1];
      avgGain = (avgGain * (period - 1) + Math.max(0, diff)) / period;
      avgLoss = (avgLoss * (period - 1) + Math.max(0, -diff)) / period;
    }
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
    res.push(Number(rsi.toFixed(2)));
  }
  return res;
}

function calcKDJ(candles: HistoryCandle[], period = 9) {
  const kArr: number[] = [];
  const dArr: number[] = [];
  const jArr: number[] = [];
  let k = 50;
  let d = 50;
  for (let i = 0; i < candles.length; i++) {
    const start = Math.max(0, i - period + 1);
    let low = Infinity;
    let high = -Infinity;
    for (let j = start; j <= i; j++) {
      if (candles[j].low < low) low = candles[j].low;
      if (candles[j].high > high) high = candles[j].high;
    }
    const rsv = high === low ? 50 : ((candles[i].close - low) / (high - low)) * 100;
    k = (2 / 3) * k + (1 / 3) * rsv;
    d = (2 / 3) * d + (1 / 3) * k;
    const jVal = 3 * k - 2 * d;
    kArr.push(Number(k.toFixed(2)));
    dArr.push(Number(d.toFixed(2)));
    jArr.push(Number(jVal.toFixed(2)));
  }
  return { k: kArr, d: dArr, j: jArr };
}

let chartLoadSeq = 0;

async function loadChartAndActions() {
  if (!isBackendAvailable()) return;
  const seq = ++chartLoadSeq;
  const sym = activeSymbol.value;
  chartLoading.value = true;
  chartError.value = null;
  hoveredCandle.value = null;
  isChartPannedBack.value = false;
  try {
    const [fetchedCandles, acts, meta] = await Promise.all([
      fetchMarketChart(
        sym,
        chartRange.value,
        chartRange.value === '5d' ? false : showPrePost.value,
        chartAdjustMode.value
      ),
      fetchStockActions(sym).catch(() => []),
      fetchHistoryMetadata(sym).catch(() => null)
    ]);
    if (seq !== chartLoadSeq || sym !== activeSymbol.value) return;
    const candles = [...fetchedCandles];
    actionsList.value = acts;
    historyMeta.value = meta;
    lastCandles.value = candles;
    latestCandle.value = candles.length ? candles[candles.length - 1] : null;
    if (chartRange.value === 'day_k') {
      dailySummarySymbol = sym;
      dailySummaryCandle.value = candles.length ? candles[candles.length - 1] : null;
    } else if (dailySummarySymbol !== sym) {
      dailySummarySymbol = sym;
      dailySummaryCandle.value = null;
      fetchMarketChart(sym, 'day_k', true, chartAdjustMode.value)
        .then((dayBars) => {
          if (sym === activeSymbol.value && dayBars.length) {
            dailySummaryCandle.value = dayBars[dayBars.length - 1];
          }
        })
        .catch(() => {});
    }
    chartLoading.value = false;
    await nextTick();
    if (seq !== chartLoadSeq) return;
    renderMarketChart(candles);
  } catch (err) {
    if (seq !== chartLoadSeq) return;
    chartError.value = err instanceof Error ? err.message : String(err);
    chartLoading.value = false;
  }
}

let cachedEventMarksKey = '';
let cachedEventMarks: any[] = [];
function getEventMarks(
  safeCandles: HistoryCandle[],
  actions: typeof actionsList.value,
  isLog: boolean,
  toPlotY: (p: number) => number
) {
  if (!actions.length || !safeCandles.length) return [];
  const firstDate = safeCandles[0].date;
  const lastCandle = safeCandles[safeCandles.length - 1];
  const key = `${actions.length}|${actions[0]?.date ?? ''}|${safeCandles.length}|${firstDate}|${lastCandle.date}|${lastCandle.low}|${isLog ? 1 : 0}`;
  if (key === cachedEventMarksKey) return cachedEventMarks;

  const candleDateMap = new Map(safeCandles.map(c => [c.date.slice(0, 10), c]));
  const marks = actions
    .map(act => {
      const c = candleDateMap.get(act.date.slice(0, 10));
      if (!c) return null;
      const isSplit = act.kind === '拆股';
      return {
        name: `${act.kind}: ${act.detail}`,
        coord: [c.date, toPlotY(c.low)],
        value: isSplit ? '拆' : '息',
        itemStyle: { color: isSplit ? '#9333ea' : '#10b981' }
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  cachedEventMarksKey = key;
  cachedEventMarks = marks;
  return marks;
}

function getTradeMarks(
  safeCandles: HistoryCandle[],
  toPlotY: (p: number) => number
) {
  if (!showTradeMarks.value || !activeSymbolStockTrades.value.length || !safeCandles.length) {
    return [];
  }
  const candleDateMap = new Map(safeCandles.map((c) => [c.date.slice(0, 10), c]));
  const grouped = new Map<string, { buyQty: number; sellQty: number; buyAmt: number; sellAmt: number; candle: HistoryCandle }>();

  for (const t of activeSymbolStockTrades.value) {
    const day = String(t['日期'] || '').slice(0, 10);
    if (!day) continue;
    let candle = candleDateMap.get(day);
    if (!candle && (chartRange.value === 'week_k' || chartRange.value === 'month_k')) {
      candle = safeCandles.find((c) => c.date.slice(0, 7) === day.slice(0, 7));
    }
    if (!candle) continue;
    const qty = Number(t['数量'] || 0);
    const price = Number(t['价格'] || 0);
    if (!qty) continue;
    const rec = grouped.get(candle.date) ?? { buyQty: 0, sellQty: 0, buyAmt: 0, sellAmt: 0, candle };
    if (qty > 0) {
      rec.buyQty += qty;
      rec.buyAmt += qty * price;
    } else {
      rec.sellQty += Math.abs(qty);
      rec.sellAmt += Math.abs(qty) * price;
    }
    grouped.set(candle.date, rec);
  }

  const out: any[] = [];
  for (const rec of grouped.values()) {
    if (rec.buyQty > 0) {
      const avg = rec.buyAmt / rec.buyQty;
      out.push({
        name: `买入 ${rec.buyQty} 股 @ $${avg.toFixed(2)}`,
        coord: [rec.candle.date, toPlotY(rec.candle.low)],
        value: 'B',
        symbolOffset: [0, 14],
        itemStyle: { color: '#007AFF' }
      });
    }
    if (rec.sellQty > 0) {
      const avg = rec.sellAmt / rec.sellQty;
      out.push({
        name: `卖出 ${rec.sellQty} 股 @ $${avg.toFixed(2)}`,
        coord: [rec.candle.date, toPlotY(rec.candle.high)],
        value: 'S',
        symbolOffset: [0, -14],
        itemStyle: { color: '#f59e0b' }
      });
    }
  }
  return out;
}

function renderMarketChart(candles: HistoryCandle[], isLiveTick = false) {
  if (!candles.length) return;
  const isDark = theme.value === 'dark';
  const isLog = chartScaleMode.value === 'log';
  const safeCandles = isLog
    ? candles.filter(c => c.open > 0 && c.high > 0 && c.low > 0 && c.close > 0)
    : candles;
  if (!safeCandles.length) return;

  const { upHex, downHex } = getTrendColors();
  const upVolColor = hexToRgba(upHex, 0.55);
  const downVolColor = hexToRgba(downHex, 0.55);
  const dates = safeCandles.map(c => c.date);
  const volumes = safeCandles.map(c => ({
    value: c.volume ?? 0,
    itemStyle: {
      color: c.close >= c.open ? upVolColor : downVolColor
    }
  }));

  const chartWidth = marketChartEl.value?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1024);
  const isCompact = chartWidth < 640;
  const gridLeft = isCompact ? 34 : 50;
  const gridRight = isCompact ? 4 : 16;
  const is5d = chartRange.value === '5d';
  const isIntraday = chartRange.value === '1d' || is5d;

  const toPlotY = (p: number) => (isLog ? Math.log(p) : p);
  const fromPlotY = (v: number) => (isLog ? Math.exp(v) : v);
  const formatAxisPrice = (val: number) => {
    if (!Number.isFinite(val)) return '';
    if (val < 0.1) return Number(val.toFixed(4)).toString();
    if (val < 1) return Number(val.toFixed(3)).toString();
    return Number(val.toFixed(2)).toString();
  };

  if (isIntraday) {
    const closes = safeCandles.map(c => c.close);
    // 均价线按交易日重置（优先成交量加权 VWAP，无成交量时回退日内均价），与富途分时/5日一致
    let dayKey = '';
    let pvSum = 0;
    let vSum = 0;
    let pSum = 0;
    let pCnt = 0;
    const dayStartSet = new Set<number>();
    const avgLine = safeCandles.map((c, idx) => {
      const curDay = c.date.slice(0, 5);
      if (idx > 0 && curDay !== dayKey) {
        dayStartSet.add(idx);
        pvSum = 0;
        vSum = 0;
        pSum = 0;
        pCnt = 0;
      }
      dayKey = curDay;
      const vol = c.volume ?? 0;
      const typical = (c.high + c.low + c.close) / 3;
      if (vol > 0) {
        pvSum += typical * vol;
        vSum += vol;
      }
      pSum += c.close;
      pCnt += 1;
      return Number((vSum > 0 ? pvSum / vSum : pSum / pCnt).toFixed(2));
    });

    // 预留开盘到收盘的完整当日分时 X 轴（仅单日分时启用；5日直接按5个交易日拼接）
    const intradayDates = [...dates];
    const parseMmDdHhMm = (label: string): Date | null => {
      const m = label.match(/^(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
      if (!m) return null;
      const now = new Date();
      return new Date(now.getFullYear(), Number(m[1]) - 1, Number(m[2]), Number(m[3]), Number(m[4]), 0, 0);
    };
    const formatMmDdHhMm = (dt: Date): string => {
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      const hh = String(dt.getHours()).padStart(2, '0');
      const mi = String(dt.getMinutes()).padStart(2, '0');
      return `${mm}-${dd} ${hh}:${mi}`;
    };

    let preEndIdx = -1;
    let postStartIdx = -1;

    if (!is5d && dates.length > 0) {
      const firstDt = parseMmDdHhMm(dates[0]);
      const lastDt = parseMmDdHhMm(dates[dates.length - 1]);
      if (firstDt && lastDt) {
        if (lastDt.getTime() < firstDt.getTime()) {
          lastDt.setFullYear(lastDt.getFullYear() + 1);
        }
        const tz = historyMeta.value?.timezone || '';
        const offsetSec = historyMeta.value?.utcOffsetSeconds ?? null;

        let targetEndMs: number;
        if (offsetSec != null) {
          // 利用交易所 UTC 偏移精确计算当地收盘时间
          const firstLocal = new Date(firstDt.getTime() + offsetSec * 1000);
          const localEnd = new Date(firstLocal.getTime());
          if (tz.includes('Shanghai') || tz.includes('Shenzhen')) {
            localEnd.setHours(15, 0, 0, 0); // A 股 15:00
          } else if (tz.includes('Hong_Kong')) {
            localEnd.setHours(16, 0, 0, 0); // 港股 16:00
          } else {
            localEnd.setHours(20, 0, 0, 0); // 美股默认含盘后至 20:00
          }
          targetEndMs = localEnd.getTime() - offsetSec * 1000;
          if (targetEndMs < firstDt.getTime()) {
            targetEndMs += 24 * 3600_000;
          }
        } else {
          const sessionMinutes =
            tz.includes('Shanghai') || tz.includes('Shenzhen')
              ? 330
              : tz.includes('Hong_Kong')
                ? 390
                : 960;
          targetEndMs = firstDt.getTime() + sessionMinutes * 60_000;
        }

        const stepMs = 5 * 60_000;
        let cursorMs = lastDt.getTime() + stepMs;
        let guard = 0;
        while (cursorMs <= targetEndMs && guard < 240) {
          intradayDates.push(formatMmDdHhMm(new Date(cursorMs)));
          cursorMs += stepMs;
          guard++;
        }

        // 若有美股交易所偏移，默认标记盘前 (< 09:30) 与盘后 (> 16:00) 区域
        if (offsetSec != null && !tz.includes('Shanghai') && !tz.includes('Shenzhen') && !tz.includes('Hong_Kong')) {
          for (let i = 0; i < intradayDates.length; i++) {
            const dt = parseMmDdHhMm(intradayDates[i]);
            if (!dt) continue;
            const localDt = new Date(dt.getTime() + offsetSec * 1000);
            const mins = localDt.getHours() * 60 + localDt.getMinutes();
            if (mins < 9 * 60 + 30) preEndIdx = i;
            if (mins >= 16 * 60 && postStartIdx === -1) postStartIdx = i;
          }
        }
      }
    }
    const prevClose = is5d
      ? (safeCandles[0]?.open && safeCandles[0].open > 0 ? safeCandles[0].open : (safeCandles[0]?.close ?? null))
      : (activeQuote.value?.previousClose ?? null);
    const hasValidPrevClose = prevClose != null && prevClose > 0;
    const allPrices = hasValidPrevClose ? [...closes, prevClose!] : closes;
    const allPlotPrices = allPrices.map(toPlotY);
    const rawMinPlot = Math.min(...allPlotPrices);
    const rawMaxPlot = Math.max(...allPlotPrices);
    const padPlot = Math.max((rawMaxPlot - rawMinPlot) * 0.08, isLog ? 0.002 : rawMaxPlot * 0.002);
    const minPlot = isLog ? rawMinPlot - padPlot : Number((rawMinPlot - padPlot).toFixed(2));
    const maxPlot = isLog ? rawMaxPlot + padPlot : Number((rawMaxPlot + padPlot).toFixed(2));
    const intradayRight = hasValidPrevClose ? (isCompact ? 38 : 50) : gridRight;
    const showIntradayVol = subIndicator.value !== 'none';
    const hasIntradayTech = subIndicator.value !== 'none' && subIndicator.value !== 'vol';
    const hasPctAxis = hasValidPrevClose;
    const intradayTechYIdx = hasPctAxis ? 3 : 2;

    const intradayMarkLines: any[] = [];
    if (hasValidPrevClose) {
      intradayMarkLines.push({
        yAxis: toPlotY(prevClose!),
        label: {
          position: 'insideStartTop',
          formatter: `${is5d ? '5日基准' : '昨收'} ${prevClose!.toFixed(2)}`,
          fontSize: 10,
          color: isDark ? '#9d9d9d' : '#616161'
        }
      });
    }
    if (is5d) {
      for (const idx of dayStartSet) {
        intradayMarkLines.push({
          xAxis: idx,
          lineStyle: { type: 'dashed', color: isDark ? '#38383A' : '#d4d4d8', width: 1 },
          label: { show: false }
        });
      }
    }

    const sessionMarkAreas: any[] = [];
    if (preEndIdx >= 0) {
      sessionMarkAreas.push([
        {
          name: '盘前',
          xAxis: 0,
          itemStyle: { color: isDark ? 'rgba(10, 132, 255, 0.08)' : 'rgba(0, 122, 255, 0.05)' },
          label: { show: true, position: 'insideTopLeft', formatter: '盘前', fontSize: 9, color: isDark ? '#0A84FF' : '#007AFF' }
        },
        { xAxis: preEndIdx + 1 < intradayDates.length ? preEndIdx + 1 : preEndIdx }
      ]);
    }
    if (postStartIdx >= 0 && postStartIdx < intradayDates.length - 1) {
      sessionMarkAreas.push([
        {
          name: '盘后',
          xAxis: postStartIdx,
          itemStyle: { color: isDark ? 'rgba(139, 92, 246, 0.06)' : 'rgba(139, 92, 246, 0.04)' },
          label: { show: true, position: 'insideTopRight', formatter: '盘后', fontSize: 9, color: isDark ? '#a78bfa' : '#7c3aed' }
        },
        { xAxis: intradayDates.length - 1 }
      ]);
    }

    const intradayLineName = is5d ? '5日分时' : '分时';
    const intradaySeries: any[] = [
      {
        name: intradayLineName,
        type: 'line',
        data: closes.map(toPlotY),
        showSymbol: false,
        lineStyle: { width: 1.8, color: isDark ? '#3794ff' : '#0078d4' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: isDark ? 'rgba(55, 148, 255, 0.25)' : 'rgba(0, 120, 212, 0.22)' },
              { offset: 1, color: isDark ? 'rgba(55, 148, 255, 0.02)' : 'rgba(0, 120, 212, 0.02)' }
            ]
          }
        },
        markArea: sessionMarkAreas.length ? { silent: true, data: sessionMarkAreas } : undefined,
        markLine: intradayMarkLines.length ? {
          silent: true,
          symbol: 'none',
          lineStyle: { type: 'dashed', color: isDark ? '#6e7681' : '#8e8e8e', width: 1 },
          data: intradayMarkLines
        } : undefined
      },
      {
        name: '均价',
        type: 'line',
        data: avgLine.map(toPlotY),
        showSymbol: false,
        lineStyle: { width: 1.2, type: 'dashed', color: '#f59e0b' }
      },
      ...(showIntradayVol ? [{ name: '成交量', type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: volumes }] : [])
    ];

    const intradayTechNames = new Set<string>();
    if (subIndicator.value === 'macd') {
      const { dif, dea, macd } = calcMACD(closes);
      ['DIF', 'DEA', 'MACD'].forEach(n => intradayTechNames.add(n));
      intradaySeries.push(
        { name: 'DIF', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: dif, showSymbol: false, lineStyle: { width: 1.1, color: '#007AFF' } },
        { name: 'DEA', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: dea, showSymbol: false, lineStyle: { width: 1.1, color: '#f59e0b' } },
        {
          name: 'MACD',
          type: 'bar',
          xAxisIndex: 2,
          yAxisIndex: intradayTechYIdx,
          data: macd.map(v => ({ value: v, itemStyle: { color: v >= 0 ? upVolColor : downVolColor } }))
        }
      );
    } else if (subIndicator.value === 'rsi') {
      const rsi = calcRSI(closes, 14);
      intradayTechNames.add('RSI(14)');
      intradaySeries.push({
        name: 'RSI(14)',
        type: 'line',
        xAxisIndex: 2,
        yAxisIndex: intradayTechYIdx,
        data: rsi,
        showSymbol: false,
        lineStyle: { width: 1.3, color: '#8b5cf6' }
      });
    } else if (subIndicator.value === 'kdj') {
      const { k, d, j } = calcKDJ(safeCandles);
      ['K', 'D', 'J'].forEach(n => intradayTechNames.add(n));
      intradaySeries.push(
        { name: 'K', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: k, showSymbol: false, lineStyle: { width: 1.1, color: '#007AFF' } },
        { name: 'D', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: d, showSymbol: false, lineStyle: { width: 1.1, color: '#f59e0b' } },
        { name: 'J', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: j, showSymbol: false, lineStyle: { width: 1.1, color: '#ec4899' } }
      );
    } else if (hasIntradayTech) {
      const intraFactors = getMemoizedChartFactorSeries(safeCandles);
      if (subIndicator.value === 'atr') {
        intradayTechNames.add('ATR(14)');
        intradaySeries.push({ name: 'ATR(14)', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.atr14, showSymbol: false, lineStyle: { width: 1.3, color: '#06b6d4' } });
      } else if (subIndicator.value === 'obv') {
        intradayTechNames.add('OBV');
        intradaySeries.push({ name: 'OBV', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.obv, showSymbol: false, lineStyle: { width: 1.3, color: '#10b981' } });
      } else if (subIndicator.value === 'cci') {
        intradayTechNames.add('CCI(20)');
        intradaySeries.push({ name: 'CCI(20)', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.cci20, showSymbol: false, lineStyle: { width: 1.3, color: '#f59e0b' } });
      } else if (subIndicator.value === 'adx') {
        ['ADX', '+DI', '-DI'].forEach(n => intradayTechNames.add(n));
        intradaySeries.push(
          { name: 'ADX', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.adx14, showSymbol: false, lineStyle: { width: 1.3, color: '#8b5cf6' } },
          { name: '+DI', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.pdi14, showSymbol: false, lineStyle: { width: 1, color: '#10b981' } },
          { name: '-DI', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.mdi14, showSymbol: false, lineStyle: { width: 1, color: '#ef4444' } }
        );
      } else if (subIndicator.value === 'mfi') {
        intradayTechNames.add('MFI(14)');
        intradaySeries.push({ name: 'MFI(14)', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.mfi14, showSymbol: false, lineStyle: { width: 1.3, color: '#007AFF' } });
      } else if (subIndicator.value === 'wr') {
        intradayTechNames.add('WR(14)');
        intradaySeries.push({ name: 'WR(14)', type: 'line', xAxisIndex: 2, yAxisIndex: intradayTechYIdx, data: intraFactors.wr14, showSymbol: false, lineStyle: { width: 1.3, color: '#ec4899' } });
      }
    }

    const intradayGrids = hasIntradayTech
      ? [
          { left: gridLeft, right: intradayRight, top: 28, height: '52%' },
          { left: gridLeft, right: intradayRight, top: '64%', height: '13%' },
          { left: gridLeft, right: intradayRight, top: '80%', height: '15%' }
        ]
      : showIntradayVol
        ? [
            { left: gridLeft, right: intradayRight, top: 28, height: '64%' },
            { left: gridLeft, right: intradayRight, top: '76%', height: '18%' }
          ]
        : [
            { left: gridLeft, right: intradayRight, top: 28, height: '84%' }
          ];

    const intradayXAxes: any[] = [
      {
        type: 'category',
        data: intradayDates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: isDark ? '#38383A' : '#D1D1D6' } },
        axisLabel: {
          color: isDark ? '#9d9d9d' : '#616161',
          fontSize: 10,
          ...(is5d
            ? {
                interval: (idx: number) => idx === 0 || dayStartSet.has(idx),
                formatter: (val: string) => val.slice(0, 5)
              }
            : {})
        }
      }
    ];
    if (showIntradayVol) {
      intradayXAxes.push({
        type: 'category',
        gridIndex: 1,
        data: intradayDates,
        boundaryGap: false,
        axisLabel: { show: false }
      });
    }
    if (hasIntradayTech) {
      intradayXAxes.push({
        type: 'category',
        gridIndex: 2,
        data: intradayDates,
        boundaryGap: false,
        axisLabel: { show: false }
      });
    }

    const intradayYAxes: any[] = [
      {
        type: 'value',
        min: minPlot,
        max: maxPlot,
        splitLine: { lineStyle: { color: isDark ? '#2b2b2b' : '#f3f3f3' } },
        axisLabel: {
          color: isDark ? '#9d9d9d' : '#616161',
          fontSize: 10,
          formatter: (v: number) => formatAxisPrice(fromPlotY(v))
        }
      }
    ];
    if (showIntradayVol) {
      intradayYAxes.push({
        scale: true,
        gridIndex: 1,
        splitNumber: 2,
        axisLabel: { show: false },
        splitLine: { show: false }
      });
    }
    if (hasPctAxis && prevClose != null) {
      const minReal = fromPlotY(minPlot);
      const maxReal = fromPlotY(maxPlot);
      const minSimplePct = ((minReal - prevClose) / prevClose) * 100;
      const maxSimplePct = ((maxReal - prevClose) / prevClose) * 100;
      intradayYAxes.push({
        type: 'value',
        gridIndex: 0,
        position: 'right',
        min: calcDisplayChangePct(minSimplePct) ?? minSimplePct,
        max: calcDisplayChangePct(maxSimplePct) ?? maxSimplePct,
        splitLine: { show: false },
        axisLabel: {
          fontSize: 10,
          color: (val: any) => {
            const n = Number(val);
            if (n > 0.005) return upHex;
            if (n < -0.005) return downHex;
            return isDark ? '#9d9d9d' : '#616161';
          },
          formatter: (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`
        }
      });
    }
    if (hasIntradayTech) {
      intradayYAxes.push({
        scale: true,
        gridIndex: 2,
        splitNumber: 2,
        axisLabel: { color: isDark ? '#9d9d9d' : '#616161', fontSize: 9 },
        splitLine: { lineStyle: { color: isDark ? '#2b2b2b' : '#f3f3f3' } }
      });
    }

    const intradayOption: EChartsOption = {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        backgroundColor: isDark ? '#1C1C1E' : '#ffffff',
        borderColor: isDark ? '#38383A' : '#E5E5EA',
        textStyle: { color: isDark ? '#FFFFFF' : '#000000', fontSize: 12 },
        formatter: (params: any) => {
          if (!Array.isArray(params) || !params.length) return '';
          const idx = params[0].dataIndex;
          const date = escapeHtml(params[0].axisValue);
          const price = closes[idx];
          if (price == null) {
            return `<div style="font-family:monospace;font-weight:600">${date}</div><span style="opacity:0.65">尚未交易</span>`;
          }
          const avg = avgLine[idx];
          const vol = safeCandles[idx]?.volume;
          const pctStr = prevClose && prevClose > 0 && price != null
            ? (() => {
                const simplePct = ((price - prevClose) / prevClose) * 100;
                const pct = calcDisplayChangePct(simplePct) ?? simplePct;
                const col = pct >= 0 ? upHex : downHex;
                return ` <span style="color:${col};font-weight:700">(${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)</span>`;
              })()
            : '';
          const lines = [
            `<div style="font-family:monospace;margin-bottom:4px;font-weight:600">${date}</div>`,
            `现价: <b>$${price != null ? price.toFixed(2) : '-'}</b>${pctStr}`,
            `均价: <b>$${avg != null ? avg.toFixed(2) : '-'}</b>`
          ];
          if (vol != null) lines.push(`成交量: <b>${formatShares(vol)}</b>`);
          for (const p of params) {
            if (intradayTechNames.has(p.seriesName)) {
              const rawVal = typeof p.value === 'object' && p.value != null ? p.value.value : p.value;
              if (rawVal != null && rawVal !== '-') {
                lines.push(`${p.marker} ${escapeHtml(p.seriesName)}: <b>${Number(rawVal).toFixed(2)}</b>`);
              }
            }
          }
          return lines.join('<br/>');
        }
      },
      legend: {
        top: 0,
        left: gridLeft,
        data: [intradayLineName, '均价'],
        textStyle: { color: isDark ? '#9d9d9d' : '#616161', fontSize: 11 }
      },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      grid: intradayGrids,
      xAxis: intradayXAxes,
      yAxis: intradayYAxes,
      dataZoom: [{ type: 'inside', xAxisIndex: hasIntradayTech ? [0, 1, 2] : [0, 1], start: 0, end: 100 }],
      series: intradaySeries
    };
    setMarketOption(intradayOption, !isLiveTick);
    return;
  }

  const ohlc = safeCandles.map(c => [toPlotY(c.open), toPlotY(c.close), toPlotY(c.low), toPlotY(c.high)]);
  const eventMarks = getEventMarks(safeCandles, actionsList.value, isLog, toPlotY);
  const tradeMarks = getTradeMarks(safeCandles, toPlotY);
  const combinedMarks = [...eventMarks, ...tradeMarks];

  const legendItems = ['K线'];
  const closesPlot = safeCandles.map(c => toPlotY(c.close));
  const mainMarkPoint = combinedMarks.length
    ? {
        symbol: 'circle',
        symbolSize: 18,
        symbolOffset: [0, 14],
        label: { fontSize: 9, fontWeight: 'bold', color: '#fff' },
        data: combinedMarks
      }
    : undefined;

  const candleFillUp = candleStyle.value === 'solid' ? upHex : 'transparent';
  const candleFillDown = candleStyle.value === 'hollow' ? 'transparent' : downHex;

  // 平均 K 线 (Heikin-Ashi) 数据计算
  const buildHeikinAshiOhlc = () => {
    const out: [number, number, number, number][] = [];
    let prevHaOpen = 0;
    let prevHaClose = 0;
    for (let i = 0; i < safeCandles.length; i++) {
      const c = safeCandles[i];
      const haClose = (c.open + c.high + c.low + c.close) / 4;
      const haOpen = i === 0 ? (c.open + c.close) / 2 : (prevHaOpen + prevHaClose) / 2;
      const haHigh = Math.max(c.high, haOpen, haClose);
      const haLow = Math.min(c.low, haOpen, haClose);
      prevHaOpen = haOpen;
      prevHaClose = haClose;
      out.push([toPlotY(haOpen), toPlotY(haClose), toPlotY(haLow), toPlotY(haHigh)]);
    }
    return out;
  };

  const kSeries: any[] =
    chartType.value === 'candle' || chartType.value === 'heikin'
      ? [
          {
            name: 'K线',
            type: 'candlestick',
            data: chartType.value === 'heikin' ? buildHeikinAshiOhlc() : ohlc,
            itemStyle: {
              color: candleFillUp,
              color0: candleFillDown,
              borderColor: upHex,
              borderColor0: downHex,
              borderWidth: 1.2
            },
            markPoint: mainMarkPoint,
            markLine: activeQuote.value?.price != null && activeQuote.value.price > 0
              ? {
                  silent: true,
                  symbol: 'none',
                  lineStyle: {
                    type: 'dashed',
                    width: 1,
                    color: (activeQuote.value.changePercent ?? 0) >= 0 ? upHex : downHex
                  },
                  label: {
                    position: 'insideEndTop',
                    formatter: `现价 ${formatMarketPrice(activeQuote.value.price, activeQuote.value.currency)}`,
                    fontSize: 10,
                    color: (activeQuote.value.changePercent ?? 0) >= 0 ? upHex : downHex
                  },
                  data: [{ yAxis: toPlotY(activeQuote.value.price) }]
                }
              : undefined
          }
        ]
      : chartType.value === 'ohlc'
        ? [
            {
              name: 'K线',
              type: 'custom',
              renderItem: (_params: any, api: any) => {
                const x = api.coord([api.value(0), 0])[0];
                const yOpen = api.coord([0, api.value(1)])[1];
                const yClose = api.coord([0, api.value(2)])[1];
                const yLow = api.coord([0, api.value(3)])[1];
                const yHigh = api.coord([0, api.value(4)])[1];
                const halfW = Math.max(2, Math.min(7, api.size([1, 0])[0] * 0.32));
                const color = api.value(2) >= api.value(1) ? upHex : downHex;
                return {
                  type: 'group',
                  children: [
                    {
                      type: 'line',
                      shape: { x1: x, y1: yHigh, x2: x, y2: yLow },
                      style: { stroke: color, lineWidth: 1.4 }
                    },
                    {
                      type: 'line',
                      shape: { x1: x - halfW, y1: yOpen, x2: x, y2: yOpen },
                      style: { stroke: color, lineWidth: 1.4 }
                    },
                    {
                      type: 'line',
                      shape: { x1: x, y1: yClose, x2: x + halfW, y2: yClose },
                      style: { stroke: color, lineWidth: 1.4 }
                    }
                  ]
                };
              },
              encode: { x: 0, y: [1, 2, 3, 4] },
              data: safeCandles.map((c, idx) => [
                idx,
                toPlotY(c.open),
                toPlotY(c.close),
                toPlotY(c.low),
                toPlotY(c.high)
              ]),
              markPoint: mainMarkPoint
            }
          ]
        : [
          {
            name: 'K线',
            type: 'line',
            data: closesPlot,
            showSymbol: false,
            lineStyle: {
              width: 1.8,
              color:
                safeCandles.length >= 2 && safeCandles[safeCandles.length - 1].close >= safeCandles[0].close
                  ? upHex
                  : downHex
            },
            areaStyle:
              chartType.value === 'area'
                ? {
                    color: {
                      type: 'linear',
                      x: 0,
                      y: 0,
                      x2: 0,
                      y2: 1,
                      colorStops: [
                        {
                          offset: 0,
                          color: hexToRgba(
                            safeCandles.length >= 2 && safeCandles[safeCandles.length - 1].close >= safeCandles[0].close
                              ? upHex
                              : downHex,
                            0.24
                          )
                        },
                        {
                          offset: 1,
                          color: hexToRgba(
                            safeCandles.length >= 2 && safeCandles[safeCandles.length - 1].close >= safeCandles[0].close
                              ? upHex
                              : downHex,
                            0.02
                          )
                        }
                      ]
                    }
                  }
                : undefined,
            markPoint: mainMarkPoint
          }
        ];

  const mapLine = (arr: (number | '-')[]) => arr.map(v => (v === '-' || (isLog && v <= 0) ? '-' : toPlotY(v)));
  const mapNullableLine = (arr: (number | null)[]) =>
    arr.map(v => (v == null || (isLog && v <= 0) ? '-' : toPlotY(v)));
  const closes = safeCandles.map(c => c.close);
  const needsHeavyFactorSeries =
    ['supertrend', 'vwap', 'psar', 'donchian', 'keltner', 'ichimoku'].includes(mainIndicator.value) ||
    ['atr', 'obv', 'cci', 'adx', 'mfi', 'wr'].includes(subIndicator.value);
  const factorSeries = needsHeavyFactorSeries ? getMemoizedChartFactorSeries(safeCandles) : null;

  if (mainIndicator.value === 'ma') {
    legendItems.push('MA5', 'MA10', 'MA20');
    kSeries.push(
      { name: 'MA5', type: 'line', data: mapLine(calcMA(5, safeCandles)), smooth: true, showSymbol: false, lineStyle: { width: 1.2 } },
      { name: 'MA10', type: 'line', data: mapLine(calcMA(10, safeCandles)), smooth: true, showSymbol: false, lineStyle: { width: 1.2 } },
      { name: 'MA20', type: 'line', data: mapLine(calcMA(20, safeCandles)), smooth: true, showSymbol: false, lineStyle: { width: 1.2 } }
    );
  } else if (mainIndicator.value === 'ema') {
    legendItems.push('EMA12', 'EMA26');
    kSeries.push(
      { name: 'EMA12', type: 'line', data: mapLine(calcEMA(12, closes)), smooth: true, showSymbol: false, lineStyle: { width: 1.2 } },
      { name: 'EMA26', type: 'line', data: mapLine(calcEMA(26, closes)), smooth: true, showSymbol: false, lineStyle: { width: 1.2 } }
    );
  } else if (mainIndicator.value === 'boll') {
    const boll = calcBOLL(safeCandles);
    legendItems.push('BOLL中', 'BOLL上', 'BOLL下');
    kSeries.push(
      { name: 'BOLL中', type: 'line', data: mapLine(boll.mid), smooth: true, showSymbol: false, lineStyle: { width: 1.2, color: '#f59e0b' } },
      { name: 'BOLL上', type: 'line', data: mapLine(boll.upper), smooth: true, showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#007AFF' } },
      { name: 'BOLL下', type: 'line', data: mapLine(boll.lower), smooth: true, showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#8b5cf6' } }
    );
  } else if (mainIndicator.value === 'supertrend' && factorSeries) {
    legendItems.push('超级趋势');
    const stMarks: any[] = [];
    for (let i = 1; i < safeCandles.length; i++) {
      const prevDir = factorSeries.supertrendDir[i - 1];
      const curDir = factorSeries.supertrendDir[i];
      const stVal = factorSeries.supertrend[i];
      if (prevDir != null && curDir != null && stVal != null && prevDir !== curDir) {
        const yVal = isLog && stVal <= 0 ? null : toPlotY(stVal);
        if (yVal != null) {
          stMarks.push({
            name: curDir > 0 ? '趋势翻多' : '趋势翻空',
            coord: [dates[i], yVal],
            value: curDir > 0 ? '多' : '空',
            itemStyle: { color: curDir > 0 ? upColor.value : downColor.value },
            symbolRotate: curDir > 0 ? 0 : 180
          });
        }
      }
    }
    kSeries.push({
      name: '超级趋势',
      type: 'line',
      data: mapNullableLine(factorSeries.supertrend),
      smooth: false,
      showSymbol: false,
      lineStyle: { width: 1.5, color: '#06b6d4' },
      markPoint: stMarks.length
        ? {
            symbol: 'triangle',
            symbolSize: 10,
            label: { show: false },
            data: stMarks
          }
        : undefined
    });
  } else if (mainIndicator.value === 'vwap' && factorSeries) {
    legendItems.push('VWAP');
    kSeries.push({
      name: 'VWAP',
      type: 'line',
      data: mapNullableLine(factorSeries.vwap),
      smooth: true,
      showSymbol: false,
      lineStyle: { width: 1.4, color: '#f59e0b' }
    });
  } else if (mainIndicator.value === 'psar' && factorSeries) {
    legendItems.push('PSAR');
    kSeries.push({
      name: 'PSAR',
      type: 'scatter',
      symbolSize: 4,
      itemStyle: { color: '#ec4899' },
      data: mapNullableLine(factorSeries.psar)
    });
  } else if (mainIndicator.value === 'donchian' && factorSeries) {
    legendItems.push('唐奇安上', '唐奇安中', '唐奇安下');
    kSeries.push(
      { name: '唐奇安上', type: 'line', data: mapNullableLine(factorSeries.donchianUpper), showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#10b981' } },
      { name: '唐奇安中', type: 'line', data: mapNullableLine(factorSeries.donchianMid), showSymbol: false, lineStyle: { width: 1.1, color: '#f59e0b' } },
      { name: '唐奇安下', type: 'line', data: mapNullableLine(factorSeries.donchianLower), showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#ef4444' } }
    );
  } else if (mainIndicator.value === 'keltner' && factorSeries) {
    legendItems.push('肯特纳上', '肯特纳中', '肯特纳下');
    kSeries.push(
      { name: '肯特纳上', type: 'line', data: mapNullableLine(factorSeries.keltnerUpper), showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#007AFF' } },
      { name: '肯特纳中', type: 'line', data: mapNullableLine(factorSeries.keltnerMid), showSymbol: false, lineStyle: { width: 1.1, color: '#f59e0b' } },
      { name: '肯特纳下', type: 'line', data: mapNullableLine(factorSeries.keltnerLower), showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#8b5cf6' } }
    );
  } else if (mainIndicator.value === 'ichimoku' && factorSeries) {
    legendItems.push('转换线', '基准线', '先行A', '先行B');
    kSeries.push(
      { name: '转换线', type: 'line', data: mapNullableLine(factorSeries.ichimokuConv), showSymbol: false, lineStyle: { width: 1.1, color: '#007AFF' } },
      { name: '基准线', type: 'line', data: mapNullableLine(factorSeries.ichimokuBase), showSymbol: false, lineStyle: { width: 1.1, color: '#ef4444' } },
      { name: '先行A', type: 'line', data: mapNullableLine(factorSeries.ichimokuSpanA), showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#10b981' } },
      { name: '先行B', type: 'line', data: mapNullableLine(factorSeries.ichimokuSpanB), showSymbol: false, lineStyle: { width: 1, type: 'dashed', color: '#f59e0b' } }
    );
  }

  const showVolSub = subIndicator.value !== 'none';
  const hasTechSub = subIndicator.value !== 'none' && subIndicator.value !== 'vol';
  const subSeriesNames = new Set<string>(showVolSub ? ['成交量'] : []);

  if (showVolSub) {
    kSeries.push({ name: '成交量', type: 'bar', xAxisIndex: 1, yAxisIndex: 1, data: volumes });
  }

  if (subIndicator.value === 'macd') {
    const { dif, dea, macd } = calcMACD(closes);
    ['DIF', 'DEA', 'MACD'].forEach(n => subSeriesNames.add(n));
    kSeries.push(
      { name: 'DIF', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: dif, showSymbol: false, lineStyle: { width: 1.1, color: '#007AFF' } },
      { name: 'DEA', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: dea, showSymbol: false, lineStyle: { width: 1.1, color: '#f59e0b' } },
      {
        name: 'MACD',
        type: 'bar',
        xAxisIndex: 2,
        yAxisIndex: 2,
        data: macd.map(v => ({ value: v, itemStyle: { color: v >= 0 ? upVolColor : downVolColor } }))
      }
    );
  } else if (subIndicator.value === 'rsi') {
    const rsi = calcRSI(closes, 14);
    subSeriesNames.add('RSI(14)');
    kSeries.push({
      name: 'RSI(14)',
      type: 'line',
      xAxisIndex: 2,
      yAxisIndex: 2,
      data: rsi,
      showSymbol: false,
      lineStyle: { width: 1.3, color: '#8b5cf6' }
    });
  } else if (subIndicator.value === 'kdj') {
    const { k, d, j } = calcKDJ(safeCandles);
    ['K', 'D', 'J'].forEach(n => subSeriesNames.add(n));
    kSeries.push(
      { name: 'K', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: k, showSymbol: false, lineStyle: { width: 1.1, color: '#007AFF' } },
      { name: 'D', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: d, showSymbol: false, lineStyle: { width: 1.1, color: '#f59e0b' } },
      { name: 'J', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: j, showSymbol: false, lineStyle: { width: 1.1, color: '#ec4899' } }
    );
  } else if (subIndicator.value === 'atr' && factorSeries) {
    subSeriesNames.add('ATR(14)');
    kSeries.push({ name: 'ATR(14)', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.atr14, showSymbol: false, lineStyle: { width: 1.3, color: '#06b6d4' } });
  } else if (subIndicator.value === 'obv' && factorSeries) {
    subSeriesNames.add('OBV');
    kSeries.push({ name: 'OBV', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.obv, showSymbol: false, lineStyle: { width: 1.3, color: '#10b981' } });
  } else if (subIndicator.value === 'cci' && factorSeries) {
    subSeriesNames.add('CCI(20)');
    kSeries.push({ name: 'CCI(20)', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.cci20, showSymbol: false, lineStyle: { width: 1.3, color: '#f59e0b' } });
  } else if (subIndicator.value === 'adx' && factorSeries) {
    ['ADX', '+DI', '-DI'].forEach(n => subSeriesNames.add(n));
    kSeries.push(
      { name: 'ADX', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.adx14, showSymbol: false, lineStyle: { width: 1.3, color: '#8b5cf6' } },
      { name: '+DI', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.pdi14, showSymbol: false, lineStyle: { width: 1, color: '#10b981' } },
      { name: '-DI', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.mdi14, showSymbol: false, lineStyle: { width: 1, color: '#ef4444' } }
    );
  } else if (subIndicator.value === 'mfi' && factorSeries) {
    subSeriesNames.add('MFI(14)');
    kSeries.push({ name: 'MFI(14)', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.mfi14, showSymbol: false, lineStyle: { width: 1.3, color: '#007AFF' } });
  } else if (subIndicator.value === 'wr' && factorSeries) {
    subSeriesNames.add('WR(14)');
    kSeries.push({ name: 'WR(14)', type: 'line', xAxisIndex: 2, yAxisIndex: 2, data: factorSeries.wr14, showSymbol: false, lineStyle: { width: 1.3, color: '#ec4899' } });
  }

  const grids = hasTechSub
    ? [
        { left: gridLeft, right: gridRight, top: 28, height: '50%' },
        { left: gridLeft, right: gridRight, top: '62%', height: '12%' },
        { left: gridLeft, right: gridRight, top: '77%', height: '14%' }
      ]
    : showVolSub
      ? [
          { left: gridLeft, right: gridRight, top: 28, height: '62%' },
          { left: gridLeft, right: gridRight, top: '74%', height: '17%' }
        ]
      : [
          { left: gridLeft, right: gridRight, top: 28, height: '82%' }
        ];

  const xAxes: any[] = [
    {
      type: 'category',
      data: dates,
      boundaryGap: true,
      axisLine: { lineStyle: { color: isDark ? '#38383A' : '#D1D1D6' } },
      axisLabel: { color: isDark ? '#9d9d9d' : '#616161', fontSize: 10 }
    }
  ];
  if (showVolSub) {
    xAxes.push({
      type: 'category',
      gridIndex: 1,
      data: dates,
      boundaryGap: true,
      axisLabel: { show: false }
    });
  }
  if (hasTechSub) {
    xAxes.push({
      type: 'category',
      gridIndex: 2,
      data: dates,
      boundaryGap: true,
      axisLabel: { show: false }
    });
  }

  const yAxes: any[] = [
    {
      type: 'value',
      scale: true,
      splitNumber: 5,
      splitLine: { lineStyle: { color: isDark ? '#2b2b2b' : '#f3f3f3' } },
      axisPointer: {
        label: {
          formatter: (params: any) => formatAxisPrice(fromPlotY(Number(params.value)))
        }
      },
      axisLabel: {
        color: isDark ? '#9d9d9d' : '#616161',
        fontSize: 10,
        formatter: (val: number) => formatAxisPrice(fromPlotY(val))
      }
    }
  ];
  if (showVolSub) {
    yAxes.push({
      scale: true,
      gridIndex: 1,
      splitNumber: 2,
      axisLabel: { show: false },
      splitLine: { show: false }
    });
  }
  if (hasTechSub) {
    yAxes.push({
      scale: true,
      gridIndex: 2,
      splitNumber: 2,
      axisLabel: {
        color: isDark ? '#9d9d9d' : '#616161',
        fontSize: 9
      },
      splitLine: { lineStyle: { color: isDark ? '#2b2b2b' : '#f3f3f3' } }
    });
  }

  const zoomIndexes = hasTechSub ? [0, 1, 2] : (showVolSub ? [0, 1] : [0]);
  const totalBars = dates.length;
  const focusBars = chartRange.value === 'day_k' ? 90 : chartRange.value === 'week_k' ? 100 : 0;
  const defaultZoomStart =
    focusBars > 0 && totalBars > focusBars
      ? Math.max(0, Math.round(((totalBars - focusBars) / totalBars) * 100))
      : 0;
  lastDefaultZoomStart = defaultZoomStart;

  const option: EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      backgroundColor: isDark ? '#1C1C1E' : '#ffffff',
      borderColor: isDark ? '#38383A' : '#E5E5EA',
      textStyle: { color: isDark ? '#FFFFFF' : '#000000', fontSize: 12 },
      formatter: (params: any) => {
        if (!Array.isArray(params) || !params.length) return '';
        const idx = params[0].dataIndex;
        const date = params[0].axisValue;
        const lines: string[] = [`<div style="font-family:monospace;margin-bottom:4px;font-weight:600">${date}</div>`];
        for (const p of params) {
          if ((p.seriesType === 'candlestick' || (p.seriesType === 'custom' && p.seriesName === 'K线')) && Array.isArray(p.value) && p.value.length >= 5) {
            const [, o, c, l, h] = p.value;
            lines.push(
              `${p.marker} 开: <b>${formatAxisPrice(fromPlotY(Number(o)))}</b> · 收: <b>${formatAxisPrice(fromPlotY(Number(c)))}</b><br/>` +
              `<span style="margin-left:14px">高: <b>${formatAxisPrice(fromPlotY(Number(h)))}</b> · 低: <b>${formatAxisPrice(fromPlotY(Number(l)))}</b></span>`
            );
          } else if (p.seriesName === '成交量') {
            const rawVol = typeof p.value === 'object' && p.value != null ? p.value.value : p.value;
            lines.push(`${p.marker} 成交量: <b>${formatShares(Number(rawVol || 0))}</b>`);
          } else if (subSeriesNames.has(p.seriesName)) {
            const rawVal = typeof p.value === 'object' && p.value != null ? p.value.value : p.value;
            if (rawVal != null && rawVal !== '-') {
              lines.push(`${p.marker} ${escapeHtml(p.seriesName)}: <b>${Number(rawVal).toFixed(2)}</b>`);
            }
          } else if (p.value != null && p.value !== '-') {
            lines.push(`${p.marker} ${escapeHtml(p.seriesName)}: <b>${formatAxisPrice(fromPlotY(Number(p.value)))}</b>`);
          }
        }
        return lines.join('<br/>');
      }
    },
    legend: {
      type: 'scroll',
      top: 0,
      left: gridLeft,
      right: gridRight,
      itemWidth: 14,
      itemHeight: 8,
      itemGap: 12,
      data: legendItems,
      textStyle: { color: isDark ? '#9d9d9d' : '#616161', fontSize: 11 },
      pageIconColor: isDark ? '#8E8E93' : '#6C6C70',
      pageTextStyle: { color: isDark ? '#8E8E93' : '#6C6C70', fontSize: 10 }
    },
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    grid: grids,
    xAxis: xAxes,
    yAxis: yAxes,
    dataZoom: [
      { type: 'inside', xAxisIndex: zoomIndexes, start: defaultZoomStart, end: 100 },
      {
        type: 'slider',
        xAxisIndex: zoomIndexes,
        bottom: 2,
        height: 14,
        borderColor: 'transparent',
        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
        fillerColor: isDark ? 'rgba(59,130,246,0.22)' : 'rgba(37,99,235,0.16)',
        handleSize: '80%',
        showDetail: false,
        start: defaultZoomStart,
        end: 100
      }
    ],
    series: kSeries
  };
  setMarketOption(option, !isLiveTick);
  if (!isLiveTick) {
    nextTick(() => bindDataZoomMonitor());
  }
}

// ========================
// 2. 期权链
// ========================
const optionsLoading = ref(false);
const optionsError = ref<string | null>(null);
const optionExpirations = shallowRef<string[]>([]);
const selectedExpiry = ref<string>('');
const optionCalls = shallowRef<OptionContractItem[]>([]);
const optionPuts = shallowRef<OptionContractItem[]>([]);

function selectOptionExpiry(exp: string) {
  if (selectedExpiry.value === exp) return;
  selectedExpiry.value = exp;
  loadOptionChain(exp);
}

let optionChainInFlight = false;
let optionChainSeq = 0;
async function loadOptionChain(expiry?: string, silent = false) {
  if (!isBackendAvailable()) return;
  if (silent && optionChainInFlight) return;
  const seq = ++optionChainSeq;
  optionChainInFlight = true;
  if (!silent) {
    optionsLoading.value = true;
    optionsError.value = null;
  }
  try {
    const targetSym = activeSymbol.value;
    const res = await fetchOptionChainFull(targetSym, expiry || null, silent);
    if (seq !== optionChainSeq || targetSym !== activeSymbol.value) return;
    optionExpirations.value = res.expirations;
    selectedExpiry.value = res.selectedExpiry || res.expirations[0] || '';
    optionCalls.value = res.calls;
    optionPuts.value = res.puts;
  } catch (err) {
    if (!silent && seq === optionChainSeq) {
      optionsError.value = err instanceof Error ? err.message : String(err);
    }
  } finally {
    if (seq === optionChainSeq) {
      optionChainInFlight = false;
      if (!silent) {
        optionsLoading.value = false;
      }
    }
  }
}

let optionChainPollTimer: ReturnType<typeof setInterval> | null = null;
function stopOptionChainPolling() {
  if (optionChainPollTimer) {
    clearInterval(optionChainPollTimer);
    optionChainPollTimer = null;
  }
}

watch(
  [isMarketActive, activeSubTab, activeSymbol],
  ([marketActive, subTab]) => {
    stopOptionChainPolling();
    if (marketActive && subTab === 'options' && isBackendAvailable()) {
      optionChainPollTimer = setInterval(() => {
        if (isMarketActive.value && activeSubTab.value === 'options' && !optionsLoading.value && !optionChainInFlight) {
          void loadOptionChain(selectedExpiry.value || undefined, true);
        }
      }, 15_000);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  stopOptionChainPolling();
});

// ========================
// 3. 独立按需数据加载（不聚合后端接口，按卡片与当前选中项独立请求）
// ========================
const fundLoading = ref(false);
const fundError = ref<string | null>(null);
const fundamentals = shallowRef<CompanyFundamentals | null>(null);

const stmtTab = ref<'income' | 'balance' | 'cashflow'>('income');
const stmtPeriod = ref<'annual' | 'quarterly'>('annual');
const sharesPeriod = ref<'annual' | 'quarterly'>('annual');
const earningsPeriod = ref<'quarterly' | 'yearly'>('quarterly');

// 财务报表：6 个独立状态（年度/季度 × 利润表/资产负债表/现金流量表），点到哪个拉哪个
const annualIncome = shallowRef<IncomeRowDto[] | null>(null);
const annualBalance = shallowRef<BalanceRowDto[] | null>(null);
const annualCashflow = shallowRef<CashflowRowDto[] | null>(null);
const quarterlyIncome = shallowRef<IncomeRowDto[] | null>(null);
const quarterlyBalance = shallowRef<BalanceRowDto[] | null>(null);
const quarterlyCashflow = shallowRef<CashflowRowDto[] | null>(null);
const stmtLoadingKey = ref<string | null>(null);

// 分析与业绩：各接口独立状态，先到先渲染
const earningsData = shallowRef<EarningsData | null>(null);
const earningsTrend = shallowRef<EarningsTrendItem[] | null>(null);
const recommendationsHistory = shallowRef<RecommendationHistoryItem[] | null>(null);
const upgradesDowngrades = shallowRef<UpgradeDowngradeItem[] | null>(null);
const esgData = shallowRef<EsgData | null>(null);
const annualSharesHistory = shallowRef<ShareCountItem[] | null>(null);
const quarterlySharesHistory = shallowRef<ShareCountItem[] | null>(null);

const activeStatements = computed(() => ({
  incomeStatements: (stmtPeriod.value === 'quarterly' ? quarterlyIncome.value : annualIncome.value) || [],
  balanceSheets: (stmtPeriod.value === 'quarterly' ? quarterlyBalance.value : annualBalance.value) || [],
  cashflows: (stmtPeriod.value === 'quarterly' ? quarterlyCashflow.value : annualCashflow.value) || []
}));

const activeStatementKey = computed(() => `${stmtPeriod.value}:${stmtTab.value}`);
const activeStatementLoading = computed(() => stmtLoadingKey.value === activeStatementKey.value);
const activeStatementEmpty = computed(() => {
  if (stmtTab.value === 'income') return activeStatements.value.incomeStatements.length === 0;
  if (stmtTab.value === 'balance') return activeStatements.value.balanceSheets.length === 0;
  return activeStatements.value.cashflows.length === 0;
});

const analysisData = computed(() => ({
  yearlyEarnings: earningsData.value?.yearlyEarnings || [],
  quarterlyEarnings: earningsData.value?.quarterlyEarnings || [],
  quarterlyEps: earningsData.value?.quarterlyEps || [],
  earningsTrend: earningsTrend.value || [],
  recommendationsHistory: recommendationsHistory.value || [],
  upgradesDowngrades: upgradesDowngrades.value || [],
  sharesHistory: annualSharesHistory.value || [],
  quarterlySharesHistory: quarterlySharesHistory.value || [],
  esg: esgData.value?.esg ?? null,
  esgInvolvement: esgData.value?.esgInvolvement || []
}));

const hasAnyAnalysisData = computed(() =>
  analysisData.value.quarterlyEps.length > 0 ||
  analysisData.value.earningsTrend.length > 0 ||
  analysisData.value.recommendationsHistory.length > 0 ||
  analysisData.value.upgradesDowngrades.length > 0 ||
  analysisData.value.esg != null ||
  analysisData.value.esgInvolvement.length > 0
);

async function ensureStockInfo() {
  if (!isBackendAvailable() || fundamentals.value) return;
  const sym = activeSymbol.value;
  fundLoading.value = true;
  fundError.value = null;
  try {
    const res = await fetchStockInfo(sym);
    if (sym === activeSymbol.value) fundamentals.value = res;
  } catch (err) {
    if (sym === activeSymbol.value) {
      fundError.value = err instanceof Error ? err.message : String(err);
    }
  } finally {
    if (sym === activeSymbol.value) fundLoading.value = false;
  }
}

async function ensureActiveStatement() {
  if (!isBackendAvailable()) return;
  const sym = activeSymbol.value;
  const period = stmtPeriod.value;
  const tab = stmtTab.value;
  const isQuarterly = period === 'quarterly';
  const key = `${period}:${tab}`;

  if (tab === 'income' && (isQuarterly ? quarterlyIncome.value : annualIncome.value) !== null) return;
  if (tab === 'balance' && (isQuarterly ? quarterlyBalance.value : annualBalance.value) !== null) return;
  if (tab === 'cashflow' && (isQuarterly ? quarterlyCashflow.value : annualCashflow.value) !== null) return;

  stmtLoadingKey.value = key;
  try {
    if (tab === 'income') {
      const res = await fetchIncomeStatement(sym, isQuarterly).catch(() => []);
      if (sym !== activeSymbol.value) return;
      if (isQuarterly) quarterlyIncome.value = res;
      else annualIncome.value = res;
    } else if (tab === 'balance') {
      const res = await fetchBalanceSheet(sym, isQuarterly).catch(() => []);
      if (sym !== activeSymbol.value) return;
      if (isQuarterly) quarterlyBalance.value = res;
      else annualBalance.value = res;
    } else {
      const res = await fetchCashflowStatement(sym, isQuarterly).catch(() => []);
      if (sym !== activeSymbol.value) return;
      if (isQuarterly) quarterlyCashflow.value = res;
      else annualCashflow.value = res;
    }
  } finally {
    if (sym === activeSymbol.value && stmtLoadingKey.value === key) {
      stmtLoadingKey.value = null;
    }
  }
}

function selectStatementPeriod(period: 'annual' | 'quarterly') {
  stmtPeriod.value = period;
  ensureActiveStatement();
}

function selectStatementTab(tab: 'income' | 'balance' | 'cashflow') {
  stmtTab.value = tab;
  ensureActiveStatement();
}

async function ensureEarnings() {
  if (!isBackendAvailable() || earningsData.value !== null) return;
  const sym = activeSymbol.value;
  const res = await fetchStockEarnings(sym).catch(() => ({
    yearlyEarnings: [],
    quarterlyEarnings: [],
    quarterlyEps: []
  }));
  if (sym === activeSymbol.value) earningsData.value = res;
}

async function ensureEarningsTrend() {
  if (!isBackendAvailable() || earningsTrend.value !== null) return;
  const sym = activeSymbol.value;
  const res = await fetchStockEarningsTrend(sym).catch(() => []);
  if (sym === activeSymbol.value) earningsTrend.value = res;
}

async function ensureRecommendations() {
  if (!isBackendAvailable() || recommendationsHistory.value !== null) return;
  const sym = activeSymbol.value;
  const res = await fetchStockRecommendations(sym).catch(() => []);
  if (sym === activeSymbol.value) recommendationsHistory.value = res;
}

async function ensureUpgradesDowngrades() {
  if (!isBackendAvailable() || upgradesDowngrades.value !== null) return;
  const sym = activeSymbol.value;
  const res = await fetchStockUpgradesDowngrades(sym).catch(() => []);
  if (sym === activeSymbol.value) upgradesDowngrades.value = res;
}

async function ensureEsg() {
  if (!isBackendAvailable() || esgData.value !== null) return;
  const sym = activeSymbol.value;
  const res = await fetchStockEsg(sym).catch(() => ({ esg: null, esgInvolvement: [] }));
  if (sym === activeSymbol.value) esgData.value = res;
}

async function ensureSharesHistory(quarterly: boolean) {
  if (!isBackendAvailable()) return;
  if (quarterly ? quarterlySharesHistory.value !== null : annualSharesHistory.value !== null) return;
  const sym = activeSymbol.value;
  const res = await fetchStockSharesHistory(sym, quarterly).catch(() => []);
  if (sym !== activeSymbol.value) return;
  if (quarterly) quarterlySharesHistory.value = res;
  else annualSharesHistory.value = res;
}

function selectSharesPeriod(period: 'annual' | 'quarterly') {
  sharesPeriod.value = period;
  ensureSharesHistory(period === 'quarterly');
}

// ========================
// 4. 股东 & 内部人交易（各接口独立加载）
// ========================
const holdersLoading = ref(false);
const majorHolders = shallowRef<MajorHolderItem[] | null>(null);
const institutionalHolders = shallowRef<InstitutionalHolderItem[] | null>(null);
const mutualFundHolders = shallowRef<InstitutionalHolderItem[] | null>(null);
const insiderTransactions = shallowRef<InsiderTransactionItem[] | null>(null);
const insiderRoster = shallowRef<InsiderRosterItem[] | null>(null);
const netInsiderActivity = shallowRef<NetInsiderActivityItem | null>(null);
const netInsiderLoaded = ref(false);

const holdersData = computed(() => {
  if (majorHolders.value === null && institutionalHolders.value === null) return null;
  return {
    majorHolders: majorHolders.value || [],
    institutionalHolders: institutionalHolders.value || []
  };
});

const insiderAndFunds = computed(() => {
  if (
    insiderTransactions.value === null &&
    insiderRoster.value === null &&
    mutualFundHolders.value === null &&
    !netInsiderLoaded.value
  ) {
    return null;
  }
  return {
    insiderTransactions: insiderTransactions.value || [],
    insiderRoster: insiderRoster.value || [],
    netActivity: netInsiderActivity.value,
    mutualFundHolders: mutualFundHolders.value || []
  };
});

async function ensureHoldersData() {
  if (!isBackendAvailable()) return;
  const sym = activeSymbol.value;
  const needMajor = majorHolders.value === null;
  const needInst = institutionalHolders.value === null;
  if (!needMajor && !needInst) return;
  holdersLoading.value = true;
  const tasks: Promise<void>[] = [];
  if (needMajor) {
    tasks.push(
      fetchStockMajorHolders(sym)
        .catch(() => [])
        .then(res => {
          if (sym === activeSymbol.value) majorHolders.value = res;
        })
    );
  }
  if (needInst) {
    tasks.push(
      fetchStockInstitutionalHolders(sym)
        .catch(() => [])
        .then(res => {
          if (sym === activeSymbol.value) institutionalHolders.value = res;
        })
    );
  }
  await Promise.all(tasks);
  if (sym === activeSymbol.value) holdersLoading.value = false;
}

async function ensureCompanyExtras() {
  if (!isBackendAvailable()) return;
  const sym = activeSymbol.value;
  if (mutualFundHolders.value === null) {
    fetchStockMutualFundHolders(sym)
      .catch(() => [])
      .then(res => {
        if (sym === activeSymbol.value) mutualFundHolders.value = res;
      });
  }
  if (insiderTransactions.value === null) {
    fetchStockInsiderTransactions(sym)
      .catch(() => [])
      .then(res => {
        if (sym === activeSymbol.value) insiderTransactions.value = res;
      });
  }
  if (insiderRoster.value === null) {
    fetchStockInsiderRoster(sym)
      .catch(() => [])
      .then(res => {
        if (sym === activeSymbol.value) insiderRoster.value = res;
      });
  }
  if (!netInsiderLoaded.value) {
    fetchStockNetInsiderActivity(sym)
      .catch(() => null)
      .then(res => {
        if (sym === activeSymbol.value) {
          netInsiderActivity.value = res;
          netInsiderLoaded.value = true;
        }
      });
  }
}

function loadActiveTabData() {
  // 顶部盘口摘要（市值/PE/52周高低/总股本/换手率/EPS/股息率/Beta/3月均量）常驻展示，按标的自动加载并缓存
  ensureStockInfo();
  if (activeSubTab.value === 'chart') {
    loadChartAndActions();
  } else if (activeSubTab.value === 'options') {
    loadOptionChain();
  } else if (activeSubTab.value === 'analysis') {
    ensureEarnings();
    ensureEarningsTrend();
    ensureRecommendations();
    ensureUpgradesDowngrades();
    ensureEsg();
  } else if (activeSubTab.value === 'financials') {
    ensureActiveStatement();
    ensureEarnings();
  } else if (activeSubTab.value === 'company') {
    ensureHoldersData();
    ensureCompanyExtras();
    ensureSharesHistory(sharesPeriod.value === 'quarterly');
    if (!actionsList.value.length && isBackendAvailable()) {
      const sym = activeSymbol.value;
      fetchStockActions(sym)
        .then(res => {
          if (sym === activeSymbol.value) actionsList.value = res;
        })
        .catch(() => {});
    }
  }
}

watch(activeSymbol, () => {
  if (liveChartRenderTimer) {
    clearTimeout(liveChartRenderTimer);
    liveChartRenderTimer = null;
  }
  if (liveFactorRefreshTimer) {
    clearTimeout(liveFactorRefreshTimer);
    liveFactorRefreshTimer = null;
  }
  if (skipNextMobileDetailJump) {
    skipNextMobileDetailJump = false;
  } else {
    mobileView.value = 'detail';
  }
  fundamentals.value = null;
  fundError.value = null;
  fundLoading.value = false;
  holdersLoading.value = false;
  annualIncome.value = null;
  annualBalance.value = null;
  annualCashflow.value = null;
  quarterlyIncome.value = null;
  quarterlyBalance.value = null;
  quarterlyCashflow.value = null;
  stmtLoadingKey.value = null;
  earningsData.value = null;
  earningsTrend.value = null;
  recommendationsHistory.value = null;
  upgradesDowngrades.value = null;
  esgData.value = null;
  annualSharesHistory.value = null;
  quarterlySharesHistory.value = null;
  majorHolders.value = null;
  institutionalHolders.value = null;
  mutualFundHolders.value = null;
  insiderTransactions.value = null;
  insiderRoster.value = null;
  netInsiderActivity.value = null;
  netInsiderLoaded.value = false;
  actionsList.value = [];
  selectedExpiry.value = '';
  optionExpirations.value = [];
  optionCalls.value = [];
  optionPuts.value = [];
  optionsError.value = null;
  optionsLoading.value = false;
  loadActiveTabData();
});

watch(activeSubTab, () => {
  loadActiveTabData();
});

watch([chartRange, chartAdjustMode, showPrePost], () => {
  if (activeSubTab.value === 'chart') {
    loadChartAndActions();
  }
});

watch(showTradeMarks, () => {
  if (activeSubTab.value === 'chart' && lastCandles.value.length > 0) {
    renderMarketChart(lastCandles.value);
  }
});

let lastCompactState = typeof window !== 'undefined' ? window.innerWidth < 640 : false;
let breakpointResizeRaf: number | null = null;
function handleChartBreakpointResize() {
  if (breakpointResizeRaf !== null) return;
  breakpointResizeRaf = requestAnimationFrame(() => {
    breakpointResizeRaf = null;
    const w = marketChartEl.value?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1024);
    const nextCompact = w < 640;
    if (nextCompact !== lastCompactState) {
      lastCompactState = nextCompact;
      if (activeSubTab.value === 'chart' && lastCandles.value.length > 0) {
        renderMarketChart(lastCandles.value);
      }
    }
  });
}

function onFullscreenKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    if (rowContextMenu.value) rowContextMenu.value = null;
    if (isDetailCatOpen.value) isDetailCatOpen.value = false;
    if (isCatManagerOpen.value) isCatManagerOpen.value = false;
    if (isChartFullscreen.value) {
      toggleChartFullscreen();
    }
    return;
  }
  if (activeTab.value !== 'market') return;
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    switchAdjacentSymbol(-1);
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    switchAdjacentSymbol(1);
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutsideSearch);
  window.addEventListener('keydown', onFullscreenKeydown);
  window.addEventListener('resize', handleChartBreakpointResize);
  if (isBackendAvailable()) {
    refreshWatchlistQuotes();
    loadActiveTabData();
  }
});

watch(apiReady, (ready) => {
  if (ready) {
    refreshWatchlistQuotes();
    loadActiveTabData();
  }
});

onUnmounted(() => {
  clearLongPressTimer();
  stopWatchlistResize();
  document.removeEventListener('click', handleClickOutsideSearch);
  window.removeEventListener('keydown', onFullscreenKeydown);
  window.removeEventListener('resize', handleChartBreakpointResize);
  if (breakpointResizeRaf !== null) cancelAnimationFrame(breakpointResizeRaf);
  if (searchTimer) clearTimeout(searchTimer);
  if (liveChartRenderTimer) clearTimeout(liveChartRenderTimer);
  if (liveFactorRefreshTimer) clearTimeout(liveFactorRefreshTimer);
  if (fullscreenResizeTimer) clearTimeout(fullscreenResizeTimer);
  if (sortQuotesTimer) clearTimeout(sortQuotesTimer);
  clearLongPressTimer();
  stopOptionChainPolling();
  if (isStreaming.value) {
    stopQuoteStream();
  }
});
</script>
