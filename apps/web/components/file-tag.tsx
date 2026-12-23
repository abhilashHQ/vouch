const NAMES: Record<string, string> = {
  tsx: 'TSX',
  jsx: 'JSX',
  yaml: 'YML',
  json: 'JSN',
  html: 'HTM',
};
const FILLS: Record<string, string> = {
  ts: '#2a62b8',
  js: '#2a62b8',
  mjs: '#2a62b8',
  tsx: '#0b7285',
  jsx: '#0b7285',
  sql: '#8a5a12',
  py: '#8a5a12',
  css: '#0b7285',
  test: '#6d3bb0',
};
const TEST = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:test|spec)\./;

export function FileTag({ path }: { path: string }) {
  const name = path.split('/').at(-1) ?? path;
  const ext = name.includes('.') ? name.split('.').at(-1)!.toLowerCase() : '';
  const label = name.startsWith('.env') ? 'ENV' : (NAMES[ext] ?? ext.slice(0, 3).toUpperCase());
  const fill = TEST.test(path) ? FILLS.test : (FILLS[ext] ?? '#5d6068');
  return (
    <span
      aria-hidden
      style={{ background: fill }}
      className="grid h-5 w-7 shrink-0 place-items-center rounded-sm font-mono text-[11px] leading-4 font-medium text-white"
    >
      {label || '·'}
    </span>
  );
}
