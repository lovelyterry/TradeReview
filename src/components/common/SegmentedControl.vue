<template>
  <div
    :class="[
      fullWidth ? 'grid w-full' : 'inline-grid',
      'grid-flow-col auto-cols-fr p-[2px] rounded-[9px] bg-[#767680]/[0.12] dark:bg-[#767680]/[0.28] gap-[2px] select-none',
      size === 'xs' ? 'text-[11px] sm:text-[10.5px]' : 'text-[12px]'
    ]"
  >
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      @click="$emit('update:modelValue', opt.value)"
      :class="[
        'rounded-[7px] transition-all duration-200 cursor-pointer text-center whitespace-nowrap active:scale-[0.97]',
        size === 'xs' ? 'px-1.5 sm:px-2 py-1 sm:py-0.5' : 'px-2.5 py-1',
        uppercase ? 'uppercase font-mono font-semibold' : '',
        modelValue === opt.value
          ? [
              'bg-white dark:bg-[#636366] shadow-[0_2px_5px_rgba(0,0,0,0.10),0_0.5px_1px_rgba(0,0,0,0.06)] dark:shadow-[0_2px_4px_rgba(0,0,0,0.4)] font-semibold',
              opt.activeClass || 'text-black dark:text-white'
            ]
          : 'text-[#3C3C43]/65 dark:text-[#EBEBF5]/60 font-normal hover:text-black dark:hover:text-white'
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
