import { User } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import {
  INITIAL_CASES,
  INITIAL_MATERNAL_PROFILES,
  INITIAL_PATIENT_RECORDS,
  INITIAL_STOCK,
  INITIAL_STOCK_RECEIPTS,
  INITIAL_WATER_POINTS,
} from '../data/kasamaData';
import {
  CaseItem,
  MaternalProfile,
  PatientRecord,
  RegisterScanRecord,
  StockItem,
  StockReceipt,
  TeleConsultRequest,
  WaterPoint,
  WelfareAlert,
} from '../types/aura';
import {
  buildFirestoreErrorInfo,
  db,
  ensureFirestoreOnline,
  handleFirestoreError,
  OperationType,
} from '../firebase';

export const DEFAULT_WORKSPACE_ID = 'kasakula-rhc';
export const BOOTSTRAP_ADMIN_EMAIL = 'wongzii84@gmail.com';

export interface WorkspaceStaffMember {
  uid: string;
  email: string;
  role: 'chw' | 'facility' | 'admin';
  outreachPost?: string;
}

export interface CloudSyncBootstrapResult {
  workspaceId: string;
  authorized: boolean;
  isAdminOrFacility: boolean;
  seeded: boolean;
  role: 'chw' | 'facility' | 'admin' | 'unauthorized';
  message?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

function clampString(value: string | undefined, maxLen: number): string {
  const clean = (value || '').trim();
  return clean.length > maxLen ? clean.slice(0, maxLen) : clean;
}

function sanitizeTeleConsult(tc?: TeleConsultRequest): Record<string, unknown> | undefined {
  if (!tc) return undefined;
  const safeChwAudio =
    tc.chwAudioQuery &&
    tc.chwAudioQuery.dataUrl &&
    tc.chwAudioQuery.dataUrl.length <= 680000
      ? stripUndefinedDeep({
          dataUrl: tc.chwAudioQuery.dataUrl,
          mimeType: clampString(tc.chwAudioQuery.mimeType, 80),
          languageLabel: clampString(tc.chwAudioQuery.languageLabel, 60),
          durationSec: Math.min(180, Math.max(0, Number(tc.chwAudioQuery.durationSec) || 0)),
          recordedAt: clampString(tc.chwAudioQuery.recordedAt, 60),
          recordedBy: tc.chwAudioQuery.recordedBy
            ? clampString(tc.chwAudioQuery.recordedBy, 100)
            : undefined,
        })
      : undefined;

  return stripUndefinedDeep({
    status: tc.status,
    doubtArea: clampString(tc.doubtArea, 120),
    chwQuestion: clampString(tc.chwQuestion, 600),
    auraMetricsSummary: clampString(tc.auraMetricsSummary, 400),
    requestedAt: clampString(tc.requestedAt, 60),
    deliveryMode: tc.deliveryMode === 'offline-queued' ? 'offline-queued' : 'cloud-live',
    clinicianDecision: tc.clinicianDecision,
    revisedClassification: tc.revisedClassification
      ? clampString(tc.revisedClassification, 240)
      : undefined,
    clinicianReply: tc.clinicianReply ? clampString(tc.clinicianReply, 800) : undefined,
    reviewedBy: tc.reviewedBy ? clampString(tc.reviewedBy, 120) : undefined,
    reviewedAt: tc.reviewedAt ? clampString(tc.reviewedAt, 60) : undefined,
    chwAudioQuery: safeChwAudio,
  });
}

function formatCasePayload(
  workspaceId: string,
  ownerUid: string,
  item: CaseItem,
  isNew: boolean
): Record<string, unknown> {
  const safeAudio =
    item.followUpAudioOrder &&
    item.followUpAudioOrder.dataUrl &&
    item.followUpAudioOrder.dataUrl.length <= 680000
      ? stripUndefinedDeep({
          dataUrl: item.followUpAudioOrder.dataUrl,
          mimeType: clampString(item.followUpAudioOrder.mimeType, 80),
          languageLabel: clampString(item.followUpAudioOrder.languageLabel, 60),
          durationSec: Math.min(180, Math.max(0, Number(item.followUpAudioOrder.durationSec) || 0)),
          recordedAt: clampString(item.followUpAudioOrder.recordedAt, 60),
          recordedBy: item.followUpAudioOrder.recordedBy
            ? clampString(item.followUpAudioOrder.recordedBy, 100)
            : undefined,
        })
      : undefined;

  const safeValidation = item.followUpValidation
    ? stripUndefinedDeep({
        isAppropriate: Boolean(item.followUpValidation.isAppropriate),
        isClearForChw: Boolean(item.followUpValidation.isClearForChw),
        severity: item.followUpValidation.severity === 'warning' ? 'warning' : 'ok',
        flagReason: clampString(item.followUpValidation.flagReason, 1200),
        suggestedRewrite: item.followUpValidation.suggestedRewrite
          ? clampString(item.followUpValidation.suggestedRewrite, 1200)
          : undefined,
        overriddenByStaff: item.followUpValidation.overriddenByStaff,
        checkedAt: item.followUpValidation.checkedAt
          ? clampString(item.followUpValidation.checkedAt, 60)
          : undefined,
        sourceEngine: item.followUpValidation.sourceEngine,
      })
    : undefined;

  const base = stripUndefinedDeep({
    id: item.id,
    workspaceId,
    ownerUid,
    patientId: clampString(item.patientId, 64),
    date: clampString(item.date, 20),
    childName: clampString(item.childName, 120),
    gender: item.gender,
    age: clampString(item.age, 40),
    guardian: clampString(item.guardian, 120),
    village: clampString(item.village, 100),
    chwName: clampString(item.chwName, 100),
    outreachPost: clampString(item.outreachPost, 120),
    timestamp: clampString(item.timestamp, 40),
    conditions: (item.conditions || []).slice(0, 10),
    classification: clampString(item.classification, 240),
    dangerSigns: (item.dangerSigns || []).slice(0, 10),
    isUrgentReferral: Boolean(item.isUrgentReferral),
    status: item.status,
    commoditiesUsed: (item.commoditiesUsed || []).slice(0, 10),
    facilityNotes: clampString(item.facilityNotes, 1000),
    followUpInstructions: (item.followUpInstructions || []).slice(0, 12),
    abuseFlagged: item.abuseFlagged,
    caregiverConsent: item.caregiverConsent,
    consentTimestamp: item.consentTimestamp
      ? clampString(item.consentTimestamp, 60)
      : undefined,
    malariaTravelStatus: item.malariaTravelStatus,
    malariaTravelDestination: item.malariaTravelDestination
      ? clampString(item.malariaTravelDestination, 120)
      : undefined,
    dhis2SyncStatus: item.dhis2SyncStatus,
    dhis2VerifiedBy: item.dhis2VerifiedBy
      ? clampString(item.dhis2VerifiedBy, 120)
      : undefined,
    dhis2VerifiedAt: item.dhis2VerifiedAt
      ? clampString(item.dhis2VerifiedAt, 60)
      : undefined,
    followUpValidation: safeValidation,
    followUpAudioOrder: safeAudio,
    birthCertificateStatus: item.birthCertificateStatus,
    birthCertificateNumber: item.birthCertificateNumber
      ? clampString(item.birthCertificateNumber, 60)
      : undefined,
    schoolGoingStatus: item.schoolGoingStatus,
    schoolAbsenceReason: item.schoolAbsenceReason
      ? clampString(item.schoolAbsenceReason, 120)
      : undefined,
    teleConsult: sanitizeTeleConsult(item.teleConsult),
    delayedArrivalReason: item.delayedArrivalReason
      ? clampString(item.delayedArrivalReason, 120)
      : undefined,
    delayedArrivalOtherNote: item.delayedArrivalOtherNote
      ? clampString(item.delayedArrivalOtherNote, 240)
      : undefined,
    arrivalDaysElapsed:
      typeof item.arrivalDaysElapsed === 'number' && Number.isFinite(item.arrivalDaysElapsed)
        ? Math.max(0, Math.min(365, Math.floor(item.arrivalDaysElapsed)))
        : undefined,
  });

  if (isNew) {
    return {
      ...base,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
  }
  return {
    ...base,
    updatedAt: serverTimestamp(),
  };
}

function formatMaternalCreatePayload(
  workspaceId: string,
  ownerUid: string,
  m: MaternalProfile
): Record<string, unknown> {
  const base = stripUndefinedDeep({
    id: clampString(m.id, 64),
    workspaceId,
    ownerUid,
    fullName: clampString(m.fullName, 120),
    ageYears: Math.max(10, Math.min(60, Math.floor(Number(m.ageYears) || 25))),
    village: clampString(m.village, 100),
    outreachPost: clampString(m.outreachPost, 120),
    chwName: clampString(m.chwName, 100),
    registeredDate: clampString(m.registeredDate, 20),
    status: m.status,
    changeInCare: m.changeInCare,
    tasksEnabled: Boolean(m.tasksEnabled),
    careEndedDate: m.careEndedDate ? clampString(m.careEndedDate, 20) : undefined,
    weeksPregnantAtEnd:
      typeof m.weeksPregnantAtEnd === 'number' ? Math.max(0, Math.min(46, Math.floor(m.weeksPregnantAtEnd))) : undefined,
    gestationalAgeMethod: m.gestationalAgeMethod,
    unknownGaReason: m.unknownGaReason,
    lmpDate: m.lmpDate ? clampString(m.lmpDate, 20) : undefined,
    eddDate: m.eddDate ? clampString(m.eddDate, 20) : undefined,
    completedAncClinicVisits: Math.max(0, Math.min(20, Math.floor(Number(m.completedAncClinicVisits) || 0))),
    nextAncClinicVisit: m.nextAncClinicVisit ? clampString(m.nextAncClinicVisit, 20) : undefined,
    lastVisitedDate: clampString(m.lastVisitedDate, 20),
    riskFactors: m.riskFactors,
    currentDangerSigns: (m.currentDangerSigns || []).slice(0, 15),
    dangerSignPendingFollowUpSince: m.dangerSignPendingFollowUpSince
      ? clampString(m.dangerSignPendingFollowUpSince, 20)
      : undefined,
    pncMotherDangerSignSince: m.pncMotherDangerSignSince
      ? clampString(m.pncMotherDangerSignSince, 20)
      : undefined,
    pncMotherDangerSigns: m.pncMotherDangerSigns ? m.pncMotherDangerSigns.slice(0, 10) : undefined,
    pncBabyDangerSignsPending: m.pncBabyDangerSignsPending
      ? m.pncBabyDangerSignsPending.slice(0, 6)
      : undefined,
    safePregnancyPractices: m.safePregnancyPractices,
    mmsCumulativeTablets: Math.max(0, Math.min(5000, Math.floor(Number(m.mmsCumulativeTablets) || 0))),
    mmsLastDispensedDate: m.mmsLastDispensedDate
      ? clampString(m.mmsLastDispensedDate, 20)
      : undefined,
    visits: (m.visits || []).slice(-40),
    deliveryOutcome: m.deliveryOutcome,
    pastPregnancies: m.pastPregnancies ? m.pastPregnancies.slice(0, 12) : undefined,
  });

  return {
    ...base,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function formatMaternalUpdatePayload(m: MaternalProfile): Record<string, unknown> {
  const core = stripUndefinedDeep({
    status: m.status,
    changeInCare: m.changeInCare,
    tasksEnabled: Boolean(m.tasksEnabled),
    gestationalAgeMethod: m.gestationalAgeMethod,
    completedAncClinicVisits: Math.max(0, Math.min(20, Math.floor(Number(m.completedAncClinicVisits) || 0))),
    lastVisitedDate: clampString(m.lastVisitedDate, 20),
    riskFactors: m.riskFactors,
    currentDangerSigns: (m.currentDangerSigns || []).slice(0, 15),
    safePregnancyPractices: m.safePregnancyPractices,
    mmsCumulativeTablets: Math.max(0, Math.min(5000, Math.floor(Number(m.mmsCumulativeTablets) || 0))),
    visits: (m.visits || []).slice(-40),
  });

  return {
    ...core,
    careEndedDate: m.careEndedDate ? clampString(m.careEndedDate, 20) : deleteField(),
    weeksPregnantAtEnd:
      typeof m.weeksPregnantAtEnd === 'number'
        ? Math.max(0, Math.min(46, Math.floor(m.weeksPregnantAtEnd)))
        : deleteField(),
    unknownGaReason: m.unknownGaReason ? m.unknownGaReason : deleteField(),
    lmpDate: m.lmpDate ? clampString(m.lmpDate, 20) : deleteField(),
    eddDate: m.eddDate ? clampString(m.eddDate, 20) : deleteField(),
    nextAncClinicVisit: m.nextAncClinicVisit ? clampString(m.nextAncClinicVisit, 20) : deleteField(),
    dangerSignPendingFollowUpSince: m.dangerSignPendingFollowUpSince
      ? clampString(m.dangerSignPendingFollowUpSince, 20)
      : deleteField(),
    pncMotherDangerSignSince: m.pncMotherDangerSignSince
      ? clampString(m.pncMotherDangerSignSince, 20)
      : deleteField(),
    pncMotherDangerSigns: m.pncMotherDangerSigns
      ? stripUndefinedDeep(m.pncMotherDangerSigns.slice(0, 10))
      : deleteField(),
    pncBabyDangerSignsPending: m.pncBabyDangerSignsPending
      ? stripUndefinedDeep(m.pncBabyDangerSignsPending.slice(0, 6))
      : deleteField(),
    mmsLastDispensedDate: m.mmsLastDispensedDate
      ? clampString(m.mmsLastDispensedDate, 20)
      : deleteField(),
    deliveryOutcome: m.deliveryOutcome ? stripUndefinedDeep(m.deliveryOutcome) : deleteField(),
    pastPregnancies: m.pastPregnancies
      ? stripUndefinedDeep(m.pastPregnancies.slice(0, 12))
      : deleteField(),
    updatedAt: serverTimestamp(),
  };
}

export async function ensureUserAndWorkspace(
  user: User,
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<CloudSyncBootstrapResult> {
  if (!user.emailVerified) {
    return {
      workspaceId,
      authorized: false,
      isAdminOrFacility: false,
      seeded: false,
      role: 'unauthorized',
      message: 'Please sign in with a verified Google email account to enable Cloud Sync.',
    };
  }

  await ensureFirestoreOnline();

  const isTransientOffline = (err: unknown): boolean => {
    const text = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    return (
      text.includes('the client is offline') ||
      text.includes('client is offline') ||
      text.includes('unavailable') ||
      text.includes('backend didn\'t respond')
    );
  };

  const getDocWithOnlineRetry = async (
    ref: ReturnType<typeof doc>,
    pathLabel: string
  ) => {
    try {
      return await getDoc(ref);
    } catch (err) {
      if (isTransientOffline(err)) {
        await ensureFirestoreOnline();
        await new Promise((resolve) => setTimeout(resolve, 250));
        try {
          return await getDoc(ref);
        } catch (retryErr) {
          handleFirestoreError(retryErr, OperationType.GET, pathLabel);
        }
      }
      handleFirestoreError(err, OperationType.GET, pathLabel);
    }
  };

  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDocWithOnlineRetry(userRef, `users/${user.uid}`);
  try {
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email || '',
        displayName: clampString(user.displayName || '', 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email: user.email || '',
        displayName: clampString(user.displayName || '', 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  const isBootstrapAdmin =
    (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const wsRef = doc(db, 'workspaces', workspaceId);

  try {
    let wsSnap;
    try {
      wsSnap = await getDoc(wsRef);
    } catch (wsReadErr) {
      if (isTransientOffline(wsReadErr)) {
        await ensureFirestoreOnline();
        await new Promise((resolve) => setTimeout(resolve, 250));
        wsSnap = await getDoc(wsRef);
      } else {
        throw wsReadErr;
      }
    }

    if (!wsSnap.exists()) {
      await setDoc(wsRef, {
        id: workspaceId,
        name: 'Kasakula RHC Catchment',
        facility: 'Kasakula RHC',
        ownerUid: user.uid,
        seeded: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const staffRef = doc(db, 'workspaces', workspaceId, 'staff', user.uid);
      await setDoc(staffRef, {
        uid: user.uid,
        email: user.email || '',
        role: 'admin',
        outreachPost: 'Kasakula RHC',
        createdAt: serverTimestamp(),
      });

      return {
        workspaceId,
        authorized: true,
        isAdminOrFacility: true,
        seeded: false,
        role: 'admin',
      };
    }

    const wsData = wsSnap.data() as { ownerUid?: string; seeded?: boolean };
    const isOwner = wsData.ownerUid === user.uid;

    let adminExists = isBootstrapAdmin;
    if (!adminExists) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        adminExists = adminSnap.exists();
      } catch {
        adminExists = false;
      }
    }

    const staffRef = doc(db, 'workspaces', workspaceId, 'staff', user.uid);
    let staffSnap;
    try {
      staffSnap = await getDoc(staffRef);
    } catch {
      staffSnap = null;
    }

    if ((adminExists || isOwner) && (!staffSnap || !staffSnap.exists())) {
      await setDoc(staffRef, {
        uid: user.uid,
        email: user.email || '',
        role: 'admin',
        outreachPost: 'Kasakula RHC',
        createdAt: serverTimestamp(),
      });
      return {
        workspaceId,
        authorized: true,
        isAdminOrFacility: true,
        seeded: Boolean(wsData.seeded),
        role: 'admin',
      };
    }

    if (adminExists || isOwner) {
      return {
        workspaceId,
        authorized: true,
        isAdminOrFacility: true,
        seeded: Boolean(wsData.seeded),
        role: 'admin',
      };
    }

    if (staffSnap && staffSnap.exists()) {
      const role = (staffSnap.data()?.role as 'chw' | 'facility' | 'admin') || 'chw';
      return {
        workspaceId,
        authorized: true,
        isAdminOrFacility: role === 'facility' || role === 'admin',
        seeded: Boolean(wsData.seeded),
        role,
      };
    }

    return {
      workspaceId,
      authorized: false,
      isAdminOrFacility: false,
      seeded: Boolean(wsData.seeded),
      role: 'unauthorized',
      message: `Account ${user.email} is not yet enrolled in ${workspaceId}/staff. Ask your facility admin to add UID ${user.uid}.`,
    };
  } catch (err) {
    // Non-member attempting getDoc on existing workspace receives permission-denied
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      return {
        workspaceId,
        authorized: false,
        isAdminOrFacility: false,
        seeded: false,
        role: 'unauthorized',
        message: `Account ${user.email} (${user.uid}) does not have staff membership in ${workspaceId} yet.`,
      };
    }
    handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`);
  }
}

async function commitCreateBatchIfMissing(
  pathLabel: string,
  entries: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }>
): Promise<void> {
  if (entries.length === 0) return;
  try {
    const snaps = await Promise.all(entries.map((entry) => getDoc(entry.ref)));
    const pending = entries.filter((_, idx) => !snaps[idx].exists());
    if (pending.length === 0) return;

    const CHUNK_SIZE = 8;
    for (let i = 0; i < pending.length; i += CHUNK_SIZE) {
      const chunk = pending.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.set(item.ref, item.data);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, pathLabel);
  }
}

export async function seedCatchmentWorkspaceOnce(
  user: User,
  workspaceId = DEFAULT_WORKSPACE_ID,
  force = false
): Promise<boolean> {
  const wsRef = doc(db, 'workspaces', workspaceId);
  try {
    const wsSnap = await getDoc(wsRef);
    if (!force && wsSnap.exists() && wsSnap.data()?.seeded === true) {
      return false;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`);
  }

  await commitCreateBatchIfMissing(
    `workspaces/${workspaceId}/cases`,
    INITIAL_CASES.map((c) => ({
      ref: doc(db, 'workspaces', workspaceId, 'cases', c.id),
      data: formatCasePayload(workspaceId, user.uid, c, true),
    }))
  );

  await commitCreateBatchIfMissing(
    `workspaces/${workspaceId}/patients`,
    INITIAL_PATIENT_RECORDS.map((p) => ({
      ref: doc(db, 'workspaces', workspaceId, 'patients', p.patientId),
      data: stripUndefinedDeep({
        patientId: p.patientId,
        workspaceId,
        ownerUid: user.uid,
        childName: clampString(p.childName, 120),
        gender: p.gender,
        age: clampString(p.age, 40),
        guardian: clampString(p.guardian, 120),
        village: clampString(p.village, 100),
        outreachPost: p.outreachPost ? clampString(p.outreachPost, 120) : undefined,
        birthCertificateStatus: p.birthCertificateStatus,
        birthCertificateNumber: p.birthCertificateNumber
          ? clampString(p.birthCertificateNumber, 60)
          : undefined,
        schoolGoingStatus: p.schoolGoingStatus,
        schoolAbsenceReason: p.schoolAbsenceReason
          ? clampString(p.schoolAbsenceReason, 120)
          : undefined,
        visits: (p.visits || []).slice(-40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    }))
  );

  await commitCreateBatchIfMissing(
    `workspaces/${workspaceId}/stock`,
    INITIAL_STOCK.map((s) => ({
      ref: doc(db, 'workspaces', workspaceId, 'stock', s.sku),
      data: {
        sku: s.sku,
        workspaceId,
        ownerUid: user.uid,
        name: clampString(s.name, 120),
        unit: clampString(s.unit, 32),
        count: Math.max(0, Math.floor(s.count)),
        max: Math.max(1, Math.floor(s.max)),
        category: clampString(s.category, 64),
        updatedAt: serverTimestamp(),
      },
    }))
  );

  await commitCreateBatchIfMissing(
    `workspaces/${workspaceId}/stockReceipts`,
    INITIAL_STOCK_RECEIPTS.map((r) => ({
      ref: doc(db, 'workspaces', workspaceId, 'stockReceipts', r.id),
      data: stripUndefinedDeep({
        id: r.id,
        workspaceId,
        ownerUid: user.uid,
        date: r.date,
        monthKey: r.monthKey,
        sku: r.sku,
        itemName: r.itemName,
        qty: Math.max(1, Math.floor(r.qty)),
        source: clampString(r.source, 160),
        receivedByChw: clampString(r.receivedByChw, 100),
        outreachPost: clampString(r.outreachPost, 120),
        note: r.note ? clampString(r.note, 200) : undefined,
        createdAt: serverTimestamp(),
      }),
    }))
  );

  await commitCreateBatchIfMissing(
    `workspaces/${workspaceId}/waterPoints`,
    INITIAL_WATER_POINTS.map((wp) => ({
      ref: doc(db, 'workspaces', workspaceId, 'waterPoints', wp.id),
      data: {
        id: wp.id,
        workspaceId,
        ownerUid: user.uid,
        mWaterId: clampString(wp.mWaterId, 64),
        name: clampString(wp.name, 140),
        sourceType: clampString(wp.sourceType, 60),
        lat: wp.lat,
        lng: wp.lng,
        status: wp.status,
        nearestVillage: clampString(wp.nearestVillage, 100),
        sharedByPosts: (wp.sharedByPosts || []).slice(0, 10),
        lastInspected: clampString(wp.lastInspected, 20),
        ecoliRisk: clampString(wp.ecoliRisk, 60),
        notes: clampString(wp.notes, 300),
        sourceSystem: wp.sourceSystem,
        updatedAt: serverTimestamp(),
      },
    }))
  );

  await commitCreateBatchIfMissing(
    `workspaces/${workspaceId}/maternalRecords`,
    INITIAL_MATERNAL_PROFILES.map((m) => ({
      ref: doc(db, 'workspaces', workspaceId, 'maternalRecords', m.id),
      data: formatMaternalCreatePayload(workspaceId, user.uid, m),
    }))
  );

  try {
    await updateDoc(wsRef, {
      seeded: true,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${workspaceId}`);
  }
}

export async function createCloudCase(
  workspaceId: string,
  ownerUid: string,
  item: CaseItem
): Promise<void> {
  const path = `workspaces/${workspaceId}/cases/${item.id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'cases', item.id),
      formatCasePayload(workspaceId, ownerUid, item, true)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudCaseClinical(
  workspaceId: string,
  caseId: string,
  patch: Pick<
    CaseItem,
    'status' | 'facilityNotes' | 'followUpInstructions' | 'followUpValidation' | 'followUpAudioOrder'
  > &
    Partial<
      Pick<
        CaseItem,
        | 'classification'
        | 'isUrgentReferral'
        | 'teleConsult'
        | 'delayedArrivalReason'
        | 'delayedArrivalOtherNote'
        | 'arrivalDaysElapsed'
      >
    >
): Promise<void> {
  const path = `workspaces/${workspaceId}/cases/${caseId}`;
  try {
    const payload: Record<string, unknown> = {
      status: patch.status,
      facilityNotes: clampString(patch.facilityNotes, 1000),
      followUpInstructions: (patch.followUpInstructions || []).slice(0, 12),
      updatedAt: serverTimestamp(),
    };
    if (typeof patch.classification === 'string' && patch.classification.trim()) {
      payload.classification = clampString(patch.classification, 240);
    }
    if (typeof patch.isUrgentReferral === 'boolean') {
      payload.isUrgentReferral = patch.isUrgentReferral;
    }
    if (patch.teleConsult) {
      payload.teleConsult = sanitizeTeleConsult(patch.teleConsult);
    }
    if (typeof patch.delayedArrivalReason === 'string' && patch.delayedArrivalReason.trim()) {
      payload.delayedArrivalReason = clampString(patch.delayedArrivalReason, 120);
    }
    if (typeof patch.delayedArrivalOtherNote === 'string' && patch.delayedArrivalOtherNote.trim()) {
      payload.delayedArrivalOtherNote = clampString(patch.delayedArrivalOtherNote, 240);
    }
    if (
      typeof patch.arrivalDaysElapsed === 'number' &&
      Number.isFinite(patch.arrivalDaysElapsed)
    ) {
      payload.arrivalDaysElapsed = Math.max(
        0,
        Math.min(365, Math.floor(patch.arrivalDaysElapsed))
      );
    }
    if (patch.followUpValidation) {
      payload.followUpValidation = stripUndefinedDeep({
        isAppropriate: Boolean(patch.followUpValidation.isAppropriate),
        isClearForChw: Boolean(patch.followUpValidation.isClearForChw),
        severity: patch.followUpValidation.severity === 'warning' ? 'warning' : 'ok',
        flagReason: clampString(patch.followUpValidation.flagReason, 1200),
        suggestedRewrite: patch.followUpValidation.suggestedRewrite
          ? clampString(patch.followUpValidation.suggestedRewrite, 1200)
          : undefined,
        overriddenByStaff: patch.followUpValidation.overriddenByStaff,
        checkedAt: patch.followUpValidation.checkedAt
          ? clampString(patch.followUpValidation.checkedAt, 60)
          : undefined,
        sourceEngine: patch.followUpValidation.sourceEngine,
      });
    }
    if (
      patch.followUpAudioOrder &&
      patch.followUpAudioOrder.dataUrl &&
      patch.followUpAudioOrder.dataUrl.length <= 680000
    ) {
      payload.followUpAudioOrder = stripUndefinedDeep({
        dataUrl: patch.followUpAudioOrder.dataUrl,
        mimeType: clampString(patch.followUpAudioOrder.mimeType, 80),
        languageLabel: clampString(patch.followUpAudioOrder.languageLabel, 60),
        durationSec: Math.min(180, Math.max(0, Number(patch.followUpAudioOrder.durationSec) || 0)),
        recordedAt: clampString(patch.followUpAudioOrder.recordedAt, 60),
        recordedBy: patch.followUpAudioOrder.recordedBy
          ? clampString(patch.followUpAudioOrder.recordedBy, 100)
          : undefined,
      });
    }
    await updateDoc(doc(db, 'workspaces', workspaceId, 'cases', caseId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCloudCaseDhis2(
  workspaceId: string,
  caseId: string,
  patch: {
    dhis2SyncStatus: NonNullable<CaseItem['dhis2SyncStatus']>;
    dhis2VerifiedBy: string;
    dhis2VerifiedAt: string;
  }
): Promise<void> {
  const path = `workspaces/${workspaceId}/cases/${caseId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'cases', caseId), {
      dhis2SyncStatus: patch.dhis2SyncStatus,
      dhis2VerifiedBy: clampString(patch.dhis2VerifiedBy, 120),
      dhis2VerifiedAt: clampString(patch.dhis2VerifiedAt, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertCloudPatient(
  workspaceId: string,
  ownerUid: string,
  patient: PatientRecord
): Promise<void> {
  const path = `workspaces/${workspaceId}/patients/${patient.patientId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'patients', patient.patientId);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(
        ref,
        stripUndefinedDeep({
          patientId: patient.patientId,
          workspaceId,
          ownerUid,
          childName: clampString(patient.childName, 120),
          gender: patient.gender,
          age: clampString(patient.age, 40),
          guardian: clampString(patient.guardian, 120),
          village: clampString(patient.village, 100),
          outreachPost: patient.outreachPost ? clampString(patient.outreachPost, 120) : undefined,
          birthCertificateStatus: patient.birthCertificateStatus,
          birthCertificateNumber: patient.birthCertificateNumber
            ? clampString(patient.birthCertificateNumber, 60)
            : undefined,
          schoolGoingStatus: patient.schoolGoingStatus,
          schoolAbsenceReason: patient.schoolAbsenceReason
            ? clampString(patient.schoolAbsenceReason, 120)
            : undefined,
          visits: (patient.visits || []).slice(-40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await updateDoc(
        ref,
        stripUndefinedDeep({
          age: clampString(patient.age, 40),
          village: clampString(patient.village, 100),
          outreachPost: patient.outreachPost ? clampString(patient.outreachPost, 120) : undefined,
          birthCertificateStatus: patient.birthCertificateStatus || deleteField(),
          birthCertificateNumber: patient.birthCertificateNumber
            ? clampString(patient.birthCertificateNumber, 60)
            : deleteField(),
          schoolGoingStatus: patient.schoolGoingStatus || deleteField(),
          schoolAbsenceReason: patient.schoolAbsenceReason
            ? clampString(patient.schoolAbsenceReason, 120)
            : deleteField(),
          visits: (patient.visits || []).slice(-40),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function upsertCloudMaternalRecord(
  workspaceId: string,
  ownerUid: string,
  profile: MaternalProfile
): Promise<void> {
  const path = `workspaces/${workspaceId}/maternalRecords/${profile.id}`;
  const ref = doc(db, 'workspaces', workspaceId, 'maternalRecords', profile.id);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, formatMaternalCreatePayload(workspaceId, ownerUid, profile));
    } else {
      await updateDoc(ref, formatMaternalUpdatePayload(profile));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncCloudStockItems(
  workspaceId: string,
  ownerUid: string,
  items: StockItem[]
): Promise<void> {
  try {
    await Promise.all(
      items.map(async (item) => {
        const ref = doc(db, 'workspaces', workspaceId, 'stock', item.sku);
        const snap = await getDoc(ref);
        const count = Math.max(0, Math.min(10000, Math.floor(item.count)));
        const max = Math.max(1, Math.min(10000, Math.floor(item.max)));
        if (!snap.exists()) {
          await setDoc(ref, {
            sku: item.sku,
            workspaceId,
            ownerUid,
            name: clampString(item.name, 120),
            unit: clampString(item.unit, 32),
            count,
            max,
            category: clampString(item.category, 64),
            updatedAt: serverTimestamp(),
          });
        } else if (snap.data()?.count !== count || snap.data()?.max !== max) {
          await updateDoc(ref, {
            count,
            max,
            updatedAt: serverTimestamp(),
          });
        }
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}/stock`);
  }
}

export async function createCloudStockReceipt(
  workspaceId: string,
  ownerUid: string,
  receipt: StockReceipt
): Promise<void> {
  const path = `workspaces/${workspaceId}/stockReceipts/${receipt.id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'stockReceipts', receipt.id),
      stripUndefinedDeep({
        id: receipt.id,
        workspaceId,
        ownerUid,
        date: receipt.date,
        monthKey: receipt.monthKey,
        sku: receipt.sku,
        itemName: receipt.itemName,
        qty: Math.max(1, Math.min(5000, Math.floor(receipt.qty))),
        source: clampString(receipt.source, 160),
        receivedByChw: clampString(receipt.receivedByChw, 100),
        outreachPost: clampString(receipt.outreachPost, 120),
        note: receipt.note ? clampString(receipt.note, 200) : undefined,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function upsertCloudWaterPoint(
  workspaceId: string,
  ownerUid: string,
  wp: WaterPoint
): Promise<void> {
  const path = `workspaces/${workspaceId}/waterPoints/${wp.id}`;
  const ref = doc(db, 'workspaces', workspaceId, 'waterPoints', wp.id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: wp.id,
        workspaceId,
        ownerUid,
        mWaterId: clampString(wp.mWaterId, 64),
        name: clampString(wp.name, 140),
        sourceType: clampString(wp.sourceType, 60),
        lat: wp.lat,
        lng: wp.lng,
        status: wp.status,
        nearestVillage: clampString(wp.nearestVillage, 100),
        sharedByPosts: (wp.sharedByPosts || []).slice(0, 10),
        lastInspected: clampString(wp.lastInspected, 20),
        ecoliRisk: clampString(wp.ecoliRisk, 60),
        notes: clampString(wp.notes, 300),
        sourceSystem: wp.sourceSystem,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: wp.status,
        ecoliRisk: clampString(wp.ecoliRisk, 60),
        lastInspected: clampString(wp.lastInspected, 20),
        notes: clampString(wp.notes, 300),
        sourceSystem: wp.sourceSystem,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createCloudSafeguardingAlert(
  workspaceId: string,
  ownerUid: string,
  alert: WelfareAlert
): Promise<void> {
  const path = `workspaces/${workspaceId}/safeguardingAlerts/${alert.id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'safeguardingAlerts', alert.id),
      stripUndefinedDeep({
        id: alert.id,
        workspaceId,
        ownerUid,
        timestamp: clampString(alert.timestamp, 40),
        village: clampString(alert.village, 100),
        childAge: clampString(alert.childAge, 40),
        bruiseLocation: clampString(alert.bruiseLocation, 100),
        bruiseStage: clampString(alert.bruiseStage, 100),
        patterned: Boolean(alert.patterned),
        alertCategory: alert.alertCategory,
        neglectReason: alert.neglectReason ? clampString(alert.neglectReason, 200) : undefined,
        status: clampString(alert.status, 200),
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudSafeguardingAlertStatus(
  workspaceId: string,
  alertId: string,
  status: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/safeguardingAlerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'safeguardingAlerts', alertId), {
      status: clampString(status, 200),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createCloudRegisterScan(
  workspaceId: string,
  ownerUid: string,
  scan: RegisterScanRecord
): Promise<void> {
  const path = `workspaces/${workspaceId}/registerScans/${scan.id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'registerScans', scan.id),
      stripUndefinedDeep({
        id: clampString(scan.id, 64),
        workspaceId,
        ownerUid,
        monthKey: clampString(scan.monthKey, 16),
        registerType: scan.registerType,
        chwName: clampString(scan.chwName, 100),
        outreachPost: clampString(scan.outreachPost, 120),
        facility: clampString(scan.facility, 120),
        scannedAt: clampString(scan.scannedAt, 40),
        pageCount: Math.max(1, Math.min(20, Math.floor(Number(scan.pageCount) || 1))),
        rowsCounted: Math.max(0, Math.min(5000, Math.floor(Number(scan.rowsCounted) || 0))),
        auraTotals: scan.auraTotals,
        chwWrittenTotals: scan.chwWrittenTotals,
        stockBalances: (scan.stockBalances || []).slice(0, 12),
        discrepancies: (scan.discrepancies || []).slice(0, 32),
        tallyStatus: scan.tallyStatus,
        facilityVerificationStatus: scan.facilityVerificationStatus,
        verifiedBy: scan.verifiedBy ? clampString(scan.verifiedBy, 120) : undefined,
        verifiedAt: scan.verifiedAt ? clampString(scan.verifiedAt, 40) : undefined,
        chwCorrectionNote: scan.chwCorrectionNote
          ? clampString(scan.chwCorrectionNote, 300)
          : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudRegisterScanVerification(
  workspaceId: string,
  scanId: string,
  patch: {
    facilityVerificationStatus: RegisterScanRecord['facilityVerificationStatus'];
    verifiedBy: string;
    verifiedAt: string;
  }
): Promise<void> {
  const path = `workspaces/${workspaceId}/registerScans/${scanId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'registerScans', scanId), {
      facilityVerificationStatus: patch.facilityVerificationStatus,
      verifiedBy: clampString(patch.verifiedBy, 120),
      verifiedAt: clampString(patch.verifiedAt, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addWorkspaceStaffMember(
  workspaceId: string,
  member: WorkspaceStaffMember
): Promise<void> {
  const path = `workspaces/${workspaceId}/staff/${member.uid}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'staff', member.uid.trim()),
      stripUndefinedDeep({
        uid: member.uid.trim(),
        email: member.email.trim(),
        role: member.role,
        outreachPost: member.outreachPost ? clampString(member.outreachPost, 120) : undefined,
        createdAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export interface WorkspaceSubscriptionHandlers {
  onCases: (cases: CaseItem[]) => void;
  onPatients: (patients: PatientRecord[]) => void;
  onStock: (stock: StockItem[]) => void;
  onStockReceipts: (receipts: StockReceipt[]) => void;
  onWaterPoints: (waterPoints: WaterPoint[]) => void;
  onMaternalProfiles?: (profiles: MaternalProfile[]) => void;
  onRegisterScans?: (scans: RegisterScanRecord[]) => void;
  onSafeguardingAlerts?: (alerts: WelfareAlert[]) => void;
  onSyncError: (message: string) => void;
}

export function subscribeWorkspaceData(
  workspaceId: string,
  includeSafeguarding: boolean,
  handlers: WorkspaceSubscriptionHandlers
): Unsubscribe {
  const unsubscribers: Unsubscribe[] = [];

  const logSubError = (err: unknown, path: string) => {
    const info = buildFirestoreErrorInfo(err, OperationType.LIST, path);
    console.error('Firestore Subscription Error: ', JSON.stringify(info));
    handlers.onSyncError(`Cloud sync listener error (${path}): ${info.error}`);
  };

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'cases'), limit(200)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs
          .map((d) => d.data() as CaseItem)
          .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.id || '').localeCompare(a.id || ''));
        handlers.onCases(rows);
      },
      (err) => logSubError(err, `workspaces/${workspaceId}/cases`)
    )
  );

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'patients'), limit(200)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs
          .map((d) => d.data() as PatientRecord)
          .sort((a, b) => (a.childName || '').localeCompare(b.childName || ''));
        handlers.onPatients(rows);
      },
      (err) => logSubError(err, `workspaces/${workspaceId}/patients`)
    )
  );

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'stock'), limit(50)),
      (snap) => {
        if (snap.empty) return;
        const bySku = new Map(snap.docs.map((d) => [d.id, d.data() as StockItem]));
        const ordered = INITIAL_STOCK.map((canonical) => {
          const remote = bySku.get(canonical.sku);
          return remote
            ? {
                ...canonical,
                count: remote.count,
                max: Math.max(canonical.max, remote.max || canonical.max),
              }
            : canonical;
        });
        handlers.onStock(ordered);
      },
      (err) => logSubError(err, `workspaces/${workspaceId}/stock`)
    )
  );

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'stockReceipts'), limit(150)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs
          .map((d) => d.data() as StockReceipt)
          .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.id || '').localeCompare(a.id || ''));
        handlers.onStockReceipts(rows);
      },
      (err) => logSubError(err, `workspaces/${workspaceId}/stockReceipts`)
    )
  );

  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'waterPoints'), limit(100)),
      (snap) => {
        if (snap.empty) return;
        const rows = snap.docs
          .map((d) => d.data() as WaterPoint)
          .sort((a, b) => (a.id || '').localeCompare(b.id || ''));
        handlers.onWaterPoints(rows);
      },
      (err) => logSubError(err, `workspaces/${workspaceId}/waterPoints`)
    )
  );

  if (handlers.onMaternalProfiles) {
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'workspaces', workspaceId, 'maternalRecords'), limit(200)),
        (snap) => {
          if (snap.empty) return;
          const rows = snap.docs
            .map((d) => d.data() as MaternalProfile)
            .sort(
              (a, b) =>
                (b.registeredDate || '').localeCompare(a.registeredDate || '') ||
                (a.fullName || '').localeCompare(b.fullName || '')
            );
          handlers.onMaternalProfiles?.(rows);
        },
        (err) => logSubError(err, `workspaces/${workspaceId}/maternalRecords`)
      )
    );
  }

  if (handlers.onRegisterScans) {
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'workspaces', workspaceId, 'registerScans'), limit(100)),
        (snap) => {
          if (snap.empty) return;
          const rows = snap.docs
            .map((d) => d.data() as RegisterScanRecord)
            .sort((a, b) => (b.scannedAt || '').localeCompare(a.scannedAt || ''));
          handlers.onRegisterScans?.(rows);
        },
        (err) => logSubError(err, `workspaces/${workspaceId}/registerScans`)
      )
    );
  }

  if (includeSafeguarding && handlers.onSafeguardingAlerts) {
    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'workspaces', workspaceId, 'safeguardingAlerts'), limit(100)),
        (snap) => {
          const rows = snap.docs
            .map((d) => d.data() as WelfareAlert)
            .sort((a, b) => (b.id || '').localeCompare(a.id || ''));
          handlers.onSafeguardingAlerts?.(rows);
        },
        (err) => logSubError(err, `workspaces/${workspaceId}/safeguardingAlerts`)
      )
    );
  }

  return () => {
    unsubscribers.forEach((u) => u());
  };
}
