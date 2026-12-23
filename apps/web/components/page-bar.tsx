export function PageBar({ title }: { title: string }) {
  return (
    <div className="flex h-12 shrink-0 items-center border-b border-line px-4 text-[13px] font-medium">
      {title}
    </div>
  );
}
