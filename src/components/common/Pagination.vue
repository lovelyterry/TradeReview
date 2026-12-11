<template>
  <div class="px-3 sm:px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-700/60 bg-slate-50/50 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
    <!-- 左侧统计与每页条数选择（移动端左右撑满，桌面端紧凑同行） -->
    <div class="flex items-center justify-between sm:justify-start gap-2.5 text-slate-500 dark:text-slate-400">
      <span class="whitespace-nowrap font-mono-num">
        {{ startItem }}-{{ endItem }} <span class="text-slate-400">/</span> 共 <b class="text-slate-800 dark:text-slate-200">{{ totalItems }}</b> 条
      </span>
      <select
        :value="pageSize"
        @change="$emit('update:pageSize', Number(($event.target as HTMLSelectElement).value))"
        class="bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-600 rounded-md px-2 py-1 text-[11px] font-mono-num focus:outline-none focus:border-blue-500 cursor-pointer"
        title="每页显示条数"
      >
        <option :value="10">10 条/页</option>
        <option :value="20">20 条/页</option>
        <option :value="50">50 条/页</option>
        <option :value="100">100 条/页</option>
      </select>
    </div>

    <!-- 右侧分页控制按钮（移动端自适应 5 列防极窄屏溢出，桌面端紧凑右对齐） -->
    <div class="grid grid-cols-[1fr_1fr_auto_1fr_1fr] sm:flex items-center gap-1 sm:gap-1.5 w-full sm:w-auto">
      <button
        @click="$emit('update:currentPage', 1)"
        :disabled="currentPage <= 1"
        class="px-1 sm:px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition font-medium text-center text-[11px] sm:text-xs whitespace-nowrap cursor-pointer"
      >
        首页
      </button>
      <button
        @click="$emit('update:currentPage', currentPage - 1)"
        :disabled="currentPage <= 1"
        class="px-1 sm:px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition font-medium text-center text-[11px] sm:text-xs whitespace-nowrap cursor-pointer"
      >
        上一页
      </button>

      <span class="px-1.5 sm:px-2 font-mono-num font-semibold text-slate-700 dark:text-slate-300 text-center text-[11px] sm:text-xs whitespace-nowrap">
        {{ currentPage }} / {{ totalPages || 1 }}
      </span>

      <button
        @click="$emit('update:currentPage', currentPage + 1)"
        :disabled="currentPage >= totalPages"
        class="px-1 sm:px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition font-medium text-center text-[11px] sm:text-xs whitespace-nowrap cursor-pointer"
      >
        下一页
      </button>
      <button
        @click="$emit('update:currentPage', totalPages)"
        :disabled="currentPage >= totalPages"
        class="px-1 sm:px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition font-medium text-center text-[11px] sm:text-xs whitespace-nowrap cursor-pointer"
      >
        末页
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  totalItems: number;
  currentPage: number;
  pageSize: number;
}>();

defineEmits(['update:currentPage', 'update:pageSize']);

const totalPages = computed(() => Math.ceil(props.totalItems / props.pageSize));
const startItem = computed(() => props.totalItems ? (props.currentPage - 1) * props.pageSize + 1 : 0);
const endItem = computed(() => Math.min(props.currentPage * props.pageSize, props.totalItems));
</script>
