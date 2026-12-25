import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createDb, keyBox, openProviderKey } from '@tarebox/db';
import { parseChains, parseLanes, parsePriceTable } from '@tarebox/gateway-core';
import { gauge, startTelemetry } from '@tarebox/telemetry';
import { keepLaneModelsFresh } from './catalog.ts';
import { loadEnv } from './env.ts';
import { Gateway } from './gateway.ts';
import { handler } from './http.ts';
import { cachedTenants, memoryLedger, postgresLedger } from './ledger.ts';
import { providerUpstreams } from './upstreams.ts';

const telemetry = startTelemetry('tarebox-gateway');
const env = loadEnv();
const lanes = parseLanes(env.GATEWAY_LANES, env.GATEWAY_REPLICAS);
const chains = parseChains(env.FAILOVER_CHAINS);
const prices = parsePriceTable(
  JSON.parse(
    env.GATEWAY_PRICES ??
      readFileSync(fileURLToPath(import.meta.resolve('@tarebox/llm/prices.json')), 'utf8'),
  ),
);
const db = env.DATABASE_URL ? createDb(env.DATABASE_URL) : undefined;
if (!db) console.warn('DATABASE_URL is not set: every tenant weighs 1 and has no budget');
const pgLedger = db ? postgresLedger(db.db) : undefined;
const ledger = pgLedger?.ledger ?? memoryLedger().ledger;
const log = (line: string) => console.log(line);

// releases the reservations of calls whose replica died before settling them
const sweeper = pgLedger
  ? setInterval(() => {
      pgLedger.sweep().then(
        (n) => n > 0 && log(`released ${n} expired reservations`),
        (err: unknown) =>
          log(`reservation sweep failed: ${err instanceof Error ? err.message : String(err)}`),
      );
    }, env.LEDGER_SWEEP_MS)
  : undefined;
sweeper?.unref();

const box = env.KEY_ENCRYPTION_SECRET ? keyBox(env.KEY_ENCRYPTION_SECRET) : undefined;
const gateway = new Gateway({
  lanes,
  chains,
  prices,
  upstreams: providerUpstreams(lanes, process.env, env.LLM_TIMEOUT_MS),
  ledger,
  tenant: cachedTenants(ledger),
  ...(db && box
    ? { ownKey: (tenantId, provider) => openProviderKey(db.db, box, tenantId, provider) }
    : {}),
  ownKeyCeiling: Math.max(1, Math.floor(env.OWN_KEY_CEILING / env.GATEWAY_REPLICAS)),
  replica: env.GATEWAY_REPLICA,
  log,
});

const stopCatalog = db
  ? keepLaneModelsFresh({ db: db.db, lanes, prices, env: process.env, log })
  : undefined;

gauge('tarebox.gateway.lane_limit', 'AIMD concurrency limit per lane', (observe) => {
  for (const l of gateway.lanes) observe(l.aimd.limit, { lane: l.config.name });
});
gauge('tarebox.gateway.inflight', 'Upstream calls in flight per lane', (observe) => {
  for (const l of gateway.lanes) observe(l.inflight, { lane: l.config.name });
});
gauge(
  'tarebox.gateway.budget_remaining_micro_usd',
  "Budgeted tenants' spend left today",
  async (observe) => {
    for (const b of (await pgLedger?.budgetsRemaining()) ?? [])
      observe(b.remainingMicroUsd, { tenant: b.tenantId });
  },
);
const BREAKER_LEVEL = { closed: 0, half_open: 1, open: 2 } as const;
gauge('tarebox.gateway.breaker_state', 'Lane breaker: 0 closed, 1 half-open, 2 open', (observe) => {
  for (const l of gateway.lanes) observe(BREAKER_LEVEL[l.breaker.state], { lane: l.config.name });
});

const server = createServer(handler(gateway, env.GATEWAY_TOKEN));
// a call can wait in its lane and stream for minutes
server.requestTimeout = 0;
server.headersTimeout = 30_000;
server.listen(env.PORT, () => {
  const summary = lanes.map((l) => `${l.name}(${l.provider}, ${l.ceiling})`).join(', ');
  log(`tarebox gateway ${env.GATEWAY_REPLICA} on :${env.PORT}, lanes ${summary}`);
});

async function shutdown(signal: string) {
  log(`${signal}: shutting down`);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await gateway.idle();
  gateway.close();
  clearInterval(sweeper);
  stopCatalog?.();
  await telemetry.shutdown().catch(() => {});
  await db?.pool.end();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
