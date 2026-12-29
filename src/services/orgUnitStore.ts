import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { OrgUnitNode } from '../types/orgUnit';
import { buildSeedOrgUnits, DEFAULT_WORKSPACE_ID } from '../utils/orgUnitMetadata';

const LOCAL_STORAGE_KEY = 'aura_admin_ou_metadata_v1';

export function loadLocalOrgUnits(workspaceId = DEFAULT_WORKSPACE_ID): OrgUnitNode[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      return buildSeedOrgUnits(workspaceId);
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as OrgUnitNode[];
    }
  } catch {
    // Fallback to seed on malformed cache
  }
  return buildSeedOrgUnits(workspaceId);
}

export function saveLocalOrgUnits(units: OrgUnitNode[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(units));
  } catch {
    // Ignore storage quota errors
  }
}

export function isCurrentUserAdmin(): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  return user.email?.toLowerCase() === 'wongzii84@gmail.com';
}

export async function checkIsCloudAdmin(uid: string): Promise<boolean> {
  if (isCurrentUserAdmin()) return true;
  try {
    const adminDoc = await getDoc(doc(db, 'admins', uid));
    return adminDoc.exists();
  } catch {
    return false;
  }
}

export async function loadCloudOrgUnits(
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<OrgUnitNode[]> {
  const colPath = `workspaces/${workspaceId}/orgUnits`;
  try {
    const snap = await getDocs(collection(db, 'workspaces', workspaceId, 'orgUnits'));
    const items: OrgUnitNode[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      items.push({
        id: String(data.id ?? docSnap.id),
        workspaceId: String(data.workspaceId ?? workspaceId),
        name: String(data.name ?? ''),
        shortName: data.shortName ? String(data.shortName) : undefined,
        code: data.code ? String(data.code) : undefined,
        level: Number(data.level) as OrgUnitNode['level'],
        parentId: String(data.parentId ?? ''),
        openingDate: data.openingDate ? String(data.openingDate) : undefined,
        lat: typeof data.lat === 'number' ? data.lat : undefined,
        lng: typeof data.lng === 'number' ? data.lng : undefined,
        population: typeof data.population === 'number' ? data.population : undefined,
        unitType: data.unitType as OrgUnitNode['unitType'],
        active: Boolean(data.active),
        source: data.source as OrgUnitNode['source'],
        importedBy: data.importedBy ? String(data.importedBy) : undefined,
        createdAt:
          data.createdAt && typeof data.createdAt.toDate === 'function'
            ? data.createdAt.toDate().toISOString()
            : undefined,
        updatedAt:
          data.updatedAt && typeof data.updatedAt.toDate === 'function'
            ? data.updatedAt.toDate().toISOString()
            : undefined,
      });
    });
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

function sanitizeForFirestore(
  unit: OrgUnitNode,
  workspaceId: string,
  importedBy: string,
  isNew: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: unit.id.slice(0, 64),
    workspaceId: workspaceId.slice(0, 64),
    name: unit.name.trim().slice(0, 140),
    level: unit.level,
    parentId: unit.level === 1 ? '' : (unit.parentId || '').slice(0, 64),
    active: Boolean(unit.active),
    updatedAt: serverTimestamp(),
  };
  if (isNew) {
    payload.createdAt = serverTimestamp();
  }
  if (unit.shortName?.trim()) payload.shortName = unit.shortName.trim().slice(0, 80);
  if (unit.code?.trim()) payload.code = unit.code.trim().slice(0, 40);
  if (unit.openingDate?.trim()) payload.openingDate = unit.openingDate.trim().slice(0, 10);
  if (typeof unit.lat === 'number' && Number.isFinite(unit.lat)) payload.lat = unit.lat;
  if (typeof unit.lng === 'number' && Number.isFinite(unit.lng)) payload.lng = unit.lng;
  if (typeof unit.population === 'number' && Number.isFinite(unit.population)) {
    payload.population = Math.max(0, Math.round(unit.population));
  }
  if (unit.unitType) payload.unitType = unit.unitType;
  if (unit.source) payload.source = unit.source;
  if (importedBy) payload.importedBy = importedBy.slice(0, 120);
  return payload;
}

/** Publish all current OU metadata nodes to Firestore (Admin only). */
export async function syncOrgUnitsToCloud(
  units: OrgUnitNode[],
  workspaceId = DEFAULT_WORKSPACE_ID,
  replaceRemoved = false
): Promise<{ saved: number; removed: number }> {
  const colPath = `workspaces/${workspaceId}/orgUnits`;
  const userEmail = auth.currentUser?.email || 'admin';
  try {
    const existingSnap = await getDocs(collection(db, 'workspaces', workspaceId, 'orgUnits'));
    const existingIds = new Set<string>();
    existingSnap.forEach((d) => existingIds.add(d.id));

    const incomingIds = new Set(units.map((u) => u.id));
    const CHUNK_SIZE = 400;
    let saved = 0;

    for (let i = 0; i < units.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const chunk = units.slice(i, i + CHUNK_SIZE);
      for (const unit of chunk) {
        const ref = doc(db, 'workspaces', workspaceId, 'orgUnits', unit.id);
        const isNew = !existingIds.has(unit.id);
        batch.set(ref, sanitizeForFirestore(unit, workspaceId, userEmail, isNew), {
          merge: true,
        });
        saved += 1;
      }
      await batch.commit();
    }

    let removed = 0;
    if (replaceRemoved) {
      const toDelete = Array.from(existingIds).filter((id) => !incomingIds.has(id));
      for (let i = 0; i < toDelete.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        for (const id of toDelete.slice(i, i + CHUNK_SIZE)) {
          batch.delete(doc(db, 'workspaces', workspaceId, 'orgUnits', id));
          removed += 1;
        }
        await batch.commit();
      }
    }

    return { saved, removed };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, colPath);
  }
}

export async function deleteCloudOrgUnit(
  ouId: string,
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<void> {
  const path = `workspaces/${workspaceId}/orgUnits/${ouId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'orgUnits', ouId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
