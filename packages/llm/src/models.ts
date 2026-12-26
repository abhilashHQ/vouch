import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { byDepth } from './effort.ts';
import { kindFromStatus, LLMError } from './errors.ts';
import { toLLMError } from './providers/anthropic.ts';
import type { KeyedProvider, ModelOption } from './types.ts';

const TIMEOUT_MS = 20_000;

type Levels = Pick<ModelOption, 'efforts' | 'defaultEffort'>;

const levels = (efforts: string, defaultEffort?: string): Levels => ({
  efforts: efforts.split(' '),
  ...(defaultEffort ? { defaultEffort } : {}),
});

// OpenAI and Google list models without their reasoning levels, so these follow their docs, first
// match wins. A model that matches none runs at its default, with nothing to pick.
const OPENAI_LEVELS: [RegExp, Levels][] = [
  [/chat/, {}],
  [/^gpt-5\.[2-5]-pro/, levels('medium high xhigh', 'medium')],
  [/^gpt-5\.(2-codex|1-codex-max)/, levels('low medium high xhigh', 'medium')],
  [/^gpt-5\.1-codex/, levels('low medium high', 'medium')],
  [/^gpt-5\.1/, levels('none low medium high', 'medium')],
  [/^gpt-5\.[2-5]/, levels('none low medium high xhigh', 'medium')],
  [/^gpt-5(-mini|-nano)?$/, levels('minimal low medium high', 'medium')],
  [
    /^gpt-(5\.6|6)-(sol|terra|luna)$|^gpt-6\.1-terra$/,
    levels('none low medium high xhigh max', 'medium'),
  ],
  [/^gpt-(5\.6|6)/, levels('low medium high xhigh max', 'medium')],
  [/^o\d/, levels('low medium high', 'medium')],
];

const GEMINI_LEVELS: [RegExp, Levels][] = [
  [/^gemini-helium/, levels('minimal low medium high xhigh', 'medium')],
  [/^gemini-4-(neon|hydrogen)/, levels('low medium high xhigh', 'medium')],
  [/^gemini-3.*flash-lite/, levels('minimal low medium high', 'minimal')],
  [/^gemini-3(\.[156])?-flash/, levels('minimal low medium high', 'medium')],
  [/^gemini-2/, levels('low medium high')],
  [/./, levels('low medium high', 'medium')],
];

const levelsOf = (table: [RegExp, Levels][], id: string) =>
  table.find(([match]) => match.test(id))?.[1] ?? {};

const OPENAI_CHAT = /^(gpt-[4-9]|o\d)/;
const OPENAI_OTHER =
  /audio|cyber|deep-research|image|instruct|live|realtime|search|transcribe|tts|-\d{4}-\d{2}-\d{2}$|-\d{4}(-preview)?$/;
const GEMINI_OTHER =
  /audio|banana|computer-use|customtools|embedding|image|live|omni|robotics|transcribe|tts|-\d{3}$/;

async function getJson<T>(
  provider: KeyedProvider,
  schema: z.ZodType<T>,
  url: string,
  headers: Record<string, string>,
  doFetch: typeof fetch,
): Promise<T> {
  let res: Response;
  let body: unknown;
  try {
    res = await doFetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    body = await res.json().catch(() => null);
  } catch (cause) {
    throw new LLMError({
      kind: 'network',
      provider,
      message: `could not reach ${provider}`,
      cause,
    });
  }
  if (!res.ok) {
    const badKey = JSON.stringify(body)?.includes('API_KEY_INVALID');
    throw new LLMError({
      kind: badKey ? 'auth' : kindFromStatus(res.status),
      provider,
      status: res.status,
      message: `${provider} answered ${res.status}`,
    });
  }
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  throw new LLMError({
    kind: 'server',
    provider,
    message: `${provider} sent an unexpected model list`,
    cause: parsed.error,
  });
}

async function anthropicModels(apiKey: string, doFetch: typeof fetch): Promise<ModelOption[]> {
  const client = new Anthropic({
    apiKey,
    authToken: null,
    credentials: null,
    maxRetries: 1,
    timeout: TIMEOUT_MS,
    fetch: doFetch,
  });
  const models: ModelOption[] = [];
  try {
    for await (const model of client.models.list({ limit: 1000 })) {
      if (model.lifecycle === 'retired') continue;
      const effort = model.capabilities?.effort;
      const efforts = effort?.supported
        ? (['low', 'medium', 'high', 'xhigh', 'max'] as const).filter((l) => effort[l]?.supported)
        : [];
      models.push({
        id: model.id,
        label: model.display_name,
        ...(efforts.length ? { efforts } : {}),
      });
    }
  } catch (err) {
    throw toLLMError(err);
  }
  return models;
}

const openaiList = z.object({
  data: z.array(z.object({ id: z.string(), created: z.number() })),
});

const openaiLabel = (id: string) =>
  id.startsWith('gpt-')
    ? id.replace(/^gpt/, 'GPT').replace(/-([a-z])/g, (_, c: string) => `-${c.toUpperCase()}`)
    : id;

async function openaiModels(apiKey: string, doFetch: typeof fetch): Promise<ModelOption[]> {
  const { data } = await getJson(
    'openai',
    openaiList,
    'https://api.openai.com/v1/models',
    { authorization: `Bearer ${apiKey}` },
    doFetch,
  );
  return data
    .filter(({ id }) => OPENAI_CHAT.test(id) && !OPENAI_OTHER.test(id))
    .sort((a, b) => b.created - a.created)
    .map(({ id }) => ({ id, label: openaiLabel(id), ...levelsOf(OPENAI_LEVELS, id) }));
}

const geminiList = z.object({
  models: z.array(
    z.object({
      name: z.string(),
      displayName: z.string().optional(),
      supportedGenerationMethods: z.array(z.string()).default([]),
      thinking: z.boolean().optional(),
    }),
  ),
});

async function geminiModels(apiKey: string, doFetch: typeof fetch): Promise<ModelOption[]> {
  const { models } = await getJson(
    'gemini',
    geminiList,
    'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',
    { 'x-goog-api-key': apiKey },
    doFetch,
  );
  return models
    .map((m) => ({ ...m, id: m.name.replace(/^models\//, '') }))
    .filter(
      (m) =>
        m.id.startsWith('gemini-') &&
        !GEMINI_OTHER.test(m.id) &&
        m.supportedGenerationMethods.includes('generateContent'),
    )
    .sort((a, b) => b.id.localeCompare(a.id, 'en', { numeric: true }))
    .map((m) => ({
      id: m.id,
      label: m.displayName ?? m.id,
      ...(m.thinking ? levelsOf(GEMINI_LEVELS, m.id) : {}),
    }));
}

const openrouterList = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      supported_parameters: z.array(z.string()).nullish(),
      architecture: z.object({ output_modalities: z.array(z.string()).nullish() }).nullish(),
      reasoning: z
        .object({
          supported_efforts: z.array(z.string()).nullish(),
          default_effort: z.string().nullish(),
        })
        .nullish(),
    }),
  ),
});

async function openrouterModels(apiKey: string, doFetch: typeof fetch): Promise<ModelOption[]> {
  const headers = { authorization: `Bearer ${apiKey}` };
  const base = 'https://openrouter.ai/api/v1';
  // The model list is public, so only the key endpoint says whether the key works.
  await getJson('openrouter', z.unknown(), `${base}/key`, headers, doFetch);
  const { data } = await getJson('openrouter', openrouterList, `${base}/models`, headers, doFetch);
  return data
    .filter(
      (m) =>
        !m.id.endsWith(':batch') &&
        m.supported_parameters?.includes('tools') &&
        (m.architecture?.output_modalities ?? ['text']).join() === 'text',
    )
    .map((m) => {
      const efforts = byDepth(m.reasoning?.supported_efforts ?? []);
      const standard = m.reasoning?.default_effort;
      return {
        id: m.id,
        label: m.name,
        ...(efforts.length ? { efforts } : {}),
        ...(standard && efforts.includes(standard) ? { defaultEffort: standard } : {}),
      };
    });
}

const LISTS: Record<
  KeyedProvider,
  (apiKey: string, doFetch: typeof fetch) => Promise<ModelOption[]>
> = {
  anthropic: anthropicModels,
  openai: openaiModels,
  gemini: geminiModels,
  openrouter: openrouterModels,
};

/** The chat models a key can run, newest first. Throws an `auth` LLMError when the key is bad. */
export const listProviderModels = (
  provider: KeyedProvider,
  apiKey: string,
  doFetch: typeof fetch = fetch,
): Promise<ModelOption[]> => LISTS[provider](apiKey, doFetch);
