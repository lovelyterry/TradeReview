/**
 * HTML 特殊字符转义，防止 v-html 与图表 HTML Tooltip 注入
 */
export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 校验外部链接协议，仅允许 http/https，防止 javascript: 等危险协议
 */
export function sanitizeHttpUrl(rawUrl: unknown): string | null {
  const s = String(rawUrl ?? '').trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}
