const WEIGHT =
  'M8.6 3h6.8a1.6 1.6 0 0 1 0 3.2h-1.6V8h3.7A3.5 3.5 0 0 1 21 11.5v6a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 17.5v-6A3.5 3.5 0 0 1 6.5 8h3.7V6.2H8.6a1.6 1.6 0 0 1 0-3.2ZM9 12a1 1 0 0 0-1 1v3a1 1 0 0 0 2 0v-3a1 1 0 0 0-1-1ZM15 12a1 1 0 0 0-1 1v3a1 1 0 0 0 2 0v-3a1 1 0 0 0-1-1Z';

export function Mark({ size, className }: { size: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path fill="currentColor" fillRule="evenodd" d={WEIGHT} />
    </svg>
  );
}
