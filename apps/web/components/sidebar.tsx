import { LogOut, Settings } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { logoutAction } from '@/app/login/actions';
import { listSessions } from '@/lib/api';
import { age } from '@/lib/format';
import { tool } from '@/lib/ui';
import { ChatList } from './chat-list';
import { SidebarFrame } from './sidebar-frame';
import { ListSkeleton } from './skeletons';
import { ThemeToggle } from './theme-toggle';

async function SessionList() {
  const res = await listSessions();
  if (!res.ok) {
    return <p className="px-2 py-1.5 text-[13px] text-bad">Can&apos;t reach the API</p>;
  }
  return (
    <ChatList
      chats={res.data.sessions.map((s) => ({
        id: s.id,
        title: s.title,
        repoUrl: s.repoUrl,
        lastStatus: s.lastStatus,
        publishState: s.publishState,
        prNumber: s.prNumber,
        blocked: s.blocked,
        age: age(s.updatedAt),
      }))}
    />
  );
}

function Account() {
  return (
    <form
      action={logoutAction}
      className="flex h-12 shrink-0 items-center gap-2 border-t border-line pr-2.5 pl-4 text-[13px]"
    >
      <span
        aria-hidden
        className="-mx-0.5 grid size-5 place-items-center rounded-full bg-fg text-[10px] font-semibold text-bg"
      >
        O
      </span>
      <span className="min-w-0 flex-1 truncate pl-0.5">Owner</span>
      <ThemeToggle />
      <Link href="/settings" title="Settings" aria-label="Settings" className={tool}>
        <Settings className="size-4" />
      </Link>
      <button title="Sign out" aria-label="Sign out" className={tool}>
        <LogOut className="size-4" />
      </button>
    </form>
  );
}

export function Sidebar() {
  return (
    <SidebarFrame
      list={
        <Suspense fallback={<ListSkeleton />}>
          <SessionList />
        </Suspense>
      }
      account={<Account />}
    />
  );
}
