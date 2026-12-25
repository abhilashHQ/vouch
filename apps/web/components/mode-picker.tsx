'use client';

import { ClipboardList, FilePen, Hand, Zap, type LucideIcon } from 'lucide-react';
import { useEffect } from 'react';
import type { RunMode } from '@/lib/types';
import { Picker } from './picker';

const MODES: {
  id: RunMode;
  label: string;
  detail: string;
  Icon: LucideIcon;
  approvals: boolean;
}[] = [
  {
    id: 'plan',
    label: 'Plan',
    detail: 'Read only. Answers and plans.',
    Icon: ClipboardList,
    approvals: false,
  },
  {
    id: 'confirm',
    label: 'Ask before acting',
    detail: 'You approve each edit and command.',
    Icon: Hand,
    approvals: true,
  },
  {
    id: 'edits',
    label: 'Accept edits',
    detail: 'Edits go through. Commands wait for you.',
    Icon: FilePen,
    approvals: true,
  },
  { id: 'auto', label: 'Auto', detail: 'Nothing waits for you.', Icon: Zap, approvals: false },
];

const LAST_MODE = 'tarebox-mode';
export const DEFAULT_MODE: RunMode = 'confirm';

/** The mode picked last time, so a new chat starts where you left off. */
export function useRememberedMode(set: (mode: RunMode) => void) {
  useEffect(() => {
    const last = localStorage.getItem(LAST_MODE);
    if (MODES.some((m) => m.id === last)) set(last as RunMode);
  }, [set]);
}

export function ModePicker({
  mode,
  onChange,
  approvals = true,
  disabled,
  side,
}: {
  mode: RunMode;
  onChange: (mode: RunMode) => void;
  /** False when the engine can't stop for approvals (ChatGPT through Codex). */
  approvals?: boolean;
  disabled?: boolean;
  side?: 'top' | 'bottom';
}) {
  const shown = !approvals && mode !== 'plan' ? 'auto' : mode;
  const current = MODES.find((m) => m.id === shown)!;
  return (
    <div className="min-w-0 max-sm:w-full">
      <input type="hidden" name="mode" value={shown} />
      <Picker
        name="Mode"
        label={current.label}
        icon={<current.Icon aria-hidden className="size-4" />}
        searchable={false}
        {...(side ? { side } : {})}
        selected={shown}
        disabled={disabled}
        items={MODES.map((m) => ({
          id: m.id,
          label: m.label,
          detail: m.approvals && !approvals ? 'Not with ChatGPT (Codex)' : m.detail,
          icon: <m.Icon className="size-4 text-faint" />,
          disabled: m.approvals && !approvals,
        }))}
        onSelect={(id) => {
          localStorage.setItem(LAST_MODE, id);
          onChange(id as RunMode);
        }}
      />
    </div>
  );
}
