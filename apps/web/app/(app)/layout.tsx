import { Sidebar } from '@/components/sidebar';

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="app flex h-full min-w-0 flex-1 flex-col bg-chrome lg:flex-row">
      <Sidebar />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">{children}</main>
    </div>
  );
}
