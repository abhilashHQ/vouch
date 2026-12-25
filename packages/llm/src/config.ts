import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { LLMError } from './errors.ts';
import { createAnthropicProvider } from './providers/anthropic.ts';
import { createGatewayProvider } from './providers/gateway.ts';
import { byStep, createMockProvider, withLatency } from './providers/mock.ts';
import { createOpenAICompatibleProvider } from './providers/openai-compatible.ts';
import { createOpenAIProvider } from './providers/openai.ts';
import type {
  FindOwnKey,
  KeyedProvider,
  LLMConfig,
  LLMProvider,
  LLMScope,
  MockTurn,
  ProviderName,
} from './types.ts';

const PROVIDER_NAMES = {
  mock: 'mock',
  anthropic: 'anthropic',
  openai: 'openai',
  gemini: 'gemini',
  openrouter: 'openrouter',
} as const satisfies { [K in ProviderName]: K };

export const PROVIDERS: readonly ProviderName[] = Object.values(PROVIDER_NAMES);

const KEY_ENV: Record<KeyedProvider, string> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  gemini: 'GEMINI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
};

export const KEYED_PROVIDERS = Object.keys(KEY_ENV) as KeyedProvider[];

export const keyFromEnv = (provider: KeyedProvider, env: NodeJS.ProcessEnv) =>
  env[KEY_ENV[provider]] || undefined;

export const missingKey = (provider: string) =>
  new LLMError({
    kind: 'auth',
    provider,
    message: `there is no API key for ${provider}; add one in Settings`,
  });

const OPENAI_COMPATIBLE: Record<
  Exclude<KeyedProvider, 'anthropic'>,
  { baseURL: string; headers?: Record<string, string> }
> = {
  openai: { baseURL: 'https://api.openai.com/v1' },
  gemini: { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/' },
  openrouter: { baseURL: 'https://openrouter.ai/api/v1', headers: { 'X-Title': 'tarebox' } },
};

const DEFAULT_MODEL: Partial<Record<ProviderName, string>> = {
  mock: 'mock',
  anthropic: 'claude-haiku-5-5',
};

const envSchema = z.object({
  LLM_PROVIDER: z.enum(PROVIDER_NAMES).default('mock'),
  LLM_MODEL: z.string().trim().optional(),
  LLM_BASE_URL: z.url().optional(),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
  LLM_MOCK_SCRIPT: z.string().optional(),
  LLM_MOCK_LATENCY_MS: z.coerce.number().int().min(0).optional(),
});

const blankToUndefined = (env: NodeJS.ProcessEnv) =>
  Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v !== ''));

/**
 * The provider and model from LLM_* settings. `requireKey: false` is for callers that go through
 * the gateway: they name a model but hold no provider key.
 */
export function loadLLMConfig(
  env: NodeJS.ProcessEnv = process.env,
  { requireKey = true }: { requireKey?: boolean } = {},
): LLMConfig {
  const parsed = envSchema.parse(blankToUndefined(env));
  const provider = parsed.LLM_PROVIDER;
  const model = parsed.LLM_MODEL || DEFAULT_MODEL[provider];
  if (!model) {
    throw new Error(`LLM_MODEL is required when LLM_PROVIDER=${provider}`);
  }

  const apiKey = provider === 'mock' ? undefined : keyFromEnv(provider, env);
  if (provider !== 'mock' && !apiKey && requireKey) {
    throw new Error(`${KEY_ENV[provider]} is required when LLM_PROVIDER=${provider}`);
  }

  const mock =
    provider === 'mock'
      ? {
          ...(parsed.LLM_MOCK_SCRIPT
            ? {
                mockScript: JSON.parse(readFileSync(parsed.LLM_MOCK_SCRIPT, 'utf8')) as MockTurn[],
              }
            : {}),
          ...(parsed.LLM_MOCK_LATENCY_MS ? { mockLatencyMs: parsed.LLM_MOCK_LATENCY_MS } : {}),
        }
      : {};

  return {
    provider,
    model,
    apiKey,
    baseURL: parsed.LLM_BASE_URL,
    timeoutMs: parsed.LLM_TIMEOUT_MS,
    ...mock,
  };
}

const gatewaySchema = z.object({
  GATEWAY_URLS: z
    .string()
    .transform((v) =>
      v
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url()).min(1)),
  GATEWAY_TOKEN: z.string().min(1),
});

/** Where the gateway is, when GATEWAY_URLS is set; without it callers use providers directly. */
export function loadGatewayConfig(
  env: NodeJS.ProcessEnv = process.env,
): { urls: string[]; token: string } | undefined {
  if (!env.GATEWAY_URLS) return undefined;
  const parsed = gatewaySchema.parse(env);
  return { urls: parsed.GATEWAY_URLS, token: parsed.GATEWAY_TOKEN };
}

export function createProvider(config: LLMConfig): LLMProvider {
  const common = {
    model: config.model,
    ...(config.baseURL ? { baseURL: config.baseURL } : {}),
    ...(config.timeoutMs ? { timeoutMs: config.timeoutMs } : {}),
  };

  switch (config.provider) {
    case 'mock': {
      const mock = createMockProvider(
        config.mockScript?.length
          ? byStep(config.mockScript)
          : () => ({ content: [{ type: 'text', text: 'ok' }] }),
        config.model,
      );
      return config.mockLatencyMs ? withLatency(mock, config.mockLatencyMs) : mock;
    }
    case 'anthropic':
      return createAnthropicProvider({
        ...common,
        ...(config.apiKey ? { apiKey: config.apiKey } : {}),
      });
    case 'openai':
      // A custom address is some other server that speaks the older chat completions API.
      if (!config.baseURL) {
        return createOpenAIProvider({ ...common, apiKey: config.apiKey ?? '' });
      }
    // falls through
    default: {
      const preset = OPENAI_COMPATIBLE[config.provider];
      return createOpenAICompatibleProvider({
        baseURL: preset.baseURL,
        ...common,
        provider: config.provider,
        apiKey: config.apiKey ?? '',
        ...(preset.headers ? { headers: preset.headers } : {}),
      });
    }
  }
}

/**
 * The model for one caller, from LLM_* settings with per-run overrides: through the gateway when
 * GATEWAY_URLS is set (retries and failover live there, so don't wrap it in withRetry), otherwise
 * straight to the provider, with the workspace's own key if `ownKey` finds one, else the env's.
 */
export function createLLM(
  env: NodeJS.ProcessEnv,
  overrides: { engine?: unknown; provider?: unknown; model?: unknown },
  scope: LLMScope,
  ownKey?: FindOwnKey,
): LLMProvider {
  // A Codex chat's model belongs to the ChatGPT login; text written for it uses the default model.
  const { provider: picked, model: named } = overrides.engine === 'codex' ? {} : overrides;
  const elsewhere = typeof picked === 'string' && picked !== env.LLM_PROVIDER;
  const merged = {
    ...env,
    // LLM_MODEL and LLM_BASE_URL belong to the provider LLM_PROVIDER names.
    ...(elsewhere ? { LLM_PROVIDER: picked, LLM_MODEL: '', LLM_BASE_URL: '' } : {}),
    ...(typeof named === 'string' ? { LLM_MODEL: named } : {}),
  };
  const gateway = loadGatewayConfig(env);
  const config = loadLLMConfig(merged, { requireKey: !gateway && !ownKey });
  const { provider, model } = config;
  if (gateway) return createGatewayProvider({ ...gateway, ...scope, provider, model });
  if (!ownKey || provider === 'mock') return createProvider(config);
  return {
    provider,
    model,
    async complete(req) {
      const own = await ownKey(scope.tenantId, provider);
      if (own) {
        return createProvider({ ...config, apiKey: own.apiKey, baseURL: undefined }).complete(req);
      }
      if (!config.apiKey) throw missingKey(provider);
      return createProvider(config).complete(req);
    },
  };
}
