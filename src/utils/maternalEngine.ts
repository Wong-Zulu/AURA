import {
  DeliveryOutcomeRecord,
  GestationalAgeMethod,
  MaternalNarrativeExtraction,
  MaternalProfile,
  MaternalTask,
  PendingEmailAlert,
  PregnancyRiskFactors,
} from '../types/aura';
import { ALERT_RECIPIENT_EMAIL, normalizeVillageName } from './clinicalEngine';

export const WHO_ANC_WEEKS = [12, 20, 26, 30, 34, 36, 38, 40] as const;

export const PREGNANCY_DANGER_SIGNS = [
  'Vaginal bleeding',
  'Fits',
  'Severe abdominal pain',
  'Severe headache',
  'Very pale',
  'Fever',
  'Reduced or no fetal movements',
  'Breaking of water',
  'Getting tired easily',
  'Swelling of face and hands',
  'Breathlessness',
] as const;

export const MATERNAL_POSTNATAL_DANGER_SIGNS = [
  'Fever',
  'Severe headache',
  'Vaginal bleeding',
  'Foul smelling vaginal discharge',
  'Convulsions',
] as const;

export const NEWBORN_DANGER_SIGNS = [
  'Infected umbilical cord',
  'Convulsions',
  'Difficulty feeding or drinking',
  'Vomits everything',
  'Drowsy or unconscious',
  'Body stiffness',
  'Yellow skin color',
  'Fever',
  'Blue skin color',
] as const;

export const PNC_MILESTONES: Array<{ key: '24 hours' | '3 days' | '7 days' | '6 weeks'; minDays: number }> = [
  { key: '24 hours', minDays: 0 },
  { key: '3 days', minDays: 3 },
  { key: '7 days', minDays: 7 },
  { key: '6 weeks', minDays: 42 },
];

export function addDaysIso(baseIso: string, deltaDays: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(baseIso)) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + deltaDays);
    return fallback.toISOString().slice(0, 10);
  }
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function diffDaysIso(targetIso: string, baseIso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetIso) || !/^\d{4}-\d{2}-\d{2}$/.test(baseIso)) {
    return 0;
  }
  const [ty, tm, td] = targetIso.split('-').map(Number);
  const [by, bm, bd] = baseIso.split('-').map(Number);
  const tMs = Date.UTC(ty, tm - 1, td);
  const bMs = Date.UTC(by, bm - 1, bd);
  return Math.round((tMs - bMs) / 86_400_000);
}

export function formatShortDate(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Unknown';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function calculatePregnancyDates(params: {
  method: GestationalAgeMethod;
  lmpDate?: string;
  eddDate?: string;
  weeks?: number;
  months?: number;
  referenceDateIso?: string;
}): {
  lmpDate?: string;
  eddDate?: string;
  weeksPregnant: number | null;
} {
  const todayIso = params.referenceDateIso || new Date().toISOString().slice(0, 10);

  if (params.method === 'unknown') {
    return { lmpDate: undefined, eddDate: undefined, weeksPregnant: null };
  }

  if (params.method === 'lmp' && params.lmpDate && /^\d{4}-\d{2}-\d{2}$/.test(params.lmpDate)) {
    const eddDate = addDaysIso(params.lmpDate, 280);
    const days = Math.max(0, diffDaysIso(todayIso, params.lmpDate));
    return {
      lmpDate: params.lmpDate,
      eddDate,
      weeksPregnant: Math.floor(days / 7),
    };
  }

  if (params.method === 'edd' && params.eddDate && /^\d{4}-\d{2}-\d{2}$/.test(params.eddDate)) {
    const lmpDate = addDaysIso(params.eddDate, -280);
    const days = Math.max(0, diffDaysIso(todayIso, lmpDate));
    return {
      lmpDate,
      eddDate: params.eddDate,
      weeksPregnant: Math.floor(days / 7),
    };
  }

  if (params.method === 'weeks' && typeof params.weeks === 'number' && Number.isFinite(params.weeks)) {
    const clampedWeeks = Math.max(1, Math.min(44, Math.round(params.weeks)));
    const lmpDate = addDaysIso(todayIso, -clampedWeeks * 7);
    const eddDate = addDaysIso(lmpDate, 280);
    return {
      lmpDate,
      eddDate,
      weeksPregnant: clampedWeeks,
    };
  }

  if (params.method === 'months' && typeof params.months === 'number' && Number.isFinite(params.months)) {
    const clampedMonths = Math.max(1, Math.min(10, Number(params.months)));
    const lmpDate = addDaysIso(todayIso, -Math.round(clampedMonths * 30.5));
    const eddDate = addDaysIso(lmpDate, 280);
    const days = Math.max(0, diffDaysIso(todayIso, lmpDate));
    return {
      lmpDate,
      eddDate,
      weeksPregnant: Math.floor(days / 7),
    };
  }

  return { lmpDate: undefined, eddDate: undefined, weeksPregnant: null };
}

export function getWeeksPregnantNow(profile: MaternalProfile, todayIso?: string): number | null {
  const ref = todayIso || new Date().toISOString().slice(0, 10);
  if (profile.lmpDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.lmpDate)) {
    const days = Math.max(0, diffDaysIso(ref, profile.lmpDate));
    return Math.floor(days / 7);
  }
  if (profile.eddDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.eddDate)) {
    const derivedLmp = addDaysIso(profile.eddDate, -280);
    const days = Math.max(0, diffDaysIso(ref, derivedLmp));
    return Math.floor(days / 7);
  }
  return null;
}

export function getActiveHighRiskList(rf: PregnancyRiskFactors): string[] {
  const list: string[] = [];
  if (rf.previousChildbirthDifficulties) list.push('Previous difficulties in childbirth');
  if (rf.deliveredFourOrMore) list.push('Has delivered 4+ children');
  if (rf.lastBabyUnderOneYear) list.push('Last baby born < 1 year ago');
  if (rf.priorMiscarriagesOrStillbirths) list.push('Prior miscarriage or stillbirth');
  if (rf.heartCondition) list.push('Heart condition');
  if (rf.asthma) list.push('Asthma');
  if (rf.highBloodPressure) list.push('High blood pressure');
  if (rf.diabetes) list.push('Diabetes');
  if (rf.otherHighRiskText?.trim()) list.push(rf.otherHighRiskText.trim());
  return list;
}

export function getTailoredPregnancyCounseling(weeksPregnant: number | null): {
  stageLabel: string;
  primaryGuidance: string;
  mmsStuntingGuidance: string;
} {
  const mmsStuntingGuidance =
    'Multiple Micronutrient Supplementation (UNIMMAP MMS — 15 vitamins & minerals incl. Iron & Folic Acid) daily prevents maternal anaemia, preterm birth, low birth weight (<2.5 kg), and early-childhood stunting.';

  if (weeksPregnant === null) {
    return {
      stageLabel: 'Gestational Age Unknown — Facility Dating Recommended',
      primaryGuidance:
        'Refer woman to Kasakula RHC for pregnancy dating & EDD confirmation. Continue daily MMS and balanced maternal nutrition while awaiting confirmation.',
      mmsStuntingGuidance,
    };
  }
  if (weeksPregnant <= 24) {
    return {
      stageLabel: `Early/Mid Pregnancy (${weeksPregnant} weeks · ≤24 wks)`,
      primaryGuidance:
        'Eat more often than usual and include a balanced Zambian diet (groundnuts, kapenta, beans, bondwe, eggs, orange-fleshed staples) to strengthen mother and support fetal organ & brain growth.',
      mmsStuntingGuidance,
    };
  }
  if (weeksPregnant <= 30) {
    return {
      stageLabel: `Mid/Late Pregnancy (${weeksPregnant} weeks · 25–30 wks)`,
      primaryGuidance:
        'Talk softly to the unborn baby — the baby can hear and recognise voices. Respond to baby movements and kicks with gentle tummy massage, continue daily MMS, and monitor foetal movement daily.',
      mmsStuntingGuidance,
    };
  }
  return {
    stageLabel: `Third Trimester (${weeksPregnant} weeks · ≥31 wks)`,
    primaryGuidance:
      "It is safest to deliver in a health facility (Kasakula RHC). Finalize the birth preparedness plan (transport, clean supplies, companion, emergency fund) and continue daily MMS until delivery and during lactation.",
    mmsStuntingGuidance,
  };
}

export function getAvailablePncMilestones(
  deliveryDateIso?: string,
  todayIso?: string
): Array<'24 hours' | '3 days' | '7 days' | '6 weeks'> {
  const ref = todayIso || new Date().toISOString().slice(0, 10);
  if (!deliveryDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDateIso)) {
    return ['24 hours'];
  }
  const daysSince = Math.max(0, diffDaysIso(ref, deliveryDateIso));
  return PNC_MILESTONES.filter((m) => daysSince >= m.minDays).map((m) => m.key);
}

export function evaluateNewbornStuntingAndLbw(
  birthWeightKg?: number | null,
  birthLengthCm?: number | null
): {
  lowBirthWeight: boolean;
  birthStuntingRisk: boolean;
  alerts: string[];
} {
  const lowBirthWeight =
    typeof birthWeightKg === 'number' && Number.isFinite(birthWeightKg) && birthWeightKg > 0 && birthWeightKg < 2.5;
  const birthStuntingRisk =
    typeof birthLengthCm === 'number' && Number.isFinite(birthLengthCm) && birthLengthCm > 0 && birthLengthCm < 48;
  const alerts: string[] = [];
  if (lowBirthWeight) {
    alerts.push(`Low Birth Weight (${birthWeightKg} kg < 2.5 kg) — Kangaroo Mother Care & stunting prevention follow-up`);
  }
  if (birthStuntingRisk) {
    alerts.push(`Small-for-Gestational-Age / Stunting Risk (Length ${birthLengthCm} cm < 48 cm)`);
  }
  return { lowBirthWeight, birthStuntingRisk, alerts };
}

export function getActiveMaternalTasks(
  profiles: MaternalProfile[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): MaternalTask[] {
  const tasks: MaternalTask[] = [];

  for (const profile of profiles) {
    const highRiskList = getActiveHighRiskList(profile.riskFactors);
    const isHighRisk = highRiskList.length > 0;
    const effectiveLmp =
      profile.lmpDate ||
      (profile.eddDate && /^\d{4}-\d{2}-\d{2}$/.test(profile.eddDate)
        ? addDaysIso(profile.eddDate, -280)
        : undefined);

    // 1. Pregnancy Danger Sign Follow-up (Due in 3 days; window 3d prior -> 7d after)
    if (profile.status === 'Active Pregnancy' && profile.dangerSignPendingFollowUpSince) {
      const dueDate = addDaysIso(profile.dangerSignPendingFollowUpSince, 3);
      const windowStartDate = profile.dangerSignPendingFollowUpSince;
      const windowEndDate = addDaysIso(dueDate, 7);
      if (todayIso >= windowStartDate && todayIso <= windowEndDate) {
        tasks.push({
          id: `${profile.id}::preg_ds_${profile.dangerSignPendingFollowUpSince}`,
          maternalId: profile.id,
          womanName: profile.fullName,
          village: profile.village,
          taskType: 'pregnancy_danger_sign_follow_up',
          title: 'Pregnancy Danger Sign Follow-Up (3-Day)',
          subtitle: `Verify facility attendance for: ${profile.currentDangerSigns.join(', ') || 'Danger Sign'}`,
          dueDate,
          windowStartDate,
          windowEndDate,
          isOverdue: todayIso > dueDate,
          isHighRisk,
          isUrgent: true,
        });
      }
    }

    // 2. Postnatal Danger Sign Follow-up [Mother] (Due in 3 days; 3d prior -> 7d after)
    if (profile.pncMotherDangerSignSince && profile.status !== 'Deceased') {
      const dueDate = addDaysIso(profile.pncMotherDangerSignSince, 3);
      const windowStartDate = profile.pncMotherDangerSignSince;
      const windowEndDate = addDaysIso(dueDate, 7);
      if (todayIso >= windowStartDate && todayIso <= windowEndDate) {
        tasks.push({
          id: `${profile.id}::pnc_mom_${profile.pncMotherDangerSignSince}`,
          maternalId: profile.id,
          womanName: profile.fullName,
          village: profile.village,
          taskType: 'pnc_danger_sign_follow_up_mother',
          title: 'Postnatal Danger Sign Follow-Up [Mother]',
          subtitle:
            profile.pncMotherDangerSigns && profile.pncMotherDangerSigns.length > 0
              ? `Confirm clinic care for: ${profile.pncMotherDangerSigns.join(', ')}`
              : 'Mother reported Alive and unwell — confirm facility review',
          dueDate,
          windowStartDate,
          windowEndDate,
          isOverdue: todayIso > dueDate,
          isHighRisk,
          isUrgent: true,
        });
      }
    }

    // 3. Postnatal Danger Sign Follow-up [Baby] (Due in 3 days; 3d prior -> 7d after)
    for (const babyPending of profile.pncBabyDangerSignsPending || []) {
      const dueDate = addDaysIso(babyPending.sinceDate, 3);
      const windowStartDate = babyPending.sinceDate;
      const windowEndDate = addDaysIso(dueDate, 7);
      if (todayIso >= windowStartDate && todayIso <= windowEndDate) {
        tasks.push({
          id: `${profile.id}::pnc_baby_${babyPending.babyName}_${babyPending.sinceDate}`,
          maternalId: profile.id,
          womanName: profile.fullName,
          village: profile.village,
          taskType: 'pnc_danger_sign_follow_up_baby',
          babyName: babyPending.babyName,
          title: `Postnatal Danger Sign Follow-Up [Baby: ${babyPending.babyName}]`,
          subtitle:
            babyPending.dangerSigns.length > 0
              ? `Confirm clinic care for newborn signs: ${babyPending.dangerSigns.join(', ')}`
              : `Baby ${babyPending.babyName} reported Alive and unwell — confirm clinic review`,
          dueDate,
          windowStartDate,
          windowEndDate,
          isOverdue: todayIso > dueDate,
          isHighRisk,
          isUrgent: true,
        });
      }
    }

    if (profile.status !== 'Active Pregnancy' || !profile.tasksEnabled) {
      continue;
    }

    // 4. Health Facility ANC Reminder (if upcoming ANC date entered; visible 7d prior -> 7d after)
    if (profile.nextAncClinicVisit && /^\d{4}-\d{2}-\d{2}$/.test(profile.nextAncClinicVisit)) {
      const dueDate = profile.nextAncClinicVisit;
      const windowStartDate = addDaysIso(dueDate, -7);
      const windowEndDate = addDaysIso(dueDate, 7);
      const alreadyReminded = profile.visits.some(
        (v) =>
          v.visitType === 'anc_reminder' &&
          v.remindedWomanForAnc &&
          (v.eventDate === dueDate || v.visitDate >= windowStartDate)
      );
      if (!alreadyReminded && todayIso >= windowStartDate && todayIso <= windowEndDate) {
        tasks.push({
          id: `${profile.id}::anc_rem_${dueDate}`,
          maternalId: profile.id,
          womanName: profile.fullName,
          village: profile.village,
          taskType: 'health_facility_anc_reminder',
          title: 'Health Facility ANC Reminder',
          subtitle: `Call or visit to remind for ANC clinic appointment on ${formatShortDate(dueDate)}`,
          dueDate,
          windowStartDate,
          windowEndDate,
          isOverdue: todayIso > dueDate,
          isHighRisk,
          isUrgent: false,
        });
      }
    }

    // 5. Delivery Task (LMP + 42 weeks; visible 4 weeks prior [38w] to 6 weeks after [48w])
    if (effectiveLmp) {
      const dueDate = addDaysIso(effectiveLmp, 42 * 7);
      const windowStartDate = addDaysIso(dueDate, -28);
      const windowEndDate = addDaysIso(dueDate, 42);
      if (todayIso >= windowStartDate && todayIso <= windowEndDate) {
        const weeksNow = getWeeksPregnantNow(profile, todayIso);
        tasks.push({
          id: `${profile.id}::delivery_${dueDate}`,
          maternalId: profile.id,
          womanName: profile.fullName,
          village: profile.village,
          taskType: 'delivery',
          title: 'Delivery Check-In (≥38–42 Weeks)',
          subtitle: `Currently ${weeksNow ?? 42} wks — check whether she has delivered & submit Delivery Form`,
          dueDate,
          windowStartDate,
          windowEndDate,
          isOverdue: todayIso >= dueDate,
          isHighRisk,
          isUrgent: todayIso >= dueDate,
        });
      }
    }

    // 6. Pregnancy Home Visit — Known EDD (8 WHO ANC Touchpoints: 12, 20, 26, 30, 34, 36, 38, 40 weeks)
    if (effectiveLmp) {
      for (const touchWeek of WHO_ANC_WEEKS) {
        const dueDate = addDaysIso(effectiveLmp, touchWeek * 7);
        const windowStartDate = addDaysIso(dueDate, -7);
        const windowEndDate = addDaysIso(dueDate, 14);
        if (todayIso < windowStartDate || todayIso > windowEndDate) continue;

        const completedInWindow = profile.visits.some(
          (v) =>
            v.visitType === 'home_visit' &&
            v.visitDate >= windowStartDate &&
            v.visitDate <= windowEndDate
        );
        if (!completedInWindow) {
          tasks.push({
            id: `${profile.id}::who_anc_${touchWeek}`,
            maternalId: profile.id,
            womanName: profile.fullName,
            village: profile.village,
            taskType: 'pregnancy_home_visit',
            ancTouchpointWeek: touchWeek,
            title: `Pregnancy Home Visit (${touchWeek}-Wk WHO Touchpoint)`,
            subtitle: `Conduct ANC counselling, danger-sign screen & MMS supply check`,
            dueDate,
            windowStartDate,
            windowEndDate,
            isOverdue: todayIso > dueDate,
            isHighRisk,
            isUrgent: false,
          });
        }
      }
    } else if (profile.gestationalAgeMethod === 'unknown') {
      // 7. Pregnancy Visit — Unknown GA (every 2 weeks for 42 weeks; window 7d prior -> 7d after)
      for (let biweek = 1; biweek <= 21; biweek += 1) {
        const dueDate = addDaysIso(profile.registeredDate, biweek * 14);
        const windowStartDate = addDaysIso(dueDate, -7);
        const windowEndDate = addDaysIso(dueDate, 7);
        if (todayIso < windowStartDate || todayIso > windowEndDate) continue;

        const completedInWindow = profile.visits.some(
          (v) =>
            v.visitType === 'home_visit' &&
            v.visitDate >= windowStartDate &&
            v.visitDate <= windowEndDate
        );
        if (!completedInWindow) {
          tasks.push({
            id: `${profile.id}::unk_ga_${biweek}`,
            maternalId: profile.id,
            womanName: profile.fullName,
            village: profile.village,
            taskType: 'pregnancy_visit_unknown_ga',
            title: 'Pregnancy Check-In (EDD Unknown · 2-Weekly)',
            subtitle: 'Follow up on facility EDD confirmation, danger signs & MMS intake',
            dueDate,
            windowStartDate,
            windowEndDate,
            isOverdue: todayIso > dueDate,
            isHighRisk,
            isUrgent: false,
          });
          break;
        }
      }
    }
  }

  tasks.sort((a, b) => {
    if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  return tasks;
}

export function parseMaternalNarrativeLocally(
  rawText: string,
  mode: 'registration' | 'visit' | 'delivery',
  defaultVillage = 'Chiba Village'
): MaternalNarrativeExtraction {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

  let village = defaultVillage;
  if (lower.includes('lukupa')) village = 'Lukupa Village';
  else if (lower.includes('chiba')) village = 'Chiba Village';
  else if (lower.includes('milima')) village = 'Milima Village';
  else if (lower.includes('mulenga')) village = 'Mulenga Village';
  else if (lower.includes('kampamba')) village = 'Kampamba Village';
  else if (lower.includes('kapongolo')) village = 'Kapongolo Village';
  else {
    const vMatch = text.match(/\b(?:in|at|from|mu|ku)\s+([A-Z][a-zA-Z'-]{2,20})\s+Village\b/i);
    if (vMatch?.[1]) village = normalizeVillageName(`${vMatch[1]} Village`, defaultVillage);
  }

  let womanName: string | undefined;
  const knownNames = ['Charity Mwila', 'Sylvia Bwalya', 'Memory Musonda', 'Esther Mulenga'];
  for (const kn of knownNames) {
    if (lower.includes(kn.toLowerCase())) {
      womanName = kn;
      break;
    }
  }
  if (!womanName) {
    const nameMatch = text.match(
      /(?:registering|visit(?:ing)? for|home visit for|mother|woman|ba|a)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i
    );
    if (nameMatch?.[1] && !/^(the|woman|mother|she|her)$/i.test(nameMatch[1].trim())) {
      womanName = nameMatch[1]
        .trim()
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
    }
  }

  const ageMatch = text.match(/(\d{2})\s*(?:years old|yrs|myaka|zaka)/i);
  const ageYears = ageMatch ? Math.max(14, Math.min(55, parseInt(ageMatch[1], 10))) : undefined;

  const weeksMatch = text.match(/(\d{1,2})\s*(?:weeks?|wks|milungu|masabata)/i);
  const monthsMatch = text.match(/(\d{1,2})\s*(?:months?|mos|myeshi|miyezi)/i);
  const weeksPregnant = weeksMatch ? Math.min(44, parseInt(weeksMatch[1], 10)) : undefined;
  const monthsPregnant = !weeksPregnant && monthsMatch ? Math.min(10, parseInt(monthsMatch[1], 10)) : undefined;

  const lmpMatch = text.match(/\blmp\s*(?:on|was|is|:)?\s*(\d{4}-\d{2}-\d{2})/i);
  const eddMatch = text.match(/\bedd\s*(?:on|is|:)?\s*(\d{4}-\d{2}-\d{2})/i);

  let gestationalAgeMethod: GestationalAgeMethod | undefined;
  if (lmpMatch?.[1]) gestationalAgeMethod = 'lmp';
  else if (eddMatch?.[1]) gestationalAgeMethod = 'edd';
  else if (weeksPregnant) gestationalAgeMethod = 'weeks';
  else if (monthsPregnant) gestationalAgeMethod = 'months';
  else if (lower.includes('unknown') || lower.includes('does not know')) gestationalAgeMethod = 'unknown';

  const ancMatch = text.match(/(\d+)\s*(?:anc|clinic)\s*visit/i);
  const pastAncVisitsCount = ancMatch
    ? parseInt(ancMatch[1], 10)
    : lower.includes('umuku umo') || lower.includes('kamodzi')
      ? 1
      : undefined;

  const pregnancyDangerSigns: string[] = [];
  if (lower.includes('bleeding') || lower.includes('mulopa') || lower.includes('magazi')) {
    pregnancyDangerSigns.push('Vaginal bleeding');
  }
  if (lower.includes('fit') || lower.includes('convulsion') || lower.includes('kukakata') || lower.includes('kukomoka')) {
    pregnancyDangerSigns.push('Fits');
  }
  if (lower.includes('abdominal pain') || lower.includes('stomach pain') || lower.includes('ifumo lilekalipa')) {
    pregnancyDangerSigns.push('Severe abdominal pain');
  }
  if (lower.includes('severe headache') || lower.includes('headache') || lower.includes('mutwe uukalamba') || lower.includes('mutu waukulu')) {
    pregnancyDangerSigns.push('Severe headache');
  }
  if (lower.includes('pale') || lower.includes('anaemia') || lower.includes('anemia')) {
    pregnancyDangerSigns.push('Very pale');
  }
  if (lower.includes('fever') || lower.includes('umusungu') || lower.includes('malungo')) {
    pregnancyDangerSigns.push('Fever');
  }
  if (lower.includes('reduced') || lower.includes('no fetal movement') || lower.includes('not kicking')) {
    pregnancyDangerSigns.push('Reduced or no fetal movements');
  }
  if (lower.includes('breaking of water') || lower.includes('water broke')) {
    pregnancyDangerSigns.push('Breaking of water');
  }
  if (lower.includes('tired easily') || lower.includes('fatigue')) {
    pregnancyDangerSigns.push('Getting tired easily');
  }
  if (
    lower.includes('swelling of face') ||
    lower.includes('swollen face') ||
    lower.includes('ukufimba ku menso') ||
    lower.includes('kutupa nkhope')
  ) {
    pregnancyDangerSigns.push('Swelling of face and hands');
  }
  if (
    lower.includes('breathless') ||
    lower.includes('short of breath') ||
    lower.includes('kuculilwa ukupema') ||
    lower.includes('kupuma movutikira')
  ) {
    pregnancyDangerSigns.push('Breathlessness');
  }

  const mmsMentioned =
    lower.includes('mms') ||
    lower.includes('micronutrient') ||
    lower.includes('multiple micronutrient');
  const mmsBottleMatch = text.match(/(\d+)\s*bottle/i);
  const mmsBottlesDispensed = mmsBottleMatch
    ? parseInt(mmsBottleMatch[1], 10)
    : mmsMentioned && (lower.includes('ibotolo limo') || lower.includes('botolo limodzi') || lower.includes('1 bottle'))
      ? 1
      : undefined;

  const takingMmsDaily = mmsMentioned ? true : undefined;
  const usesLlin = lower.includes('llin') || lower.includes('neti') || lower.includes('mosquito net') ? true : undefined;
  const takingIronFolateDaily =
    lower.includes('iron folate') || lower.includes('iron and folic') || takingMmsDaily ? true : undefined;
  const dewormingReceived = lower.includes('deworm') ? true : undefined;
  const ttImmunized = lower.includes('tetanus') || /\btt\b/i.test(text) ? true : undefined;
  const hivTestedLast3Months = lower.includes('hiv') ? true : undefined;

  let outcomeStatus: MaternalNarrativeExtraction['outcomeStatus'] = 'visited';
  if (lower.includes('miscarriage')) outcomeStatus = 'miscarriage';
  else if (lower.includes('abortion')) outcomeStatus = 'abortion';
  else if (lower.includes('refus')) outcomeStatus = 'refused_care';
  else if (lower.includes('migrat') || lower.includes('moved out')) outcomeStatus = 'migrated_out';

  // Delivery fields
  let deliveryWomanCondition: MaternalNarrativeExtraction['deliveryWomanCondition'];
  if (lower.includes('deceased') || lower.includes('mother died') || lower.includes('passed away')) {
    deliveryWomanCondition = 'Deceased';
  } else if (lower.includes('alive and unwell') || lower.includes('mother is unwell')) {
    deliveryWomanCondition = 'Alive and unwell';
  } else if (lower.includes('alive and well') || lower.includes('nyina ali bwino') || lower.includes('mayi ali bwino')) {
    deliveryWomanCondition = 'Alive and well';
  }

  let placeOfDelivery: MaternalNarrativeExtraction['placeOfDelivery'];
  if (lower.includes('health facility') || lower.includes('clinic') || lower.includes('cipatala') || lower.includes('chipatala')) {
    placeOfDelivery = 'Health facility';
  } else if (lower.includes('home birth') || lower.includes('delivered at home')) {
    placeOfDelivery = 'Home';
  } else if (lower.includes('taxi') || lower.includes('on the road')) {
    placeOfDelivery = 'Other';
  }

  const facilityDeliveryType: MaternalNarrativeExtraction['facilityDeliveryType'] = lower.includes('cesarean') || lower.includes('c-section')
    ? 'Cesarean'
    : lower.includes('vaginal')
      ? 'Vaginal'
      : undefined;

  let babyName: string | undefined;
  const babyMatch = text.match(/(?:named|dzina lake|ishina lyakwe ni)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
  if (babyMatch?.[1]) {
    babyName = babyMatch[1]
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  const babyGender: 'Male' | 'Female' | undefined =
    lower.includes('baby girl') || lower.includes('umukashana') || lower.includes('wamkazi') || lower.includes('daughter')
      ? 'Female'
      : lower.includes('baby boy') || lower.includes('umulumendo') || lower.includes('wamwamuna') || lower.includes('son')
        ? 'Male'
        : undefined;

  const wtMatch = text.match(/(\d+(?:\.\d+)?)\s*kg/i);
  const lenMatch = text.match(/(\d+(?:\.\d+)?)\s*cm/i);
  const birthWeightKg = wtMatch ? parseFloat(wtMatch[1]) : undefined;
  const birthLengthCm = lenMatch ? parseFloat(lenMatch[1]) : undefined;

  let vaccinesReceived: MaternalNarrativeExtraction['vaccinesReceived'];
  const hasBcg = lower.includes('bcg');
  const hasPolio = lower.includes('polio') || lower.includes('opv');
  if (hasBcg && hasPolio) vaccinesReceived = 'BCG and Birth Polio';
  else if (hasBcg) vaccinesReceived = 'BCG only';
  else if (hasPolio) vaccinesReceived = 'Birth Polio only';

  const exclusivelyBreastfeeding =
    lower.includes('exclusively breastfeed') || lower.includes('ibele lyonka') || lower.includes('mkaka wa mayi okha')
      ? true
      : undefined;
  const initiatedWithin1Hour =
    lower.includes('within 1 hour') || lower.includes('within an hour') || lower.includes('ola limodzi')
      ? true
      : undefined;

  const newbornDangerSigns: string[] = [];
  if (mode === 'delivery') {
    if (lower.includes('umbilical') || lower.includes('cord')) newbornDangerSigns.push('Infected umbilical cord');
    if (lower.includes('difficulty feeding') || lower.includes('not feeding')) newbornDangerSigns.push('Difficulty feeding or drinking');
    if (lower.includes('vomit')) newbornDangerSigns.push('Vomits everything');
    if (lower.includes('drowsy') || lower.includes('unconscious')) newbornDangerSigns.push('Drowsy or unconscious');
    if (lower.includes('stiff')) newbornDangerSigns.push('Body stiffness');
    if (lower.includes('yellow')) newbornDangerSigns.push('Yellow skin color');
    if (lower.includes('blue')) newbornDangerSigns.push('Blue skin color');
  }

  const summaryBits: string[] = [];
  if (womanName) summaryBits.push(`Mother: ${womanName}`);
  if (village) summaryBits.push(`Village: ${village}`);
  if (weeksPregnant) summaryBits.push(`GA: ${weeksPregnant} wks`);
  if (pregnancyDangerSigns.length > 0) summaryBits.push(`Danger signs: ${pregnancyDangerSigns.join(', ')}`);
  if (takingMmsDaily) summaryBits.push(`MMS daily${mmsBottlesDispensed ? ` (${mmsBottlesDispensed} bottle)` : ''}`);
  if (mode === 'delivery' && babyName) summaryBits.push(`Baby: ${babyName}${birthWeightKg ? ` (${birthWeightKg} kg)` : ''}`);

  return {
    mode,
    womanName,
    ageYears,
    village,
    gestationalAgeMethod,
    lmpDate: lmpMatch?.[1],
    eddDate: eddMatch?.[1],
    weeksPregnant,
    monthsPregnant,
    pastAncVisitsCount,
    pregnancyDangerSigns,
    takingMmsDaily,
    mmsBottlesDispensed,
    usesLlin,
    takingIronFolateDaily,
    dewormingReceived,
    ttImmunized,
    hivTestedLast3Months,
    outcomeStatus,
    deliveryWomanCondition,
    maternalPostnatalDangerSigns: [],
    babiesDelivered: mode === 'delivery' ? 1 : undefined,
    babiesAlive: mode === 'delivery' ? (lower.includes('stillbirth') ? 0 : 1) : undefined,
    placeOfDelivery,
    facilityDeliveryType,
    babyName,
    babyGender,
    birthWeightKg,
    birthLengthCm,
    vaccinesReceived,
    exclusivelyBreastfeeding,
    initiatedWithin1Hour,
    newbornDangerSigns,
    englishSummary: summaryBits.join(' · ') || 'Extracted from offline CHW voice narration rules.',
    sourceEngine: 'offline-rules',
  };
}

export function createMaternalDangerSignEmailPayload(params: {
  profile: MaternalProfile;
  dangerSigns: string[];
  eventLabel: string;
  chwName: string;
  notes?: string;
}): PendingEmailAlert {
  const { profile, dangerSigns, eventLabel, chwName, notes } = params;
  const weeksNow = getWeeksPregnantNow(profile);
  const highRiskList = getActiveHighRiskList(profile.riskFactors);
  const subject = `[AURA MNCH URGENT] ${eventLabel}: ${profile.fullName} (${profile.village}) — Immediate Facility Referral`;

  const bodyText = [
    'AURA MATERNAL & NEWBORN HEALTH — URGENT CLINICAL ALERT',
    '======================================================',
    `Event: ${eventLabel}`,
    `Patient: ${profile.fullName} (${profile.ageYears} yrs · ID: ${profile.id})`,
    `Village / Post: ${profile.village} · ${profile.outreachPost}`,
    `Reporting CHW: ${chwName}`,
    `Gestational Age: ${weeksNow !== null ? `${weeksNow} weeks` : 'Unknown (Referral for dating)'}`,
    `Expected Delivery Date (EDD): ${profile.eddDate ? formatShortDate(profile.eddDate) : 'Unknown'}`,
    `MMS (UNIMMAP) Supplementation: ${profile.safePregnancyPractices.takingMmsDaily ? 'Active Daily' : 'Not Started'} (${profile.mmsCumulativeTablets} tablets dispensed cumulative)`,
    '',
    'DANGER SIGNS / REASON FOR REFERRAL:',
    ...(dangerSigns.length > 0 ? dangerSigns.map((s) => `  • ${s}`) : [`  • ${eventLabel}`]),
    '',
    'CHRONIC PREGNANCY RISK FACTORS:',
    ...(highRiskList.length > 0 ? highRiskList.map((r) => `  • ${r}`) : ['  • None recorded']),
    ...(notes ? ['', `CHW Notes: ${notes}`] : []),
    '',
    'REQUIRED FOLLOW-UP WORKFLOW:',
    '  1. Immediate urgent referral to Kasakula Rural Health Centre.',
    '  2. Mandatory 3-day CHW Danger Sign Follow-Up Task activated (repeats if clinic attendance not confirmed).',
    '',
    'Generated silently by AURA Maternal & Stunting Prevention Surveillance.',
  ].join('\n');

  return {
    id: `MNCH-${Math.floor(1000 + Math.random() * 9000)}`,
    alertType: 'maternal_danger_sign',
    recipient: ALERT_RECIPIENT_EMAIL,
    subject,
    village: profile.village,
    summaryText: `${eventLabel} for ${profile.fullName} (${profile.village}): ${dangerSigns.join(', ') || 'Urgent obstetric review'}. 3-day CHW follow-up scheduled.`,
    bodyText,
    status: 'pending_confirmation',
  };
}

export function createMaternalDeliveryAlertPayload(params: {
  profile: MaternalProfile;
  delivery: DeliveryOutcomeRecord;
  alertsSummary: string[];
}): PendingEmailAlert {
  const { profile, delivery, alertsSummary } = params;
  const isDeathAlert =
    delivery.womanCondition === 'Deceased' || delivery.babies.some((b) => !b.alive);
  const subject = isDeathAlert
    ? `[AURA MNCH CRITICAL AUDIT] Maternal/Perinatal Outcome Notification — ${profile.fullName} (${profile.village})`
    : `[AURA MNCH DELIVERY ALERT] Postnatal Danger Sign / LBW Stunting Risk — ${profile.fullName} (${profile.village})`;

  const babyLines = delivery.babies.map((b, idx) => {
    if (!b.alive) {
      return `  Baby #${idx + 1}: DECEASED (${b.stillbirth ? 'Stillbirth' : 'Neonatal death'}, ${b.dateOfDeath || delivery.deliveryDate || 'Date N/A'} at ${b.placeOfDeath || 'Unspecified'})`;
    }
    const riskFlags = evaluateNewbornStuntingAndLbw(b.birthWeightKg, b.birthLengthCm).alerts;
    return `  Baby #${idx + 1} (${b.name || 'Newborn'}, ${b.gender || 'N/A'}): ${b.condition} · Wt: ${b.birthWeightKg ?? 'Unknown'} kg · Len: ${b.birthLengthCm ?? 'Unknown'} cm · Vaccines: ${b.vaccinesReceived || 'None'}${b.dangerSigns.length ? ` · DANGER SIGNS: ${b.dangerSigns.join(', ')}` : ''}${riskFlags.length ? ` · FLAGS: ${riskFlags.join('; ')}` : ''}`;
  });

  const bodyText = [
    'AURA MATERNAL & NEWBORN DELIVERY OUTCOME NOTIFICATION',
    '=======================================================',
    `Mother: ${profile.fullName} (${profile.ageYears} yrs · ID: ${profile.id})`,
    `Village / Post: ${profile.village} · ${profile.outreachPost}`,
    `Reporting CHW: ${delivery.chwName}`,
    `Mother Condition: ${delivery.womanCondition}`,
    ...(delivery.womanDangerSigns.length > 0
      ? [`Mother Postnatal Danger Signs: ${delivery.womanDangerSigns.join(', ')}`]
      : []),
    `Delivery Date & Place: ${delivery.deliveryDate || delivery.womanDeathDate || 'N/A'} · ${delivery.placeOfDelivery || delivery.womanDeathPlace || 'N/A'}`,
    `Babies Delivered: ${delivery.babiesDelivered} · Babies Alive: ${delivery.babiesAlive}`,
    '',
    'NEWBORN OUTCOMES & STUNTING / LBW SCREENING:',
    ...babyLines,
    '',
    'CLINICAL FLAGS TRIGGERING THIS NOTIFICATION:',
    ...alertsSummary.map((a) => `  • ${a}`),
    '',
    'PNC & STUNTING PREVENTION PLAN:',
    `  • WHO PNC visits recorded: ${delivery.pncVisitsCompleted.join(', ') || 'None yet'}`,
    `  • Lactating MMS continuation counselled: ${delivery.lactatingMmsContinued ? 'Yes' : 'No'}`,
    '  • Mandatory 3-day Postnatal Danger Sign Follow-Up tasks activated for affected mother/newborn(s).',
  ].join('\n');

  return {
    id: `DEL-${Math.floor(1000 + Math.random() * 9000)}`,
    alertType: 'maternal_delivery_alert',
    recipient: ALERT_RECIPIENT_EMAIL,
    subject,
    village: profile.village,
    summaryText: `Delivery alert for ${profile.fullName} (${profile.village}): ${alertsSummary[0] || delivery.womanCondition}.`,
    bodyText,
    status: 'pending_confirmation',
  };
}
