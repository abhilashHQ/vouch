'use client';

import { LogOut, Menu, PanelLeft, Plus, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { logoutAction } from '@/app/login/actions';
import { APP_NAME } from '@/lib/brand';
import { tool } from '@/lib/ui';
import { row } from './chat-list';
import { Mark, Wordmark } from './mark';
import { ThemeToggle } from './theme-toggle';

const KEY = 'tarebox.sidebar';
const EVENT = 'tarebox-sidebar';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(KEY) === 'collapsed';
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function toggle() {
  try {
    localStorage.setItem(KEY, readCollapsed() ? 'open' : 'collapsed');
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function NewChat({ active }: { active: boolean }) {
  return (
    <Link href="/chat" aria-current={active ? 'page' : undefined} className={row(active)}>
      <Plus className="size-4 shrink-0 text-faint" />
      New chat
    </Link>
  );
}

const NewChatRow = () => <NewChat active={usePathname() === '/chat'} />;

function Panel({
  list,
  account,
  corner,
}: {
  list: ReactNode;
  account: ReactNode;
  corner: ReactNode;
}) {
  return (
    <>
      <div className="flex h-12 shrink-0 items-center justify-between pr-2.5 pl-3.5">
        <Link href="/chat" aria-label={APP_NAME}>
          <Wordmark />
        </Link>
        {corner}
      </div>
      <nav
        aria-label="Chats"
        className="no-scrollbar min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-4"
      >
        <Suspense fallback={<NewChat active={false} />}>
          <NewChatRow />
        </Suspense>
        {list}
      </nav>
      {account}
    </>
  );
}

export function SidebarFrame({ list, account }: { list: ReactNode; account: ReactNode }) {
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggle();
      }
      if (e.key === 'Escape') setDrawer(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-chrome px-2.5 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawer(true)}
          className={tool}
          aria-label="Open sidebar"
          aria-expanded={drawer}
        >
          <Menu className="size-4" />
        </button>
        <Link href="/chat" aria-label={APP_NAME} className="mr-auto">
          <Wordmark />
        </Link>
        <Link href="/chat" className={tool} aria-label="New chat" title="New chat">
          <Plus className="size-4" />
        </Link>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal aria-label="Sidebar">
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setDrawer(false)}
            className="absolute inset-0 bg-black/40"
          />
          <aside
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('a')) setDrawer(false);
            }}
            className="drawer-in absolute inset-y-0 left-0 flex w-[min(17rem,85vw)] flex-col border-r border-line bg-chrome shadow-card"
          >
            <Panel
              list={list}
              account={account}
              corner={
                <button
                  type="button"
                  autoFocus
                  onClick={() => setDrawer(false)}
                  className={tool}
                  aria-label="Close sidebar"
                >
                  <X className="size-4" />
                </button>
              }
            />
          </aside>
        </div>
      )}

      {collapsed ? (
        <aside className="hidden w-12 shrink-0 flex-col items-center gap-1 border-r border-line bg-chrome py-2.5 lg:flex">
          <Link href="/chat" aria-label={APP_NAME} className="grid size-7 place-items-center">
            <Mark />
          </Link>
          <button
            type="button"
            onClick={toggle}
            className={tool}
            title="Expand sidebar (Ctrl+B)"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="size-4" />
          </button>
          <Link href="/chat" className={tool} title="New chat" aria-label="New chat">
            <Plus className="size-4" />
          </Link>
          <div className="mt-auto grid gap-1">
            <ThemeToggle />
            <Link href="/settings" className={tool} title="Settings" aria-label="Settings">
              <Settings className="size-4" />
            </Link>
            <form action={logoutAction}>
              <button className={tool} title="Sign out" aria-label="Sign out">
                <LogOut className="size-4" />
              </button>
            </form>
          </div>
        </aside>
      ) : (
        <aside
          aria-label="Sidebar"
          className="hidden w-62 shrink-0 flex-col border-r border-line bg-chrome lg:flex"
        >
          <Panel
            list={list}
            account={account}
            corner={
              <button
                type="button"
                onClick={toggle}
                className={tool}
                title="Collapse sidebar (Ctrl+B)"
                aria-label="Collapse sidebar"
              >
                <PanelLeft className="size-4" />
              </button>
            }
          />
        </aside>
      )}
    </>
  );
}
