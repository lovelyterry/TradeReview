import type { Directive } from 'vue';

interface DragScrollCleanup {
  cleanup: () => void;
}

const cleanupMap = new WeakMap<HTMLElement, DragScrollCleanup>();

export const dragScrollDirective: Directive<HTMLElement> = {
  mounted(el) {
    let isPointerDown = false;
    let didDrag = false;
    let startX = 0;
    let startScrollLeft = 0;
    let rafId: number | null = null;

    const updateScrollableAttr = () => {
      const canScrollX = el.scrollWidth > el.clientWidth + 1;
      if (canScrollX) {
        if (el.dataset.dragScrollable !== 'true') {
          el.dataset.dragScrollable = 'true';
        }
      } else if (el.dataset.dragScrollable) {
        delete el.dataset.dragScrollable;
      }
    };

    const detachWindowListeners = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (el.scrollWidth <= el.clientWidth + 1) return;
      // Avoid interfering with form controls inside tables
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA|OPTION)$/i.test(target.tagName)) return;

      isPointerDown = true;
      didDrag = false;
      startX = e.clientX;
      startScrollLeft = el.scrollLeft;
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isPointerDown) return;
      const dx = e.clientX - startX;
      if (!didDrag && Math.abs(dx) > 5) {
        didDrag = true;
        el.dataset.dragging = 'true';
      }
      if (didDrag) {
        e.preventDefault();
        el.scrollLeft = startScrollLeft - dx;
      }
    };

    const onMouseUp = () => {
      if (!isPointerDown) return;
      isPointerDown = false;
      detachWindowListeners();
      delete el.dataset.dragging;
      if (didDrag) {
        setTimeout(() => {
          didDrag = false;
        }, 0);
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (didDrag) {
        e.preventDefault();
        e.stopPropagation();
        didDrag = false;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (el.scrollWidth <= el.clientWidth + 1) return;
      if (el.scrollHeight > el.clientHeight + 1) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };

    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(() => {
              rafId = null;
              updateScrollableAttr();
            });
          })
        : null;
    resizeObserver?.observe(el);

    rafId = requestAnimationFrame(() => {
      rafId = null;
      updateScrollableAttr();
    });

    cleanupMap.set(el, {
      cleanup: () => {
        el.removeEventListener('mousedown', onMouseDown);
        detachWindowListeners();
        el.removeEventListener('click', onClickCapture, true);
        el.removeEventListener('wheel', onWheel);
        resizeObserver?.disconnect();
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
    });
  },
  unmounted(el) {
    cleanupMap.get(el)?.cleanup();
    cleanupMap.delete(el);
  }
};
