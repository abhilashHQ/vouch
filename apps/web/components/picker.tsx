'use client';

import { Check, ChevronDown } from 'lucide-react';
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

export type PickerItem = {
  id: string;
  label: string;
  detail?: string;
  icon?: ReactNode;
  disabled?: boolean;
  /** A heading over this item and the ones after it with the same group. */
  group?: string;
};

export function Picker({
  name,
  label,
  icon,
  items,
  selected,
  onSelect,
  placeholder,
  empty,
  footer,
  disabled,
  searchable = true,
  side = 'top',
  align = 'left',
  shape = 'pill',
  compact = false,
  extra,
}: {
  /** What is being picked: the caption of a field, and the name screen readers get. */
  name: string;
  label: string;
  icon: ReactNode;
  items: PickerItem[];
  /** One id, or one per group. */
  selected: string | readonly string[];
  onSelect: (id: string) => void;
  placeholder?: string;
  empty?: ReactNode;
  footer?: ReactNode;
  disabled?: boolean | undefined;
  searchable?: boolean;
  side?: 'top' | 'bottom';
  align?: 'left' | 'right';
  shape?: 'pill' | 'field';
  /** Shows only the icon until it's opened. */
  compact?: boolean;
  /** An item made from what was typed, after the matches: a pasted URL, a branch not in the list. */
  extra?: (query: string) => PickerItem | null;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const q = query.trim().toLowerCase();
  const typed = q && extra ? extra(query.trim()) : null;
  const all = typed && !items.some((i) => i.id === typed.id) ? [...items, typed] : items;
  const shown = q
    ? all.filter((i) => i === typed || `${i.label} ${i.group ?? ''}`.toLowerCase().includes(q))
    : all;

  useEffect(() => {
    if (!open) return;
    if (!searchable) panel.current?.focus();
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open, searchable]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-${cursor}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, cursor, id]);

  const close = () => {
    setOpen(false);
    setQuery('');
    trigger.current?.focus();
  };

  const choose = (item: PickerItem | undefined) => {
    if (!item || item.disabled) return;
    onSelect(item.id);
    close();
  };

  const move = (by: 1 | -1) => {
    let next = cursor + by;
    while (shown[next]?.disabled) next += by;
    if (shown[next]) setCursor(next);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') move(1);
    else if (e.key === 'ArrowUp') move(-1);
    else if (e.key === 'Enter') choose(shown[cursor]);
    else if (e.key === 'Tab') return setOpen(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const list = {
    role: 'listbox',
    id: `${id}-list`,
    'aria-label': name,
  } as const;
  const isSelected = (item: PickerItem) =>
    typeof selected === 'string' ? item.id === selected : selected.includes(item.id);
  const active = { 'aria-activedescendant': shown[cursor] ? `${id}-${cursor}` : undefined };

  return (
    <div
      ref={root}
      className={`${compact ? 'shrink-0' : 'min-w-0'} ${shape === 'field' ? 'relative' : 'sm:relative'}`}
    >
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpen((o) => !o);
          setCursor(Math.max(0, items.findIndex(isSelected)));
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${name}: ${label}`}
        title={compact ? `${name}: ${label}` : undefined}
        className={
          shape === 'field'
            ? 'grid h-16 w-full min-w-0 content-center gap-1 px-4 text-left hover:bg-hover disabled:opacity-60'
            : 'flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted hover:bg-hover hover:text-fg disabled:opacity-60 aria-expanded:bg-hover aria-expanded:text-fg'
        }
      >
        {shape === 'field' && <span className="text-xs text-muted">{name}</span>}
        <span className="flex w-full min-w-0 items-center gap-1.5 text-[13px] leading-5">
          <span className="shrink-0">{icon}</span>
          {!compact && (
            <>
              <span className="min-w-0 truncate">{label}</span>
              <ChevronDown aria-hidden className="size-3 shrink-0 text-faint" />
            </>
          )}
        </span>
      </button>
      {open && (
        <div
          ref={panel}
          tabIndex={-1}
          data-bare
          onKeyDown={onKeyDown}
          {...(searchable ? {} : active)}
          className={`absolute z-30 ${shape === 'field' ? 'left-0 w-76 max-w-[calc(100vw-2rem)]' : `max-sm:inset-x-0 sm:w-76 ${align === 'left' ? 'sm:left-0' : 'sm:right-0'}`} overflow-hidden rounded-xl border border-line-strong bg-surface text-[13px] leading-5 shadow-card outline-none ${side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'}`}
        >
          {searchable && (
            <input
              autoFocus
              data-bare
              role="combobox"
              aria-expanded
              aria-controls={list.id}
              aria-label={placeholder}
              {...active}
              value={query}
              placeholder={placeholder}
              onChange={(e) => {
                setQuery(e.target.value);
                setCursor(0);
              }}
              className="h-10 w-full border-b border-line bg-transparent px-3 outline-none placeholder:text-faint"
            />
          )}
          <ul {...list} className="max-h-[min(20rem,32dvh)] overflow-y-auto p-1">
            {shown.length === 0 && <li className="px-2 py-2 text-muted">{empty}</li>}
            {shown.map((item, i) => (
              <Fragment key={item.id}>
                {item.group && item.group !== shown[i - 1]?.group && (
                  <li role="presentation" className="px-2 pt-2 pb-1 text-xs text-muted">
                    {item.group}
                  </li>
                )}
                <li
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={isSelected(item)}
                  aria-disabled={item.disabled}
                  onPointerMove={() => !item.disabled && setCursor(i)}
                  onClick={() => choose(item)}
                  className={`grid gap-x-2 rounded-lg p-2 ${item.icon ? 'grid-cols-[16px_minmax(0,1fr)_16px]' : 'grid-cols-[minmax(0,1fr)_16px]'} ${item.disabled ? 'text-faint' : 'cursor-pointer'} ${i === cursor && !item.disabled ? 'bg-hover' : ''}`}
                >
                  {item.icon && <span className="mt-0.5">{item.icon}</span>}
                  <span className="truncate font-medium">{item.label}</span>
                  {isSelected(item) ? <Check aria-hidden className="mt-0.5 size-4" /> : <span />}
                  {item.detail && (
                    <span className={`text-xs text-muted ${item.icon ? 'col-start-2' : ''}`}>
                      {item.detail}
                    </span>
                  )}
                </li>
              </Fragment>
            ))}
          </ul>
          {footer && <div className="border-t border-line px-3 py-2.5 text-xs">{footer}</div>}
        </div>
      )}
    </div>
  );
}
