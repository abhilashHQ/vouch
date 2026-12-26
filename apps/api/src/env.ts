import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DEFAULT_TENANT_API_KEY: z.string().optional(),
  APPROVAL_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(10 * 60_000),
  RECONCILE_INTERVAL_MS: z.coerce.number().int().min(1000).default(10_000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  /** Seals the keys people save in Settings; saving is off without it (ADR 0021). */
  KEY_ENCRYPTION_SECRET: z.string().optional(),
  GITHUB_APP_ID: z.string().optional(),
  GITHUB_APP_PRIVATE_KEY_PATH: z.string().optional(),
  GITHUB_APP_CLIENT_SECRET: z.string().optional(),
});

export const loadEnv = (env: NodeJS.ProcessEnv = process.env) => envSchema.parse(env);
