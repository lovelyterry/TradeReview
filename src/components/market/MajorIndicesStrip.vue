<template>
  <div class="relative px-2.5 sm:px-4 py-2.5 border-b-[0.5px] border-[#C6C6C8]/45 dark:border-[#38383A] bg-[#F2F2F7]/60 dark:bg-black/40 font-mono-num group/strip">
    <button
      v-show="canScrollLeft"
      type="button"
      @click="scrollStrip(-260)"
      class="hidden sm:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 items-center justify-center rounded-full bg-white/95 dark:bg-[#2C2C2E]/95 backdrop-blur-md border border-black/[0.08] dark:border-white/[0.1] shadow-[0_2px_8px_rgba(0,0,0,0.12)] text-black dark:text-white hover:text-[#007AFF] dark:hover:text-[#0A84FF] cursor-pointer transition opacity-85 hover:opacity-100"
      title="向左滚动指数"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 18 9 12 15 6"/></svg>
    </button>
    <div
      ref="indicesStripRef"
      @mousedown="onIndicesMouseDown"
      @mousemove="onIndicesMouseMove"
      @mouseup="onIndicesMouseUp"
      @mouseleave="onIndicesMouseUp"
      @wheel="onIndicesWheel"
      @scroll="updateScrollHints"
      :class="[
        'flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 select-none',
        isDraggingIndices ? 'cursor-grabbing' : 'cursor-grab'
      ]"
    >
      <button
        v-for="idxItem in majorIndices"
        :key="idxItem.symbol"
        @click="onCardClick(idxItem.symbol)"
        class="shrink-0 min-w-[140px] sm:min-w-[152px] px-2.5 py-2 rounded-[12px] border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-[#007AFF]/50 dark:hover:border-[#0A84FF]/50 text-left transition cursor-pointer flex items-center justify-between gap-2 active:scale-[0.98]"
      >
        <div class="min-w-0">
          <div class="flex items-center gap-1 min-w-0">
            <span class="px-1 py-px rounded text-[9px] font-sans font-bold bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 shrink-0">
              {{ idxItem.region }}
            </span>
            <span class="text-[11px] font-sans font-semibold text-slate-600 dark:text-slate-300 truncate">
              {{ idxItem.label }}
            </span>
          </div>
          <div class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
            {{ formatIndexValue(idxItem, quotesMap[idxItem.symbol]?.price) }}
          </div>
        </div>
        <span
          v-if="quotesMap[idxItem.symbol]?.changePercent != null"
          :class="[
            'text-[10px] sm:text-[11px] font-bold px-1.5 py-0.5 rounded text-white shrink-0',
            quotesMap[idxItem.symbol].changePercent! >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
          ]"
        >
          {{ calcDisplayChangePct(quotesMap[idxItem.symbol].changePercent)! >= 0 ? '+' : '' }}{{ calcDisplayChangePct(quotesMap[idxItem.symbol].changePercent)!.toFixed(2) }}%
        </span>
      </button>
    </div>
    <button
      v-show="canScrollRight"
      type="button"
      @click="scrollStrip(260)"
      class="hidden sm:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 items-center justify-center rounded-full bg-white/95 dark:bg-[#2C2C2E]/95 backdrop-blur-md border border-black/[0.08] dark:border-white/[0.1] shadow-[0_2px_8px_rgba(0,0,0,0.12)] text-black dark:text-white hover:text-[#007AFF] dark:hover:text-[#0A84FF] cursor-pointer transition opacity-85 hover:opacity-100"
      title="向右滚动指数"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="9 18 15 12 9 6"/></svg>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useQuotes } from '../../composables/useQuotes';
import { useSettings } from '../../composables/useSettings';

export interface IndexItem {
  symbol: string;
  label: string;
  region: string;
  isEtf?: boolean;
}

defineProps<{
  majorIndices: IndexItem[];
}>();

const emit = defineEmits<{
  (e: 'select', symbol: string): void;
}>();

const { quotesMap } = useQuotes();
const { calcDisplayChangePct } = useSettings();

const indicesStripRef = ref<HTMLElement | null>(null);
const isDraggingIndices = ref(false);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);
let indicesDragStartX = 0;
let indicesDragStartScrollLeft = 0;
let indicesDidDrag = false;

function updateScrollHints() {
  const el = indicesStripRef.value;
  if (!el) return;
  canScrollLeft.value = el.scrollLeft > 4;
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
}

function scrollStrip(delta: number) {
  const el = indicesStripRef.value;
  if (!el) return;
  el.scrollBy({ left: delta, behavior: 'smooth' });
}

let scrollHintRaf: number | null = null;
function scheduleUpdateScrollHints() {
  if (scrollHintRaf !== null) return;
  scrollHintRaf = requestAnimationFrame(() => {
    scrollHintRaf = null;
    updateScrollHints();
  });
}

onMounted(() => {
  requestAnimationFrame(updateScrollHints);
  window.addEventListener('resize', scheduleUpdateScrollHints);
});

onUnmounted(() => {
  window.removeEventListener('resize', scheduleUpdateScrollHints);
  if (scrollHintRaf !== null) {
    cancelAnimationFrame(scrollHintRaf);
    scrollHintRaf = null;
  }
});

function onIndicesMouseDown(e: MouseEvent) {
  if (e.button !== 0 || !indicesStripRef.value) return;
  isDraggingIndices.value = true;
  indicesDidDrag = false;
  indicesDragStartX = e.clientX;
  indicesDragStartScrollLeft = indicesStripRef.value.scrollLeft;
}

function onIndicesMouseMove(e: MouseEvent) {
  if (!isDraggingIndices.value || !indicesStripRef.value) return;
  const dx = e.clientX - indicesDragStartX;
  if (Math.abs(dx) > 5) indicesDidDrag = true;
  indicesStripRef.value.scrollLeft = indicesDragStartScrollLeft - dx;
}

function onIndicesMouseUp() {
  isDraggingIndices.value = false;
}

function onIndicesWheel(e: WheelEvent) {
  const el = indicesStripRef.value;
  if (!el || el.scrollWidth <= el.clientWidth) return;
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault();
    el.scrollLeft += e.deltaY;
  }
}

function onCardClick(sym: string) {
  if (indicesDidDrag) {
    indicesDidDrag = false;
    return;
  }
  emit('select', sym);
}

function formatIndexValue(item: IndexItem, price?: number | null): string {
  if (price == null || !Number.isFinite(price)) return '--';
  return item.isEtf ? `$${price.toFixed(2)}` : price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
</script>
