import { eq } from 'drizzle-orm';
import { modelCatalog } from './schema.ts';
import type { Db, ModelCatalog, ModelOption } from './types.ts';

export async function publishModels(
  db: Db,
  provider: string,
  models: ModelOption[],
): Promise<void> {
  const row = { models, updatedAt: new Date() };
  await db
    .insert(modelCatalog)
    .values({ provider, ...row })
    .onConflictDoUpdate({ target: modelCatalog.provider, set: row });
}

export async function withdrawModels(db: Db, provider: string): Promise<void> {
  await db.delete(modelCatalog).where(eq(modelCatalog.provider, provider));
}

export async function listModels(db: Db): Promise<ModelCatalog> {
  const rows = await db.select().from(modelCatalog);
  return Object.fromEntries(rows.map((r) => [r.provider, r.models]));
}
