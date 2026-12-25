import OpenAI from 'openai';
import { limitsFor } from '../effort.ts';
import { LLMError } from '../errors.ts';
import type {
  CompletionRequest,
  CompletionResponse,
  ContentBlock,
  LLMProvider,
  Message,
  OpenAIOptions,
  StopReason,
  ToolSpec,
} from '../types.ts';
import { toLLMError } from './openai-compatible.ts';

type Item = OpenAI.Responses.ResponseInputItem;
type Response = OpenAI.Responses.Response;

const PROVIDER = 'openai';

export function toResponsesInput(messages: Message[]): Item[] {
  return messages.flatMap((m) =>
    m.content.flatMap((b): Item[] => {
      switch (b.type) {
        case 'text':
          if (!b.text) return [];
          return [
            { role: m.role, content: b.text, ...(b.phase ? { phase: b.phase } : {}) } as Item,
          ];
        case 'tool_call':
          return [
            {
              type: 'function_call',
              call_id: b.id,
              name: b.name,
              arguments: b.inputError ? '{}' : JSON.stringify(b.input ?? {}),
            },
          ];
        case 'tool_result':
          return [
            {
              type: 'function_call_output',
              call_id: b.callId,
              output: b.isError ? `error: ${b.content}` : b.content,
            },
          ];
        case 'opaque':
          return b.provider === PROVIDER ? [b.data as Item] : [];
      }
    }),
  );
}

export const toResponsesTools = (tools: ToolSpec[]): OpenAI.Responses.FunctionTool[] =>
  tools.map((t) => ({
    type: 'function',
    name: t.name,
    description: t.description,
    parameters: t.inputSchema,
    strict: false,
  }));

export function fromResponsesOutput(output: Response['output']): ContentBlock[] {
  return output.flatMap((item): ContentBlock[] => {
    if (item.type === 'message') {
      const text = item.content.map((c) => (c.type === 'refusal' ? c.refusal : c.text)).join('');
      return text ? [{ type: 'text', text, ...(item.phase ? { phase: item.phase } : {}) }] : [];
    }
    if (item.type === 'function_call') {
      const call = { type: 'tool_call' as const, id: item.call_id, name: item.name };
      try {
        const input: unknown = item.arguments ? JSON.parse(item.arguments) : {};
        return [{ ...call, input }];
      } catch {
        const inputError = `arguments were not valid JSON: ${item.arguments}`;
        return [{ ...call, input: undefined, inputError }];
      }
    }
    return [{ type: 'opaque', provider: PROVIDER, data: item }];
  });
}

function stopReason(res: Response, content: ContentBlock[]): StopReason {
  if (res.incomplete_details?.reason === 'max_output_tokens') return 'max_tokens';
  if (res.incomplete_details?.reason === 'content_filter') return 'refusal';
  if (content.some((b) => b.type === 'tool_call')) return 'tool_use';
  const refused = res.output.some(
    (i) => i.type === 'message' && i.content.some((c) => c.type === 'refusal'),
  );
  return refused ? 'refusal' : 'end';
}

const failed = (code: string | null | undefined, message: string) =>
  new LLMError({
    provider: PROVIDER,
    kind: code === 'rate_limit_exceeded' ? 'rate_limit' : 'server',
    message,
  });

/**
 * OpenAI through the Responses API, which its newer models need to reason and call tools in one
 * request. Nothing is stored there: each call replays the turn, encrypted reasoning included.
 */
export function createOpenAIProvider(opts: OpenAIOptions): LLMProvider {
  const client =
    opts.client ??
    new OpenAI({ apiKey: opts.apiKey, baseURL: 'https://api.openai.com/v1', maxRetries: 0 });

  return {
    provider: PROVIDER,
    model: opts.model,
    async complete(req: CompletionRequest): Promise<CompletionResponse> {
      const started = performance.now();
      const { maxTokens, timeout } = limitsFor(req.effort, opts.timeoutMs);
      try {
        const events = await client.responses.create(
          {
            model: opts.model,
            instructions: req.system,
            input: toResponsesInput(req.messages),
            max_output_tokens: req.maxTokens ?? maxTokens,
            store: false,
            stream: true,
            ...(req.tools?.length ? { tools: toResponsesTools(req.tools) } : {}),
            ...(req.effort ? { reasoning: { effort: req.effort as OpenAI.ReasoningEffort } } : {}),
          },
          { timeout, ...(req.signal ? { signal: req.signal } : {}) },
        );
        let res: Response | undefined;
        for await (const event of events) {
          if (event.type === 'response.output_text.delta') {
            req.onText?.({ type: 'text', text: event.delta });
          } else if (event.type === 'response.completed' || event.type === 'response.incomplete') {
            res = event.response;
          } else if (event.type === 'response.failed') {
            const { error } = event.response;
            throw failed(error?.code, error?.message ?? 'the response failed');
          } else if (event.type === 'error') {
            throw failed(event.code, event.message);
          }
        }
        if (!res) throw failed(null, 'the stream ended without a response');
        const content = fromResponsesOutput(res.output);
        const cached = res.usage?.input_tokens_details?.cached_tokens ?? 0;
        return {
          content,
          stopReason: stopReason(res, content),
          usage: {
            inputTokens: (res.usage?.input_tokens ?? 0) - cached,
            outputTokens: res.usage?.output_tokens ?? 0,
            cacheReadTokens: cached,
            cacheWriteTokens: 0,
          },
          model: res.model,
          latencyMs: Math.round(performance.now() - started),
        };
      } catch (err) {
        throw toLLMError(PROVIDER, err);
      }
    },
  };
}
