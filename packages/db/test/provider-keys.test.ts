import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createTenant,
  DEFAULT_TENANT_ID,
  keyBox,
  listProviderKeys,
  modelsFor,
  openProviderKey,
  publishModels,
  removeProviderKey,
  saveProviderKey,
} from '../src/index.ts';
import { sql, testDb, type TestDb } from '../src/testing.ts';

const box = keyBox('ab'.repeat(32));
const KEY = 'sk-test-secret-value-1234';
let db: TestDb;
let other: string;

beforeAll(async () => {
  db = await testDb();
  other = (await createTenant(db, { name: 'other' })).id;
});
afterEach(() => db.execute(sql`truncate table provider_keys, model_catalog`));

describe('keyBox', () => {
  it('opens only what it sealed, in the same context, and never seals twice alike', () => {
    const sealed = box.seal(KEY, 'a');
    expect(box.open(sealed, 'a')).toBe(KEY);
    expect(box.seal(KEY, 'a')).not.toBe(sealed);
    expect(() => box.open(sealed, 'b')).toThrow();
    expect(() => keyBox('cd'.repeat(32)).open(sealed, 'a')).toThrow();
    const cut = Buffer.from(sealed, 'base64').subarray(0, 20).toString('base64');
    expect(() => box.open(cut, 'a')).toThrow();
  });

  it('refuses a secret that is not 32 bytes of hex', () => {
    expect(() => keyBox('short')).toThrow(/openssl rand -hex 32/);
  });
});

describe('provider keys', () => {
  it('stores a key sealed and gives only its end back', async () => {
    const saved = await saveProviderKey(db, box, DEFAULT_TENANT_ID, 'openai', KEY, []);
    expect(saved).toEqual({ provider: 'openai', last4: '1234', savedAt: expect.any(Date) as Date });
    expect(await listProviderKeys(db, DEFAULT_TENANT_ID)).toEqual([saved]);
    const { rows } = await db.execute(sql`select * from provider_keys`);
    expect(JSON.stringify(rows)).not.toContain('secret-value');
    expect(await openProviderKey(db, box, DEFAULT_TENANT_ID, 'openai')).toMatchObject({
      apiKey: KEY,
    });
  });

  it('gives a replaced key a new id, and a removed one is gone', async () => {
    await saveProviderKey(db, box, DEFAULT_TENANT_ID, 'openai', KEY, []);
    const before = await openProviderKey(db, box, DEFAULT_TENANT_ID, 'openai');
    await saveProviderKey(db, box, DEFAULT_TENANT_ID, 'openai', KEY, []);
    const after = await openProviderKey(db, box, DEFAULT_TENANT_ID, 'openai');
    expect(after!.id).not.toBe(before!.id);
    expect(await removeProviderKey(db, DEFAULT_TENANT_ID, 'openai')).toBe(true);
    expect(await removeProviderKey(db, DEFAULT_TENANT_ID, 'openai')).toBe(false);
    expect(await openProviderKey(db, box, DEFAULT_TENANT_ID, 'openai')).toBeNull();
  });

  it("keeps workspaces apart, even when a sealed key is copied into another's row", async () => {
    await saveProviderKey(db, box, DEFAULT_TENANT_ID, 'openai', KEY, []);
    expect(await openProviderKey(db, box, other, 'openai')).toBeNull();
    await db.execute(sql`update provider_keys set tenant_id = ${other}`);
    await expect(openProviderKey(db, box, other, 'openai')).rejects.toThrow(/add it again/);
  });

  it("lists a workspace's own models over the deployment's", async () => {
    await publishModels(db, 'openai', [{ id: 'shared', label: 'Shared' }]);
    await publishModels(db, 'codex', [{ id: 'c', label: 'C' }]);
    await saveProviderKey(db, box, other, 'openai', KEY, [{ id: 'mine', label: 'Mine' }]);
    expect((await modelsFor(db, other)).openai).toEqual([{ id: 'mine', label: 'Mine' }]);
    expect(await modelsFor(db, DEFAULT_TENANT_ID)).toEqual({
      openai: [{ id: 'shared', label: 'Shared' }],
      codex: [{ id: 'c', label: 'C' }],
    });
  });
});
