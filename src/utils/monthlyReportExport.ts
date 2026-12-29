import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { CHW_ACCOUNTS } from '../data/kasamaData';
import {
  CaseItem,
  EmailAttachment,
  MaternalProfile,
  PendingEmailAlert,
  StockItem,
  WaterPoint,
  WelfareAlert,
} from '../types/aura';
import { getDaysElapsedSinceIsoDate, isSchoolGoingAge } from './clinicalEngine';
import { getActiveHighRiskList, getActiveMaternalTasks } from './maternalEngine';

export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const ZAMBIA_COAT_OF_ARMS_PATH =
  '/assets/aistudio/zambia_coat_of_arms_539b5964.png';

const BRAND_TEAL = '0F4C5C';
const BRAND_TEAL_ACCENT = '14B8A6';
const BRAND_TEAL_TINT = 'F0FDFA';
const SLATE_900 = '0F172A';
const SLATE_800 = '1E293B';
const SLATE_600 = '475569';
const SLATE_50 = 'F8FAFC';
const BORDER_SLATE = 'CBD5E1';
const AMBER_TINT = 'FFFBEB';
const ROSE_TINT = 'FFF1F2';
const EMERALD_TINT = 'ECFDF5';

let cachedCoatOfArmsBytes: Uint8Array | null = null;

export async function loadZambiaCoatOfArmsBytes(): Promise<Uint8Array | null> {
  if (cachedCoatOfArmsBytes) return cachedCoatOfArmsBytes;
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(ZAMBIA_COAT_OF_ARMS_PATH);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    cachedCoatOfArmsBytes = new Uint8Array(buffer);
    return cachedCoatOfArmsBytes;
  } catch {
    return null;
  }
}

export interface OutreachPostBreakdown {
  outreachPost: string;
  chwName: string;
  totalCases: number;
  urgentReferrals: number;
  malariaCount: number;
  pneumoniaCount: number;
  diarrhoeaCount: number;
}

export interface MonthlyFacilityDigest {
  monthKey: string;
  monthLabel: string;
  outreachPostScope: string;
  generatedDate: string;
  asOfDateLabel: string;
  // Paediatric iCCM
  totalCases: number;
  communityManaged: number;
  urgentReferrals: number;
  reachedFacility: number;
  notReachedFacility: number;
  overdue2PlusDays: number;
  attendedAtFacility: number;
  followedUpByChw: number;
  delayedArrivalsCount: number;
  delayedArrivalReasons: Array<{ reason: string; count: number }>;
  malariaTotal: number;
  malariaLocal: number;
  malariaTravelled: number;
  pneumoniaTotal: number;
  diarrhoeaTotal: number;
  malnutritionSam: number;
  malnutritionMam: number;
  teleConsultTotal: number;
  teleConsultAwaiting: number;
  teleConsultReviewed: number;
  teleConsultOverridden: number;
  outreachBreakdown: OutreachPostBreakdown[];
  // Maternal Health
  activePregnancies: number;
  highRiskPregnancies: number;
  urgentMaternalTasks: number;
  monthlyAncVisits: number;
  totalMmsTabletsCumulative: number;
  takingMmsDailyCount: number;
  deliveriesTotal: number;
  liveBirthsTotal: number;
  facilityDeliveries: number;
  lowBirthWeightCount: number;
  // WASH & Stock
  waterPointsTotal: number;
  waterPointsFunctional: number;
  waterPointsImpaired: number;
  impairedWaterPointNames: string[];
  outbreakAlertVillages: string[];
  outOfStockItems: string[];
  lowStockItems: string[];
  // Child Rights & Anonymised Safeguarding (ZERO PII)
  birthCertRegistered: number;
  birthCertNotificationOnly: number;
  birthCertNotRegistered: number;
  birthCertCoveragePct: number;
  schoolAgeEligible: number;
  schoolAttending: number;
  schoolNotAttending: number;
  anonymisedInjuryAlerts: number;
  anonymisedNeglectAlerts: number;
  // Concise Narratives & District Meeting Actions
  executiveNarrative: string;
  paediatricNarrative: string;
  maternalNarrative: string;
  washStockNarrative: string;
  safeguardingNarrative: string;
  priorityActions: string[];
}

export function formatMonthLabel(monthKey: string): string {
  if (!monthKey || monthKey === 'ALL') return 'All Recorded Months';
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const dt = new Date(Date.UTC(year, monthIdx, 1));
  return dt.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatAsOfDayDate(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const weekday = dt.toLocaleDateString('en-GB', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return `${weekday} ${dd}/${mm}/${year}`;
}

export function computeMonthlyFacilityDigest(params: {
  cases: CaseItem[];
  maternalProfiles: MaternalProfile[];
  stock: StockItem[];
  waterPoints: WaterPoint[];
  welfareAlerts: WelfareAlert[];
  monthKey: string;
  outreachPost?: string;
  referenceIso?: string;
}): MonthlyFacilityDigest {
  const referenceIso = params.referenceIso || new Date().toISOString().slice(0, 10);
  const asOfDateLabel = formatAsOfDayDate(referenceIso);
  const monthKey = params.monthKey || referenceIso.slice(0, 7);
  const monthLabel = formatMonthLabel(monthKey);
  const outreachPostScope = params.outreachPost || 'All Outreach Posts';

  const scopedCases = params.cases.filter((c) => {
    const matchesPost =
      outreachPostScope === 'All Outreach Posts' || c.outreachPost === outreachPostScope;
    const matchesMonth =
      monthKey === 'ALL' || (typeof c.date === 'string' && c.date.startsWith(monthKey));
    return matchesPost && matchesMonth;
  });

  const totalCases = scopedCases.length;
  const communityManaged = scopedCases.filter(
    (c) => c.status === 'Community Managed' && !c.isUrgentReferral
  ).length;
  const referredCases = scopedCases.filter((c) => c.isUrgentReferral);
  const urgentReferrals = referredCases.length;

  let reachedFacility = 0;
  let notReachedFacility = 0;
  let overdue2PlusDays = 0;
  let attendedAtFacility = 0;
  let followedUpByChw = 0;
  let delayedArrivalsCount = 0;
  const delayedReasonCounts: Record<string, number> = {};

  for (const c of referredCases) {
    if (c.status !== 'Pending Facility Arrival') {
      reachedFacility += 1;
      attendedAtFacility += 1;
    } else {
      notReachedFacility += 1;
      if (getDaysElapsedSinceIsoDate(c.date, referenceIso) >= 2) {
        overdue2PlusDays += 1;
      }
    }
    if (c.status === 'Follow-up Completed') {
      followedUpByChw += 1;
    }
    if (c.delayedArrivalReason && c.delayedArrivalReason.trim()) {
      delayedArrivalsCount += 1;
      const key = c.delayedArrivalReason.trim();
      delayedReasonCounts[key] = (delayedReasonCounts[key] || 0) + 1;
    }
  }

  const delayedArrivalReasons = Object.entries(delayedReasonCounts)
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  let malariaTotal = 0;
  let malariaLocal = 0;
  let malariaTravelled = 0;
  let pneumoniaTotal = 0;
  let diarrhoeaTotal = 0;
  let malnutritionSam = 0;
  let malnutritionMam = 0;

  let teleConsultTotal = 0;
  let teleConsultAwaiting = 0;
  let teleConsultReviewed = 0;
  let teleConsultOverridden = 0;

  let birthCertRegistered = 0;
  let birthCertNotificationOnly = 0;
  let birthCertNotRegistered = 0;
  let schoolAgeEligible = 0;
  let schoolAttending = 0;
  let schoolNotAttending = 0;
  let caseAbuseFlagged = 0;

  const villageDiarrhoeaCounts: Record<string, number> = {};

  for (const c of scopedCases) {
    const condText = (c.conditions || []).join(' ').toLowerCase();
    const classText = (c.classification || '').toLowerCase();
    const combined = `${condText} ${classText}`;

    if (combined.includes('malaria')) {
      malariaTotal += 1;
      if (c.malariaTravelStatus === 'Travelled Case') {
        malariaTravelled += 1;
      } else {
        malariaLocal += 1;
      }
    }
    if (
      combined.includes('pneumonia') ||
      combined.includes('fast breathing') ||
      combined.includes('chest indrawing')
    ) {
      pneumoniaTotal += 1;
    }
    if (combined.includes('diarrhoea') || combined.includes('diarrhea')) {
      diarrhoeaTotal += 1;
      villageDiarrhoeaCounts[c.village] = (villageDiarrhoeaCounts[c.village] || 0) + 1;
    }
    if (combined.includes('sam') || combined.includes('severe acute malnutrition')) {
      malnutritionSam += 1;
    } else if (combined.includes('mam') || combined.includes('moderate acute malnutrition')) {
      malnutritionMam += 1;
    }

    if (c.teleConsult) {
      teleConsultTotal += 1;
      if (c.teleConsult.status === 'Awaiting Clinician Review') {
        teleConsultAwaiting += 1;
      } else {
        teleConsultReviewed += 1;
        if (c.teleConsult.clinicianDecision === 'Override / Downgrade') {
          teleConsultOverridden += 1;
        }
      }
    }

    if (c.birthCertificateStatus === 'Registered (Certificate Issued)') {
      birthCertRegistered += 1;
    } else if (c.birthCertificateStatus === 'Birth Notification Only') {
      birthCertNotificationOnly += 1;
    } else if (c.birthCertificateStatus === 'Not Registered') {
      birthCertNotRegistered += 1;
    }

    if (isSchoolGoingAge(undefined, c.age)) {
      schoolAgeEligible += 1;
      if (c.schoolGoingStatus === 'Attending School') {
        schoolAttending += 1;
      } else if (c.schoolGoingStatus === 'Not Attending School') {
        schoolNotAttending += 1;
      }
    }

    if (c.abuseFlagged) {
      caseAbuseFlagged += 1;
    }
  }

  const birthCertKnownTotal =
    birthCertRegistered + birthCertNotificationOnly + birthCertNotRegistered;
  const birthCertCoveragePct =
    birthCertKnownTotal > 0 ? Math.round((birthCertRegistered / birthCertKnownTotal) * 100) : 0;

  const targetAccounts =
    outreachPostScope === 'All Outreach Posts'
      ? CHW_ACCOUNTS
      : CHW_ACCOUNTS.filter((a) => a.outreachPost === outreachPostScope);

  const outreachBreakdown: OutreachPostBreakdown[] = targetAccounts.map((acc) => {
    const postCases = scopedCases.filter((c) => c.outreachPost === acc.outreachPost);
    return {
      outreachPost: acc.outreachPost.replace(' Outreach Post', ''),
      chwName: acc.fullName,
      totalCases: postCases.length,
      urgentReferrals: postCases.filter((c) => c.isUrgentReferral).length,
      malariaCount: postCases.filter((c) =>
        `${(c.conditions || []).join(' ')} ${c.classification}`.toLowerCase().includes('malaria')
      ).length,
      pneumoniaCount: postCases.filter((c) =>
        `${(c.conditions || []).join(' ')} ${c.classification}`
          .toLowerCase()
          .match(/pneumonia|fast breathing|chest indrawing/)
      ).length,
      diarrhoeaCount: postCases.filter((c) =>
        `${(c.conditions || []).join(' ')} ${c.classification}`.toLowerCase().includes('diarrh')
      ).length,
    };
  });

  // Maternal cohort metrics
  const scopedMaternal = params.maternalProfiles.filter(
    (m) => outreachPostScope === 'All Outreach Posts' || m.outreachPost === outreachPostScope
  );
  const activeMaternal = scopedMaternal.filter((m) => m.status === 'Active Pregnancy');
  const activePregnancies = activeMaternal.length;
  const highRiskPregnancies = activeMaternal.filter(
    (m) => getActiveHighRiskList(m.riskFactors).length > 0
  ).length;
  const urgentMaternalTasks = getActiveMaternalTasks(scopedMaternal, referenceIso).filter(
    (t) => t.isUrgent
  ).length;

  let monthlyAncVisits = 0;
  let totalMmsTabletsCumulative = 0;
  let takingMmsDailyCount = 0;
  let deliveriesTotal = 0;
  let liveBirthsTotal = 0;
  let facilityDeliveries = 0;
  let lowBirthWeightCount = 0;

  for (const m of scopedMaternal) {
    totalMmsTabletsCumulative += m.mmsCumulativeTablets || 0;
    if (m.status === 'Active Pregnancy' && m.safePregnancyPractices?.takingMmsDaily) {
      takingMmsDailyCount += 1;
    }
    const visitsInMonth = (m.visits || []).filter(
      (v) => monthKey === 'ALL' || (v.visitDate && v.visitDate.startsWith(monthKey))
    );
    monthlyAncVisits += visitsInMonth.length;

    if (m.deliveryOutcome) {
      const delDate = m.deliveryOutcome.deliveryDate || m.deliveryOutcome.recordedAt?.slice(0, 10);
      const matchesDelMonth = monthKey === 'ALL' || !delDate || delDate.startsWith(monthKey);
      if (matchesDelMonth) {
        deliveriesTotal += 1;
        liveBirthsTotal += m.deliveryOutcome.babiesAlive || 0;
        if (m.deliveryOutcome.placeOfDelivery === 'Health facility') {
          facilityDeliveries += 1;
        }
        for (const baby of m.deliveryOutcome.babies || []) {
          if (baby.lowBirthWeightFlag) lowBirthWeightCount += 1;
        }
      }
    }
  }

  // WASH & Commodity Stock
  const waterPointsTotal = params.waterPoints.length;
  const waterPointsFunctional = params.waterPoints.filter((w) => w.status === 'Functional').length;
  const impairedWaterPoints = params.waterPoints.filter((w) => w.status !== 'Functional');
  const waterPointsImpaired = impairedWaterPoints.length;
  const impairedWaterPointNames = impairedWaterPoints.map(
    (w) => `${w.name} (${w.nearestVillage} · ${w.status})`
  );
  const outbreakAlertVillages = Object.entries(villageDiarrhoeaCounts)
    .filter(([, count]) => count >= 3)
    .map(([village, count]) => `${village} (${count} cases)`);

  const outOfStockItems = params.stock
    .filter((s) => s.count === 0)
    .map((s) => `${s.name} (0 ${s.unit})`);
  const lowStockItems = params.stock
    .filter((s) => s.count > 0 && s.count <= Math.max(2, Math.ceil(s.max * 0.25)))
    .map((s) => `${s.name} (${s.count}/${s.max})`);

  // Anonymised Safeguarding counts (STRICTLY AGGREGATE — zero PII)
  const alertInjuryCount = params.welfareAlerts.filter(
    (w) => w.alertCategory !== 'educational_neglect'
  ).length;
  const alertNeglectCount = params.welfareAlerts.filter(
    (w) => w.alertCategory === 'educational_neglect'
  ).length;
  const anonymisedInjuryAlerts = Math.max(alertInjuryCount, caseAbuseFlagged);
  const anonymisedNeglectAlerts = Math.max(alertNeglectCount, schoolNotAttending);

  // Executive Narrative (UK English, concise clinical prose)
  const referralRatePct =
    totalCases > 0 ? Math.round((urgentReferrals / totalCases) * 100) : 0;
  const malariaSharePct =
    totalCases > 0 ? Math.round((malariaTotal / totalCases) * 100) : 0;

  const executiveNarrative =
    totalCases === 0
      ? `No new paediatric encounters were logged under ${outreachPostScope} for ${monthLabel}. Ongoing maternal cohort care (${activePregnancies} active pregnancies), catchment water-point monitoring (${waterPointsFunctional}/${waterPointsTotal} functional), and facility stock balances are summarised for Kasama District Health Office review.`
      : `During ${monthLabel}, ${outreachPostScope === 'All Outreach Posts' ? 'Kasakula Rural Health Centre and its four outreach posts' : outreachPostScope} managed ${totalCases} paediatric iCCM encounters (${communityManaged} community-managed; ${urgentReferrals} urgent referrals, ${referralRatePct}%). Malaria remained the leading diagnosis (${malariaTotal} cases, ${malariaSharePct}%), followed by pneumonia/ARI (${pneumoniaTotal}) and acute diarrhoea (${diarrhoeaTotal}). Referral completion stands at ${reachedFacility}/${urgentReferrals} arriving at facility, with ${overdue2PlusDays} overdue >=2 days requiring immediate CHW household tracing.`;

  const paediatricNarrative =
    totalCases === 0
      ? `No new paediatric clinical encounters recorded in ${monthLabel}. Routine CHW outreach surveillance remains active across Chilengwa Lesa, Mulenga, Lukupa, and Kapongolo outreach posts.`
      : `Of ${malariaTotal} confirmed malaria cases, ${malariaLocal} were local transmissions and ${malariaTravelled} were travelled cases, guiding targeted vector control. Acute malnutrition screening identified ${malnutritionSam} SAM and ${malnutritionMam} MAM children enrolled on local nutrition counselling. ${
          teleConsultTotal > 0
            ? `CHWs initiated ${teleConsultTotal} Clinician Tele-Consult sense-check(s) (${teleConsultReviewed} reviewed by facility staff, ${teleConsultOverridden} downgraded/adjusted, ${teleConsultAwaiting} awaiting review), strengthening safe task-shifting offline.`
            : 'No doubtful iCCM classifications required clinician tele-consult override this period.'
        }${
          delayedArrivalsCount > 0
            ? ` ${delayedArrivalsCount} overdue referral(s) arrived late with recorded barrier(s): ${delayedArrivalReasons
                .slice(0, 3)
                .map((r) => `${r.reason} (${r.count})`)
                .join(', ')}.`
            : ''
        }`;

  const maternalNarrative = `Kasakula RHC is currently monitoring ${activePregnancies} active pregnancies across its catchment, including ${highRiskPregnancies} high-risk pregnancies and ${urgentMaternalTasks} urgent maternal/newborn follow-up task(s). CHWs completed ${monthlyAncVisits} antenatal home contacts during ${monthLabel}, with ${takingMmsDailyCount}/${activePregnancies} active mothers taking daily UNIMMAP MMS (${totalMmsTabletsCumulative.toLocaleString()} tablets cumulatively dispensed to prevent anaemia and stunting). ${
    deliveriesTotal > 0
      ? `${deliveriesTotal} delivery outcome(s) were recorded (${liveBirthsTotal} live births; ${facilityDeliveries} at health facility; ${lowBirthWeightCount} low birth weight <2.5 kg flagged for Kangaroo Mother Care).`
      : 'No new deliveries closed in this reporting window; birth-preparedness planning continues for third-trimester mothers.'
  }`;

  const washStockNarrative = `Environmental surveillance recorded ${waterPointsFunctional} of ${waterPointsTotal} monitored catchment water points as functional${
    waterPointsImpaired > 0
      ? `, while ${waterPointsImpaired} point(s) require remediation (${impairedWaterPointNames.join('; ')})`
      : ''
  }. ${
    outbreakAlertVillages.length > 0
      ? `Cluster alert: ${outbreakAlertVillages.join(', ')} exceeded >=3 diarrhoea cases, warranting borehole chlorination and ORS surge support.`
      : 'No village crossed the >=3 diarrhoea outbreak threshold in this period.'
  } Commodity audit shows ${
    outOfStockItems.length > 0
      ? `${outOfStockItems.length} stockout(s) (${outOfStockItems.join(', ')})`
      : 'zero complete stockouts'
  }${lowStockItems.length > 0 ? ` and ${lowStockItems.length} low-stock line(s) (${lowStockItems.join(', ')})` : ''}.`;

  const safeguardingNarrative = `To uphold statutory child rights under Zambia's free education and civil registration policies, birth registration coverage among assessed children with recorded status is ${birthCertCoveragePct}% (${birthCertRegistered} certificates issued, ${birthCertNotificationOnly} notification-only, ${birthCertNotRegistered} unregistered). Among ${schoolAgeEligible} school-age children (>=6 years), ${schoolAttending} are attending school and ${schoolNotAttending} are out of school. Aggregate anonymised safeguarding logs record ${anonymisedInjuryAlerts} suspected physical harm alert(s) and ${anonymisedNeglectAlerts} educational neglect follow-up(s); all child identifiers are strictly withheld from CHW devices and district reports.`;

  const priorityActions: string[] = [];
  if (overdue2PlusDays > 0) {
    priorityActions.push(
      `Trace ${overdue2PlusDays} overdue urgent paediatric referral(s) (>=2 days without facility arrival) via village CHWs and confirm clinical disposition.`
    );
  }
  if (delayedArrivalsCount > 0) {
    const topBarrierSummary = delayedArrivalReasons
      .slice(0, 2)
      .map((r) => `${r.reason} (${r.count})`)
      .join('; ');
    priorityActions.push(
      `Address leading referral delay barrier(s) recorded at Kasakula RHC (${topBarrierSummary}) through community transport planning and caregiver sensitisation.`
    );
  }
  if (outOfStockItems.length > 0 || lowStockItems.length > 0) {
    const items = [...outOfStockItems, ...lowStockItems].slice(0, 3).join(', ');
    priorityActions.push(
      `Request Kasama DHO emergency pharmacy replenishment for depleted/low commodities: ${items}.`
    );
  }
  if (waterPointsImpaired > 0 || outbreakAlertVillages.length > 0) {
    priorityActions.push(
      `Deploy DHO Environmental Health Tech for water-point chlorination/repair (${impairedWaterPointNames[0] || outbreakAlertVillages[0]}).`
    );
  }
  if (urgentMaternalTasks > 0 || highRiskPregnancies > 0) {
    priorityActions.push(
      `Prioritise facility ANC dating and skilled delivery transport planning for ${highRiskPregnancies} high-risk and ${urgentMaternalTasks} urgent maternal/PNC case(s).`
    );
  }
  if (anonymisedInjuryAlerts > 0 || birthCertNotRegistered > 0 || schoolNotAttending > 0) {
    priorityActions.push(
      `Coordinate with Kasama MCDSS & Civic Registration desk on ${birthCertNotRegistered} unregistered birth(s) and ${schoolNotAttending} out-of-school child(ren) while preserving victim confidentiality.`
    );
  }
  if (priorityActions.length === 0) {
    priorityActions.push(
      'Maintain weekly DHIS2 register verification prior to the 4th-of-month MoH submission cutoff and sustain MMS/iCCM stock buffers.'
    );
  }

  return {
    monthKey,
    monthLabel,
    outreachPostScope,
    generatedDate: referenceIso,
    asOfDateLabel,
    totalCases,
    communityManaged,
    urgentReferrals,
    reachedFacility,
    notReachedFacility,
    overdue2PlusDays,
    attendedAtFacility,
    followedUpByChw,
    delayedArrivalsCount,
    delayedArrivalReasons,
    malariaTotal,
    malariaLocal,
    malariaTravelled,
    pneumoniaTotal,
    diarrhoeaTotal,
    malnutritionSam,
    malnutritionMam,
    teleConsultTotal,
    teleConsultAwaiting,
    teleConsultReviewed,
    teleConsultOverridden,
    outreachBreakdown,
    activePregnancies,
    highRiskPregnancies,
    urgentMaternalTasks,
    monthlyAncVisits,
    totalMmsTabletsCumulative,
    takingMmsDailyCount,
    deliveriesTotal,
    liveBirthsTotal,
    facilityDeliveries,
    lowBirthWeightCount,
    waterPointsTotal,
    waterPointsFunctional,
    waterPointsImpaired,
    impairedWaterPointNames,
    outbreakAlertVillages,
    outOfStockItems,
    lowStockItems,
    birthCertRegistered,
    birthCertNotificationOnly,
    birthCertNotRegistered,
    birthCertCoveragePct,
    schoolAgeEligible,
    schoolAttending,
    schoolNotAttending,
    anonymisedInjuryAlerts,
    anonymisedNeglectAlerts,
    executiveNarrative,
    paediatricNarrative,
    maternalNarrative,
    washStockNarrative,
    safeguardingNarrative,
    priorityActions: priorityActions.slice(0, 4),
  };
}

function makeTextRun(
  text: string,
  opts: { size?: number; color?: string; bold?: boolean; italics?: boolean } = {}
): TextRun {
  return new TextRun({
    text,
    font: 'Calibri',
    size: opts.size ?? 19,
    color: opts.color ?? SLATE_800,
    bold: opts.bold,
    italics: opts.italics,
  });
}

function makeSectionTitle(title: string, pageBreakBefore = false): Paragraph {
  return new Paragraph({
    pageBreakBefore,
    spacing: { before: pageBreakBefore ? 0 : 120, after: 65 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: BRAND_TEAL_ACCENT },
    },
    children: [makeTextRun(title, { size: 22, bold: true, color: BRAND_TEAL })],
  });
}

function makeBodyParagraph(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 15, after: 80, line: 250 },
    children: [makeTextRun(text, { size: 19, color: SLATE_800 })],
  });
}

function makeCompactTable(
  headers: string[],
  rows: string[][],
  columnWidthsPct?: number[]
): Table {
  const tableRows: TableRow[] = [];

  tableRows.push(
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: headers.map((h, idx) =>
        new TableCell({
          width: columnWidthsPct?.[idx]
            ? { size: columnWidthsPct[idx], type: WidthType.PERCENTAGE }
            : undefined,
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: BRAND_TEAL },
          margins: { top: 55, bottom: 55, left: 85, right: 85 },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: BRAND_TEAL },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: BRAND_TEAL },
            left: { style: BorderStyle.SINGLE, size: 4, color: BRAND_TEAL },
            right: { style: BorderStyle.SINGLE, size: 4, color: BRAND_TEAL },
          },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [makeTextRun(h, { size: 17, bold: true, color: 'FFFFFF' })],
            }),
          ],
        })
      ),
    })
  );

  rows.forEach((cells, rIdx) => {
    const fill = rIdx % 2 === 0 ? 'FFFFFF' : SLATE_50;
    tableRows.push(
      new TableRow({
        cantSplit: true,
        children: cells.map((val, idx) =>
          new TableCell({
            width: columnWidthsPct?.[idx]
              ? { size: columnWidthsPct[idx], type: WidthType.PERCENTAGE }
              : undefined,
            shading: { type: ShadingType.CLEAR, color: 'auto', fill },
            margins: { top: 48, bottom: 48, left: 85, right: 85 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [
                  makeTextRun(val, {
                    size: 17,
                    color: SLATE_800,
                    bold: idx === 0,
                  }),
                ],
              }),
            ],
          })
        ),
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: tableRows,
  });
}

function makeKpiStrip(
  cards: Array<{ label: string; value: string; sub: string; fill: string; valueColor?: string }>
): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: cards.map((card) =>
          new TableCell({
            width: { size: Math.floor(100 / cards.length), type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: card.fill },
            margins: { top: 70, bottom: 70, left: 85, right: 85 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              bottom: { style: BorderStyle.SINGLE, size: 8, color: BRAND_TEAL_ACCENT },
              left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 18 },
                children: [makeTextRun(card.label.toUpperCase(), { size: 14, bold: true, color: SLATE_600 })],
              }),
              new Paragraph({
                spacing: { before: 0, after: 12 },
                children: [
                  makeTextRun(card.value, {
                    size: 25,
                    bold: true,
                    color: card.valueColor || BRAND_TEAL,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [makeTextRun(card.sub, { size: 15, color: SLATE_600 })],
              }),
            ],
          })
        ),
      }),
    ],
  });
}

export function buildMonthlyReportDocument(
  digest: MonthlyFacilityDigest,
  coatOfArmsBytes?: Uint8Array | null
): Document {
  const bannerTextParagraphs = [
    new Paragraph({
      spacing: { before: 0, after: 30 },
      children: [
        makeTextRun('KASAKULA RURAL HEALTH CENTRE  ·  KASAMA DISTRICT HEALTH OFFICE', {
          size: 16,
          bold: true,
          color: '99F6E4',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 30 },
      children: [
        makeTextRun(`Monthly Facility Health Report — ${digest.monthLabel}`, {
          size: 27,
          bold: true,
          color: 'FFFFFF',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 0, after: 0 },
      children: [
        makeTextRun(
          `Republic of Zambia · Ministry of Health  ·  District Health Meeting Brief  ·  Scope: ${digest.outreachPostScope}`,
          { size: 16, color: 'E2E8F0' }
        ),
      ],
    }),
  ];

  const headerCells: TableCell[] = [];
  if (coatOfArmsBytes && coatOfArmsBytes.byteLength > 0) {
    headerCells.push(
      new TableCell({
        width: { size: 14, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FFFFFF' },
        margins: { top: 80, bottom: 80, left: 80, right: 80 },
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: BRAND_TEAL },
          bottom: { style: BorderStyle.SINGLE, size: 18, color: BRAND_TEAL_ACCENT },
          left: { style: BorderStyle.SINGLE, size: 6, color: BRAND_TEAL },
          right: { style: BorderStyle.NONE, size: 0, color: BRAND_TEAL },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [
              new ImageRun({
                type: 'png',
                data: coatOfArmsBytes,
                transformation: {
                  width: 54,
                  height: 62,
                },
              }),
            ],
          }),
        ],
      })
    );
  }

  headerCells.push(
    new TableCell({
      width: {
        size: coatOfArmsBytes && coatOfArmsBytes.byteLength > 0 ? 86 : 100,
        type: WidthType.PERCENTAGE,
      },
      verticalAlign: VerticalAlign.CENTER,
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: BRAND_TEAL },
      margins: { top: 115, bottom: 115, left: 160, right: 160 },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: BRAND_TEAL },
        bottom: { style: BorderStyle.SINGLE, size: 18, color: BRAND_TEAL_ACCENT },
        left: { style: BorderStyle.NONE, size: 0, color: BRAND_TEAL },
        right: { style: BorderStyle.NONE, size: 0, color: BRAND_TEAL },
      },
      children: bannerTextParagraphs,
    })
  );

  const headerBanner = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: headerCells,
      }),
    ],
  });

  const page1Kpis = makeKpiStrip([
    {
      label: 'Paediatric Cases',
      value: String(digest.totalCases),
      sub: `${digest.communityManaged} community-managed`,
      fill: BRAND_TEAL_TINT,
    },
    {
      label: 'Urgent Referrals',
      value: `${digest.reachedFacility}/${digest.urgentReferrals}`,
      sub:
        digest.overdue2PlusDays > 0
          ? `${digest.overdue2PlusDays} overdue >=2 days`
          : '0 overdue >=2 days',
      fill: digest.overdue2PlusDays > 0 ? ROSE_TINT : EMERALD_TINT,
      valueColor: digest.overdue2PlusDays > 0 ? 'BE123C' : '047857',
    },
    {
      label: 'Active ANC Cohort',
      value: String(digest.activePregnancies),
      sub: `${digest.highRiskPregnancies} high-risk · ${digest.urgentMaternalTasks} urgent`,
      fill: SLATE_50,
    },
    {
      label: 'WASH & Stock Alerts',
      value: String(digest.waterPointsImpaired + digest.outOfStockItems.length),
      sub: `${digest.outOfStockItems.length} stockouts · ${digest.waterPointsImpaired} WASH`,
      fill:
        digest.waterPointsImpaired + digest.outOfStockItems.length > 0 ? AMBER_TINT : EMERALD_TINT,
      valueColor:
        digest.waterPointsImpaired + digest.outOfStockItems.length > 0 ? 'B45309' : '047857',
    },
  ]);

  const clinicalRows: string[][] = [
    [
      'Malaria (RDT Confirmed)',
      String(digest.malariaTotal),
      `${digest.malariaLocal} local transmission · ${digest.malariaTravelled} travelled case(s)`,
    ],
    [
      'Pneumonia / ARI',
      String(digest.pneumoniaTotal),
      'Includes fast breathing & chest indrawing referrals',
    ],
    [
      'Acute Diarrhoea',
      String(digest.diarrhoeaTotal),
      digest.outbreakAlertVillages.length > 0
        ? `Cluster alert: ${digest.outbreakAlertVillages.join(', ')}`
        : 'Below >=3/village outbreak threshold',
    ],
    [
      'Malnutrition (SAM / MAM)',
      `${digest.malnutritionSam} / ${digest.malnutritionMam}`,
      'RUTF / local Kasama nutrition counselling enrolled',
    ],
    [
      'Referral Completion & Tracing',
      `${digest.reachedFacility} / ${digest.urgentReferrals}`,
      `${digest.followedUpByChw} CHW follow-ups done · ${digest.overdue2PlusDays} overdue >=2d`,
    ],
    [
      'Delayed Referral Arrivals',
      String(digest.delayedArrivalsCount),
      digest.delayedArrivalReasons.length > 0
        ? digest.delayedArrivalReasons
            .slice(0, 3)
            .map((r) => `${r.reason} (${r.count})`)
            .join('; ')
        : 'No late-arrival barriers logged this period',
    ],
    [
      'Tele-Consult Sense-Checks',
      String(digest.teleConsultTotal),
      `${digest.teleConsultReviewed} reviewed (${digest.teleConsultOverridden} adjusted) · ${digest.teleConsultAwaiting} pending`,
    ],
  ];

  const postRows = digest.outreachBreakdown.map((p) => [
    p.outreachPost,
    p.chwName,
    String(p.totalCases),
    String(p.malariaCount),
    String(p.pneumoniaCount),
    String(p.urgentReferrals),
  ]);

  // PAGE 2 Elements
  const maternalStrip = makeKpiStrip([
    {
      label: 'ANC Contacts (Month)',
      value: String(digest.monthlyAncVisits),
      sub: `${digest.activePregnancies} active mothers`,
      fill: BRAND_TEAL_TINT,
    },
    {
      label: 'Daily UNIMMAP MMS',
      value: `${digest.takingMmsDailyCount}/${digest.activePregnancies}`,
      sub: `${digest.totalMmsTabletsCumulative.toLocaleString()} tablets cumulatively`,
      fill: EMERALD_TINT,
      valueColor: '047857',
    },
    {
      label: 'Deliveries / Live Births',
      value: `${digest.deliveriesTotal} / ${digest.liveBirthsTotal}`,
      sub: `${digest.facilityDeliveries} facility · ${digest.lowBirthWeightCount} LBW (<2.5kg)`,
      fill: SLATE_50,
    },
  ]);

  const washStockRows: string[][] = [
    [
      'Catchment Water Points (WASH)',
      `${digest.waterPointsFunctional}/${digest.waterPointsTotal} Functional`,
      digest.impairedWaterPointNames.length > 0
        ? digest.impairedWaterPointNames.join('; ')
        : 'All monitored boreholes & kiosks operating normally',
    ],
    [
      'Essential Commodity Stock',
      digest.outOfStockItems.length > 0
        ? `${digest.outOfStockItems.length} Out of Stock`
        : 'No Zero-Stockouts',
      [
        digest.outOfStockItems.length > 0 ? `Zero: ${digest.outOfStockItems.join(', ')}` : '',
        digest.lowStockItems.length > 0 ? `Low: ${digest.lowStockItems.join(', ')}` : '',
      ]
        .filter(Boolean)
        .join(' | ') || 'RDT, ACT, Amoxicillin, ORS, Zinc & MMS adequately buffered',
    ],
  ];

  const rightsStrip = makeKpiStrip([
    {
      label: 'Birth Certificates',
      value: `${digest.birthCertCoveragePct}%`,
      sub: `${digest.birthCertRegistered} issued · ${digest.birthCertNotRegistered} unreg.`,
      fill: BRAND_TEAL_TINT,
    },
    {
      label: 'School Attendance (>=6y)',
      value:
        digest.schoolAgeEligible > 0
          ? `${digest.schoolAttending}/${digest.schoolAgeEligible}`
          : '0 >=6y',
      sub: `${digest.schoolNotAttending} not attending`,
      fill: digest.schoolNotAttending > 0 ? AMBER_TINT : EMERALD_TINT,
      valueColor: digest.schoolNotAttending > 0 ? 'B45309' : '047857',
    },
    {
      label: 'Injury Alerts (Anon.)',
      value: String(digest.anonymisedInjuryAlerts),
      sub: 'No PII retained on device',
      fill: digest.anonymisedInjuryAlerts > 0 ? ROSE_TINT : SLATE_50,
      valueColor: digest.anonymisedInjuryAlerts > 0 ? 'BE123C' : SLATE_900,
    },
    {
      label: 'Educ. Neglect Flags',
      value: String(digest.anonymisedNeglectAlerts),
      sub: 'MCDSS aggregate follow-up',
      fill: digest.anonymisedNeglectAlerts > 0 ? AMBER_TINT : SLATE_50,
      valueColor: digest.anonymisedNeglectAlerts > 0 ? 'B45309' : SLATE_900,
    },
  ]);

  const actionParagraphs = digest.priorityActions.map(
    (act, idx) =>
      new Paragraph({
        spacing: { before: 20, after: 45, line: 245 },
        indent: { left: 200 },
        children: [
          makeTextRun(`${idx + 1}. `, { size: 18, bold: true, color: BRAND_TEAL }),
          makeTextRun(act, { size: 18, color: SLATE_800 }),
        ],
      })
  );

  const signOffTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          'Prepared By (Kasakula RHC In-Charge): _____________________',
          'Reviewed By (Kasama DHO Meeting): _____________________',
          `Period: ${digest.monthKey}`,
        ].map((txt, idx) =>
          new TableCell({
            width: { size: idx === 2 ? 20 : 40, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: SLATE_50 },
            margins: { top: 65, bottom: 65, left: 90, right: 90 },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
              right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
            },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0 },
                children: [makeTextRun(txt, { size: 16, color: SLATE_600 })],
              }),
            ],
          })
        ),
      }),
    ],
  });

  return new Document({
    title: `Monthly Facility Health Report — ${digest.monthLabel}`,
    creator: 'Kasakula Rural Health Centre (Ministry of Health · Kasama DHO)',
    description: `Monthly District Health Meeting Brief for ${digest.monthLabel}`,
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 640,
              right: 720,
              bottom: 640,
              left: 720,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
                },
                spacing: { before: 40 },
                children: [
                  makeTextRun(
                    `Republic of Zambia · Ministry of Health  ·  Kasakula RHC (${digest.monthLabel})  ·  Page `,
                    { size: 15, color: SLATE_600 }
                  ),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: 'Calibri',
                    size: 15,
                    bold: true,
                    color: BRAND_TEAL,
                  }),
                  makeTextRun(' of ', { size: 15, color: SLATE_600 }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: 'Calibri',
                    size: 15,
                    bold: true,
                    color: BRAND_TEAL,
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          // === PAGE 1 ===
          headerBanner,
          new Paragraph({ spacing: { before: 65, after: 0 }, children: [] }),
          page1Kpis,
          makeSectionTitle(`1. Executive Summary as of ${digest.asOfDateLabel}`),
          makeBodyParagraph(digest.executiveNarrative),
          makeSectionTitle('2. Paediatric iCCM Caseload, Referrals & Tele-Consults'),
          makeBodyParagraph(digest.paediatricNarrative),
          makeCompactTable(
            ['Clinical Indicator', 'Count / Ratio', 'Operational Note'],
            clinicalRows,
            [30, 16, 54]
          ),
          new Paragraph({
            spacing: { before: 85, after: 40 },
            children: [
              makeTextRun('Outreach Post Breakdown', { size: 18, bold: true, color: BRAND_TEAL }),
            ],
          }),
          makeCompactTable(
            ['Outreach Post', 'Assigned CHW', 'Cases', 'Malaria', 'Pneumonia', 'Urgent Ref.'],
            postRows.length > 0
              ? postRows
              : [['No outreach posts', '—', '0', '0', '0', '0']],
            [24, 24, 12, 13, 14, 13]
          ),

          // === PAGE 2 (EXPLICIT BREAK FOR CLEAN 2-PAGE LAYOUT) ===
          makeSectionTitle('3. Maternal Health, ANC & Stunting Prevention (UNIMMAP MMS)', true),
          makeBodyParagraph(digest.maternalNarrative),
          maternalStrip,
          makeSectionTitle('4. Environmental Health (WASH) & Commodity Stock Health'),
          makeBodyParagraph(digest.washStockNarrative),
          makeCompactTable(
            ['Domain', 'Status', 'Key Findings / Facilities Affected'],
            washStockRows,
            [26, 22, 52]
          ),
          makeSectionTitle('5. Child Rights, Birth Registration & Safeguarding (Anonymised)'),
          makeBodyParagraph(digest.safeguardingNarrative),
          rightsStrip,
          makeSectionTitle('6. Priority Actions for Kasama District Health Meeting'),
          ...actionParagraphs,
          new Paragraph({ spacing: { before: 65, after: 0 }, children: [] }),
          signOffTable,
        ],
      },
    ],
  });
}

export async function buildMonthlyReportDocxAttachment(
  digest: MonthlyFacilityDigest,
  coatOfArmsOverride?: Uint8Array | null
): Promise<EmailAttachment> {
  const coatOfArms =
    coatOfArmsOverride !== undefined
      ? coatOfArmsOverride
      : await loadZambiaCoatOfArmsBytes();
  const doc = buildMonthlyReportDocument(digest, coatOfArms);
  const contentBase64 = await Packer.toBase64String(doc);
  const safeScope = digest.outreachPostScope.replace(/[^a-zA-Z0-9]+/g, '_');
  return {
    filename: `Kasakula_RHC_Monthly_Facility_Report_${safeScope}_${digest.monthKey}.docx`,
    mimeType: DOCX_MIME,
    contentBase64,
  };
}

export async function downloadMonthlyReportDocx(params: {
  cases: CaseItem[];
  maternalProfiles: MaternalProfile[];
  stock: StockItem[];
  waterPoints: WaterPoint[];
  welfareAlerts: WelfareAlert[];
  monthKey: string;
  outreachPost?: string;
}): Promise<{ filename: string; digest: MonthlyFacilityDigest }> {
  const digest = computeMonthlyFacilityDigest(params);
  const coatOfArms = await loadZambiaCoatOfArmsBytes();
  const doc = buildMonthlyReportDocument(digest, coatOfArms);
  const blob = await Packer.toBlob(doc);
  const safeScope = digest.outreachPostScope.replace(/[^a-zA-Z0-9]+/g, '_');
  const filename = `Kasakula_RHC_Monthly_Facility_Report_${safeScope}_${digest.monthKey}.docx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return { filename, digest };
}

export async function createMonthlyReportEmailPayload(params: {
  cases: CaseItem[];
  maternalProfiles: MaternalProfile[];
  stock: StockItem[];
  waterPoints: WaterPoint[];
  welfareAlerts: WelfareAlert[];
  monthKey?: string;
  outreachPost?: string;
  coatOfArmsOverride?: Uint8Array | null;
}): Promise<PendingEmailAlert> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const monthKey = params.monthKey || todayIso.slice(0, 7);
  const digest = computeMonthlyFacilityDigest({
    ...params,
    monthKey,
    referenceIso: todayIso,
  });
  const docxAttachment = await buildMonthlyReportDocxAttachment(
    digest,
    params.coatOfArmsOverride
  );

  return {
    id: `MONTHLY-RPT-${monthKey}-${Math.floor(1000 + Math.random() * 9000)}`,
    alertType: 'monthly_facility_report',
    recipient: 'wonganii@wong-zulu.guru',
    subject: `Monthly Facility Health Report (${digest.monthLabel}) — Kasakula RHC · Kasama DHO`,
    village: 'Kasakula RHC Catchment',
    summaryText: `2-Page Monthly District Health Meeting Narrative Report (${digest.monthLabel})`,
    bodyText: [
      `KASAKULA RURAL HEALTH CENTRE · KASAMA DISTRICT HEALTH OFFICE`,
      `MONTHLY FACILITY HEALTH REPORT — ${digest.monthLabel.toUpperCase()}`,
      '========================================================================',
      `Republic of Zambia · Ministry of Health`,
      `Scope: ${digest.outreachPostScope}  |  As of: ${digest.asOfDateLabel}`,
      `Attachment: ${docxAttachment.filename} (2-Page Formatted District Meeting Brief)`,
      '',
      `1. EXECUTIVE SUMMARY AS OF ${digest.asOfDateLabel.toUpperCase()}`,
      digest.executiveNarrative,
      '',
      '2. PAEDIATRIC iCCM & TELE-CONSULTS',
      digest.paediatricNarrative,
      ...(digest.delayedArrivalReasons.length > 0
        ? [
            `Delayed Arrival Barriers (${digest.delayedArrivalsCount}): ${digest.delayedArrivalReasons
              .map((r) => `${r.reason} (${r.count})`)
              .join('; ')}`,
          ]
        : []),
      '',
      '3. MATERNAL HEALTH & STUNTING PREVENTION (ANC / MMS)',
      digest.maternalNarrative,
      '',
      '4. WASH & COMMODITY STOCK',
      digest.washStockNarrative,
      '',
      '5. CHILD RIGHTS & SAFEGUARDING (ANONYMISED AGGREGATES)',
      digest.safeguardingNarrative,
      '',
      '6. PRIORITY ACTIONS FOR KASAMA DISTRICT HEALTH MEETING',
      ...digest.priorityActions.map((a, idx) => `${idx + 1}. ${a}`),
    ].join('\n'),
    attachments: [docxAttachment],
    status: 'pending_confirmation',
  };
}
