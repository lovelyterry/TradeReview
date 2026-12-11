<template>
  <div ref="wrapRef" class="overflow-hidden whitespace-nowrap min-w-0">
    <span
      ref="innerRef"
      class="inline-block whitespace-nowrap max-w-full truncate align-bottom"
      :style="fittedFontSize ? { fontSize: fittedFontSize } : undefined"
    >
      {{ text }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';

const props = defineProps<{
  text: string;
}>();

const wrapRef = ref<HTMLElement | null>(null);
const innerRef = ref<HTMLElement | null>(null);
const fittedFontSize = ref<string>('');

let ro: ResizeObserver | null = null;
let rafId: number | null = null;
let lastWidth = -1;
let measuredText = '';
let cachedNaturalWidth = 0;
let cachedBasePx = 11;

function measureNatural(inner: HTMLElement) {
  const prevFontSize = inner.style.fontSize;
  const prevMaxWidth = inner.style.maxWidth;
  inner.style.fontSize = '';
  inner.style.maxWidth = 'none';
  cachedBasePx = parseFloat(getComputedStyle(inner).fontSize) || 11;
  cachedNaturalWidth = inner.scrollWidth;
  inner.style.fontSize = prevFontSize;
  inner.style.maxWidth = prevMaxWidth;
  measuredText = props.text;
}

function measure() {
  const wrap = wrapRef.value;
  const inner = innerRef.value;
  if (!wrap || !inner) return;

  const available = wrap.clientWidth;
  if (available <= 0) return;

  const textChanged = props.text !== measuredText;
  if (!textChanged && available === lastWidth) return;
  lastWidth = available;

  if (textChanged) {
    measureNatural(inner);
  }

  if (cachedNaturalWidth > available && cachedNaturalWidth > 0) {
    const scaled = Math.floor(((cachedBasePx * available) / cachedNaturalWidth) * 10) / 10;
    fittedFontSize.value = scaled > 0 && scaled < cachedBasePx ? `${scaled}px` : '';
  } else {
    fittedFontSize.value = '';
  }
}

function scheduleMeasure() {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    measure();
  });
}

watch(
  () => props.text,
  () => {
    void nextTick(scheduleMeasure);
  }
);

onMounted(() => {
  void nextTick(measure);
  if (wrapRef.value && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(scheduleMeasure);
    ro.observe(wrapRef.value);
  }
});

onUnmounted(() => {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  ro?.disconnect();
  ro = null;
});
</script>
