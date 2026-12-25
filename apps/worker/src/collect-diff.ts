import type { Sandbox } from '@tarebox/sandbox';

export const MAX_DIFF_BYTES = 8 * 1024 * 1024;

export class DiffTooLargeError extends Error {
  override name = 'DiffTooLargeError';
}

/**
 * The workspace's changes since `base`, the commit that was cloned. Not since HEAD: the agent can
 * commit, and a diff against its own commit would leave that work out.
 */
export async function collectDiff(
  box: Pick<Sandbox, 'exec'>,
  root: string,
  base: string,
): Promise<string> {
  const command = [
    'exclude=$(git rev-parse --git-path info/exclude)',
    'mkdir -p "$(dirname "$exclude")"',
    '{ grep -qx node_modules "$exclude" 2>/dev/null || echo node_modules >> "$exclude"; }',
    'git add -A',
    `git diff --cached --binary --no-color ${base} --`,
    'git reset -q',
  ].join(' && ');
  const res = await box.exec(command, { cwd: root, maxOutputBytes: MAX_DIFF_BYTES });
  if (res.exitCode !== 0) {
    throw new Error(`collecting the diff failed: ${res.stderr.trim() || res.exitCode}`);
  }
  if (res.truncated) {
    throw new DiffTooLargeError(
      `the changes in this chat add up to more than ${MAX_DIFF_BYTES / 1024 / 1024} MB, so this turn's work wasn't saved. A large generated or binary file is the usual cause; ask Tarebox to keep it out of the repository`,
    );
  }
  return res.stdout;
}
