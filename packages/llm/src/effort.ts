const ORDER = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];

export const byDepth = (efforts: readonly string[]) =>
  ORDER.filter((effort) => efforts.includes(effort));

const ROOM: Record<string, { maxTokens: number; timeout: number }> = {
  high: { maxTokens: 32_000, timeout: 600_000 },
  xhigh: { maxTokens: 64_000, timeout: 1_200_000 },
  max: { maxTokens: 64_000, timeout: 1_200_000 },
};

/** Reasoning counts as output and can run for minutes, so deep levels get more of both. */
export function limitsFor(effort: string | undefined, timeoutMs: number | undefined) {
  const room = ROOM[effort ?? ''] ?? { maxTokens: 16_000, timeout: 120_000 };
  return { ...room, ...(timeoutMs ? { timeout: timeoutMs } : {}) };
}
