import { randomUUID } from 'node:crypto';
import { Queue } from 'bullmq';
import { expect, it, vi } from 'vitest';
import {
  createRequestRedis,
  enqueuePublish,
  PUBLISH_QUEUE,
  type PublishJobData,
} from '../src/index.ts';

it('queues one job for the same turn, however often it is asked', async () => {
  const redis = createRequestRedis();
  await vi.waitFor(() => expect(redis.status).toBe('ready'), 5000);
  const queue = new Queue<PublishJobData>(PUBLISH_QUEUE, { connection: redis });
  const job = { sessionId: randomUUID(), turn: 1, openPullRequest: true };
  const id = `${job.sessionId}-1-pr`;
  try {
    await enqueuePublish(redis, job);
    await enqueuePublish(redis, job);
    const queued = (await queue.getJobs()).filter((j) => j.data.sessionId === job.sessionId);
    expect(queued.map((j) => [j.id, j.data])).toEqual([[id, job]]);
  } finally {
    await queue.remove(id);
    await queue.close();
    redis.disconnect();
  }
});
