import { VILLAGE_CODE_MAP, VILLAGE_COORDS } from '../data/kasamaData';
import {
  ActPlan,
  CaseItem,
  ClinicalSummary,
  Dhis2DataValueSetPayload,
  NarrativeExtractionResult,
  NutritionFoodItem,
  NutritionRecipe,
  NutritionRecommendationPlan,
  ParsedProfile,
  PatientRecord,
  PendingEmailAlert,
  PreReferralRasPlan,
  RecentMalariaHistoryMatch,
  StockItem,
  VisitRecord,
  WaterPoint,
  WelfareAlert,
} from '../types/aura';

export function normalizeVillageName(
  raw?: string,
  fallback = 'Chiba Village'
): string {
  const clean = (raw || '').trim().replace(/[.,;:!?]+$/, '');
  if (!clean) return fallback;
  const lower = clean.toLowerCase();
  if (lower.includes('lukupa') || lower.includes('zone 1')) return 'Lukupa Village';
  if (lower.includes('chiba') || lower.includes('zone 2')) return 'Chiba Village';
  if (lower.includes('milima') || lower.includes('zone 3')) return 'Milima Village';
  if (lower.includes('mulenga') || lower.includes('zone 4')) return 'Mulenga Village';
  if (lower.includes('kampamba')) return 'Kampamba Village';
  if (lower.includes('kapongolo')) return 'Kapongolo Village';

  const titled = clean
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
  if (/\b(village|town|compound|ward|settlement|camp|section|farm)\b/i.test(titled)) {
    return titled;
  }
  return `${titled} Village`;
}

export function generateNewPatientId(
  village: string,
  patientRecords: PatientRecord[]
): string {
  const normalizedVillage = normalizeVillageName(village);
  const dynamicCode = normalizedVillage
    .replace(/\b(village|town|compound|ward|settlement|camp)\b/gi, '')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 3)
    .toUpperCase();
  const villageCode =
    VILLAGE_CODE_MAP[normalizedVillage] || (dynamicCode.length >= 2 ? dynamicCode : 'KAS');
  let maxSerial = patientRecords.length;
  for (const rec of patientRecords) {
    const match = rec.patientId.match(/-(\d{4,})$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxSerial) {
        maxSerial = n;
      }
    }
  }
  const nextSerial = String(maxSerial + 1).padStart(4, '0');
  return `AURA-2026-KAS-${villageCode}-${nextSerial}`;
}

function parseAgeMonthsFromDisplay(ageStr = ''): number | null {
  const lower = ageStr.toLowerCase();
  const parenMatch = lower.match(/\((\d+)\s*m\)/);
  if (parenMatch) return parseInt(parenMatch[1], 10);
  const yrMatch = lower.match(/(\d+)\s*yr/);
  const moMatch = lower.match(/(\d+)\s*mo/);
  if (yrMatch) {
    return parseInt(yrMatch[1], 10) * 12 + (moMatch ? parseInt(moMatch[1], 10) : 0);
  }
  if (moMatch) return parseInt(moMatch[1], 10);
  return null;
}

export function isSchoolGoingAge(ageMonths?: number, ageDisplay?: string): boolean {
  if (typeof ageMonths === 'number' && Number.isFinite(ageMonths) && ageMonths > 0) {
    return ageMonths >= 72; // 6+ years (primary/free basic school age in Zambia)
  }
  const parsed = parseAgeMonthsFromDisplay(ageDisplay || '');
  return parsed !== null && parsed >= 72;
}

export function findMatchingPatientCandidates(
  extraction: Pick<NarrativeExtractionResult, 'childName' | 'gender' | 'ageMonths' | 'village'>,
  patientRecords: PatientRecord[]
): PatientRecord[] {
  const cleanName = extraction.childName.trim().toLowerCase();
  if (!cleanName || cleanName === 'unregistered child' || cleanName === 'unknown child') {
    return [];
  }

  const nameTokens = cleanName.split(/\s+/).filter(Boolean);
  const firstToken = nameTokens[0] || '';
  const targetVillage = normalizeVillageName(extraction.village);

  const scored: Array<{ record: PatientRecord; score: number }> = [];

  for (const record of patientRecords) {
    const recLower = record.childName.trim().toLowerCase();
    const recTokens = recLower.split(/\s+/).filter(Boolean);
    const recFirst = recTokens[0] || '';
    const recVillage = normalizeVillageName(record.village);

    let nameScore = 0;
    if (recLower === cleanName) {
      nameScore = 100;
    } else if (
      nameTokens.length >= 2 &&
      recTokens.length >= 2 &&
      nameTokens.every((tok) => recTokens.includes(tok))
    ) {
      nameScore = 90;
    } else if (nameTokens.length === 1 && recFirst === firstToken && recVillage === targetVillage) {
      nameScore = 75;
    } else if (
      nameTokens.length === 1 &&
      firstToken.length >= 3 &&
      recFirst === firstToken
    ) {
      nameScore = 58;
    } else if (
      firstToken.length >= 3 &&
      recFirst === firstToken &&
      recVillage === targetVillage &&
      record.gender === extraction.gender
    ) {
      nameScore = 60;
    }

    if (nameScore === 0) continue;

    let bonus = 0;
    if (recVillage === targetVillage) bonus += 15;
    if (record.gender === extraction.gender) bonus += 10;
    const recAgeMonths = parseAgeMonthsFromDisplay(record.age);
    if (recAgeMonths !== null && Math.abs(recAgeMonths - extraction.ageMonths) <= 6) {
      bonus += 10;
    }

    scored.push({ record, score: nameScore + bonus });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((item) => item.record);
}

export function resolvePatientIdentity(
  childName: string,
  village: string,
  patientRecords: PatientRecord[]
): {
  patientId: string;
  isReturnPatient: boolean;
  priorVisits: VisitRecord[];
} {
  const normalizedVillage = normalizeVillageName(village);
  const cleanName = childName.trim().toLowerCase();
  if (cleanName && cleanName !== 'unregistered child' && cleanName !== 'unknown child') {
    const existing = patientRecords.find((p) => {
      const existingLower = p.childName.toLowerCase();
      if (existingLower === cleanName) return true;
      // Match first-name-only narration only if in the same catchment village
      const isSingleToken = !cleanName.includes(' ');
      if (
        isSingleToken &&
        existingLower.startsWith(`${cleanName} `) &&
        normalizeVillageName(p.village) === normalizedVillage
      ) {
        return true;
      }
      return false;
    });
    if (existing) {
      return {
        patientId: existing.patientId,
        isReturnPatient: true,
        priorVisits: existing.visits,
      };
    }
  }

  return {
    patientId: generateNewPatientId(normalizedVillage, patientRecords),
    isReturnPatient: false,
    priorVisits: [],
  };
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function parseNarrativeLocally(
  rawText: string,
  defaultVillage = 'Chiba Village'
): NarrativeExtractionResult {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

  let village = defaultVillage;
  if (lower.includes('zone 1') || lower.includes('lukupa')) {
    village = 'Lukupa Village';
  } else if (lower.includes('zone 2') || lower.includes('chiba')) {
    village = 'Chiba Village';
  } else if (lower.includes('zone 3') || lower.includes('milima')) {
    village = 'Milima Village';
  } else if (lower.includes('zone 4') || lower.includes('mulenga')) {
    village = 'Mulenga Village';
  } else if (lower.includes('kampamba')) {
    village = 'Kampamba Village';
  } else if (lower.includes('kapongolo')) {
    village = 'Kapongolo Village';
  } else {
    const explicitVillageMatch = text.match(
      /(?:\b(?:of|from|in|at|near|ku|mu|kwa)\s+)?([a-zA-Z][a-zA-Z'-]{1,24}(?:\s+(?!of\b|from\b|in\b|at\b|the\b|a\b|an\b|is\b|who\b|with\b|her\b|his\b)[a-zA-Z][a-zA-Z'-]{1,24})?)\s+village\b/i
    );
    if (explicitVillageMatch && explicitVillageMatch[1]) {
      const words = explicitVillageMatch[1]
        .trim()
        .split(/\s+/)
        .filter((w) => !/^(of|from|in|at|near|the|a|an|ku|mu|kwa|pa)$/i.test(w));
      if (words.length > 0) {
        village = normalizeVillageName(`${words.join(' ')} Village`, defaultVillage);
      }
    } else {
      const prepVillageMatch = text.match(
        /\b(?:from|in|at|of)\s+([A-Z][a-zA-Z'-]{2,20})(?=\s*(?:[.,;]|who\b|is\b|has\b|with\b|and\b|$))/
      );
      if (
        prepVillageMatch &&
        prepVillageMatch[1] &&
        !/^(Kasakula|Kasama|Zambia|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Today|Yesterday|This|Her|His|The|Caregiver)$/i.test(
          prepVillageMatch[1]
        )
      ) {
        village = normalizeVillageName(prepVillageMatch[1], defaultVillage);
      }
    }
  }

  let childName = 'Unregistered Child';
  if (lower.includes('grace mwamba') || (lower.includes('grace') && lower.includes('ruth'))) {
    childName = 'Grace Mwamba';
  } else if (
    lower.includes('lubuto mutale') ||
    (lower.includes('lubuto') && lower.includes('dorcas'))
  ) {
    childName = 'Lubuto Mutale';
  } else if (
    lower.includes('daniel kapambwe') ||
    (lower.includes('daniel') && lower.includes('beatrice'))
  ) {
    childName = 'Daniel Kapambwe';
  } else if (
    lower.includes('kabwe bwalya') ||
    (lower.includes('kabwe') && lower.includes('samson'))
  ) {
    childName = 'Kabwe Bwalya';
  } else if (
    lower.includes('thandiwe chileshe') ||
    (lower.includes('thandiwe') && lower.includes('gift'))
  ) {
    childName = 'Thandiwe Chileshe';
  } else {
    const stopWords =
      '(?:is|was|has|have|had|who|with|in|at|from|aged|age|years|year|months|month|today|and|she|he|they)';
    const namePatterns = [
      new RegExp(
        `(?:daughter|son|child|patient|baby|girl|boy|named|name is|this is|assessing|umwana wabo|mwana wao(?: wamkazi| wamwamuna)?)\\s+(?:named\\s+|called\\s+)?([a-zA-Z]{2,}(?:\\s+(?!${stopWords}\\b)[a-zA-Z]{2,})?)`,
        'i'
      ),
      new RegExp(
        `^([a-zA-Z]{2,}(?:\\s+(?!${stopWords}\\b)[a-zA-Z]{2,})?)\\s+(?:is\\s+(?:a\\s+)?\\d|has\\s+(?:a\\s+|been)|aged\\s+\\d)`,
        'i'
      ),
    ];
    for (const pattern of namePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const candidate = match[1].trim();
        if (!/^(a|an|the|my|her|his|their|this|that|new)$/i.test(candidate)) {
          childName = toTitleCase(candidate);
          break;
        }
      }
    }
  }

  let gender: 'Male' | 'Female' = 'Female';
  if (
    lower.includes('son') ||
    lower.includes('boy') ||
    lower.includes('his ') ||
    lower.includes('him ') ||
    lower.includes('he ') ||
    lower.includes('mwamuna') ||
    lower.includes('daniel') ||
    lower.includes('lubuto') ||
    lower.includes('kabwe')
  ) {
    gender = 'Male';
  } else if (
    lower.includes('daughter') ||
    lower.includes('girl') ||
    lower.includes('her ') ||
    lower.includes('she ') ||
    lower.includes('wamkazi') ||
    lower.includes('grace') ||
    lower.includes('thandiwe')
  ) {
    gender = 'Female';
  }

  let caregiver = 'Caregiver';
  if (lower.includes('dorcas')) caregiver = 'Dorcas Mutale';
  else if (lower.includes('beatrice')) caregiver = 'Beatrice Kapambwe';
  else if (lower.includes('samson')) caregiver = 'Mr. Samson Bwalya';
  else if (lower.includes('gift')) caregiver = 'Mr. Gift Chileshe';
  else if (lower.includes('ruth')) caregiver = 'Ruth Mwamba';
  else {
    const cgMatch = text.match(
      /(?:visiting|with|at|mother|father|caregiver|guardian|ya ba|ya a|ndi a)\s+([a-zA-Z]{2,}(?:\s+(?!of\b|from\b|in\b|at\b|is\b|who\b|and\b|has\b|with\b|the\b)[a-zA-Z]{2,})?)(?:'s)?/i
    );
    if (cgMatch && !/^(the|a|an|home|house|clinic|zone|village)$/i.test(cgMatch[1])) {
      caregiver = toTitleCase(cgMatch[1]);
    }
  }

  let ageMonths = 36;
  let ageDisplay = '3 yrs (36m)';
  if (lower.includes('newborn') || lower.includes('neonate')) {
    ageMonths = 0;
    ageDisplay = 'Newborn (<1 mo)';
  } else if (
    lower.includes('one month') ||
    lower.includes('1 month') ||
    lower.includes('1-month-old')
  ) {
    ageMonths = 1;
    ageDisplay = '1 mo';
  } else if (
    lower.includes('two-year-old') ||
    lower.includes('2-year-old') ||
    lower.includes('2 years') ||
    lower.includes('myaka ibili') ||
    lower.includes('zaka ziwiri')
  ) {
    ageMonths = 24;
    ageDisplay = '2 yrs (24m)';
  } else if (
    lower.includes('five-year-old') ||
    lower.includes('5-year-old') ||
    lower.includes('5 years') ||
    lower.includes('myaka isanu') ||
    lower.includes('zaka zisanu')
  ) {
    ageMonths = 60;
    ageDisplay = '5 yrs (60m)';
  } else if (
    lower.includes('nine-month-old') ||
    lower.includes('9-month-old') ||
    lower.includes('9 months') ||
    lower.includes('myeshi pabula') ||
    lower.includes('miyezi isanu ndi inayi')
  ) {
    ageMonths = 9;
    ageDisplay = '9 mos';
  } else if (
    lower.includes('three-year-old') ||
    lower.includes('3-year-old') ||
    lower.includes('3 years') ||
    lower.includes('myaka itatu') ||
    lower.includes('zaka zitatu')
  ) {
    ageMonths = 36;
    ageDisplay = '3 yrs (36m)';
  } else if (
    lower.includes('nine-year-old') ||
    lower.includes('9-year-old') ||
    lower.includes('9 years') ||
    lower.includes('myaka pabula') ||
    lower.includes('zaka zisanu ndi zinayi')
  ) {
    ageMonths = 108;
    ageDisplay = '9 yrs (108m)';
  } else if (
    lower.includes('18-month-old') ||
    lower.includes('18 months') ||
    lower.includes('myeshi ikumi na cinekonsekonse') ||
    lower.includes('miyezi khumi ndi isanu ndi itatu')
  ) {
    ageMonths = 18;
    ageDisplay = '1 yr 6 mos (18m)';
  } else {
    const wkMatch = lower.match(/(\d+)[\s-]week(?!.*ago)/);
    const yrMatch = lower.match(/(\d+)[\s-]year/);
    const moMatch = lower.match(/(\d+)[\s-]month/);
    if (wkMatch && !yrMatch && !moMatch) {
      const w = parseInt(wkMatch[1], 10);
      ageMonths = Math.floor(w / 4);
      ageDisplay = `${w} wks`;
    } else if (yrMatch && moMatch) {
      const y = parseInt(yrMatch[1], 10);
      const m = parseInt(moMatch[1], 10);
      ageMonths = y * 12 + m;
      ageDisplay = `${y} yrs ${m} mos (${ageMonths}m)`;
    } else if (yrMatch) {
      const y = parseInt(yrMatch[1], 10);
      ageMonths = y * 12;
      ageDisplay = `${y} yrs (${ageMonths}m)`;
    } else if (moMatch) {
      ageMonths = parseInt(moMatch[1], 10);
      ageDisplay = `${ageMonths} mos`;
    }
  }

  const vomitingEverything =
    lower.includes('vomiting everything') ||
    lower.includes('vomits everything') ||
    lower.includes('aleluka fyonse') ||
    lower.includes('akusanza zonse');
  const fever =
    lower.includes('fever') ||
    lower.includes('hot body') ||
    lower.includes('high temperature') ||
    lower.includes('high temp') ||
    lower.includes('chills') ||
    lower.includes('umusungu') ||
    lower.includes('impepo') ||
    lower.includes('malungo') ||
    lower.includes('kutentha thupi');
  const headache =
    lower.includes('headache') ||
    lower.includes('mutwe uulekalipa') ||
    lower.includes('mutu wopweteka');
  const sunkenEyes =
    lower.includes('sunken eyes') ||
    lower.includes('eyes appear a bit sunken') ||
    lower.includes('menso yakwe yaliingila') ||
    lower.includes('maso ake alowa');
  const diarrhoea =
    lower.includes('diarrhoea') ||
    lower.includes('diarrhea') ||
    lower.includes('diarhoea') ||
    lower.includes('diarhea') ||
    lower.includes('diarrhoe') ||
    lower.includes('diarrheal') ||
    lower.includes('watery stool') ||
    lower.includes('loose stool') ||
    lower.includes('frequent stool') ||
    lower.includes('liquid stool') ||
    lower.includes('running stomach') ||
    lower.includes('runny stomach') ||
    lower.includes('runny tummy') ||
    lower.includes('running tummy') ||
    lower.includes('loose motion') ||
    lower.includes('loose bowel') ||
    lower.includes('passing water') ||
    lower.includes('stooling') ||
    lower.includes('polomya') ||
    lower.includes('kutsegula') ||
    lower.includes('ukufumya amenshi') ||
    /\bpanse\b/.test(lower);
  const coughOrBreathing =
    lower.includes('cough') ||
    lower.includes('fast breathing') ||
    lower.includes('difficulty breathing') ||
    lower.includes('alekolola') ||
    lower.includes('alepeema lubilo') ||
    lower.includes('akuvutika kupuma') ||
    lower.includes('akukosomola');
  const swollenFeetOrLegs =
    lower.includes('swollen feet') ||
    lower.includes('swollen legs') ||
    lower.includes('swelling of feet') ||
    lower.includes('swelling of legs') ||
    lower.includes('oedema') ||
    lower.includes('edema') ||
    lower.includes('makasa yakwe yalifimba') ||
    lower.includes('molu yakwe yalifimba') ||
    lower.includes('mapazi ake atupa') ||
    lower.includes('miyendo yake yatupa');
  const reddishThinHair =
    lower.includes('reddish hair') ||
    lower.includes('thin hair') ||
    lower.includes('reddish thin hair') ||
    lower.includes('brittle hair') ||
    lower.includes('pale hair') ||
    lower.includes('mushishi uakashika') ||
    lower.includes('tsitsi lofiirira');
  const swollenAbdomen =
    lower.includes('swollen abdomen') ||
    lower.includes('swollen belly') ||
    lower.includes('distended abdomen') ||
    lower.includes('pot belly') ||
    lower.includes('ifumo lyakwe lyalifimba') ||
    lower.includes('mimba yake yatupa');
  const oldMansFaceOrMalnutrition =
    lower.includes("old man's face") ||
    lower.includes('old mans face') ||
    lower.includes('cipasho ca mukalamba') ||
    lower.includes('nkhope ya nkhalamba') ||
    lower.includes('malnutrition') ||
    lower.includes('wasting') ||
    lower.includes('skinny') ||
    lower.includes('thin arms') ||
    lower.includes('loss of appetite') ||
    lower.includes('poor appetite') ||
    lower.includes('kwashiorkor') ||
    lower.includes('marasmus');
  const bruiseDetected =
    lower.includes('bruise') ||
    lower.includes('chilonda') ||
    lower.includes('bala') ||
    lower.includes('mark') ||
    lower.includes('swelling on elbow');
  const convulsions =
    lower.includes('convulsion') ||
    lower.includes('fit') ||
    lower.includes('ukukakata') ||
    lower.includes('kukomoka');
  const narratedRecentAntimalarial =
    lower.includes('coartem') ||
    lower.includes('dhap') ||
    lower.includes('dha-p') ||
    lower.includes('artesunate') ||
    lower.includes('quinine') ||
    lower.includes('malaria medicine') ||
    lower.includes('malaria medication') ||
    lower.includes('treated for malaria') ||
    lower.includes('act last week') ||
    lower.includes('act two weeks') ||
    lower.includes('clinic last week') ||
    lower.includes('umuti wa malaria') ||
    lower.includes('mankhwala a malungo');

  const priorMalariaMedicine = extractAntimalarialFromText(text);

  return {
    childName,
    gender,
    caregiver,
    ageMonths,
    ageDisplay,
    village,
    sourceEngine: 'offline-rules',
    symptoms: {
      vomitingEverything,
      fever,
      headache,
      sunkenEyes,
      diarrhoea,
      coughOrBreathing,
      swollenFeetOrLegs,
      reddishThinHair,
      swollenAbdomen,
      oldMansFaceOrMalnutrition,
      bruiseDetected,
      convulsions,
      narratedRecentAntimalarial,
      priorMalariaMedicine: priorMalariaMedicine || undefined,
    },
  };
}

export function getDaysSinceDate(dateStr?: string, fallbackDaysAgo?: number): number {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    const [y, m, d] = dateStr.trim().split('-').map(Number);
    const visitUtc = Date.UTC(y, m - 1, d);
    const now = new Date();
    const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((todayUtc - visitUtc) / 86_400_000);
    if (Number.isFinite(diffDays) && diffDays >= 0) {
      return diffDays;
    }
  }
  return typeof fallbackDaysAgo === 'number' && Number.isFinite(fallbackDaysAgo)
    ? fallbackDaysAgo
    : 999;
}

export function extractAntimalarialFromText(rawText?: string): string {
  if (!rawText) return '';
  const text = rawText.trim();
  const lower = text.toLowerCase();
  if (lower.includes('dhap') || lower.includes('dha-p') || lower.includes('dihydroartemisinin')) {
    return 'DHAp';
  }
  if (lower.includes('rectal artesunate') || lower.includes('ras_100')) {
    return 'Rectal Artesunate 100mg';
  }
  if (lower.includes('artesunate')) {
    return 'Artesunate';
  }
  if (lower.includes('coartem')) {
    return 'ACT (Coartem)';
  }
  const actPackMatch = text.match(/ACT\s*1x(?:6|12|18|24)/i);
  if (actPackMatch) {
    return actPackMatch[0].toUpperCase().replace(/\s+/g, ' ');
  }
  if (/\bact\b/i.test(text) || lower.includes('artemether')) {
    return 'ACT';
  }
  if (lower.includes('quinine')) {
    return 'Quinine';
  }
  if (lower.includes('fansidar') || /\bsp\b/i.test(text)) {
    return 'Fansidar (SP)';
  }
  return '';
}

function isAntimalarialVisit(params: {
  conditions?: string[];
  treatment?: string;
  classification?: string;
}): boolean {
  const treatmentLower = (params.treatment || '').toLowerCase();
  const classLower = (params.classification || '').toLowerCase();
  if (treatmentLower.includes('act withheld')) {
    // Only count if they received a second-line / pre-referral antimalarial (e.g. artesunate, DHAp, quinine)
    return (
      treatmentLower.includes('artesunate') ||
      treatmentLower.includes('dhap') ||
      treatmentLower.includes('quinine')
    );
  }
  const hasExplicitAntimalarial =
    /\b(act|coartem|artemether|lumefantrine|dhap|dha-p|dihydroartemisinin|artesunate|quinine|antimalarial|fansidar)\b/i.test(
      treatmentLower
    ) ||
    treatmentLower.includes('malaria med') ||
    treatmentLower.includes('malaria tablet');

  if (hasExplicitAntimalarial) return true;

  // Fallback for legacy malaria visits where treatment didn't only say "RDT (1)"
  const isRdtOnly =
    treatmentLower === 'malaria rdt (1)' ||
    (treatmentLower.includes('rdt') && !treatmentLower.includes('act') && !treatmentLower.includes('artesunate'));
  if (isRdtOnly || classLower.includes('negative')) return false;

  return Boolean(
    params.conditions?.includes('Malaria') &&
      !classLower.includes('withheld') &&
      !treatmentLower.includes('withheld')
  );
}

export function findRecentMalariaTreatmentMatch(params: {
  patientId: string;
  priorVisits: VisitRecord[];
  cases?: CaseItem[];
  currentChwName?: string;
}): RecentMalariaHistoryMatch | undefined {
  const { patientId, priorVisits, cases = [], currentChwName = '' } = params;
  const cleanCurrentChw = currentChwName.trim().toLowerCase();

  const matches: RecentMalariaHistoryMatch[] = [];
  const seenIds = new Set<string>();

  for (const c of cases) {
    if (c.patientId !== patientId) continue;
    const daysAgo = getDaysSinceDate(c.date);
    if (daysAgo > 21) continue;
    const combinedTreatment = [
      ...(c.commoditiesUsed || []),
      c.facilityNotes || '',
    ]
      .filter(Boolean)
      .join(', ');
    if (
      !isAntimalarialVisit({
        conditions: c.conditions,
        treatment: combinedTreatment,
        classification: c.classification,
      })
    ) {
      continue;
    }

    seenIds.add(c.id);
    const sameChw =
      Boolean(cleanCurrentChw) &&
      (c.chwName || '').trim().toLowerCase() === cleanCurrentChw;
    const extractedDrug =
      extractAntimalarialFromText(combinedTreatment) || 'Antimalarial (ACT)';

    matches.push({
      visit: {
        visitId: c.id,
        date: c.date,
        daysAgo,
        source: c.isUrgentReferral ? 'CHW → Kasakula RHC Referral' : 'CHW Community Visit',
        village: normalizeVillageName(c.village),
        conditions: c.conditions,
        classification: c.classification,
        dangerSigns: c.dangerSigns,
        treatment: combinedTreatment || c.classification,
        outcome: c.status,
        chwName: c.chwName,
        outreachPost: c.outreachPost,
        caregiverConsent: c.caregiverConsent,
        consentTimestamp: c.consentTimestamp,
      },
      daysAgo,
      chwName: c.chwName,
      sameChw,
      medicationTaken: extractedDrug,
    });
  }

  for (const v of priorVisits || []) {
    if (seenIds.has(v.visitId)) continue;
    const daysAgo = getDaysSinceDate(v.date, v.daysAgo);
    if (daysAgo > 21) continue;
    if (
      !isAntimalarialVisit({
        conditions: v.conditions,
        treatment: v.treatment,
        classification: v.classification,
      })
    ) {
      continue;
    }

    const visitChw = v.chwName || (v.source.toLowerCase().includes('chw') ? currentChwName : undefined);
    const sameChw =
      Boolean(cleanCurrentChw) &&
      Boolean(visitChw) &&
      visitChw!.trim().toLowerCase() === cleanCurrentChw;
    const extractedDrug =
      extractAntimalarialFromText(v.treatment) || 'Antimalarial';

    matches.push({
      visit: { ...v, daysAgo },
      daysAgo,
      chwName: visitChw,
      sameChw,
      medicationTaken: extractedDrug,
    });
  }

  if (matches.length === 0) return undefined;
  matches.sort((a, b) => {
    if (a.sameChw !== b.sameChw) return a.sameChw ? -1 : 1;
    return a.daysAgo - b.daysAgo;
  });
  return matches[0];
}

export function buildProfileFromExtraction(
  extraction: NarrativeExtractionResult,
  patientRecords: PatientRecord[],
  identityOverride?: PatientRecord | 'force-new',
  cases: CaseItem[] = [],
  currentChwName?: string,
  consentMeta?: { caregiverConsent: boolean; consentTimestamp?: string }
): ParsedProfile {
  const normalizedExtractionVillage = normalizeVillageName(extraction.village);
  const identity =
    identityOverride === 'force-new'
      ? {
          patientId: generateNewPatientId(normalizedExtractionVillage, patientRecords),
          isReturnPatient: false,
          priorVisits: [] as VisitRecord[],
        }
      : identityOverride
        ? {
            patientId: identityOverride.patientId,
            isReturnPatient: true,
            priorVisits: identityOverride.visits,
          }
        : resolvePatientIdentity(extraction.childName, normalizedExtractionVillage, patientRecords);

  const linkedRecord =
    identityOverride && identityOverride !== 'force-new' ? identityOverride : null;

  const resolvedChildName =
    linkedRecord &&
    (!extraction.childName ||
      extraction.childName === 'Unregistered Child' ||
      extraction.childName === 'Unknown Child')
      ? linkedRecord.childName
      : linkedRecord
        ? linkedRecord.childName
        : extraction.childName;

  const resolvedGender = linkedRecord
    ? linkedRecord.gender
    : extraction.gender === 'Male'
      ? 'Male'
      : 'Female';

  const resolvedCaregiver =
    linkedRecord && (!extraction.caregiver || extraction.caregiver === 'Caregiver')
      ? linkedRecord.guardian
      : extraction.caregiver;

  const resolvedVillage = linkedRecord
    ? normalizeVillageName(linkedRecord.village)
    : normalizedExtractionVillage;
  const linkedAgeMonths = linkedRecord ? parseAgeMonthsFromDisplay(linkedRecord.age) : null;
  const resolvedAgeMonths = linkedAgeMonths ?? extraction.ageMonths;
  const resolvedAgeDisplay = linkedRecord ? linkedRecord.age : extraction.ageDisplay;

  const recentMalariaHistoryMatch = findRecentMalariaTreatmentMatch({
    patientId: identity.patientId,
    priorVisits: identity.priorVisits,
    cases,
    currentChwName,
  });
  const recentMalariaHistoryVisit = recentMalariaHistoryMatch?.visit;

  const narratedRecentAntimalarial = Boolean(extraction.symptoms.narratedRecentAntimalarial);
  const narratedPriorMalariaMedicine = extraction.symptoms.priorMalariaMedicine?.trim() || undefined;

  const s = extraction.symptoms;
  const needRdt = s.fever || s.headache || s.vomitingEverything || s.convulsions;
  // Strictly prompt for chest/breathing video when respiratory symptoms are present
  const needRespVideo = s.coughOrBreathing;
  const needNutritionCheck =
    s.sunkenEyes ||
    s.swollenFeetOrLegs ||
    s.reddishThinHair ||
    s.swollenAbdomen ||
    s.oldMansFaceOrMalnutrition ||
    s.diarrhoea;
  const needBruiseCheck = s.bruiseDetected;

  const ragCitations = ['MoH-iCCM-2024 §2.1 (General Danger Signs)'];
  if (needRdt) ragCitations.push('NMEC-Malaria-2024 §3.2 (mRDT & 3-Wk ACT Rule)');
  if (resolvedAgeMonths < 2 || s.convulsions || s.vomitingEverything) {
    ragCitations.push('MoH-iCCM-2024 §3.4 (<2m Exclusion & Pre-Referral Rectal Artesunate)');
  }
  if (needRespVideo) ragCitations.push('MoH-iCCM-2024 §4.1 (ARI / Pneumonia Cutoff)');
  if (needNutritionCheck) ragCitations.push('MoH-IMAM-2023 §1.4 (MUAC & Pitting Oedema)');
  if (needBruiseCheck) ragCitations.push('MCDSS-CP-2024 §5.0 (TEN-4-FACESp Screening)');

  return {
    ...identity,
    recentMalariaHistoryVisit,
    recentMalariaHistoryMatch,
    narratedRecentAntimalarial,
    narratedPriorMalariaMedicine,
    caregiverConsent: consentMeta?.caregiverConsent ?? true,
    consentTimestamp: consentMeta?.consentTimestamp,
    childName: resolvedChildName,
    gender: resolvedGender,
    caregiver: resolvedCaregiver,
    ageMonths: resolvedAgeMonths,
    ageDisplay: resolvedAgeDisplay,
    village: resolvedVillage,
    englishSummary: extraction.englishSummary,
    clinicalRationale: extraction.clinicalRationale,
    sourceEngine: extraction.sourceEngine,
    symptoms: s,
    prompts: {
      needRdt,
      needRespVideo,
      needNutritionCheck,
      needBruiseCheck,
    },
    ragCitations,
  };
}

export function computeAgeBasedActPlan(ageMonths: number, stock: StockItem[]): ActPlan {
  let requiredSku = 'ACT_1x6';
  let requiredLabel = 'ACT 1x6 (1 tab BD × 3d)';
  let tabletsNeeded = 6;

  if (ageMonths >= 36 && ageMonths < 96) {
    requiredSku = 'ACT_1x12';
    requiredLabel = 'ACT 1x12 (2 tabs BD × 3d)';
    tabletsNeeded = 12;
  } else if (ageMonths >= 96 && ageMonths < 168) {
    requiredSku = 'ACT_1x18';
    requiredLabel = 'ACT 1x18 (3 tabs BD × 3d)';
    tabletsNeeded = 18;
  } else if (ageMonths >= 168) {
    requiredSku = 'ACT_1x24';
    requiredLabel = 'ACT 1x24 (4 tabs BD × 3d)';
    tabletsNeeded = 24;
  }

  const getCount = (sku: string) => stock.find((s) => s.sku === sku)?.count ?? 0;

  if (getCount(requiredSku) > 0) {
    return {
      canFulfill: true,
      requiredLabel,
      tabletsNeeded,
      isCombined: false,
      explanation: `Standard age-band pack (${requiredLabel}) available in stock.`,
      deductions: [{ sku: requiredSku, qty: 1, label: requiredLabel.split(' (')[0] }],
    };
  }

  if (requiredSku === 'ACT_1x18' && getCount('ACT_1x12') > 0 && getCount('ACT_1x6') > 0) {
    return {
      canFulfill: true,
      requiredLabel,
      tabletsNeeded: 18,
      isCombined: true,
      explanation:
        'ACT 1x18 is at 0 stock. Combined 1× ACT 1x12 + 1× ACT 1x6 = 18 tablets (exact age-based dose for 8–13 yrs).',
      deductions: [
        { sku: 'ACT_1x12', qty: 1, label: 'ACT 1x12' },
        { sku: 'ACT_1x6', qty: 1, label: 'ACT 1x6' },
      ],
    };
  }

  if (requiredSku === 'ACT_1x12' && getCount('ACT_1x6') >= 2) {
    return {
      canFulfill: true,
      requiredLabel,
      tabletsNeeded: 12,
      isCombined: true,
      explanation: 'ACT 1x12 is at 0 stock. Combined 2× ACT 1x6 = 12 tablets.',
      deductions: [{ sku: 'ACT_1x6', qty: 2, label: 'ACT 1x6' }],
    };
  }

  return {
    canFulfill: false,
    requiredLabel,
    tabletsNeeded,
    isCombined: false,
    explanation: `Insufficient stock for ${requiredLabel} — refer to Kasakula RHC pharmacy.`,
    deductions: [],
  };
}

export function computePreReferralRasPlan(
  ageMonths: number,
  stock: StockItem[]
): PreReferralRasPlan {
  if (ageMonths < 2) {
    return {
      recommended: false,
      contraindicatedUnder2Mos: true,
      overAgeLimit6Yrs: false,
      dosageLabel: 'Contraindicated (<2 mos) — Immediate RHC Transfer',
      suppositoriesNeeded: 0,
      inStock: false,
      rationale:
        'Under Zambia MoH iCCM guidelines, CHWs must NOT treat malaria in infants under 2 months old (do not dispense oral ACT or standard RAS). Keep warm, support breastfeeding if able, and transfer urgently to Kasakula RHC.',
    };
  }

  if (ageMonths >= 72) {
    return {
      recommended: false,
      contraindicatedUnder2Mos: false,
      overAgeLimit6Yrs: true,
      dosageLabel: 'Urgent RHC Referral for IV/IM Artesunate (≥6 yrs)',
      suppositoriesNeeded: 0,
      inStock: false,
      rationale:
        'Pre-referral rectal artesunate is indicated for children aged 2 months to <6 years. Do NOT dispense oral ACT for severe malaria; refer urgently to Kasakula RHC for parenteral artesunate.',
    };
  }

  const suppositoriesNeeded = ageMonths >= 36 ? 2 : 1;
  const rasCount = stock.find((s) => s.sku === 'RAS_100')?.count ?? 0;
  const inStock = rasCount >= suppositoriesNeeded;
  const dosageLabel =
    suppositoriesNeeded === 2
      ? '2 × 100 mg Rectal Artesunate suppositories (200 mg) stat'
      : '1 × 100 mg Rectal Artesunate suppository stat';

  return {
    recommended: true,
    contraindicatedUnder2Mos: false,
    overAgeLimit6Yrs: false,
    dosageLabel,
    suppositoriesNeeded,
    inStock,
    rationale: inStock
      ? `Zambia MoH iCCM Severe Malaria Protocol: CHW must NOT dispense oral ACT. Give ${dosageLabel} immediately as pre-referral treatment and escort/refer urgently to Kasakula RHC.`
      : `Severe malaria pre-referral Rectal Artesunate (${dosageLabel}) is out of CHW stock — refer urgently to Kasakula RHC immediately without oral ACT.`,
  };
}

export function buildClinicalSummary(params: {
  parsedProfile: ParsedProfile | null;
  rdtOutcome: string;
  recentMalariaMed3Wks: boolean;
  priorMalariaMedName?: string;
  respBpm: number;
  chestIndrawing: boolean;
  muacMm: number;
  pittingOedema: boolean;
  bruisePatterned: boolean;
  selectedBruiseLocation: string;
  stock: StockItem[];
}): ClinicalSummary | null {
  const {
    parsedProfile,
    rdtOutcome,
    recentMalariaMed3Wks,
    priorMalariaMedName = '',
    respBpm,
    chestIndrawing,
    muacMm,
    pittingOedema,
    bruisePatterned,
    selectedBruiseLocation,
    stock,
  } = params;

  if (!parsedProfile) return null;

  const dangerSigns: string[] = [];
  const conditionsDetected: string[] = [];

  const isUnder2Months = parsedProfile.ageMonths < 2;

  if (parsedProfile.symptoms.vomitingEverything) dangerSigns.push('Vomiting Everything');
  if (parsedProfile.symptoms.convulsions) dangerSigns.push('Convulsions');

  const fastBreathingCutoff =
    parsedProfile.ageMonths < 2 ? 60 : parsedProfile.ageMonths < 12 ? 50 : 40;
  const hasFastBreathing =
    parsedProfile.prompts.needRespVideo && respBpm > 0 && respBpm >= fastBreathingCutoff;
  const hasChestIndrawing = parsedProfile.prompts.needRespVideo && chestIndrawing;

  if (hasChestIndrawing) dangerSigns.push('Chest In-Drawing');
  if (hasFastBreathing) dangerSigns.push(`Fast Breathing (${respBpm} bpm)`);

  const hasSam = parsedProfile.prompts.needNutritionCheck && (muacMm < 115 || pittingOedema);
  const hasMam =
    parsedProfile.prompts.needNutritionCheck && !hasSam && muacMm >= 115 && muacMm < 125;

  if (pittingOedema) dangerSigns.push('Bilateral Pitting Oedema');
  if (muacMm < 115 && parsedProfile.prompts.needNutritionCheck) {
    dangerSigns.push(`SAM MUAC (${muacMm}mm)`);
  }

  const malariaPositive = parsedProfile.prompts.needRdt && rdtOutcome === 'Positive (Pf)';
  const rdtDamaged = parsedProfile.prompts.needRdt && rdtOutcome === 'Damaged / Invalid';
  const actContraindicatedRecent = malariaPositive && recentMalariaMed3Wks;

  if (isUnder2Months && (malariaPositive || parsedProfile.prompts.needRdt || dangerSigns.length > 0)) {
    dangerSigns.push('Young Infant (<2 Months — iCCM Referral)');
  }

  if (actContraindicatedRecent) {
    const cleanDrug = priorMalariaMedName.trim();
    dangerSigns.push(
      cleanDrug
        ? `Prior Malaria Meds <3 Wks (${cleanDrug})`
        : 'Malaria Meds Taken <3 Wks Ago'
    );
  }

  const hasSevereDangerSigns =
    parsedProfile.symptoms.convulsions ||
    parsedProfile.symptoms.vomitingEverything ||
    hasChestIndrawing ||
    hasFastBreathing ||
    pittingOedema ||
    hasSam;

  const isSevereMalaria = malariaPositive && hasSevereDangerSigns;

  if (malariaPositive) conditionsDetected.push('Malaria');
  if (hasFastBreathing || hasChestIndrawing) conditionsDetected.push('Pneumonia');
  if (hasSam || hasMam) conditionsDetected.push('Malnutrition / SAM');
  if (parsedProfile.symptoms.diarrhoea || parsedProfile.symptoms.sunkenEyes) {
    conditionsDetected.push('Diarrhoea');
  }
  if (conditionsDetected.length === 0) conditionsDetected.push('General Illness');

  const abuseSuspected =
    parsedProfile.prompts.needBruiseCheck &&
    (bruisePatterned ||
      selectedBruiseLocation.includes('TEN-4') ||
      parsedProfile.ageMonths <= 48);

  const isUrgentReferral = dangerSigns.length > 0;

  let chwCannotTreatMalariaReason: string | null = null;
  if (malariaPositive) {
    if (isUnder2Months) {
      chwCannotTreatMalariaReason =
        'Zambia MoH iCCM Exclusion: CHWs are NOT allowed to treat malaria in children under 2 months old. Refer urgently to Kasakula RHC.';
    } else if (isSevereMalaria) {
      chwCannotTreatMalariaReason =
        'Zambia MoH iCCM Exclusion: CHWs are NOT allowed to treat Severe Malaria (danger signs e.g. convulsions / vomiting everything) with oral ACT. Give pre-referral treatment and refer urgently.';
    } else if (actContraindicatedRecent) {
      const cleanDrug = priorMalariaMedName.trim();
      chwCannotTreatMalariaReason = cleanDrug
        ? `Taken ${cleanDrug} within past 3 weeks — do NOT dispense oral ACT; refer for second-line antimalarial therapy.`
        : 'Taken malaria medication within past 3 weeks — do NOT dispense oral ACT; refer for second-line antimalarial therapy.';
    }
  } else if (isUnder2Months && parsedProfile.prompts.needRdt) {
    chwCannotTreatMalariaReason =
      'Zambia MoH iCCM Exclusion: Infants under 2 months old with fever/illness cannot be managed with CHW malaria protocols — refer urgently to Kasakula RHC.';
  }

  const preReferralRasPlan =
    isSevereMalaria || (isUnder2Months && malariaPositive)
      ? computePreReferralRasPlan(parsedProfile.ageMonths, stock)
      : null;

  // Under Zambia iCCM, CHW may ONLY dispense oral ACT for uncomplicated malaria in children >= 2 months with no danger signs and no antimalarial <3 weeks.
  const actPlan =
    malariaPositive &&
    !isUnder2Months &&
    !isSevereMalaria &&
    !actContraindicatedRecent &&
    !isUrgentReferral
      ? computeAgeBasedActPlan(parsedProfile.ageMonths, stock)
      : null;

  const hasDiarrhoea = Boolean(
    parsedProfile.symptoms.diarrhoea || parsedProfile.symptoms.sunkenEyes
  );

  let classification = 'Uncomplicated Febrile / Viral Illness';
  if (isUnder2Months && malariaPositive) {
    classification = 'Young Infant Malaria (<2 Mos) — iCCM Exclusion, Urgent RHC Referral';
  } else if (isUnder2Months && isUrgentReferral) {
    classification = 'Sick Young Infant (<2 Mos) — Urgent Kasakula RHC Referral';
  } else if (isSevereMalaria) {
    classification = 'Severe Malaria (Danger Signs) — Pre-Referral RAS & Urgent RHC Referral';
  } else if (malariaPositive && actContraindicatedRecent && isUrgentReferral) {
    classification = 'Malaria (RDT +) — Prior Malaria Meds <3 Wks + Danger Signs';
  } else if (malariaPositive && actContraindicatedRecent) {
    classification = 'Malaria (RDT +) — Repeat Infection <3 Wks (Refer for 2nd-Line Rx)';
  } else if (malariaPositive && isUrgentReferral) {
    classification = 'Malaria (RDT +) with Danger Signs — Urgent RHC Referral';
  } else if (malariaPositive) {
    classification = 'Uncomplicated Malaria (RDT +)';
  } else if (hasChestIndrawing || hasFastBreathing) {
    classification = hasChestIndrawing
      ? 'Severe Pneumonia (Chest In-Drawing)'
      : 'Pneumonia (Fast Breathing)';
  } else if (hasSam) {
    classification = 'Severe Acute Malnutrition (SAM)';
  } else if (hasMam) {
    classification = 'Moderate Acute Malnutrition (MAM)';
  } else if (hasDiarrhoea && isUrgentReferral) {
    classification = 'Acute Diarrhoea with Danger Signs — Urgent RHC Referral';
  } else if (hasDiarrhoea) {
    classification = 'Acute Watery Diarrhoea (ORS + Zinc)';
  } else if (rdtDamaged) {
    classification = 'Damaged / Invalid RDT — Repeat with New Cassette';
  }

  if (
    hasDiarrhoea &&
    !classification.toLowerCase().includes('diarrhoea') &&
    !rdtDamaged
  ) {
    classification = `${classification} + Diarrhoea`;
  }

  return {
    dangerSigns,
    conditionsDetected,
    hasFastBreathing,
    hasChestIndrawing,
    hasSam,
    hasMam,
    malariaPositive,
    rdtDamaged,
    actContraindicatedRecent,
    isUnder2Months,
    isSevereMalaria,
    chwCannotTreatMalariaReason,
    preReferralRasPlan,
    abuseSuspected,
    isUrgentReferral,
    actPlan,
    classification,
  };
}

export function getAgeGroupBucket(ageStr = ''): string {
  const lower = ageStr.toLowerCase();
  const yrMatch = lower.match(/(\d+)\s*yr/);
  const moMatch = lower.match(/(\d+)\s*mo/);
  let totalMonths = 24;
  if (yrMatch) {
    totalMonths = parseInt(yrMatch[1], 10) * 12 + (moMatch ? parseInt(moMatch[1], 10) : 0);
  } else if (moMatch) {
    totalMonths = parseInt(moMatch[1], 10);
  }
  if (totalMonths < 12) return '0–11 mos';
  if (totalMonths < 24) return '12–23 mos';
  if (totalMonths < 60) return '24–59 mos';
  return '5+ yrs';
}

export const ALERT_RECIPIENT_EMAIL = 'wonganii@wong-zulu.guru';

export function countWeeklyDiarrhoeaInVillage(
  cases: CaseItem[],
  village: string,
  referenceDate?: string,
  outreachPost?: string
): { count: number; casesInWindow: CaseItem[] } {
  const normalizedTarget = normalizeVillageName(village);
  const refDateStr = referenceDate || new Date().toISOString().slice(0, 10);
  const refMs = Date.parse(refDateStr);
  const casesInWindow = cases.filter((c) => {
    if (normalizeVillageName(c.village) !== normalizedTarget) return false;
    if (outreachPost && c.outreachPost !== outreachPost) return false;
    const hasDiarrhoea = (c.conditions || []).some((cond) =>
      cond.toLowerCase().includes('diarrhoea')
    );
    if (!hasDiarrhoea) return false;
    const caseMs = Date.parse(c.date);
    if (Number.isNaN(refMs) || Number.isNaN(caseMs)) return true;
    const diffDays = (refMs - caseMs) / 86_400_000;
    return diffDays >= -1 && diffDays <= 7;
  });

  return {
    count: casesInWindow.length,
    casesInWindow,
  };
}

export function createWaterPointAlertPayload(
  village: string,
  weeklyCount: number,
  referenceDate: string,
  outreachPost?: string
): PendingEmailAlert {
  const locationLabel = outreachPost ? `${outreachPost} → ${village}` : village;
  const subject = `[AURA WASH ALERT] ${weeklyCount} Diarrhoea Cases in ${locationLabel} — Inspect Village Water Point`;
  const bodyText = [
    'AURA COMMUNITY HEALTH SURVEILLANCE — WATER POINT INSPECTION ALERT',
    '------------------------------------------------------------------',
    ...(outreachPost ? [`Level 5 Outreach Post: ${outreachPost}`] : []),
    `Catchment Village: ${village}`,
    `Facility: Kasakula Rural Health Centre (Kasama District)`,
    `Weekly Diarrhoea Cases Detected (7-Day Window ending ${referenceDate}): ${weeklyCount}`,
    '',
    'RECOMMENDED ACTION:',
    `Five (5) or more paediatric diarrhoea cases have been detected within one week in ${locationLabel}.`,
    `Please inspect the community water point(s) in ${village} immediately for:`,
    '  1. Structural or pump damage',
    '  2. Microbiological / environmental contamination',
    '  3. Disuse / desuetude forcing households onto unsafe water sources',
    '',
    'Generated by AURA Early-Warning Surveillance.',
  ].join('\n');

  return {
    id: `WASH-${Math.floor(1000 + Math.random() * 9000)}`,
    alertType: 'diarrhoea_outbreak',
    recipient: ALERT_RECIPIENT_EMAIL,
    subject,
    village,
    summaryText: `${weeklyCount} diarrhoea cases recorded in ${locationLabel} within 7 days. Advise inspecting the village water point for damage, contamination, or desuetude.`,
    bodyText,
    status: 'pending_confirmation',
  };
}

export function createAnonymousSafeguardingAlertPayload(
  alert: WelfareAlert
): PendingEmailAlert {
  const subject = `[AURA CONFIDENTIAL SAFEGUARDING] Anonymous Child Protection Alert #${alert.id} — ${alert.village}`;
  const bodyText = [
    'AURA CONFIDENTIAL CHILD SAFEGUARDING NOTIFICATION (ANONYMOUS)',
    '----------------------------------------------------------------',
    'All personally identifying details and images were wiped from the CHW device.',
    '',
    `Alert Reference: #${alert.id}`,
    `Catchment Village: ${alert.village}`,
    `Estimated Child Age: ${alert.childAge}`,
    `Reported Timestamp: ${alert.timestamp}`,
    `Anatomical Location (TEN-4-FACESp): ${alert.bruiseLocation}`,
    `Estimated Discoloration / Age Stage: ${alert.bruiseStage}`,
    `Patterned Injury Suspected: ${alert.patterned ? 'YES — High-Concern Patterned Marking' : 'No'}`,
    '',
    'ACTION REQUESTED:',
    'Please coordinate discreetly with Kasama MCDSS Social Welfare / Child Protection Desk for confidential follow-up in the indicated village.',
  ].join('\n');

  return {
    id: alert.id,
    alertType: 'safeguarding_abuse',
    recipient: ALERT_RECIPIENT_EMAIL,
    subject,
    village: alert.village,
    summaryText: `Anonymous safeguarding details for Alert #${alert.id} (${alert.village}, ${alert.childAge}, ${alert.bruiseLocation}). All safeguarding data has been wiped from the CHW device.`,
    bodyText,
    status: 'pending_confirmation',
  };
}

export function createEducationalNeglectAlertPayload(
  alert: WelfareAlert
): PendingEmailAlert {
  const reasonLabel = alert.neglectReason || alert.bruiseStage || 'School-age child not attending school';
  const subject = `[AURA CHILD RIGHTS / SAFEGUARDING] Possible Educational Neglect #${alert.id} — ${alert.village}`;
  const bodyText = [
    'AURA CONFIDENTIAL CHILD SAFEGUARDING & EDUCATION RIGHTS ALERT',
    '----------------------------------------------------------------',
    'Triggered under Zambia Free Government Education Policy & Child Safeguarding Protocol.',
    'Free primary and secondary education is guaranteed by law in government schools in Zambia;',
    'keeping a child of schoolgoing age out of school is flagged as possible caregiver neglect.',
    '',
    `Alert Reference: #${alert.id}`,
    `Catchment Village: ${alert.village}`,
    `Child Age Group: ${alert.childAge}`,
    `Reported Timestamp: ${alert.timestamp}`,
    `Reported Situation: ${reasonLabel}`,
    '',
    'ACTION REQUESTED:',
    'Please coordinate discreetly with Kasama MCDSS Social Welfare / Child Protection Desk and District Education Office (DEBS) for supportive household follow-up and school re-enrolment.',
  ].join('\n');

  return {
    id: alert.id,
    alertType: 'safeguarding_abuse',
    recipient: ALERT_RECIPIENT_EMAIL,
    subject,
    village: alert.village,
    summaryText: `Possible educational neglect Alert #${alert.id} (${alert.village}, ${alert.childAge}): ${reasonLabel}.`,
    bodyText,
    status: 'pending_confirmation',
  };
}

export function buildTeleConsultSmsText(caseItem: CaseItem): string {
  const tc = caseItem.teleConsult;
  return [
    `AURA TELE-CONSULT #${caseItem.id}`,
    `Child: ${caseItem.childName} (${caseItem.age}, ${caseItem.gender}) | ${caseItem.village}`,
    `CHW: ${caseItem.chwName} (${caseItem.outreachPost})`,
    `AURA Dx: ${caseItem.classification}`,
    tc?.auraMetricsSummary ? `Metrics: ${tc.auraMetricsSummary}` : '',
    tc?.doubtArea ? `CHW Doubt: ${tc.doubtArea}` : '',
    tc?.chwQuestion ? `Note: ${tc.chwQuestion}` : '',
    'Reply via AURA or call CHW.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function createTeleConsultAlertPayload(
  caseItem: CaseItem
): PendingEmailAlert {
  const tc = caseItem.teleConsult;
  const subject = `[AURA TELE-CONSULT SENSE-CHECK] Case #${caseItem.id} — ${caseItem.childName} (${caseItem.village})`;
  const bodyText = [
    'AURA CLINICAL SENSE-CHECK / ASYNCHRONOUS TELE-CONSULT REQUEST',
    '---------------------------------------------------------------',
    `Case ID: ${caseItem.id} | Patient ID: ${caseItem.patientId}`,
    `Child: ${caseItem.childName} (${caseItem.gender}, ${caseItem.age})`,
    `Village: ${caseItem.village} | Outreach Post: ${caseItem.outreachPost}`,
    `CHW: ${caseItem.chwName}`,
    `Requested At: ${tc?.requestedAt || `${caseItem.date} ${caseItem.timestamp}`}`,
    '',
    `AURA Analysis / Classification: ${caseItem.classification}`,
    `Observed Conditions: ${(caseItem.conditions || []).join(', ') || 'None'}`,
    `Danger Signs: ${(caseItem.dangerSigns || []).join(', ') || 'None'}`,
    `Measured Metrics: ${tc?.auraMetricsSummary || 'Standard iCCM assessment'}`,
    '',
    `CHW Doubt Area: ${tc?.doubtArea || 'Clinical second opinion requested'}`,
    `CHW Observation / Question: ${tc?.chwQuestion || 'Please review and confirm or override diagnosis.'}`,
    '',
    'ACTION REQUIRED:',
    'Open Kasakula RHC Facility Dashboard -> Referrals tab to Confirm AURA, Override/Downgrade, or Escalate with written/audio guidance to the CHW.',
  ].join('\n');

  return {
    id: `TC-${caseItem.id}`,
    alertType: 'tele_consult_sensecheck',
    recipient: ALERT_RECIPIENT_EMAIL,
    subject,
    village: caseItem.village,
    summaryText: `CHW ${caseItem.chwName} requested clinician sense-check for ${caseItem.childName} (${tc?.doubtArea || caseItem.classification}).`,
    bodyText,
    status: 'pending_confirmation',
  };
}

export function getKasamaSeasonInfo(date: Date = new Date()): {
  seasonName: string;
  localSeasonName: string;
  seasonLabel: string;
  monthLabel: string;
  seasonalFoodsHint: string;
} {
  const monthIdx = date.getMonth(); // 0 = Jan .. 11 = Dec
  const monthLabel = date.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  if (monthIdx >= 10 || monthIdx <= 3) {
    return {
      seasonName: 'Rainy / Planting Season',
      localSeasonName: 'Umwela wa mfula',
      seasonLabel: `Rainy / Planting Season (Umwela wa mfula · ${monthLabel})`,
      monthLabel,
      seasonalFoodsHint:
        'Fresh bondwe (amaranth), chibwabwa (pumpkin leaves), kalembula (sweet potato leaves), katapa (cassava leaves), fresh mangoes, green maize, wild bowa (mushrooms), groundnuts (mbalala), beans, and kapenta.',
    };
  }

  if (monthIdx >= 4 && monthIdx <= 7) {
    return {
      seasonName: 'Cool Dry / Harvest Season',
      localSeasonName: 'Umwela wa mpepo',
      seasonLabel: `Cool Dry / Harvest Season (Umwela wa mpepo · ${monthLabel})`,
      monthLabel,
      seasonalFoodsHint:
        'Newly harvested finger millet (amale), sorghum, maize meal, dry beans (cilemba), groundnuts (mbalala), sweet potatoes (fyumbu), pumpkin, kapenta, and dried greens.',
    };
  }

  return {
    seasonName: 'Hot Dry Season',
    localSeasonName: 'Ulusuba',
    seasonLabel: `Hot Dry Season (Ulusuba · ${monthLabel})`,
    monthLabel,
    seasonalFoodsHint:
      'Stored finger millet (amale), groundnut flour (ntwilo), kapenta powder, dried chibwabwa (ifisashi), cowpeas, soya flour, pawpaw, and bananas.',
  };
}

export function classifyMalnutritionType(params: {
  hasSam: boolean;
  hasMam: boolean;
  pittingOedema: boolean;
  muacMm: number;
}): string {
  const { hasSam, hasMam, pittingOedema, muacMm } = params;
  if (pittingOedema) {
    return 'Severe Acute Malnutrition (SAM) with Bilateral Pitting Oedema (Kwashiorkor)';
  }
  if (hasSam) {
    return `Severe Acute Malnutrition (SAM) without Oedema (MUAC ${muacMm}mm)`;
  }
  if (hasMam) {
    return `Moderate Acute Malnutrition (MAM, MUAC ${muacMm}mm)`;
  }
  return 'Nutritional Growth Monitoring & Counselling';
}

export function buildOfflineNutritionPlan(params: {
  malnutritionType: string;
  ageMonths: number;
  ageDisplay: string;
  village: string;
  date?: Date;
}): NutritionRecommendationPlan {
  const { malnutritionType, ageMonths, ageDisplay, village, date } = params;
  const season = getKasamaSeasonInfo(date);
  const isSam = malnutritionType.includes('SAM');
  const isRainy = season.seasonName.includes('Rainy');
  const isCoolHarvest = season.seasonName.includes('Cool');

  const safetyNote =
    ageMonths < 6
      ? 'INFANT <6 MONTHS: Do NOT give porridge, water, or solid foods. Counsel mother on frequent exclusive breastfeeding (day and night) and refer urgently to Kasakula RHC for SAM/infant feeding support.'
      : isSam
        ? 'SAM PROTOCOL: Refer urgently to Kasakula RHC Outpatient Therapeutic Programme (OTP) for RUTF / F-75 medical stabilisation. Use these local nutrient-dense meals to support appetite alongside clinical RUTF.'
        : 'MAM PROTOCOL: Counsel caregiver to feed 4–5 small energy- and protein-dense meals daily plus continued breastfeeding (if <24 mos), and re-check MUAC in 14 days.';

  let localFoods: NutritionFoodItem[];
  let recipes: NutritionRecipe[];

  if (ageMonths < 6) {
    localFoods = [
      {
        name: 'Exclusive Breastmilk (Mother Nutrition Focus)',
        localName: 'Umukaka wa mayo (Exclusive)',
        nutrients: 'Complete hydration, antibodies, bioavailable protein & fats for <6m infant',
        availabilityNote: 'Give on demand 8–12+ times/24h; feed mother extra balanced meals',
      },
      {
        name: isRainy ? 'Fresh Groundnuts & Bondwe (For Mother)' : 'Pounded Groundnuts & Dry Greens (For Mother)',
        localName: 'Mbalala na Bondwe (Kuli Mayo)',
        nutrients: 'Healthy fats, iron, folate & B-vitamins supporting maternal milk supply',
        availabilityNote: `Abundant in ${village} during ${season.seasonName}`,
      },
      {
        name: 'Kapenta & Beans (For Breastfeeding Mother)',
        localName: 'Kapenta na Cilemba (Kuli Mayo)',
        nutrients: 'Calcium, zinc & high-quality protein to nourish the lactating mother',
        availabilityNote: 'Widely available at Kasama / village markets year-round',
      },
    ];
    recipes = [
      {
        title: 'Maternal Milk-Support Meal (Mother Eats, Infant Breastfeeds Exclusively)',
        prepTime: '25 mins',
        ageAdaptation: `For mother of ${ageDisplay} infant (<6 mos): infant receives breastmilk ONLY`,
        ingredients: [
          '1 handful kapenta (washed) or cooked beans',
          isRainy ? '2 handfuls fresh bondwe or chibwabwa leaves' : '1 cup dried greens or pumpkin',
          '2 tablespoons pounded groundnuts (ntwilo)',
          'Warm water + maize/millet nsima',
        ],
        steps: [
          'Boil washed kapenta or pre-cooked beans until tender.',
          'Add chopped seasonal greens and simmer 5–8 minutes.',
          'Stir in pounded groundnut paste (ntwilo) until creamy and serve warm to the mother with nsima and plenty of clean water.',
          'Put infant to the breast frequently (both breasts emptied at each feed) and travel promptly to Kasakula RHC if SAM/oedema is present.',
        ],
      },
    ];
  } else {
    const seasonalGreen = isRainy
      ? 'Fresh Bondwe / Chibwabwa (Amaranth or Pumpkin Leaves)'
      : isCoolHarvest
        ? 'Pumpkin & Kalembula (Sweet Potato Leaves)'
        : 'Dried Chibwabwa / Katapa (Ifisashi)';
    const seasonalFruit = isRainy
      ? 'Ripe Mango'
      : isCoolHarvest
        ? 'Sweet Potato / Pumpkin Puree'
        : 'Ripe Pawpaw or Mashed Banana';

    localFoods = [
      {
        name: 'Finger Millet or Maize Flour',
        localName: 'Ubwali / Amale (Bule)',
        nutrients: 'Energy-dense complex carbohydrates & iron (amale)',
        availabilityNote: `Staple across ${village} in ${season.seasonName}`,
      },
      {
        name: 'Pounded Groundnuts',
        localName: 'Mbalala / Ntwilo',
        nutrients: 'Concentrated calories, healthy fats & plant protein for weight gain',
        availabilityNote: 'Local household staple in Northern Province',
      },
      {
        name: 'Pounded Kapenta (Small Dried Fish)',
        localName: 'Kapenta uwapelwa',
        nutrients: 'Complete animal protein, calcium, iron & zinc for catch-up growth',
        availabilityNote: 'Affordable & easy to powder for young children',
      },
      {
        name: seasonalGreen,
        localName: isRainy ? 'Bondwe / Chibwabwa' : 'Kalembula / Ifisashi',
        nutrients: 'Vitamin A, iron & folate to repair immunity and skin/hair health',
        availabilityNote: `In season now (${season.monthLabel}) in ${village}`,
      },
      {
        name: seasonalFruit,
        localName: isRainy ? 'Yembe (Mango)' : isCoolHarvest ? 'Fyumbu / Cipushi' : 'Popo / Inkonde',
        nutrients: 'Vitamin C & beta-carotene (helps absorb iron from grains & greens)',
        availabilityNote: `Locally harvested in ${village} during ${season.seasonName}`,
      },
    ];

    const textureNote =
      ageMonths < 9
        ? `6–8 mos (${ageDisplay}): Serve smooth, thick mashed porridge (not watery) 2–3 times/day + breastmilk`
        : ageMonths < 12
          ? `9–11 mos (${ageDisplay}): Serve thick finely chopped/mashed food 3–4 times/day + 1–2 snacks`
          : ageMonths < 24
            ? `12–23 mos (${ageDisplay}): Serve enriched family foods 3–4 times/day + 2 nutritious snacks + breastfeeding`
            : `24+ mos (${ageDisplay}): Serve 3 family meals + 2 high-energy enriched snacks daily`;

    recipes = [
      {
        title: 'Enriched Millet/Maize Porridge (Ubwali bwa Ntwilo na Kapenta)',
        prepTime: '20 mins',
        ageAdaptation: textureNote,
        ingredients: [
          '4 heaped tablespoons finger millet (amale) or maize meal',
          '2 tablespoons smooth pounded groundnut paste (ntwilo)',
          '1 tablespoon finely pounded kapenta powder (or 1 beaten egg)',
          '1 handful finely shredded fresh bondwe or pumpkin leaves',
          '1 teaspoon cooking oil (if available) + clean boiled water',
        ],
        steps: [
          'Mix millet or maize meal with a little cold clean water into a smooth paste, then stir into 1.5 cups boiling water.',
          'Cook on gentle heat for 10 minutes until thick enough to stay on a spoon (never watery).',
          'Stir in pounded kapenta powder and shredded greens; simmer 5 more minutes until leaves are very soft.',
          'Remove from heat, fold in groundnut paste (and 1 tsp oil), cool slightly, and feed patiently with a clean cup/spoon.',
        ],
      },
      {
        title: isRainy
          ? 'Ifisashi with Soft Beans & Mango Mashed Snack'
          : 'Mashed Sweet Potato/Pumpkin with Groundnuts & Beans',
        prepTime: '25 mins',
        ageAdaptation: textureNote,
        ingredients: [
          '1/2 cup well-cooked dehulled beans (cilemba) mashed smooth',
          isRainy ? '1 cup fresh chibwabwa/bondwe leaves' : '1 cup cooked mashed pumpkin or sweet potato',
          '2 tablespoons groundnut powder (ntwilo)',
          isRainy ? '1/2 ripe mashed mango as vitamin-C side' : '1/2 mashed ripe banana or pawpaw',
        ],
        steps: [
          'Mash cooked soft beans thoroughly (remove skins for children under 12 months).',
          'Simmer greens or pumpkin with a splash of clean water until soft, then stir in groundnut powder for 3–5 minutes.',
          'Combine into a rich, thick mash and serve warm; follow with mashed ripe seasonal fruit to boost iron absorption.',
        ],
      },
    ];
  }

  return {
    malnutritionType,
    seasonLabel: season.seasonLabel,
    village,
    ageDisplay,
    safetyNote,
    localFoods,
    recipes,
    youtubeVideos: [],
    sourceEngine: 'offline-moh',
  };
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceLabel(km: number): string {
  if (!Number.isFinite(km)) return '—';
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(2)} km`;
}

export function getVillageCoordinates(village: string): { lat: number; lng: number } {
  const norm = normalizeVillageName(village);
  const match = VILLAGE_COORDS.find(
    (v) => v.village.toLowerCase() === norm.toLowerCase()
  );
  return match ? { lat: match.lat, lng: match.lng } : { lat: -10.2152, lng: 31.1825 };
}

export function findNearestWaterPoints(
  origin: { lat: number; lng: number },
  waterPoints: WaterPoint[]
): Array<WaterPoint & { distanceKm: number }> {
  return waterPoints
    .map((wp) => ({
      ...wp,
      distanceKm: calculateDistanceKm(origin.lat, origin.lng, wp.lat, wp.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function buildDhis2DataValueSet(params: {
  cases: CaseItem[];
  outreachPost: string;
  monthKey: string;
  mohApiConfigured?: boolean;
}): Dhis2DataValueSetPayload {
  const { cases, outreachPost, monthKey, mohApiConfigured = false } = params;
  const period = monthKey.replace('-', '');
  const verifiedCases = cases.filter(
    (c) => c.dhis2SyncStatus === 'Verified · Ready for DHIS2'
  );
  const targetCases = verifiedCases.length > 0 ? verifiedCases : cases;

  const isMalariaRdtTested = (c: CaseItem) =>
    (c.commoditiesUsed || []).some((u) => u.toLowerCase().includes('rdt')) ||
    (c.conditions || []).includes('Malaria') ||
    c.classification.toLowerCase().includes('malaria');
  const isMalariaPositive = (c: CaseItem) =>
    (c.conditions || []).includes('Malaria') ||
    c.classification.toLowerCase().includes('rdt +');

  const mRdtTested = targetCases.filter(isMalariaRdtTested).length;
  const malariaPositive = targetCases.filter(isMalariaPositive).length;
  const malariaTravelled = targetCases.filter(
    (c) => isMalariaPositive(c) && c.malariaTravelStatus === 'Travelled Case'
  ).length;
  const malariaLocal = targetCases.filter(
    (c) => isMalariaPositive(c) && c.malariaTravelStatus !== 'Travelled Case'
  ).length;
  const actDispensed = targetCases.filter((c) =>
    (c.commoditiesUsed || []).some((u) => u.toUpperCase().includes('ACT'))
  ).length;
  const rasAdministeredCount = targetCases.filter((c) =>
    (c.commoditiesUsed || []).some((u) => u.toLowerCase().includes('rectal artesunate'))
  ).length;
  const pneumoniaCases = targetCases.filter((c) =>
    (c.conditions || []).includes('Pneumonia')
  ).length;
  const diarrhoeaCases = targetCases.filter((c) =>
    (c.conditions || []).includes('Diarrhoea')
  ).length;
  const samMamCases = targetCases.filter((c) =>
    (c.conditions || []).includes('Malnutrition / SAM')
  ).length;
  const urgentReferrals = targetCases.filter((c) => c.isUrgentReferral).length;

  const orgUnitUid =
    outreachPost === 'Chilengwa Lesa Outreach Post'
      ? 'ZM_KAS_CHILENGWA_L5'
      : outreachPost === 'Kampamba Outreach Post'
        ? 'ZM_KAS_KAMPAMBA_L5'
        : outreachPost === 'Kapongolo Outreach Post'
          ? 'ZM_KAS_KAPONGOLO_L5'
          : 'ZM_KAS_KASAKULA_RHC_L4';

  return {
    dataSet: 'ZM_MOH_ICCM_MALARIA_MONTHLY',
    period,
    orgUnit: orgUnitUid,
    orgUnitName: outreachPost === 'All Outreach Posts' ? 'Kasakula Rural Health Centre' : outreachPost,
    completeDate: new Date().toISOString().slice(0, 10),
    status: mohApiConfigured
      ? 'Ready for Direct DHIS2 API Sync'
      : 'Awaiting MoH DHIS2 Approval (Verified Pre-Entry Format)',
    dataValues: [
      { dataElement: 'ICCM_TOTAL_UNDER5_ATTENDED', label: 'Total Children Attended (iCCM)', value: targetCases.length },
      { dataElement: 'MAL_RDT_TESTED', label: 'Malaria mRDT Tested', value: mRdtTested },
      { dataElement: 'MAL_RDT_POSITIVE', label: 'Malaria Confirmed (RDT +)', value: malariaPositive },
      { dataElement: 'MAL_TRAVELLED_CASE', label: 'Malaria — Travelled Cases (≥1 night diff. district <1m)', value: malariaTravelled },
      { dataElement: 'MAL_LOCAL_CASE', label: 'Malaria — Local Cases', value: malariaLocal },
      { dataElement: 'MAL_ACT_DISPENSED', label: 'ACT Courses Dispensed', value: actDispensed },
      { dataElement: 'MAL_RAS_PREREFERRAL', label: 'Pre-Referral Rectal Artesunate (RAS)', value: rasAdministeredCount },
      { dataElement: 'ICCM_PNEUMONIA', label: 'Pneumonia / Fast Breathing Cases', value: pneumoniaCases },
      { dataElement: 'ICCM_DIARRHOEA', label: 'Acute Watery Diarrhoea Cases', value: diarrhoeaCases },
      { dataElement: 'IMAM_SAM_MAM', label: 'Malnutrition (SAM / MAM) Cases', value: samMamCases },
      { dataElement: 'ICCM_URGENT_REFERRALS', label: 'Urgent Referrals to Kasakula RHC', value: urgentReferrals },
    ],
  };
}

export function buildSuggestedFollowUpForCase(caseItem: {
  conditions?: string[];
  classification?: string;
  dangerSigns?: string[];
}): string {
  const conds = (caseItem.conditions || []).map((c) => c.toLowerCase());
  const classLower = (caseItem.classification || '').toLowerCase();
  const lines: string[] = [];

  if (conds.some((c) => c.includes('malaria')) || classLower.includes('malaria')) {
    lines.push('Visit home within 24 hours: check for fever, convulsions, or extreme weakness');
    lines.push('Confirm child is drinking fluids and taking every dose of prescribed oral malaria medicine (AL / Coartem)');
    lines.push('Check palms/eyes for paleness (anaemia) and return to RHC immediately if unable to drink or fever returns');
  }
  if (conds.some((c) => c.includes('pneumonia')) || classLower.includes('pneumonia')) {
    lines.push('Visit home within 24–48 hours: count breaths per minute and check for chest indrawing');
    lines.push('Confirm caregiver is giving the full prescribed antibiotic (Amoxicillin) course');
  }
  if (conds.some((c) => c.includes('diarrhoea')) || classLower.includes('diarrhoea')) {
    lines.push('Check stool frequency, sunken eyes, and confirm child drinks ORS + completes 10-day Zinc tablets');
  }
  if (
    conds.some((c) => c.includes('malnutrition') || c.includes('sam') || c.includes('mam')) ||
    classLower.includes('malnutrition') ||
    classLower.includes('sam') ||
    classLower.includes('mam')
  ) {
    lines.push('Check feet for swelling (pitting oedema), measure MUAC weekly, and confirm RUTF feeding');
  }
  if (conds.some((c) => c.includes('safeguarding')) || classLower.includes('safeguarding')) {
    lines.push('Conduct confidential welfare check with caregiver support; report any new danger signs to RHC');
  }

  if (lines.length === 0) {
    lines.push('Visit home within 24 hours to check fever, feeding, and danger signs');
    lines.push('Confirm caregiver is giving all medicines prescribed by Kasakula RHC');
  }

  return lines.join('\n');
}

export function validateFollowUpOrderLocally(params: {
  followUpText: string;
  treatmentText?: string;
  classification: string;
  conditions: string[];
  dangerSigns: string[];
}): {
  isAppropriate: boolean;
  isClearForChw: boolean;
  severity: 'ok' | 'warning';
  flagReason: string;
  suggestedRewrite: string;
  sourceEngine: 'clinical-rules';
} {
  const raw = params.followUpText.trim();
  const lower = raw.toLowerCase();
  const classLower = (params.classification || '').toLowerCase();
  const condLower = (params.conditions || []).map((c) => c.toLowerCase()).join(' ');
  const combinedDiag = `${classLower} ${condLower}`;

  const hasMalaria = combinedDiag.includes('malaria');
  const hasPneumonia = combinedDiag.includes('pneumonia') || combinedDiag.includes('ari') || combinedDiag.includes('fast breathing');
  const hasDiarrhoea = combinedDiag.includes('diarrhoea') || combinedDiag.includes('diarrhea');
  const hasMalnutrition =
    combinedDiag.includes('sam') ||
    combinedDiag.includes('mam') ||
    combinedDiag.includes('malnutrition') ||
    combinedDiag.includes('oedema');

  const suggestedRewrite = buildSuggestedFollowUpForCase({
    conditions: params.conditions,
    classification: params.classification,
    dangerSigns: params.dangerSigns,
  });

  if (!raw) {
    return {
      isAppropriate: true,
      isClearForChw: true,
      severity: 'ok',
      flagReason: '',
      suggestedRewrite,
      sourceEngine: 'clinical-rules',
    };
  }

  const mentionsBreathing =
    /\b(check\s+breathing|breathing\s+rate|respiratory\s+rate|fast\s+breathing|chest\s+indrawing|count\s+breaths|amoxicillin|cough|lungs?)\b/i.test(
      lower
    );
  const mentionsMalariaMonitor =
    /\b(malaria|fever|temp|temperature|al\b|coartem|act\b|artesunate|antimalarial|convulsion|fit|pallor|pale|anaemia|anemia|urine|drink|fluid|hydrate)\b/i.test(
      lower
    );
  const mentionsDiarrhoeaOnly =
    /\b(ors|zinc|loose\s+stool|watery\s+stool|diarrhoea|diarrhea)\b/i.test(lower);
  const mentionsMalnutritionOnly =
    /\b(muac|rutf|plumpy|oedema|edema|mid-upper\s+arm)\b/i.test(lower);

  const issues: string[] = [];
  let isAppropriate = true;
  let isClearForChw = true;

  // 1. Diagnosis-to-order clinical mismatch checks
  if (hasMalaria && !hasPneumonia && mentionsBreathing && !mentionsMalariaMonitor) {
    isAppropriate = false;
    issues.push(
      `This child was diagnosed with ${params.classification} (no Pneumonia/ARI recorded). Checking breathing alone misses critical Malaria follow-up (fever, convulsions, pallor/anaemia, fluid intake, and completing oral malaria doses).`
    );
  } else if (hasMalaria && !hasDiarrhoea && mentionsDiarrhoeaOnly && !mentionsMalariaMonitor) {
    isAppropriate = false;
    issues.push(
      `This child's diagnosis is ${params.classification}, not Acute Diarrhoea. ORS/Zinc instructions alone do not cover malaria danger signs or antimalarial completion.`
    );
  } else if (hasDiarrhoea && !hasMalaria && /\b(coartem|act\b|artesunate|rdt|antimalarial)\b/i.test(lower)) {
    isAppropriate = false;
    issues.push(
      `The written order mentions antimalarial medicine/RDT, but Malaria was NOT diagnosed in this child (${params.classification}).`
    );
  } else if (hasPneumonia && !hasMalaria && /\b(coartem|act\b|artesunate|antimalarial)\b/i.test(lower)) {
    isAppropriate = false;
    issues.push(
      `The written order references antimalarials, but this child was diagnosed with ${params.classification} rather than Malaria.`
    );
  } else if (!hasMalnutrition && mentionsMalnutritionOnly && !mentionsMalariaMonitor && !mentionsBreathing) {
    isAppropriate = false;
    issues.push(
      `The written order focuses on MUAC/RUTF/oedema, which does not match this patient's primary diagnosis (${params.classification}).`
    );
  }

  // 2. CHW comprehension & hospital-only jargon checks
  const jargonMatches = raw.match(
    /\b(auscultate|crepitations|rhonchi|spo2|pulse\s+ox|oximeter|titrate|intravenous|\biv\b|cannula|intubate|catheter|creatinine|electrolytes|glasgow|gcs|lumbar|nebuli[sz]e|hemodynamic|haemodynamic|parenteral|tachypnoea|tachypnea|hepatomegaly|splenomegaly)\b/gi
  );
  if (jargonMatches && jargonMatches.length > 0) {
    isClearForChw = false;
    const uniqueTerms = Array.from(new Set(jargonMatches.map((m) => m.trim())));
    issues.push(
      `Contains technical clinical/hospital terms (${uniqueTerms.join(', ')}) that a CHW may find difficult to understand or cannot perform during a village home visit. Consider plain-language instructions or recording a vernacular audio order.`
    );
  }

  // 3. Overly terse / ambiguous instruction check
  const wordCount = raw.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 3 && !issues.length) {
    isClearForChw = false;
    issues.push(
      `The order "${raw}" is very brief and may be unclear for the CHW (specify when to visit, what signs to check, and when to refer back to Kasakula RHC).`
    );
  }

  return {
    isAppropriate,
    isClearForChw,
    severity: !isAppropriate || !isClearForChw ? 'warning' : 'ok',
    flagReason: issues.join(' '),
    suggestedRewrite,
    sourceEngine: 'clinical-rules',
  };
}

export interface OverdueReferralEntry {
  caseItem: CaseItem;
  daysElapsed: number;
}

export function getDaysElapsedSinceIsoDate(
  dateStr?: string,
  referenceIso: string = new Date().toISOString().slice(0, 10)
): number {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    return 0;
  }
  const [sy, sm, sd] = dateStr.trim().split('-').map(Number);
  const [ry, rm, rd] = referenceIso.trim().split('-').map(Number);
  const startUtc = Date.UTC(sy, (sm || 1) - 1, sd || 1);
  const refUtc = Date.UTC(ry, (rm || 1) - 1, rd || 1);
  if (Number.isNaN(startUtc) || Number.isNaN(refUtc)) return 0;
  return Math.max(0, Math.floor((refUtc - startUtc) / (1000 * 60 * 60 * 24)));
}

export function getOverdueReferredCases(
  cases: CaseItem[],
  referenceIso: string = new Date().toISOString().slice(0, 10),
  minOverdueDays = 2
): OverdueReferralEntry[] {
  return cases
    .filter((c) => c.isUrgentReferral && c.status === 'Pending Facility Arrival')
    .map((caseItem) => ({
      caseItem,
      daysElapsed: getDaysElapsedSinceIsoDate(caseItem.date, referenceIso),
    }))
    .filter((entry) => entry.daysElapsed >= minOverdueDays)
    .sort((a, b) => b.daysElapsed - a.daysElapsed);
}

export function createOverdueReferralAlertPayload(
  overdueEntries: OverdueReferralEntry[],
  todayIso: string = new Date().toISOString().slice(0, 10)
): PendingEmailAlert {
  const count = overdueEntries.length;
  const firstVillage = overdueEntries[0]?.caseItem.village || 'Kasakula Catchment';
  const lines = overdueEntries.map(({ caseItem, daysElapsed }, idx) => {
    const signs =
      caseItem.dangerSigns && caseItem.dangerSigns.length > 0
        ? caseItem.dangerSigns.join(', ')
        : caseItem.classification;
    return [
      `${idx + 1}. Case ${caseItem.id} — ${caseItem.childName} (${caseItem.gender}, ${caseItem.age})`,
      `   Patient ID: ${caseItem.patientId} · Caregiver: ${caseItem.guardian}`,
      `   Village: ${caseItem.village} · Outreach Post: ${caseItem.outreachPost} (CHW: ${caseItem.chwName})`,
      `   Referred Date: ${caseItem.date} (${daysElapsed} days ago — NOT recorded at Kasakula RHC)`,
      `   Clinical Classification / Danger Signs: ${signs}`,
    ].join('\n');
  });

  return {
    id: `OVERDUE-REF-${todayIso}-${Math.floor(1000 + Math.random() * 9000)}`,
    alertType: 'overdue_referral',
    recipient: 'wonganii@wong-zulu.guru',
    subject: `URGENT AURA REFERRAL ESCALATION (${count} ${count === 1 ? 'Child' : 'Children'} >=2 Days Overdue at Kasakula RHC)`,
    village: firstVillage,
    summaryText: `${count} urgent referral(s) not received at Kasakula RHC within 2 days.`,
    bodyText: [
      'AURA AUTOMATED REFERRAL NON-ARRIVAL ESCALATION (>= 48 HOURS / 2 DAYS)',
      '========================================================================',
      `Alert Date: ${todayIso}`,
      'Receiving Facility: Kasakula Rural Health Centre (Kasama District Health Office)',
      `Overdue Referred Cases Count: ${count}`,
      '',
      'The following urgently referred paediatric cases have NOT been marked as attended at Kasakula RHC within 2 days of CHW referral:',
      '',
      ...lines,
      '',
      'REQUIRED IMMEDIATE ACTION:',
      '1. Referring CHW: Conduct an immediate household visit/phone trace to confirm caregiver transport status and assist urgent transfer.',
      '2. Kasakula RHC In-Charge: Verify outpatient/maternal-child register in case child arrived under another record, and update AURA once attended.',
      '3. Kasama DHO Supervision: Follow up with Outreach Post if transport or caregiver barriers prevent referral completion.',
    ].join('\n'),
    status: 'pending_confirmation',
  };
}

export function getIsoWeekKey(date: Date = new Date()): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}





