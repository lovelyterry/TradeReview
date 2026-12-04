<template>
  <div class="space-y-2.5 sm:space-y-4">
    <!-- 交易明细数据表格面板 -->
    <div class="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700 overflow-hidden">
      <!-- 表格 Header 统计行 -->
      <div class="p-2.5 sm:p-3.5 bg-slate-50/40 dark:bg-slate-900/40 border-b border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2">
        <span class="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
          交易明细
        </span>
        <div class="flex items-center justify-end gap-1.5 sm:gap-2.5 min-w-0">
          <span class="text-[11px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-mono-num border border-slate-200 dark:border-slate-700 whitespace-nowrap">
            共 {{ uniqueSymbolCount }} 标的
          </span>
          <span class="text-[11px] sm:text-xs font-semibold px-2 sm:px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-mono-num border border-slate-200 dark:border-slate-700 whitespace-nowrap">
            共 {{ displayTransactions.length }} 笔
          </span>
        </div>
      </div>

      <!-- 移动端流水卡片列表 -->
      <div v-if="isMobile" class="divide-y divide-slate-100 dark:divide-slate-700/60 font-mono-num">
        <div
          v-for="(t, index) in paginatedRows"
          :key="'mtx-' + index"
          class="p-3.5 space-y-1.5"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <button
                v-if="t['代码'] && !String(t['代码']).startsWith('(出入金')"
                @click="openDetailModal(getUnderlyingSymbol(t['代码']))"
                class="text-xs font-extrabold text-slate-900 dark:text-white truncate cursor-pointer"
              >
                {{ t['代码'] }}
              </button>
              <span v-else class="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                {{ t['代码'] || '-' }}
              </span>
              <span class="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-sans shrink-0">
                {{ t['交易类型'] || '-' }}
              </span>
            </div>

            <div
              class="text-sm font-bold shrink-0"
              :class="(Number(t['净额']) || 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
            >
              {{ t['净额'] != null ? ((Number(t['净额']) >= 0 ? '+' : '-') + '$' + Math.abs(Number(t['净额'])).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : '-' }}
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div class="flex items-center gap-2 truncate">
              <span>{{ String(t['日期'] || '-').slice(0, 10) }}</span>
              <span v-if="t['数量']">· {{ t['数量'] }}股</span>
              <span v-if="t['价格'] != null">@ ${{ Number(t['价格']).toFixed(2) }}</span>
            </div>
          </div>
        </div>

        <div v-if="!paginatedRows.length" class="py-12 text-center text-slate-400 dark:text-slate-500 text-xs">
          无交易记录
        </div>
      </div>

      <!-- 桌面端表格主体 -->
      <div v-else class="overflow-x-auto w-full">
        <table class="w-full min-w-[980px] text-left text-xs border-collapse table-fixed">
          <thead class="bg-slate-100/80 dark:bg-slate-700/50 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 font-medium uppercase tracking-wider">
            <tr>
              <!-- 动态字段列头 -->
              <th
                v-for="h in displayHeaders"
                :key="h"
                @click="sortTable('tx', h)"
                :style="{ width: columnWidthPercentages[h] }"
                :class="[
                  'py-2.5 px-2 sortable hover:text-slate-800 dark:hover:text-slate-200 transition select-none',
                  getColAlign(h)
                ]"
              >
                <div :class="['flex items-center gap-0.5', getColAlign(h) === 'text-right' ? 'justify-end' : (getColAlign(h) === 'text-center' ? 'justify-center' : 'justify-start')]">
                  <span class="truncate" :title="h">{{ getHeaderLabel(h) }}</span>
                  <span :class="['text-[10px] shrink-0', sortState.tx.key === h ? 'text-slate-900 dark:text-slate-100 font-bold' : 'opacity-40']">
                    {{ getSortIcon(h) }}
                  </span>
                </div>
              </th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100 dark:divide-slate-700/50 font-mono-num text-slate-700 dark:text-slate-300">
            <tr
              v-for="(t, index) in paginatedRows"
              :key="`${t['日期'] || ''}|${t['代码'] || ''}|${t['交易类型'] || ''}|${t['净额'] ?? ''}|${index}`"
              class="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors group"
            >
              <!-- 动态数据单元格 (自动折叠截断，hover 显示完整内容) -->
              <td
                v-for="col in headerMetaList"
                :key="col.name"
                :class="[
                  'py-2.5 px-2 overflow-hidden',
                  col.align
                ]"
              >
                <!-- 1. 标的代码列：支持点击查看详情弹窗，溢出省略 -->
                <template v-if="col.isSymbol && (t[col.name] || t['代码'])">
                  <button
                    @click="openDetailModal(getUnderlyingSymbol(t[col.name] || t['代码']))"
                    class="font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 hover:underline inline-flex items-center gap-0.5 max-w-full truncate transition-colors cursor-pointer"
                    :title="String(t[col.name] || t['代码'])"
                  >
                    <span v-if="compiledHighlightRegex" class="truncate" v-html="highlightKeyword(String(t[col.name] || t['代码']), filterState.symbol)"></span>
                    <span v-else class="truncate">{{ t[col.name] || t['代码'] }}</span>
                  </button>
                </template>

                <!-- 交易类型列 -->
                <template v-else-if="col.isType">
                  <span
                    :class="['px-1.5 py-0.5 rounded text-[10px] font-medium inline-block truncate max-w-full border', getBadgeStyle(t[col.name] || t['交易类型'])]"
                    :title="t[col.name] || t['交易类型'] || '-'"
                  >
                    {{ t[col.name] || t['交易类型'] || '-' }}
                  </span>
                </template>

                <!-- 3. 普通字段：溢出自动截断折叠，Hover tooltip 提示完整内容 -->
                <template v-else>
                  <div class="truncate" :title="getDisplayValue(t, col.name)">
                    <span v-if="compiledHighlightRegex" v-html="highlightKeyword(getFormattedDisplayValue(t, col.name), filterState.symbol)"></span>
                    <span v-else>{{ getFormattedDisplayValue(t, col.name) }}</span>
                  </div>
                </template>
              </td>
            </tr>

            <!-- 空状态 -->
            <tr v-if="!paginatedRows.length">
              <td :colspan="displayHeaders.length" class="py-12 text-center text-slate-400 dark:text-slate-500">
                <div class="space-y-2">
                  
                  <p>无交易记录</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 分页控件 -->
      <Pagination
        :total-items="displayTransactions.length"
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useLedger } from '../../composables/useLedger';
import { useIsMobile } from '../../composables/useIsMobile';
import { getUnderlyingSymbol } from '../../utils/parser';
import { escapeHtml } from '../../utils/sanitize';
import Pagination from '../common/Pagination.vue';

const isMobile = useIsMobile();
const {
  activeFilteredTrades,
  displayTransactions,
  rawCSVHeaders,
  filterState,
  sortTable,
  getSortIcon: getSortIconFromLedger,
  sortState,
  openDetailModal
} = useLedger();

// 默认兜底列头 (未上传文件或空表头时使用)
const defaultHeaders = [
  '日期', '账户', '说明', '交易类型', '代码', '数量',
  '价格', 'Price Currency', '总额', '佣金', '净额'
];

// 动态全量展示表头：若从 CSV 提取到了表头则优先展示 CSV 所有原样列
const displayHeaders = computed(() => {
  return rawCSVHeaders.value && rawCSVHeaders.value.length > 0
    ? rawCSVHeaders.value
    : defaultHeaders;
});

// 预计算表头元信息（对齐、代码列、类型列），避免每行每列在模板中重复正则测试
const headerMetaList = computed(() =>
  displayHeaders.value.map((name) => ({
    name,
    align: getColAlign(name),
    isSymbol: isSymbolCol(name),
    isType: isTypeCol(name)
  }))
);

// 对齐方式判断
function getColAlign(header: string): string {
  const h = header.trim().toLowerCase();
  if (/^(type|交易类型|分类|action|currency|price\s*currency|货币|币种)$/i.test(h)) return 'text-center';
  if (isNumericCol(header)) return 'text-right';
  return 'text-left';
}

function isSymbolCol(header: string): boolean {
  return /^(symbol|代码|标的代码|underlying)$/i.test(header.trim());
}

function isTypeCol(header: string): boolean {
  return /^(type|交易类型|分类|action)$/i.test(header.trim());
}

function isNumericCol(header: string): boolean {
  return /^(quantity|price|amount|commission|net|proceeds|basis|p\/l|数量|价格|总额|佣金|净额|收益|成本)$/i.test(header.trim());
}

function getHeaderLabel(header: string): string {
  const h = header.trim().toLowerCase();
  if (/^(price\s*currency|currency)$/i.test(h)) return '币种';
  return header;
}

function getDisplayValue(row: any, header: string): string {
  if (!row) return '-';
  if (row.rawRow && row.rawRow[header] !== undefined && row.rawRow[header] !== '') {
    return String(row.rawRow[header]);
  }
  if (row[header] !== undefined && row[header] !== null && row[header] !== '') {
    return String(row[header]);
  }
  return '-';
}

function getFormattedDisplayValue(row: any, header: string): string {
  const raw = getDisplayValue(row, header);
  if (raw === '-') return raw;
  const h = header.trim().toLowerCase();
  if (/^(commission|佣金)$/i.test(h)) {
    const num = Number(raw);
    if (Number.isFinite(num)) return num.toFixed(2);
  } else if (/^(amount|net|proceeds|总额|净额|收益|成本)$/i.test(h)) {
    const num = Number(raw);
    if (Number.isFinite(num)) return num.toFixed(2);
  }
  return raw;
}

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (sharedMeasureCtx) return sharedMeasureCtx;
  try {
    const canvas = document.createElement('canvas');
    sharedMeasureCtx = canvas.getContext('2d');
    if (sharedMeasureCtx) {
      sharedMeasureCtx.font = '12px "JetBrains Mono", Inter, system-ui, sans-serif';
    }
  } catch {
    sharedMeasureCtx = null;
  }
  return sharedMeasureCtx;
}

// 动态计算列宽分配（基于过滤后前 60 行，避免点击排序时重复创建 canvas 重算）
const columnWidthPercentages = computed<Record<string, string>>(() => {
  const headers = displayHeaders.value;
  if (!headers.length) return {};

  const sampleRows = activeFilteredTrades.value.slice(0, 60);
  const ctx = getMeasureCtx();

  const measureTextWidth = (text: any): number => {
    if (text === null || text === undefined || text === '') return 0;
    const str = String(text);
    if (ctx) {
      return ctx.measureText(str).width;
    }
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      w += str.charCodeAt(i) > 255 ? 12 : 7.2;
    }
    return w;
  };

  // 3. 计算各列最大测量宽度，并针对业务场景执行极值平滑约束 (Clamp)
  const rawWeights: Record<string, number> = {};
  let sumWeights = 0;

  headers.forEach(h => {
    // 基础宽度：表头文字 + 排序按钮空间 + 内边距
    let maxW = measureTextWidth(h) + 26;

    // 扫描样本行内容测量最长单元格
    for (const r of sampleRows) {
      const val = getDisplayValue(r, h);
      const cellW = measureTextWidth(val) + 16;
      if (cellW > maxW) maxW = cellW;
    }

    // 针对字段特性执行极值平滑约束，防止“说明”等长字段非线性膨胀
    let weight = maxW;
    const hLower = h.toLowerCase();
    if (/^(description|说明|描述)$/i.test(hLower)) {
      // 说明列：压缩权重在 100~135 区间，刚好适度展示，绝不喧宾夺主
      weight = Math.min(Math.max(weight * 0.75, 100), 135);
    } else if (/^(date|日期|trade\s*date)$/i.test(hLower)) {
      weight = Math.min(Math.max(weight, 82), 92);
    } else if (/^(account|账户)$/i.test(hLower)) {
      weight = Math.min(Math.max(weight, 70), 80);
    } else if (/^(type|交易类型|分类|action)$/i.test(hLower)) {
      weight = Math.min(Math.max(weight, 62), 92);
    } else if (/^(symbol|代码|标的代码|underlying)$/i.test(hLower)) {
      weight = Math.min(Math.max(weight, 92), 120);
    } else if (/^(currency|price\s*currency|货币|币种)$/i.test(hLower)) {
      weight = Math.min(Math.max(weight, 46), 56);
    } else if (isNumericCol(h)) {
      weight = Math.min(Math.max(weight, 64), 86);
    } else {
      weight = Math.min(Math.max(weight, 60), 100);
    }

    rawWeights[h] = weight;
    sumWeights += weight;
  });

  // 归一化为百分比列宽
  const percentages: Record<string, string> = {};
  headers.forEach(h => {
    percentages[h] = ((rawWeights[h] / sumWeights) * 100).toFixed(2) + '%';
  });

  return percentages;
});

function getSortIcon(key: string) {
  return getSortIconFromLedger('tx', key);
}

const currentPage = ref(1);
const pageSize = ref(20);

// 计算当前筛选结果中包含的不重复有效标的数（基于排序前列表，排序不重复统计）
const uniqueSymbolCount = computed(() => {
  const set = new Set<string>();
  activeFilteredTrades.value.forEach(t => {
    const sym = getUnderlyingSymbol(t['代码']);
    if (sym && !sym.startsWith('(出入金')) {
      set.add(sym);
    }
  });
  return set.size;
});

const compiledHighlightRegex = computed(() => {
  const kw = filterState.symbol.trim();
  if (!kw) return null;
  const escapedKw = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(${escapedKw})`, 'gi');
});

// 关键词高亮（分段转义，防止 CSV 内容触发 XSS）
function highlightKeyword(text: string, _kw: string) {
  const str = String(text ?? '');
  if (!str) return '';
  const regex = compiledHighlightRegex.value;
  if (!regex) return escapeHtml(str);
  return str
    .split(regex)
    .map((part, idx) =>
      idx % 2 === 1
        ? `<mark class="bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-slate-100 px-1 rounded font-bold">${escapeHtml(part)}</mark>`
        : escapeHtml(part)
    )
    .join('');
}

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return displayTransactions.value.slice(start, start + pageSize.value);
});

watch(pageSize, () => {
  currentPage.value = 1;
});

function getBadgeStyle(type: string | undefined) {
  if (type === '买' || type === 'Buy') return 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-700/60';
  if (type === '卖' || type === 'Sell') return 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-700/60';
  if (type === '被行权' || type === '行权' || type === 'Assigned' || type === 'Exercised') return 'bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-700/60';
  return 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200/60 dark:border-slate-700';
}
</script>
