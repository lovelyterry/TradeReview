import { onMounted, onUnmounted, nextTick, watch, type Ref } from 'vue';
import * as echarts from 'echarts/core';
import type { EChartsOption } from 'echarts';
import { LineChart, BarChart, CandlestickChart, HeatmapChart, PieChart, CustomChart, ScatterChart, RadarChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  VisualMapComponent,
  CalendarComponent,
  MarkPointComponent,
  MarkLineComponent,
  AxisPointerComponent
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
  LineChart,
  BarChart,
  CandlestickChart,
  HeatmapChart,
  PieChart,
  CustomChart,
  ScatterChart,
  RadarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  VisualMapComponent,
  CalendarComponent,
  MarkPointComponent,
  MarkLineComponent,
  AxisPointerComponent,
  CanvasRenderer
]);

export function useECharts(
  elRef: Ref<HTMLElement | null>,
  optionsRef?: Ref<EChartsOption | null>,
  onClick?: (params: any) => void,
  onAxisPointer?: (dataIndex: number | null) => void
) {
  let chartInstance: echarts.ECharts | null = null;
  let pendingOption: EChartsOption | null = null;
  let pendingNotMerge = true;
  let hasPendingOption = false;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  let resizeObserver: ResizeObserver | null = null;

  function isVisible(el: HTMLElement | null): el is HTMLElement {
    return !!el && el.clientWidth > 0 && el.clientHeight > 0;
  }

  function bindEvents() {
    if (!chartInstance) return;
    if (onClick) {
      chartInstance.off('click');
      chartInstance.on('click', onClick);
    }
    if (onAxisPointer) {
      chartInstance.off('updateAxisPointer');
      chartInstance.off('globalout');
      chartInstance.on('updateAxisPointer', (ev: any) => {
        const info = ev?.axesInfo?.[0];
        const idx = typeof info?.value === 'number' ? info.value : null;
        onAxisPointer(idx);
      });
      chartInstance.on('globalout', () => {
        onAxisPointer(null);
      });
    }
  }

  async function renderChart() {
    await nextTick();
    const el = elRef.value;
    if (!isVisible(el)) return;

    if (chartInstance && chartInstance.getDom() !== el) {
      chartInstance.dispose();
      chartInstance = null;
    }

    let newlyCreated = false;
    if (!chartInstance) {
      chartInstance = echarts.init(el);
      bindEvents();
      newlyCreated = true;
    }

    const opt = optionsRef?.value ?? pendingOption;
    if (opt) {
      hasPendingOption = false;
      chartInstance.setOption(opt, pendingNotMerge);
      if (newlyCreated) {
        // 仅在首次初始化实例且容器尺寸发生变化时才触发一次 resize
        requestAnimationFrame(() => {
          const cur = elRef.value;
          if (chartInstance && isVisible(cur)) {
            if (cur.clientWidth !== chartInstance.getWidth() || cur.clientHeight !== chartInstance.getHeight()) {
              chartInstance.resize({ animation: { duration: 0 } });
            }
          }
        });
      }
    }
  }

  function setOption(opt: EChartsOption, notMerge = true) {
    pendingOption = opt;
    pendingNotMerge = notMerge;
    const el = elRef.value;
    if (chartInstance && isVisible(el) && chartInstance.getDom() === el) {
      hasPendingOption = false;
      chartInstance.setOption(opt, notMerge);
    } else {
      hasPendingOption = true;
      renderChart();
    }
  }

  function handleResize() {
    const el = elRef.value;
    if (!isVisible(el)) return;
    if (!chartInstance || hasPendingOption) {
      renderChart();
      return;
    }
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      const cur = elRef.value;
      if (
        chartInstance &&
        isVisible(cur) &&
        (cur.clientWidth !== chartInstance.getWidth() || cur.clientHeight !== chartInstance.getHeight())
      ) {
        chartInstance.resize({ animation: { duration: 0 } });
      }
    }, 100);
  }

  function observeElement(el: HTMLElement | null) {
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        handleResize();
      });
      resizeObserver.observe(el);
    }
  }

  if (optionsRef) {
    watch(optionsRef, () => {
      pendingNotMerge = true;
      hasPendingOption = true;
      renderChart();
    });
  }

  watch(elRef, (el) => {
    observeElement(el);
    if (!el && chartInstance) {
      chartInstance.dispose();
      chartInstance = null;
      return;
    }
    if (el) {
      renderChart();
    }
  });

  onMounted(() => {
    observeElement(elRef.value);
    renderChart();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', handleResize);
    }
  });

  onUnmounted(() => {
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (resizeTimer) clearTimeout(resizeTimer);
    if (typeof ResizeObserver === 'undefined') {
      window.removeEventListener('resize', handleResize);
    }
    if (chartInstance) {
      chartInstance.dispose();
      chartInstance = null;
    }
  });

  return {
    getChartInstance: () => chartInstance,
    setOption,
    resize: handleResize
  };
}
