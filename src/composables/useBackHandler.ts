import { watch, onUnmounted, type WatchSource } from 'vue';

interface BackEntry {
  id: symbol;
  onBack: () => void;
}

const backStack: BackEntry[] = [];
let listenerAttached = false;
let suppressNextPop = false;

function handlePopState() {
  if (suppressNextPop) {
    suppressNextPop = false;
    return;
  }
  const top = backStack.pop();
  if (top) {
    top.onBack();
  }
}

function ensureListener() {
  if (!listenerAttached && typeof window !== 'undefined') {
    window.addEventListener('popstate', handlePopState);
    listenerAttached = true;
  }
}

/**
 * 将移动端二级页或全屏弹窗接入浏览器/Android 系统返回栈：
 * 打开时 pushState，系统返回/侧滑时优先触发 onBack 而不直接退出应用。
 */
export function useBackHandler(source: WatchSource<boolean>, onBack: () => void) {
  ensureListener();
  let activeId: symbol | null = null;

  function releaseFromStack() {
    if (!activeId) return;
    const idx = backStack.findIndex(e => e.id === activeId);
    activeId = null;
    if (idx !== -1) {
      backStack.splice(idx, 1);
      // 仅当由 UI 按钮主动关闭且栈顶仍在历史记录中时回退一步
      if (typeof window !== 'undefined' && window.history.state?.__appBack) {
        suppressNextPop = true;
        window.history.back();
      }
    }
  }

  const stop = watch(
    source,
    (active) => {
      if (active) {
        if (activeId) return;
        const id = Symbol('back');
        activeId = id;
        backStack.push({ id, onBack });
        if (typeof window !== 'undefined') {
          window.history.pushState({ __appBack: true }, '');
        }
      } else {
        releaseFromStack();
      }
    },
    { flush: 'sync' }
  );

  onUnmounted(() => {
    stop();
    releaseFromStack();
  });
}
