import { metrics, type Attributes, type ObservableResult } from '@opentelemetry/api';

/** Seconds, from a fast tool call to a slow turn. */
const SECONDS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300, 600];

const seconds = (name: string, description: string) =>
  metrics.getMeter('tarebox').createHistogram(name, {
    description,
    unit: 's',
    advice: { explicitBucketBoundaries: SECONDS },
  });
// annotation units ({run}) are dropped when Prometheus names the series, so a counter reads as
// tarebox_run_finished_total and not with a unit suffix
const count = (name: string, description: string, unit: string) =>
  metrics.getMeter('tarebox').createCounter(name, { description, unit });

function create() {
  return {
    queueWait: seconds(
      'tarebox.queue.wait',
      'Queued, resumed or orphaned until a worker claims it. reason: new, resume, takeover',
    ),
    turnDuration: seconds('tarebox.turn.duration', 'A turn from the message to its result'),
    attemptDuration: seconds('tarebox.attempt.duration', 'One attempt at a turn, on one worker'),
    phaseDuration: seconds('tarebox.phase.duration', 'One phase of an attempt'),
    llmDuration: seconds('tarebox.llm.duration', 'One model call, retries included'),
    llmTokens: count(
      'tarebox.llm.tokens',
      'Tokens by direction: input, output, cache_read',
      '{token}',
    ),
    llmRetries: count(
      'tarebox.llm.retries',
      'Model calls that failed and were tried again',
      '{retry}',
    ),
    toolDuration: seconds('tarebox.tool.duration', 'One tool call in the sandbox'),
    journalAppend: seconds('tarebox.journal.append', 'Diffing the workspace and appending a step'),
    approvalWait: seconds('tarebox.approval.wait', 'From asking for approval to the decision'),
    claimDuration: seconds('tarebox.claim.duration', 'One claimNext call. outcome: claimed, empty'),
    claimLockWait: seconds('tarebox.claim.lock_wait', 'Waiting for the global claim lock'),
    runsFinished: count('tarebox.run.finished', 'Turns that reached a final status', '{run}'),
    evacuations: count('tarebox.worker.evacuations', 'Runs released on Spot interruption', '{run}'),
    takeovers: count(
      'tarebox.run.takeovers',
      'Attempts that took a run over from a dead worker',
      '{attempt}',
    ),
    suspensions: count(
      'tarebox.run.suspensions',
      'Attempts that parked their run on an approval',
      '{attempt}',
    ),
    gatewayQueueWait: seconds(
      'tarebox.gateway.queue_wait',
      'A model call waiting in its lane for a dispatch slot, by lane and tenant',
    ),
    gatewayUpstreamErrors: count(
      'tarebox.gateway.upstream_errors',
      'Failed upstream tries by lane and error kind',
      '{error}',
    ),
    gatewayFailovers: count(
      'tarebox.gateway.failovers',
      'Calls moved to the next model in their chain',
      '{call}',
    ),
    gatewayCost: count(
      'tarebox.gateway.cost_micro_usd',
      'Priced model spend by tenant, in micro-USD',
      '{micro_usd}',
    ),
    gatewayTokens: count(
      'tarebox.gateway.tokens',
      'Settled tokens by tenant and direction: in, out, cached',
      '{token}',
    ),
  };
}

let instruments: ReturnType<typeof create> | undefined;

/** The instruments, created on first use so they bind to the meter provider started by then. */
export const meters = () => (instruments ??= create());

export function observeTenantSlotSeconds(
  read: () => Promise<{ tenant: string; seconds: number }[]>,
) {
  metrics
    .getMeter('tarebox')
    .createObservableCounter('tarebox.tenant.slot_seconds', {
      description: 'Cumulative seconds of worker service by tenant',
      unit: 's',
    })
    .addCallback(async (result) => {
      for (const { tenant, seconds } of await read()) result.observe(seconds, { tenant });
    });
}

/** For tests that swap the meter provider. */
export const resetMeters = () => {
  instruments = undefined;
};

export type Gauge = (
  observe: (value: number, attributes?: Attributes) => void,
) => void | Promise<void>;

/** A value read when metrics are collected, like busy worker slots or queue depth. */
export function gauge(name: string, description: string, read: Gauge) {
  metrics
    .getMeter('tarebox')
    .createObservableGauge(name, { description })
    .addCallback(async (result: ObservableResult) => {
      await read((value, attributes) => result.observe(value, attributes));
    });
}
