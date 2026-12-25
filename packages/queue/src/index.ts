import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

export const PUBLISH_QUEUE = 'publish';

export type PublishJobData = { sessionId: string; turn: number; openPullRequest: boolean };

export function createRedis(url = process.env.REDIS_URL ?? 'redis://localhost:6379') {
  return new Redis(url, { maxRetriesPerRequest: null });
}

/**
 * A connection for work someone is waiting on. Commands fail when Redis is down or stops answering,
 * where `createRedis` holds them until it is back, and a failed command is never sent later. Not for
 * blocking reads, which outlast the timeout.
 */
export function createRequestRedis(
  url = process.env.REDIS_URL ?? 'redis://localhost:6379',
  commandTimeout = 5000,
) {
  return new Redis(url, { enableOfflineQueue: false, maxRetriesPerRequest: 0, commandTimeout });
}

/** Takes a `createRequestRedis` connection, and rejects when the job could not be queued. */
export async function enqueuePublish(redis: Redis, data: PublishJobData): Promise<void> {
  // BullMQ waits for a connection without a limit, whatever the client's own timeouts are.
  if (redis.status !== 'ready') throw new Error(`Redis is not ready (${redis.status})`);
  // One per job: a queue whose first contact with Redis fails keeps failing after Redis is back.
  const queue = new Queue<PublishJobData>(PUBLISH_QUEUE, { connection: redis });
  queue.on('error', () => {});
  try {
    await queue.add('publish', data, {
      jobId: `${data.sessionId}-${data.turn}-${data.openPullRequest ? 'pr' : 'push'}`,
      removeOnComplete: true,
      removeOnFail: true,
    });
  } finally {
    await queue.close();
  }
}

export { markWorkerAlive, markWorkerGone, WORKER_TTL_MS, workerAlive } from './workers.ts';
export {
  LIVE_ENDED_TTL_SECONDS,
  LIVE_MAXLEN,
  LIVE_TTL_SECONDS,
  liveKey,
  publishLive,
  readLive,
  type LiveEntry,
  type LiveEvent,
  type LiveApproval,
  type LiveMessage,
  type LivePhase,
  type LiveRetry,
} from './live.ts';
export {
  cancelDrain,
  drainedKey,
  drainKey,
  drainRequested,
  FLEET_KEY_TTL_MS,
  isDrained,
  markDrained,
  requestDrain,
} from './fleet.ts';
