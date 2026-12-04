<template>
  <div
    :class="[
      fullWidth ? 'grid w-full' : 'inline-grid',
      'grid-flow-col auto-cols-fr p-0.5 rounded-lg bg-slate-100 dark:bg-slate-700/80 border border-slate-200/70 dark:border-slate-600/70 gap-0.5 select-none',
      size === 'xs' ? 'text-[10.5px] sm:text-[10px]' : 'text-[11px]'
    ]"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      @click="$emit('update:modelValue', opt.value)"
      :class="[
        'rounded-md transition cursor-pointer text-center whitespace-nowrap font-medium',
        size === 'xs' ? 'px-1.5 sm:px-2 py-1 sm:py-0.5' : 'px-2 py-1',
        uppercase ? 'uppercase font-mono font-semibold' : '',
        modelValue === opt.value
          ? ['bg-white dark:bg-slate-800 shadow-2xs font-semibold', opt.activeClass || 'text-slate-900 dark:text-white']
          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
      ]"
    >
      {{ opt.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
export interface SegmentedOption {
  value: string;
  label: string;
  activeClass?: string;
}

withDefaults(
  defineProps<{
    modelValue: string;
    options: readonly SegmentedOption[];
    size?: 'xs' | 'sm';
    fullWidth?: boolean;
    uppercase?: boolean;
  }>(),
  {
    size: 'sm',
    fullWidth: false,
    uppercase: false
  }
);

defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();
</script>
