'use client';

import { ArrowUp, Square } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';
import { cancelRunAction, sendMessageAction } from '@/app/actions';
import { useShowPendingTurn } from '@/components/pending-turn';
import { pickFrom, startingPick } from '@/lib/models';
import type { Config, FormState, ModelCatalog, RunMode } from '@/lib/types';
import { composer, send } from '@/lib/ui';
import { ModePicker } from './mode-picker';
import { ModelPicker } from './model-picker';

export function grow(el: HTMLTextAreaElement | null, max = 240) {
  if (!el) return;
  el.style.height = 'auto';
  const border = el.offsetHeight - el.clientHeight;
  el.style.height = `${Math.min(el.scrollHeight + border, max)}px`;
}

const limitsOf = ({ maxSteps, tokenBudget }: Config): Config => ({
  ...(maxSteps ? { maxSteps } : {}),
  ...(tokenBudget ? { tokenBudget } : {}),
});

export function Composer({
  sessionId,
  activeRunId,
  repo,
  defaultMode,
  config,
  catalog,
}: {
  sessionId: string;
  activeRunId: string | null;
  repo: boolean;
  defaultMode: RunMode;
  config: Config;
  catalog: ModelCatalog;
}) {
  const [mode, setMode] = useState(defaultMode);
  const [pick, setPick] = useState(() => startingPick(pickFrom(config), catalog));
  const showPending = useShowPendingTurn();
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, data) => {
    const message = String(data.get('message') ?? '').trim();
    if (message) {
      showPending({ message, mode: repo ? mode : null });
      if (input.current) {
        input.current.value = '';
        grow(input.current);
      }
    }
    return sendMessageAction(sessionId, prev, data);
  }, {});
  const busy = activeRunId !== null;

  useEffect(() => {
    if (state.sent) {
      form.current?.reset();
      grow(input.current);
    }
  }, [state.sent]);

  useEffect(() => {
    if (state.error && input.current && !input.current.value) {
      input.current.value = state.fields?.message ?? '';
      grow(input.current);
    }
  }, [state.error, state.fields]);

  return (
    <div className="sticky bottom-0 bg-surface pb-4">
      <form ref={form} action={action} className={composer.box}>
        <textarea
          ref={input}
          data-bare
          className={`${composer.input} min-h-11 text-sm leading-[22px]`}
          name="message"
          rows={1}
          aria-label="Message"
          placeholder={
            busy ? 'You can reply when this turn finishes' : 'Reply, or ask for the next change'
          }
          defaultValue={state.error ? state.fields?.message : undefined}
          disabled={busy || pending}
          onInput={(e) => grow(e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {state.error && (
          <p role="alert" className="px-4 pt-1 text-xs text-bad">
            {state.error}
          </p>
        )}
        <div className="flex items-center gap-1 p-2">
          {repo && (
            <ModePicker
              mode={mode}
              onChange={setMode}
              approvals={pick?.provider !== 'codex'}
              disabled={busy || pending}
            />
          )}
          <ModelPicker
            pick={pick}
            onPick={setPick}
            catalog={catalog}
            extra={limitsOf(config)}
            disabled={busy || pending}
          />
          {busy ? (
            <button
              formAction={cancelRunAction.bind(null, activeRunId)}
              className={`${send} !bg-fg !text-bg`}
              aria-label="Stop"
              title="Stop"
            >
              <Square aria-hidden className="size-3 fill-current" />
            </button>
          ) : (
            <button className={send} disabled={pending} aria-label="Send" title="Send (Enter)">
              <ArrowUp aria-hidden className="size-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
