import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { listModels } from './catalog.ts';
import { providerKeys } from './schema.ts';
import type { Db, ModelCatalog, ModelOption, ProviderKey } from './types.ts';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Seals text with KEY_ENCRYPTION_SECRET. The context has to match to open it again. */
export type KeyBox = {
  seal: (text: string, context: string) => string;
  open: (sealed: string, context: string) => string;
};

export function keyBox(secret: string): KeyBox {
  if (!/^[0-9a-f]{64}$/i.test(secret)) {
    throw new Error('KEY_ENCRYPTION_SECRET must be 64 hex characters: openssl rand -hex 32');
  }
  const key = Buffer.from(secret, 'hex');
  return {
    seal(text, context) {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv(ALGORITHM, key, iv).setAAD(Buffer.from(context));
      const sealed = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64');
    },
    open(sealed, context) {
      const raw = Buffer.from(sealed, 'base64');
      const decipher = createDecipheriv(ALGORITHM, key, raw.subarray(0, IV_BYTES), {
        authTagLength: TAG_BYTES,
      })
        .setAAD(Buffer.from(context))
        .setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
      return Buffer.concat([
        decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
        decipher.final(),
      ]).toString('utf8');
    },
  };
}

// Bound to its row, so a sealed key copied into another workspace's row won't open there.
const contextOf = (tenantId: string, provider: string) => `${tenantId}/${provider}`;

const shown = {
  provider: providerKeys.provider,
  last4: providerKeys.last4,
  savedAt: providerKeys.savedAt,
};

export async function saveProviderKey(
  db: Db,
  box: KeyBox,
  tenantId: string,
  provider: string,
  apiKey: string,
  models: ModelOption[],
): Promise<ProviderKey> {
  const row = {
    id: crypto.randomUUID(),
    sealed: box.seal(apiKey, contextOf(tenantId, provider)),
    last4: apiKey.slice(-4),
    models,
    savedAt: new Date(),
  };
  const [saved] = await db
    .insert(providerKeys)
    .values({ tenantId, provider, ...row })
    .onConflictDoUpdate({ target: [providerKeys.tenantId, providerKeys.provider], set: row })
    .returning(shown);
  return saved!;
}

export async function removeProviderKey(
  db: Db,
  tenantId: string,
  provider: string,
): Promise<boolean> {
  const gone = await db
    .delete(providerKeys)
    .where(and(eq(providerKeys.tenantId, tenantId), eq(providerKeys.provider, provider)))
    .returning({ id: providerKeys.id });
  return gone.length > 0;
}

export function listProviderKeys(db: Db, tenantId: string): Promise<ProviderKey[]> {
  return db
    .select(shown)
    .from(providerKeys)
    .where(eq(providerKeys.tenantId, tenantId))
    .orderBy(providerKeys.provider);
}

export async function openProviderKey(
  db: Db,
  box: KeyBox,
  tenantId: string,
  provider: string,
): Promise<{ id: string; apiKey: string } | null> {
  const [row] = await db
    .select({ id: providerKeys.id, sealed: providerKeys.sealed })
    .from(providerKeys)
    .where(and(eq(providerKeys.tenantId, tenantId), eq(providerKeys.provider, provider)));
  if (!row) return null;
  try {
    return { id: row.id, apiKey: box.open(row.sealed, contextOf(tenantId, provider)) };
  } catch (cause) {
    throw new Error(
      `the saved ${provider} key was sealed with another KEY_ENCRYPTION_SECRET; add it again in Settings`,
      { cause },
    );
  }
}

/** What a workspace can pick from: the deployment's models, or its own key's where it has one. */
export async function modelsFor(db: Db, tenantId: string): Promise<ModelCatalog> {
  const [shared, own] = await Promise.all([
    listModels(db),
    db
      .select({ provider: providerKeys.provider, models: providerKeys.models })
      .from(providerKeys)
      .where(eq(providerKeys.tenantId, tenantId)),
  ]);
  return { ...shared, ...Object.fromEntries(own.map((k) => [k.provider, k.models])) };
}
