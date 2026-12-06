import { Platform } from 'react-native';
import { asc } from 'drizzle-orm';
import { getDb } from '../db';
import { syncOutbox } from '../db/schema';
import { log } from '../lib/log';
import { isCloudConfigured, outletId, pullCollectionOnce, pushBatch } from './firebase';

export type SyncResult = { pushed: number; pulled: number; skipped: boolean };

export async function runSync(isOnline: boolean): Promise<SyncResult> {
  if (!isOnline || !isCloudConfigured()) return { pushed: 0, pulled: 0, skipped: true };
  if (Platform.OS === 'web') {
    // Web pakai memDb (tanpa outbox/SQLite) — sync penuh hanya di native.
    // Pull katalog butuh SQLite apply → skip diam-diam agar tidak spam error.
    return { pushed: 0, pulled: 0, skipped: true };
  }
  const db = getDb();
  const pending = await db.select().from(syncOutbox).orderBy(asc(syncOutbox.id));
  let pushed = 0;
  if (pending.length > 0) {
    const batch = pending.slice(0, 400).map((o: any) => ({
      collectionPath: `outlets/${outletId()}/${o.kind}s`,
      docId: o.refId,
      data: JSON.parse(o.payloadJson) as Record<string, unknown>,
    }));
    try {
      await pushBatch(batch);
      pushed = batch.length;
      for (const o of pending.slice(0, 400)) {
        await db.delete(syncOutbox).where(eqId(o.id));
      }
    } catch (e) {
      log.error('sync.push_failed', e);
    }
  }

  let pulled = 0;
  try {
    const [products, cashiers] = await Promise.all([
      pullCollectionOnce(`outlets/${outletId()}/products`, 500),
      pullCollectionOnce(`outlets/${outletId()}/cashiers`, 50),
    ]);
    pulled = products.length + cashiers.length;
    const { applyPulledCatalog } = await import('./apply');
    await applyPulledCatalog(products, cashiers);
  } catch (e) {
    log.error('sync.pull_failed', e);
  }
  return { pushed, pulled, skipped: false };
}

import { eq } from 'drizzle-orm';
const eqId = (id: number) => eq(syncOutbox.id, id);
