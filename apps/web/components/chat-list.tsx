'use client';

import {
  CircleDot,
  Clock,
  GitPullRequest,
  LoaderCircle,
  MessageSquare,
  Search,
  ShieldAlert,
  Square,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { chatState, groupChats, type ChatState } from '@/lib/chats';
import type { SessionSummary } from '@/lib/types';
import { BrandLogo } from './brand-logo';

export type ChatRow = Pick<
  SessionSummary,
  'id' | 'title' | 'repoUrl' | 'lastStatus' | 'publishState' | 'prNumber' | 'blocked'
> & { age: string };

const LOOK: Record<ChatState, { Icon: LucideIcon; cls: string; label: string }> = {
  queued: { Icon: Clock, cls: 'text-faint', label: 'Queued' },
  working: { Icon: LoaderCircle, cls: 'text-faint animate-spin', label: 'Working' },
  waiting: { Icon: CircleDot, cls: 'text-wait', label: 'Waiting for you' },
  failed: { Icon: X, cls: 'text-bad', label: 'Failed' },
  blocked: { Icon: ShieldAlert, cls: 'text-bad', label: 'Blocked by checks' },
  publish_failed: { Icon: X, cls: 'text-bad', label: "The push didn't go through" },
  publishing: { Icon: LoaderCircle, cls: 'text-faint animate-spin', label: 'Pushing' },
  pr: { Icon: GitPullRequest, cls: 'text-ok', label: 'Pull request opened' },
  stopped: { Icon: Square, cls: 'text-faint', label: 'Stopped' },
  answered: { Icon: MessageSquare, cls: 'text-faint', label: 'Replied' },
  idle: { Icon: MessageSquare, cls: 'text-faint', label: 'Idle' },
};

const ROW = 'flex h-8 w-full min-w-0 items-center gap-2 rounded-md px-2 text-[13px]';
export const row = (active: boolean) =>
  `${ROW} ${active ? 'bg-brand-soft font-medium shadow-[inset_2px_0_var(--brand-line)]' : 'hover:bg-hover'}`;

function Row({ chat }: { chat: ChatRow }) {
  const href = `/sessions/${chat.id}`;
  const active = usePathname() === href;
  const { Icon, cls, label } = LOOK[chatState(chat)];
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (active) link.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <Link
      ref={link}
      href={href}
      title={chat.title}
      aria-current={active ? 'page' : undefined}
      className={row(active)}
    >
      <Icon role="img" aria-label={label} className={`size-4 shrink-0 ${cls}`} />
      <span className="min-w-0 flex-1 truncate">{chat.title}</span>
      <span
        className={`shrink-0 text-xs font-normal tabular-nums ${active ? 'text-muted' : 'text-faint'}`}
      >
        {chat.age}
      </span>
    </Link>
  );
}

export function ChatList({ chats }: { chats: ChatRow[] }) {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (chats.length === 0)
    return <p className="px-2 py-1.5 text-[13px] text-muted">No chats yet.</p>;

  const q = query.trim().toLowerCase();
  const shown = q
    ? chats.filter((c) => `${c.title} ${c.repoUrl ?? ''}`.toLowerCase().includes(q))
    : chats;

  return (
    <>
      <label className={`${ROW} cursor-text hover:bg-hover focus-within:bg-hover`}>
        <Search aria-hidden className="size-4 shrink-0 text-faint" />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            setQuery('');
            e.currentTarget.blur();
          }}
          placeholder="Search"
          aria-label="Search chats"
          title="Search chats (Ctrl+K)"
          data-bare
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      {shown.length === 0 && (
        <p className="px-2 py-1.5 text-[13px] text-muted">No chat matches that.</p>
      )}
      {groupChats(shown).map((g) => (
        <section key={g.key} aria-label={g.needsYou ? 'Needs you' : (g.repo ?? 'No repo')}>
          <h2 className="mt-2 flex h-8 items-end gap-1.5 px-2 pb-1.5 text-xs text-muted">
            {g.repo && <BrandLogo name="github" size={12} className="mb-0.5" />}
            <span className="min-w-0 flex-1 truncate">
              {g.needsYou ? 'Needs you' : (g.repo ?? 'No repo')}
            </span>
            {g.needsYou && <span className="tabular-nums">{g.chats.length}</span>}
          </h2>
          {g.chats.map((c) => (
            <Row key={c.id} chat={c} />
          ))}
        </section>
      ))}
    </>
  );
}
