import type { ThemedToken } from 'shiki';
import { highlightLines } from '@/lib/highlight';
import { numberLines, type DiffLine } from '@/lib/diff';

/** Past this many lines the diff is shown without colours: tokenizing it would hold up the page. */
const HIGHLIGHT_LINES = 1500;

const LINE: Record<DiffLine['kind'], { row: string; no: string; sign: string; mark: string }> = {
  add: { row: 'bg-add', no: 'bg-add-n text-muted', sign: 'text-ok', mark: '+' },
  del: { row: 'bg-del', no: 'bg-del-n text-muted', sign: 'text-bad', mark: '−' },
  ctx: { row: '', no: 'text-faint', sign: 'text-faint', mark: ' ' },
  hunk: { row: '', no: '', sign: '', mark: '' },
};

/** Each side of the diff is highlighted as one text, so a string or comment can span lines. */
async function paint(lines: DiffLine[], lang: string) {
  const painted = new Map<DiffLine, ThemedToken[]>();
  if (lines.length > HIGHLIGHT_LINES) return painted;
  for (const side of ['del', 'add'] as const) {
    const mine = lines.filter((l) => l.kind === side || l.kind === 'ctx');
    const tokens = await highlightLines(mine.map((l) => l.text).join('\n'), lang);
    mine.forEach((l, i) => {
      if (tokens[i]) painted.set(l, tokens[i]);
    });
  }
  return painted;
}

export async function DiffView({ diff, path }: { diff: string; path: string }) {
  const lines = numberLines(diff);
  if (lines.length === 0) return <p className="px-3 py-2 text-muted">No lines to show.</p>;
  const painted = await paint(lines, path.split('.').at(-1) ?? '');
  const no = 'pr-2 text-right select-none';

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={`Diff of ${path}`}
      className="no-scrollbar overflow-x-auto py-1 font-mono text-xs leading-5"
    >
      {lines.map((l, i) => {
        if (l.kind === 'hunk') {
          return i === 0 && !l.text ? null : (
            <div key={i} className="bg-chrome px-3 text-faint">
              {l.text || '⋯'}
            </div>
          );
        }
        const look = LINE[l.kind];
        return (
          <div
            key={i}
            className={`grid w-full min-w-max grid-cols-[40px_40px_20px_max-content] ${look.row}`}
          >
            <span className={`${no} ${look.no}`}>{l.old ?? ''}</span>
            <span className={`${no} ${look.no}`}>{l.new ?? ''}</span>
            <span className={`text-center select-none ${look.sign}`}>{look.mark}</span>
            <span className="pr-4 whitespace-pre">
              {painted.get(l)?.map((t, k) => (
                <span key={k} style={{ color: t.color }}>
                  {t.content}
                </span>
              )) ?? l.text}{' '}
            </span>
          </div>
        );
      })}
    </div>
  );
}
