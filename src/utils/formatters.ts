/**
 * 通用行情与财务数字格式化工具
 */

export function formatMoney(v?: number | null): string {
  if (v == null || !Number.isFinite(v)) return '-';
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  if (abs >= 1e12) return sign + '$' + (abs / 1e12).toFixed(2) + 'T';
  if (abs >= 1e9) return sign + '$' + (abs / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return sign + '$' + (abs / 1e6).toFixed(2) + 'M';
  return sign + '$' + abs.toLocaleString('en-US');
}

export function formatShares(v: number): string {
  if (!Number.isFinite(v)) return '-';
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'K';
  return v.toLocaleString('en-US');
}
