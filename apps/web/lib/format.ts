export function millis(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

export function duration(from: string | null, to: string | null): string {
  if (!from) return '–';
  return millis((to ? Date.parse(to) : Date.now()) - Date.parse(from));
}

export const time = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export const tokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export const repoName = (url: string) =>
  url.replace(/^(https:\/\/github\.com\/|file:\/\/)/, '').replace(/\.git$/, '');

/** How long ago, short enough for a sidebar row: now, 4m, 2h, 3d, 12 Nov. */
export function age(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86_400) return `${Math.floor(s / 86_400)}d`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function ago(iso: string): string {
  const short = age(iso);
  if (short === 'now') return 'just now';
  return /^\d+[mhd]$/.test(short) ? `${short} ago` : short;
}

export function elapsed(from: string | null, to: string | null): string {
  if (!from) return '';
  const s = Math.max(0, Math.round(((to ? Date.parse(to) : Date.now()) - Date.parse(from)) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

const ANSI = /\x1b\[[0-9;]*m/g;

export const plainOutput = (text: string) => text.replace(ANSI, '');
