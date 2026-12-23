import { APP_NAME } from '@/lib/brand';

const Bar = ({ className }: { className: string }) => (
  <div className={`skeleton rounded-md ${className}`} />
);

export function ListSkeleton() {
  return (
    <div aria-busy aria-label="Loading chats" className="grid gap-2 px-2 pt-2">
      {['w-1/3', 'w-4/5', 'w-3/5', 'w-2/3', 'w-1/2'].map((w) => (
        <div key={w} className="flex h-6 items-center">
          <Bar className={`h-4 ${w}`} />
        </div>
      ))}
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <div className="flex min-h-0 flex-1" aria-busy aria-label={`Loading ${APP_NAME} chat`}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center border-b border-line px-4">
          <Bar className="h-4 w-56 max-w-[60%]" />
        </div>
        <div className="flex h-10 shrink-0 items-center border-b border-line px-4">
          <Bar className="h-3 w-full" />
        </div>
        <div className="mx-auto flex w-full max-w-[688px] flex-1 flex-col px-4 pt-6 pb-4 sm:px-6">
          <Bar className="ml-auto h-11 w-72 max-w-[80%] rounded-xl" />
          <Bar className="mt-6 h-6 w-32" />
          <Bar className="mt-4 h-4 w-full" />
          <Bar className="mt-3 h-4 w-11/12" />
          <Bar className="mt-3 h-4 w-3/5" />
          <Bar className="mt-auto h-24 rounded-xl" />
        </div>
      </div>
      <div className="hidden w-[420px] shrink-0 flex-col border-l border-line bg-bg lg:flex xl:w-[536px]">
        <div className="flex h-12 items-center border-b border-line px-4">
          <Bar className="h-4 w-40" />
        </div>
        <div className="grid gap-4 p-4">
          <Bar className="h-16 rounded-lg" />
          <Bar className="h-40 rounded-lg" />
          <Bar className="h-40 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function RunSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6" aria-busy aria-label="Loading run">
      <Bar className="h-10 w-3/4" />
      <Bar className="h-[78px] rounded-lg" />
      <Bar className="h-40 rounded-lg" />
      <Bar className="h-40 rounded-lg" />
    </div>
  );
}
