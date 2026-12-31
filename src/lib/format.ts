// Small formatting helpers used across views.

export function initials(name: string | null | undefined): string {
  return String(name || 'V')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function formatDate(unixSeconds: number | string | null | undefined, withTime = false): string {
  if (!unixSeconds) return '—';
  const date = new Date(Number(unixSeconds) * 1000);
  const options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };
  if (withTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  return date.toLocaleString('vi-VN', options);
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Chuyển trang (History API). Nhận cả cách viết cũ "#/x". */
export { navigate } from './router.ts';

/** Ask the layout to re-run the current page (same contract as the previous build). */
export function refreshApp(): void {
  window.dispatchEvent(new Event('vietcam:refresh'));
}
