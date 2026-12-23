export type FileDiff = {
  path: string;
  additions: number;
  deletions: number;
  hunks: string;
  isNew: boolean;
};

export function parseDiff(diff: string): FileDiff[] {
  return diff
    .split(/^(?=diff --git )/m)
    .filter((chunk) => chunk.startsWith('diff --git '))
    .map((chunk) => {
      const lines = chunk.replace(/\n$/, '').split('\n');
      const path = /^diff --git a\/(\S+) b\/(\S+)/.exec(lines[0] ?? '')?.[2] ?? 'unknown';
      const start = lines.findIndex((l) => l.startsWith('@@'));
      const body = start >= 0 ? lines.slice(start) : [];
      return {
        path,
        additions: body.filter((l) => l.startsWith('+')).length,
        deletions: body.filter((l) => l.startsWith('-')).length,
        isNew: lines.some((l, i) => i < 4 && l.startsWith('new file mode')),
        hunks: start >= 0 ? body.join('\n') : lines.slice(1).join('\n'),
      };
    });
}

export type DiffLine = {
  kind: 'add' | 'del' | 'ctx' | 'hunk';
  text: string;
  old?: number;
  new?: number;
};

export function numberLines(hunks: string): DiffLine[] {
  const out: DiffLine[] = [];
  let oldNo = 0;
  let newNo = 0;
  for (const text of hunks.replace(/\n$/, '').split('\n')) {
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(text);
    if (m) {
      oldNo = Number(m[1]);
      newNo = Number(m[2]);
      out.push({ kind: 'hunk', text: m[3]?.trim() ?? '' });
    } else if (text.startsWith('+')) {
      out.push({ kind: 'add', text: text.slice(1), new: newNo++ });
    } else if (text.startsWith('-')) {
      out.push({ kind: 'del', text: text.slice(1), old: oldNo++ });
    } else if (!text.startsWith('\\')) {
      out.push({ kind: 'ctx', text: text.slice(1), old: oldNo++, new: newNo++ });
    }
  }
  return out;
}
