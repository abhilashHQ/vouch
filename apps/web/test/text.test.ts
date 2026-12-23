import { describe, expect, it } from 'vitest';
import { APP_NAME, withAppName } from '../lib/brand';
import { numberLines, parseDiff } from '../lib/diff';
import { millis, plainOutput } from '../lib/format';

describe('withAppName', () => {
  it('renames the product in check messages', () => {
    expect(withAppName('.env holds secrets; ask vouch to remove it')).toBe(
      `.env holds secrets; ask ${APP_NAME} to remove it`,
    );
  });

  it("leaves the user's own paths alone", () => {
    expect(withAppName('src/vouch/index.ts adds 4 MB')).toBe('src/vouch/index.ts adds 4 MB');
  });
});

describe('diffs', () => {
  const diff = [
    'diff --git a/a.ts b/a.ts',
    '--- a/a.ts',
    '+++ b/a.ts',
    '@@ -4,3 +4,3 @@ function f() {',
    ' one',
    '-two',
    '+TWO',
    ' three',
    '\\ No newline at end of file',
    'diff --git a/b.ts b/b.ts',
    'new file mode 100644',
    '--- /dev/null',
    '+++ b/b.ts',
    '@@ -0,0 +1 @@',
    '+hi',
    '',
  ].join('\n');

  it('tells new files from edited ones', () => {
    expect(parseDiff(diff).map((f) => [f.path, f.isNew])).toEqual([
      ['a.ts', false],
      ['b.ts', true],
    ]);
  });

  it('numbers both sides', () => {
    expect(numberLines(parseDiff(diff)[0]!.hunks)).toEqual([
      { kind: 'hunk', text: 'function f() {' },
      { kind: 'ctx', text: 'one', old: 4, new: 4 },
      { kind: 'del', text: 'two', old: 5 },
      { kind: 'add', text: 'TWO', new: 5 },
      { kind: 'ctx', text: 'three', old: 6, new: 6 },
    ]);
  });
});

describe('format', () => {
  it('picks a unit for the length', () => {
    expect([900, 6400, 338_200].map(millis)).toEqual(['900ms', '6.4s', '5m 38s']);
  });

  it('strips terminal colours', () => {
    expect(plainOutput('\x1b[31mfailed\x1b[0m')).toBe('failed');
  });
});
