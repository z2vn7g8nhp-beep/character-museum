import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ALL_COLLECTION_NAMES,
  type ArchiveDataset,
  type BaseEntity,
  type CollectionName,
  type UserVault,
  createEmptyDataset,
} from '../types/archive';
import {createSampleArchiveDataset} from '../data/sampleArchive';
import {clampString, clampStringArray} from '../utils/archiveEngine';
import {OperationType, db, handleFirestoreError} from './firebase';

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function normalizeDocData<T extends BaseEntity>(raw: Record<string, unknown>, fallbackId: string, uid: string): T {
  return {
    ...raw,
    id: typeof raw.id === 'string' ? raw.id : fallbackId,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : uid,
    createdAt: toIsoString(raw.createdAt),
    updatedAt: toIsoString(raw.updatedAt),
  } as T;
}

export async function ensureUserVault(uid: string, displayName: string): Promise<UserVault> {
  const vaultPath = `users/${uid}`;
  const vaultRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(vaultRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        ownerId: uid,
        displayName: String(data.displayName || displayName || 'Archivist'),
        recentlyViewedVersionIds: Array.isArray(data.recentlyViewedVersionIds)
          ? (data.recentlyViewedVersionIds as string[])
          : [],
        seededSample: Boolean(data.seededSample),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    }

    const payload = {
      ownerId: uid,
      displayName: clampString(displayName || 'Archivist', 120),
      recentlyViewedVersionIds: [],
      seededSample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(vaultRef, payload);
    const now = new Date().toISOString();
    return {
      ownerId: uid,
      displayName: payload.displayName,
      recentlyViewedVersionIds: [],
      seededSample: false,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, vaultPath);
  }
}

export async function updateVaultRecentViews(uid: string, versionIds: string[]): Promise<void> {
  const vaultPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      recentlyViewedVersionIds: clampStringArray(versionIds, 20, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, vaultPath);
  }
}

export async function loadFullArchiveFromFirestore(uid: string): Promise<ArchiveDataset> {
  const dataset = createEmptyDataset();

  await Promise.all(
    ALL_COLLECTION_NAMES.map(async (colName) => {
      const path = `users/${uid}/${colName}`;
      try {
        const q = query(collection(db, 'users', uid, colName), where('ownerId', '==', uid), limit(200));
        const snap = await getDocs(q);
        const rows = snap.docs.map((d) =>
          normalizeDocData<BaseEntity>(d.data() as Record<string, unknown>, d.id, uid),
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (dataset as any)[colName] = rows;
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }),
  );

  return dataset;
}

function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input && typeof input === 'object' && !(input instanceof Timestamp)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return input;
}

export async function upsertArchiveEntity<T extends BaseEntity>(
  uid: string,
  colName: CollectionName,
  entity: T,
  isExisting: boolean,
): Promise<void> {
  const docPath = `users/${uid}/${colName}/${entity.id}`;
  const ref = doc(db, 'users', uid, colName, entity.id);
  try {
    const cleanBase: Record<string, unknown> = stripUndefinedDeep({
      ...(entity as unknown as Record<string, unknown>),
      ownerId: uid,
    });
    if (isExisting) {
      delete cleanBase.id;
      delete cleanBase.ownerId;
      delete cleanBase.createdAt;
      cleanBase.updatedAt = serverTimestamp();
      await updateDoc(ref, cleanBase);
    } else {
      cleanBase.createdAt = serverTimestamp();
      cleanBase.updatedAt = serverTimestamp();
      await setDoc(ref, cleanBase);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}

export async function deleteArchiveEntity(uid: string, colName: CollectionName, docId: string): Promise<void> {
  const docPath = `users/${uid}/${colName}/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, colName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

async function commitDatasetBatched(uid: string, dataset: ArchiveDataset, markSeededFlag?: boolean): Promise<void> {
  const entries: Array<{colName: CollectionName; item: BaseEntity}> = [];
  for (const colName of ALL_COLLECTION_NAMES) {
    for (const item of dataset[colName]) {
      entries.push({colName, item});
    }
  }

  // Firestore batch limit is 500 operations
  const chunkSize = 350;
  for (let i = 0; i < entries.length; i += chunkSize) {
    const slice = entries.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const {colName, item} of slice) {
      const ref = doc(db, 'users', uid, colName, item.id);
      const cleanItem = stripUndefinedDeep({...(item as unknown as Record<string, unknown>), ownerId: uid});
      batch.set(ref, {
        ...cleanItem,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (markSeededFlag && i + chunkSize >= entries.length) {
      batch.update(doc(db, 'users', uid), {
        seededSample: true,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/batch`);
    }
  }
}

export async function seedSampleArchiveToFirestore(uid: string): Promise<ArchiveDataset> {
  const sample = createSampleArchiveDataset(uid);
  await commitDatasetBatched(uid, sample, true);
  return sample;
}

export async function importDatasetToFirestore(uid: string, dataset: ArchiveDataset): Promise<void> {
  await commitDatasetBatched(uid, dataset, false);
}

export async function clearSampleRecordsFromFirestore(uid: string, current: ArchiveDataset): Promise<void> {
  const sampleIdsByCol: Array<{colName: CollectionName; id: string}> = [];

  for (const c of current.characters) if (c.isSample) sampleIdsByCol.push({colName: 'characters', id: c.id});
  for (const v of current.characterVersions)
    if (v.isSample) sampleIdsByCol.push({colName: 'characterVersions', id: v.id});
  for (const f of current.franchises) if (f.isSample) sampleIdsByCol.push({colName: 'franchises', id: f.id});
  for (const u of current.universes) if (u.isSample) sampleIdsByCol.push({colName: 'universes', id: u.id});
  for (const ct of current.continuities) if (ct.isSample) sampleIdsByCol.push({colName: 'continuities', id: ct.id});
  for (const w of current.works) if (w.isSample) sampleIdsByCol.push({colName: 'works', id: w.id});

  const sampleVersionIds = new Set(current.characterVersions.filter((v) => v.isSample).map((v) => v.id));
  const sampleWorkIds = new Set(current.works.filter((w) => w.isSample).map((w) => w.id));
  for (const a of current.aliases) if (sampleVersionIds.has(a.versionId)) sampleIdsByCol.push({colName: 'aliases', id: a.id});
  for (const u of current.workUnits) if (sampleWorkIds.has(u.workId)) sampleIdsByCol.push({colName: 'workUnits', id: u.id});
  for (const ap of current.appearances) if (sampleVersionIds.has(ap.versionId)) sampleIdsByCol.push({colName: 'appearances', id: ap.id});
  for (const r of current.relationships) if (sampleVersionIds.has(r.sourceVersionId)) sampleIdsByCol.push({colName: 'relationships', id: r.id});
  for (const t of current.timelineEvents) if (sampleVersionIds.has(t.versionId)) sampleIdsByCol.push({colName: 'timelineEvents', id: t.id});
  for (const ab of current.abilities) if (sampleVersionIds.has(ab.versionId)) sampleIdsByCol.push({colName: 'abilities', id: ab.id});
  for (const eq of current.equipment) if (sampleVersionIds.has(eq.versionId)) sampleIdsByCol.push({colName: 'equipment', id: eq.id});
  for (const m of current.mediaAssets) if (sampleVersionIds.has(m.versionId)) sampleIdsByCol.push({colName: 'mediaAssets', id: m.id});
  for (const n of current.userNotes) if (sampleVersionIds.has(n.versionId)) sampleIdsByCol.push({colName: 'userNotes', id: n.id});

  const chunkSize = 350;
  for (let i = 0; i < sampleIdsByCol.length; i += chunkSize) {
    const slice = sampleIdsByCol.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const target of slice) {
      batch.delete(doc(db, 'users', uid, target.colName, target.id));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/clearSample`);
    }
  }
}
