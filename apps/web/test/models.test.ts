import { describe, expect, it } from 'vitest';
import { configFrom, describeModel, pickFrom, startingPick, switchModel } from '../lib/models';
import type { ModelCatalog } from '../lib/types';

const big = { id: 'big', label: 'Big', efforts: ['low', 'ultra'], fast: true };
const small = { id: 'small', label: 'Small', efforts: ['low'] };
const catalog: ModelCatalog = { codex: [big, small], gemini: [{ id: 'g', label: 'G' }] };

describe('picks', () => {
  it('round-trips through a chat config', () => {
    const config = { engine: 'codex' as const, model: 'big', effort: 'low', fast: true };
    expect(configFrom(pickFrom(config)!)).toEqual(config);
    expect(configFrom(pickFrom({ provider: 'gemini', model: 'g' })!)).toEqual({
      provider: 'gemini',
      model: 'g',
    });
    expect(pickFrom({})).toBeNull();
    expect(pickFrom({ provider: 'mock' })).toBeNull();
  });

  it('keeps the level and speed across a switch only where the model has them', () => {
    const pick = { provider: 'codex' as const, model: 'big', effort: 'ultra', fast: true };
    expect(switchModel(pick, 'codex', small)).toEqual({ provider: 'codex', model: 'small' });
    expect(switchModel({ ...pick, effort: 'low' }, 'codex', small).effort).toBe('low');
  });
});

describe('startingPick', () => {
  it('opens with the last pick, minus what the model no longer has', () => {
    expect(
      startingPick({ provider: 'codex', model: 'small', effort: 'ultra', fast: true }, catalog),
    ).toEqual({ provider: 'codex', model: 'small' });
  });

  it('takes the first model when none was picked', () => {
    expect(startingPick(null, catalog)).toEqual({ provider: 'codex', model: 'big' });
    expect(startingPick({ provider: 'gemini' }, catalog)).toMatchObject({ model: 'g' });
  });

  it('leaves the choice to the server when nothing is listed', () => {
    expect(startingPick(null, {})).toBeNull();
  });

  it('keeps a model its provider no longer lists, but moves on when the provider is gone', () => {
    const old = { provider: 'gemini' as const, model: 'old', effort: 'high' };
    expect(startingPick(old, catalog)).toEqual(old);
    expect(startingPick({ ...old, provider: 'openrouter' }, catalog)).toMatchObject({
      provider: 'codex',
      model: 'big',
    });
  });

  it('carries the limits along', () => {
    const limits = { maxSteps: 60, tokenBudget: 1_000_000 };
    const pick = pickFrom({ provider: 'gemini', model: 'g', ...limits });
    expect(startingPick(pick, catalog)).toMatchObject(limits);
    expect(configFrom(switchModel(pick, 'codex', small))).toMatchObject(limits);
  });
});

it('describes what a reply ran on', () => {
  expect(
    describeModel({ engine: 'codex', model: 'big', effort: 'xhigh', fast: true }, catalog),
  ).toBe('Big, extra high, fast');
  expect(describeModel({ engine: 'codex' }, catalog)).toBe('ChatGPT (Codex)');
  expect(describeModel({}, catalog)).toBeNull();
});
