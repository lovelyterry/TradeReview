import { ref } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

export interface StreamQuotePayload {
  symbol: string;
  price: number;
  ts: number;
  volume?: number | null;
}

export function isTauriEnv(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
  return configured.replace(/\/+$/, '');
}

export function getWsBaseUrl(): string {
  const base = getApiBaseUrl();
  if (base) {
    if (base.startsWith('https://')) return `wss://${base.slice('https://'.length)}`;
    if (base.startsWith('http://')) return `ws://${base.slice('http://'.length)}`;
    return base;
  }
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }
  return 'ws://127.0.0.1:8787';
}

export const apiReady = ref<boolean>(isTauriEnv());
let healthCheckPromise: Promise<boolean> | null = null;

/**
 * 自动探测当前运行环境：
 * - Tauri (PC / Android) 直接返回 true
 * - Web 浏览器则探测 /api/health，以区分「前后端分离模式」与「纯静态离线模式」
 */
export async function detectBackend(force = false): Promise<boolean> {
  if (isTauriEnv()) {
    apiReady.value = true;
    return true;
  }
  if (!force && healthCheckPromise) {
    return healthCheckPromise;
  }

  healthCheckPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/health`, {
        method: 'GET',
        signal: controller.signal
      });
      apiReady.value = res.ok;
      if (!res.ok) healthCheckPromise = null;
      return res.ok;
    } catch {
      apiReady.value = false;
      healthCheckPromise = null;
      return false;
    } finally {
      clearTimeout(timer);
    }
  })();

  return healthCheckPromise;
}

export function isBackendAvailable(): boolean {
  return isTauriEnv() || apiReady.value;
}

// 浏览器环境下启动时自动探测后端可用性
if (!isTauriEnv() && typeof window !== 'undefined') {
  void detectBackend();
}

/**
 * 统一后端调用：Tauri 环境走原生 invoke，浏览器环境走 HTTP POST /api/invoke/:command
 */
export async function callBackend<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  if (isTauriEnv()) {
    return invoke<T>(command, args);
  }

  const res = await fetch(`${getApiBaseUrl()}/api/invoke/${encodeURIComponent(command)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(args ?? {})
  });

  if (!res.ok) {
    let msg = `请求失败 (${res.status})`;
    try {
      const data = await res.json();
      if (data && typeof data.error === 'string' && data.error) {
        msg = data.error;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(msg);
  }

  return (await res.json()) as T;
}

/**
 * 统一实时行情流订阅：Tauri 环境走批量事件监听 + invoke，浏览器环境走 WebSocket /ws/quotes
 */
export async function subscribeQuoteStream(
  symbols: string[],
  onBatch: (payloads: StreamQuotePayload[]) => void
): Promise<() => Promise<void>> {
  if (isTauriEnv()) {
    const unlistenBatch: UnlistenFn = await listen<StreamQuotePayload[]>(
      'quote-stream-batch',
      (event) => {
        if (Array.isArray(event.payload) && event.payload.length > 0) {
          onBatch(event.payload);
        }
      }
    );
    try {
      await invoke('start_quote_stream', { symbols });
    } catch (err) {
      unlistenBatch();
      throw err;
    }
    return async () => {
      unlistenBatch();
      await invoke('stop_quote_stream');
    };
  }

  const ws = new WebSocket(`${getWsBaseUrl()}/ws/quotes`);
  await new Promise<void>((resolve, reject) => {
    const onOpen = () => {
      cleanup();
      ws.send(JSON.stringify({ action: 'start', symbols }));
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error('WebSocket 实时行情连接失败'));
    };
    const cleanup = () => {
      ws.removeEventListener('open', onOpen);
      ws.removeEventListener('error', onErr);
    };
    ws.addEventListener('open', onOpen);
    ws.addEventListener('error', onErr);
  });

  ws.addEventListener('message', (event) => {
    try {
      const parsed = JSON.parse(String(event.data));
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (p): p is StreamQuotePayload =>
            p && typeof p.symbol === 'string' && typeof p.price === 'number'
        );
        if (valid.length > 0) onBatch(valid);
      }
    } catch {
      // ignore malformed message
    }
  });

  return async () => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ action: 'stop' }));
    }
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.close();
    }
  };
}

export interface AppRuntimeInfo {
  version: string;
  os: string;
  arch: string;
}

export interface ReleaseAssetInfo {
  name: string;
  size: number;
  downloadUrl: string;
}

export interface ReleaseInfo {
  tagName: string;
  name: string;
  body: string;
  publishedAt: string;
  htmlUrl: string;
  assets: ReleaseAssetInfo[];
}

export interface UpdateDownloadProgress {
  downloaded: number;
  total?: number | null;
  percent?: number | null;
}

export async function getAppRuntimeInfo(): Promise<AppRuntimeInfo> {
  if (isTauriEnv()) {
    const { invoke } = await import('@tauri-apps/api/core');
    return invoke<AppRuntimeInfo>('get_app_runtime_info');
  }
  return { version: '1.0.0', os: 'web', arch: 'browser' };
}

export async function checkLatestRelease(): Promise<ReleaseInfo> {
  if (isTauriEnv()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<ReleaseInfo>('check_github_release');
    } catch (tauriErr) {
      // Android 端部分代理仅对系统 WebView 生效，Rust reqwest 失败时自动回退到 WebView fetch
      try {
        return await checkLatestReleaseViaFetch();
      } catch {
        throw tauriErr;
      }
    }
  }
  return checkLatestReleaseViaFetch();
}

async function checkLatestReleaseViaFetch(): Promise<ReleaseInfo> {
  const resp = await fetch('https://api.github.com/repos/lovelyterry/TradeReview/releases/latest', {
    headers: { Accept: 'application/vnd.github+json' }
  });
  if (!resp.ok) {
    throw new Error(`GitHub 返回状态码 ${resp.status}`);
  }
  const gh = await resp.json();
  return {
    tagName: String(gh.tag_name || ''),
    name: String(gh.name || ''),
    body: String(gh.body || ''),
    publishedAt: String(gh.published_at || ''),
    htmlUrl: String(gh.html_url || ''),
    assets: Array.isArray(gh.assets)
      ? gh.assets.map((a: any) => ({
          name: String(a.name || ''),
          size: Number(a.size || 0),
          downloadUrl: String(a.browser_download_url || '')
        }))
      : []
  };
}

export async function downloadUpdatePackage(
  url: string,
  fileName: string,
  onProgress?: (p: UpdateDownloadProgress) => void
): Promise<string> {
  if (!isTauriEnv()) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return fileName;
  }

  const { invoke } = await import('@tauri-apps/api/core');
  const { listen } = await import('@tauri-apps/api/event');
  const unlisten = await listen<UpdateDownloadProgress>('update-download-progress', (ev) => {
    if (ev.payload) onProgress?.(ev.payload);
  });
  try {
    return await invoke<string>('download_update_package', { url, fileName });
  } finally {
    unlisten();
  }
}

export async function openDownloadedPath(path: string, revealFolder = false): Promise<void> {
  if (!isTauriEnv()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('open_downloaded_path', { path, revealFolder });
}
