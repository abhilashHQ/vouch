import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fillDraft, forget, parseDraft, readRaw, saveText } from '../lib/draft';

const text = (run = 'r1') => parseDraft(readRaw('chat'), run)?.text;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  forget('chat');
});

describe('fillDraft', () => {
  it('asks the model once per turn, and puts the draft back in a cleared box', async () => {
    const ask = vi.fn(() => Promise.resolve({ message: 'Add invites' }));
    expect(await fillDraft('chat', 'r1', ask)).toBeNull();
    expect(text()).toBe('Add invites');

    saveText('chat', 'r1', '');
    expect(await fillDraft('chat', 'r1', ask)).toBeNull();
    expect(text()).toBe('Add invites');
    expect(ask).toHaveBeenCalledTimes(1);

    await fillDraft('chat', 'r2', ask);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('shares one call between askers', async () => {
    const ask = vi.fn(() => Promise.resolve({ message: 'Add invites' }));
    await Promise.all([fillDraft('chat', 'r1', ask), fillDraft('chat', 'r1', ask)]);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('keeps what was typed while the model was writing', async () => {
    const filling = fillDraft('chat', 'r1', () => Promise.resolve({ message: 'Add invites' }));
    saveText('chat', 'r1', 'My own words');
    await filling;
    expect(text()).toBe('My own words');
  });

  it('reports a failure and can be asked again', async () => {
    expect(await fillDraft('chat', 'r1', () => Promise.reject(new Error('down')))).toMatch(
      /Write your own/,
    );
    expect(await fillDraft('chat', 'r1', () => Promise.resolve({ error: 'busy' }))).toBe('busy');
    expect(text()).toBeUndefined();
    expect(await fillDraft('chat', 'r1', () => Promise.resolve({ message: 'ok' }))).toBeNull();
    expect(text()).toBe('ok');
  });

  it('works when the browser refuses storage', async () => {
    const refuse = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse });
    await fillDraft('chat', 'r1', () => Promise.resolve({ message: 'Add invites' }));
    expect(text()).toBe('Add invites');
  });
});

it("doesn't show one turn's message on the next", () => {
  saveText('chat', 'r1', 'old');
  expect(text('r2')).toBeUndefined();
});
