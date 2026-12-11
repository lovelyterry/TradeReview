<template>
  <div class="bg-white dark:bg-[#1C1C1E] p-2.5 sm:p-3.5 rounded-[16px] shadow-[0_0.5px_0_0_rgba(0,0,0,0.04),0_2px_8px_rgba(0,0,0,0.04)] dark:shadow-none dark:border dark:border-white/[0.08]">
    <!-- 过滤器布局 -->
    <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 xl:gap-3">
      <!-- 常用筛选选项 -->
      <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 flex-1 min-w-0">
        <!-- 1. 标的代码检索 -->
        <div class="relative col-span-2 sm:col-span-1 sm:flex-1 sm:min-w-[130px] xl:flex-initial xl:w-40 shrink-0">
          <input
            type="text"
            v-model="symbolInput"
            @input="debouncedApplyFilters"
            placeholder="搜索代码"
            class="w-full text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[10px] pl-7 pr-2.5 py-1.5 text-black dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 transition"
          >
          <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2 text-slate-400">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        <!-- 2. 自定义日期区间选择器 -->
        <div class="col-span-2 sm:col-span-1 sm:flex-[1.5] sm:min-w-[200px] xl:flex-initial xl:w-56 shrink-0">
          <DateRangePicker
            v-model:startDate="filterState.startDate"
            v-model:endDate="filterState.endDate"
            @change="applyFilters"
          />
        </div>

        <!-- 3. 交易分类 -->
        <div
          :class="[
            'relative sm:flex-1 sm:min-w-[110px] xl:flex-initial xl:w-32 shrink-0',
            accountOptions.length > 1 ? 'col-span-1' : 'col-span-2 sm:col-span-1'
          ]"
        >
          <select
            v-model="filterState.tradeType"
            @change="applyFilters"
            class="w-full text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[10px] px-2.5 py-1.5 text-black dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 transition appearance-none cursor-pointer pr-7 truncate"
          >
            <option value="all">全部分类</option>
            <option v-for="tType in tradeTypeOptions" :key="tType" :value="tType">{{ tType }}</option>
          </select>
          <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        <!-- 4. 交易账户 (多账户时显示) -->
        <div v-if="accountOptions.length > 1" class="relative col-span-1 sm:flex-1 sm:min-w-[110px] xl:flex-initial xl:w-32 shrink-0">
          <select
            v-model="filterState.account"
            @change="applyFilters"
            class="w-full text-xs bg-[#767680]/[0.10] dark:bg-[#2C2C2E] border-0 rounded-[10px] px-2.5 py-1.5 text-black dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 transition appearance-none cursor-pointer pr-7 truncate"
          >
            <option value="all">全部账户</option>
            <option v-for="acc in accountOptions" :key="acc" :value="acc">{{ acc }}</option>
          </select>
          <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>

      <!-- 右侧/下排：快捷时间 Pills 与 重置按钮组 -->
      <div class="w-full xl:w-auto flex items-stretch justify-between xl:justify-end gap-2 shrink-0 pt-2 xl:pt-0 border-t-[0.5px] border-black/[0.08] dark:border-white/[0.08] xl:border-t-0">
        <!-- 快捷时间范围 -->
        <div class="flex flex-wrap sm:flex-nowrap items-center bg-[#767680]/[0.12] dark:bg-[#767680]/[0.28] p-[2px] rounded-[9px] gap-[2px] flex-1 min-w-0 xl:flex-initial">
          <button
            v-for="btn in quickDateBtns"
            :key="btn.type"
            @click="selectQuickDate(btn.type)"
            :class="[
              'flex-1 xl:flex-initial text-center px-2 py-1 rounded-[7px] text-[11px] transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.97]',
              activeQuickDate === btn.type
                ? 'bg-white dark:bg-[#636366] text-black dark:text-white shadow-[0_2px_5px_rgba(0,0,0,0.10),0_0.5px_1px_rgba(0,0,0,0.06)] dark:shadow-[0_2px_4px_rgba(0,0,0,0.4)] font-semibold'
                : 'text-[#3C3C43]/65 dark:text-[#EBEBF5]/60 font-normal hover:text-black dark:hover:text-white'
            ]"
          >
            {{ btn.label }}
          </button>
        </div>

        <!-- 重置按钮 -->
        <button
          @click="onReset"
          class="px-2.5 py-1 text-xs text-[#6C6C70] dark:text-[#98989F] hover:text-[#007AFF] dark:hover:text-[#0A84FF] bg-[#767680]/[0.10] dark:bg-[#2C2C2E] hover:bg-[#007AFF]/12 rounded-[10px] transition font-medium flex items-center justify-center gap-1 cursor-pointer shrink-0 active:scale-[0.97]"
          title="重置所有过滤器"
        >
          <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
          </svg>
          <span>重置</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue';
import { useLedger } from '../../composables/useLedger';
import DateRangePicker from '../common/DateRangePicker.vue';

const { filterState, accountOptions, tradeTypeOptions, applyFilters, resetFilters, setQuickDateRange } = useLedger();

const activeQuickDate = ref<'all' | 'ytd' | '3m' | '1m' | '1w' | 'today'>('all');

const quickDateBtns = [
  { type: 'all' as const, label: '全部' },
  { type: 'ytd' as const, label: '今年' },
  { type: '3m' as const, label: '近3月' },
  { type: '1m' as const, label: '近1月' },
  { type: '1w' as const, label: '近1周' },
  { type: 'today' as const, label: '当日' }
];

function selectQuickDate(type: 'all' | 'ytd' | '3m' | '1m' | '1w' | 'today') {
  activeQuickDate.value = type;
  setQuickDateRange(type);
}

const symbolInput = ref(filterState.symbol);
watch(
  () => filterState.symbol,
  (v) => {
    if (v !== symbolInput.value) symbolInput.value = v;
  }
);

function onReset() {
  activeQuickDate.value = 'all';
  symbolInput.value = '';
  resetFilters();
}

let timer: ReturnType<typeof setTimeout> | null = null;
function debouncedApplyFilters() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    filterState.symbol = symbolInput.value;
    applyFilters();
  }, 250);
}

onUnmounted(() => {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
});
</script>
