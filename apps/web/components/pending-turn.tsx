'use client';

import { createContext, useContext, useOptimistic, type ReactNode } from 'react';
import type { RunMode } from '@/lib/types';
import { Now } from './live-turn';
import { Ask, Who } from './message';

type Pending = { message: string; mode: RunMode | null };

const PendingContext = createContext<{
  pending: Pending | null;
  show: (pending: Pending) => void;
}>({ pending: null, show: () => {} });

export function PendingTurnProvider({ children }: { children: ReactNode }) {
  const [pending, show] = useOptimistic<Pending | null, Pending>(null, (_, next) => next);
  return <PendingContext value={{ pending, show }}>{children}</PendingContext>;
}

export const useShowPendingTurn = () => useContext(PendingContext).show;

export function PendingTurn() {
  const { pending } = useContext(PendingContext);
  if (!pending) return null;
  return (
    <li className="message-in grid grid-cols-1 gap-4">
      <Ask text={pending.message} plan={pending.mode === 'plan'} />
      <Who at={null} />
      <Now label={{ verb: 'Sending' }} since={null} />
    </li>
  );
}
