import { execFileSync, spawnSync } from 'node:child_process';
import { appendFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ExecOptions, ExecResult } from '@tarebox/sandbox';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { collectDiff, DiffTooLargeError, MAX_DIFF_BYTES } from '../src/collect-diff.ts';

let dir: string;
let base: string;

const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir })
    .toString()
    .trim();

/** Runs the command on this machine, with the output cap a sandbox has. */
const box = {
  exec(command: string | string[], opts: ExecOptions = {}): Promise<ExecResult> {
    const max = opts.maxOutputBytes ?? 1024 * 1024;
    const res = spawnSync('sh', ['-c', command as string], {
      cwd: opts.cwd,
      maxBuffer: 64 * 1024 * 1024,
    });
    return Promise.resolve({
      exitCode: res.status ?? 1,
      stdout: res.stdout.subarray(0, max).toString(),
      stderr: res.stderr.toString(),
      truncated: res.stdout.length > max,
      timedOut: false,
      durationMs: 0,
    });
  },
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'tarebox-diff-'));
  git('init', '-q', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  await writeFile(join(dir, 'a.txt'), 'one\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  base = git('rev-parse', 'HEAD');
});

afterEach(() => rm(dir, { recursive: true, force: true }));

it('keeps what the agent committed, along with what it left uncommitted', async () => {
  await appendFile(join(dir, 'a.txt'), 'committed\n');
  git('commit', '-qam', 'agent');
  await writeFile(join(dir, 'b.txt'), 'loose\n');

  const diff = await collectDiff(box, dir, base);
  expect(diff).toContain('+committed');
  expect(diff).toContain('+loose');
  expect(git('diff', '--cached', '--name-only')).toBe('');
});

it('collects a diff over the default output cap whole', async () => {
  await writeFile(join(dir, 'big.txt'), `${'x'.repeat(99)}\n`.repeat(20_000));
  const diff = await collectDiff(box, dir, base);
  expect(diff.length).toBeGreaterThan(2_000_000);

  git('reset', '-q', '--hard', base);
  git('clean', '-qfd');
  execFileSync('git', ['apply', '-'], { cwd: dir, input: diff });
  expect(await collectDiff(box, dir, base)).toBe(diff);
});

it('refuses a diff over the limit instead of returning part of it', async () => {
  await writeFile(join(dir, 'big.txt'), `${'x'.repeat(99)}\n`.repeat(MAX_DIFF_BYTES / 100 + 1));
  await expect(collectDiff(box, dir, base)).rejects.toBeInstanceOf(DiffTooLargeError);
});

it('fails when git does', async () => {
  await expect(collectDiff(box, dir, 'missing')).rejects.toThrow('collecting the diff failed');
});
