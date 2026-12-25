export type FileDiff = {
  path: string;
  added: boolean;
  deleted: boolean;
  binary: boolean;
  bytes: number;
  addedLines: { line: number; text: string }[];
  removedLines: string[];
};

const LITERAL = /^literal (\d+)$/;
const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
const HEADER = 'diff --git ';
const QUOTED = /"(?:[^"\\]|\\.)*"$/;
const ESCAPES: Record<string, string> = {
  a: '\x07',
  b: '\b',
  t: '\t',
  n: '\n',
  v: '\v',
  f: '\f',
  r: '\r',
};

/** A path as git writes it: quoted if it has special characters, then a tab if it has a space. */
function readPath(raw: string): string {
  const name = raw.replace(/\t$/, '');
  if (!name.startsWith('"')) return name;
  const bytes = name
    .slice(1, -1)
    .split(/(\\(?:[0-7]{3}|.))/)
    .map((part) => {
      if (!part.startsWith('\\')) return Buffer.from(part);
      const code = part.slice(1);
      return code.length === 3
        ? Buffer.from([parseInt(code, 8)])
        : Buffer.from(ESCAPES[code] ?? code);
    });
  return Buffer.concat(bytes).toString('utf8');
}

/** The only path an empty or binary file has. Both sides match, except in a rename. */
function headerPath(line: string): string {
  const names = line.slice(HEADER.length);
  const quoted = QUOTED.exec(names)?.[0];
  return (quoted ? readPath(quoted) : names.slice((names.length + 1) / 2)).slice(2);
}

export function parseDiff(diff: string): FileDiff[] {
  const files: FileDiff[] = [];
  let file: FileDiff | undefined;
  let inHunk = false;
  let binaryPending = false;
  let next = 0;

  for (const line of diff.split('\n')) {
    if (line.startsWith(HEADER)) {
      file = {
        path: headerPath(line),
        added: false,
        deleted: false,
        binary: false,
        bytes: 0,
        addedLines: [],
        removedLines: [],
      };
      files.push(file);
      inHunk = false;
      binaryPending = false;
      continue;
    }
    if (!file) continue;
    if (!inHunk) {
      if (line.startsWith('new file mode')) file.added = true;
      else if (line.startsWith('deleted file mode')) file.deleted = true;
      else if (/^\+\+\+ "?b\//.test(line)) file.path = readPath(line.slice(4)).slice(2);
      else if (line.startsWith('rename to ')) file.path = readPath(line.slice(10));
      else if (line === 'GIT binary patch') {
        file.binary = true;
        binaryPending = true;
      } else if (binaryPending && LITERAL.test(line)) {
        file.bytes = Number(LITERAL.exec(line)![1]);
        binaryPending = false;
      }
    }
    const hunk = HUNK.exec(line);
    if (hunk) {
      inHunk = true;
      next = Number(hunk[1]);
      continue;
    }
    if (!inHunk) continue;
    if (line.startsWith('+')) {
      file.addedLines.push({ line: next++, text: line.slice(1) });
      file.bytes += Buffer.byteLength(line);
    } else if (line.startsWith('-')) {
      file.removedLines.push(line.slice(1));
    } else if (line.startsWith(' ')) {
      next++;
    }
  }
  return files;
}
