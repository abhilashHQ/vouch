const base =
  'inline-flex shrink-0 items-center justify-center gap-1.5 font-medium whitespace-nowrap transition-colors disabled:pointer-events-none aria-disabled:cursor-default aria-disabled:opacity-60 [&_svg]:shrink-0';
const landing =
  'outline-none focus-visible:ring-2 focus-visible:ring-line-strong disabled:opacity-45';
const off = 'disabled:bg-hover disabled:text-faint disabled:ring-0';

const variants = {
  brand: `bg-brand text-white hover:bg-brand/90 ${off}`,
  secondary: `bg-surface text-fg ring-1 ring-line-strong ring-inset hover:bg-hover ${off}`,
  // The landing page's buttons. They go with it.
  primary: `bg-fg text-bg hover:bg-fg/85 ${landing}`,
  outline: `border border-line bg-bg text-fg hover:bg-hover ${landing}`,
} as const;

const sizes = {
  sm: 'h-7 rounded-lg px-2.5 text-xs',
  md: 'h-8 rounded-lg px-3 text-[13px]',
  lg: 'h-9 rounded-lg px-4 text-sm',
  xl: 'h-10 rounded-lg px-4 text-sm',
} as const;

export function button(
  variant: keyof typeof variants = 'primary',
  size: keyof typeof sizes = 'md',
): string {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}

/** A square icon button for headers and rails. */
export const tool =
  'grid size-7 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-fg disabled:opacity-30';

export const field =
  'h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-[13px] leading-5 text-fg placeholder:text-faint disabled:bg-chrome disabled:text-muted';

/** The bordered box every card, list and code block in the app sits in. */
export const card =
  'overflow-hidden rounded-xl border border-line-strong bg-surface text-[13px] leading-5';
export const panel =
  'overflow-hidden rounded-lg border border-line bg-surface text-[13px] leading-5';

/** A round-cornered send or stop button in a composer. */
export const send =
  'grid size-7 shrink-0 place-items-center rounded-lg bg-brand text-white transition-colors hover:bg-brand/90 disabled:pointer-events-none disabled:bg-hover disabled:text-faint';

export const composer = {
  box: 'rounded-xl border border-line-strong bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.04)] focus-within:border-faint',
  input:
    'no-scrollbar block w-full resize-none bg-transparent px-4 pt-3 outline-none placeholder:text-faint disabled:text-muted',
};
