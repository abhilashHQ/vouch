import type { Redis } from 'ioredis';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRequestRedis, enqueuePublish } from '../src/index.ts';
import { fakeRedis } from './fake-redis.ts';

const job = { sessionId: 'a', turn: 1, openPullRequest: true };
const TIMEOUT_MS = 300;
let server: ReturnType<typeof fakeRedis>;
let redis: Redis;

const connect = () => {
  redis = createRequestRedis(server.url(), TIMEOUT_MS);
  redis.on('error', () => {});
};
const connected = () => vi.waitFor(() => expect(redis.status).toBe('ready'), 5000);

beforeEach(async () => {
  server = fakeRedis();
  await server.start();
  connect();
  await connected();
});

afterEach(async () => {
  redis.disconnect();
  await server.stop();
});

it('adds the job', async () => {
  await enqueuePublish(redis, job);
  expect(server.adds).toBe(1);
});

it('fails while Redis is down, and never sends the failed job once it is back', async () => {
  await server.stop();
  await vi.waitFor(() => expect(redis.status).not.toBe('ready'));
  await expect(enqueuePublish(redis, job)).rejects.toThrow();
  await expect(redis.ping()).rejects.toThrow();

  await server.start();
  await connected();
  expect(server.adds).toBe(0);
  await enqueuePublish(redis, job);
  expect(server.adds).toBe(1);
});

it('fails when Redis was already down at startup, and recovers', async () => {
  redis.disconnect();
  await server.stop();
  connect();
  await expect(enqueuePublish(redis, job)).rejects.toThrow();

  await server.start();
  await connected();
  await enqueuePublish(redis, job);
  expect(server.adds).toBe(1);
});

it('fails when Redis stops answering, and recovers', async () => {
  server.mode = 'silent';
  const started = performance.now();
  await expect(enqueuePublish(redis, job)).rejects.toThrow('timed out');
  expect(performance.now() - started).toBeLessThan(TIMEOUT_MS * 5);

  await server.stop();
  await vi.waitFor(() => expect(redis.status).not.toBe('ready'));
  server.mode = 'ok';
  await server.start();
  await connected();
  await enqueuePublish(redis, job);
  expect(server.adds).toBe(1);
});

it('fails when the connection drops with the job in flight', async () => {
  server.mode = 'silent';
  const adding = enqueuePublish(redis, job);
  adding.catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 50));
  await server.stop();
  await expect(adding).rejects.toThrow();
});

it('passes on an error from Redis', async () => {
  server.mode = 'full';
  await expect(enqueuePublish(redis, job)).rejects.toThrow('MISCONF');
});
