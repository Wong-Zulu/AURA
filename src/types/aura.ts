export type LanguageCode = 'en' | 'bemba' | 'nyanja';
export type ViewMode = 'split' | 'mobile' | 'facility';
export type ChwScreen = 'home' | 'assess' | 'maternal' | 'referrals' | 'dashboard' | 'stock' | 'training' | 'register_scan' | 'help';
export type FacilityTab = 'referrals' | 'analytics' | 'waterpoints' | 'dhis2' | 'maternal' | 'safeguarding';

export type BirthCertificateStatus =
  | 'Registered (Certificate Issued)'
  | 'Birth Notification Only'
  | 'Not Registered'
  | 'Unknown';

export type SchoolGoingStatus =
  | 'Attending School'
  | 'Not Attending School'
  | 'Too Young / Pre-School'
  | 'Unknown';

export interface ChwUser {
  username: string;
  fullName: string;
  province?: string;
  district?: string;
  outreachPost: string;
  primaryVillage: string;
  latLong: string;
  catchmentPop: number;
  facility: string;
}

export interface StockItem {
  sku: string;
  name: string;
  unit: string;
  count: number;
  max: number;
  category: string;
}

export interface StockReceipt {
  id: string;
  date: string;
  monthKey: string;
  sku: string;
  itemName: string;
  qty: number;
  source: string;
  receivedByChw: string;
  outreachPost: string;
  note?: string;
}

export interface VisitRecord {
  visitId: string;
  date: string;
  daysAgo: number;
  source: string;
  village?: string;
  conditions: string[];
  classification: string;
  dangerSigns: string[];
  treatment: string;
  outcome: string;
  chwName?: string;
  outreachPost?: string;
  caregiverConsent?: boolean;
  consentTimestamp?: string;
  malariaTravelStatus?: 'Travelled Case' | 'Local Case';
  malariaTravelDestination?: string;
  delayedArrivalReason?: string;
  delayedArrivalOtherNote?: string;
  arrivalDaysElapsed?: number;
}

export interface PatientRecord {
  patientId: string;
  childName: string;
  gender: 'Male' | 'Female';
  age: string;
  guardian: string;
  village: string;
  outreachPost?: string;
  birthCertificateStatus?: BirthCertificateStatus;
  birthCertificateNumber?: string;
  schoolGoingStatus?: SchoolGoingStatus;
  schoolAbsenceReason?: string;
  visits: VisitRecord[];
}

export type TeleConsultStatus =
  | 'Awaiting Clinician Review'
  | 'Clinician Replied'
  | 'Acknowledged by CHW';

export type TeleConsultDecision =
  | 'Confirm AURA Analysis'
  | 'Override / Downgrade'
  | 'Escalate to Urgent Referral';

export interface TeleConsultRequest {
  status: TeleConsultStatus;
  doubtArea: string;
  chwQuestion: string;
  auraMetricsSummary: string;
  requestedAt: string;
  deliveryMode: 'cloud-live' | 'offline-queued';
  clinicianDecision?: TeleConsultDecision;
  revisedClassification?: string;
  clinicianReply?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  chwAudioQuery?: FollowUpAudioOrder;
}

export interface CaseItem {
  id: string;
  patientId: string;
  date: string;
  childName: string;
  gender: 'Male' | 'Female';
  age: string;
  guardian: string;
  village: string;
  chwName: string;
  outreachPost: string;
  timestamp: string;
  conditions: string[];
  classification: string;
  dangerSigns: string[];
  isUrgentReferral: boolean;
  status: 'Pending Facility Arrival' | 'Attended - Follow-up Needed' | 'Follow-up Completed' | 'Community Managed';
  commoditiesUsed: string[];
  facilityNotes: string;
  followUpInstructions: string[];
  abuseFlagged?: boolean;
  caregiverConsent?: boolean;
  consentTimestamp?: string;
  malariaTravelStatus?: 'Travelled Case' | 'Local Case';
  malariaTravelDestination?: string;
  dhis2SyncStatus?: 'Pending Verification' | 'Verified · Ready for DHIS2' | 'Flagged for Review';
  dhis2VerifiedBy?: string;
  dhis2VerifiedAt?: string;
  followUpValidation?: FollowUpValidationFlag;
  followUpAudioOrder?: FollowUpAudioOrder;
  birthCertificateStatus?: BirthCertificateStatus;
  birthCertificateNumber?: string;
  schoolGoingStatus?: SchoolGoingStatus;
  schoolAbsenceReason?: string;
  teleConsult?: TeleConsultRequest;
  delayedArrivalReason?: string;
  delayedArrivalOtherNote?: string;
  arrivalDaysElapsed?: number;
}

export interface FollowUpValidationFlag {
  isAppropriate: boolean;
  isClearForChw: boolean;
  severity: 'ok' | 'warning';
  flagReason: string;
  suggestedRewrite?: string;
  overriddenByStaff?: boolean;
  checkedAt?: string;
  sourceEngine?: 'gemini' | 'clinical-rules';
}

export interface FollowUpAudioOrder {
  dataUrl: string;
  mimeType: string;
  languageLabel: string;
  durationSec: number;
  recordedAt: string;
  recordedBy?: string;
}

export interface WelfareAlert {
  id: string;
  timestamp: string;
  village: string;
  childAge: string;
  bruiseLocation: string;
  bruiseStage: string;
  patterned: boolean;
  status: string;
  alertCategory?: 'physical_abuse' | 'educational_neglect';
  neglectReason?: string;
}

export interface NarrativeSample {
  id: string;
  shortTitle: string;
  label: string;
  english: string;
  bemba: string;
  nyanja: string;
}

export interface ExtractedSymptoms {
  vomitingEverything: boolean;
  fever: boolean;
  headache: boolean;
  sunkenEyes: boolean;
  diarrhoea: boolean;
  coughOrBreathing: boolean;
  swollenFeetOrLegs: boolean;
  reddishThinHair: boolean;
  swollenAbdomen: boolean;
  oldMansFaceOrMalnutrition: boolean;
  bruiseDetected: boolean;
  convulsions: boolean;
  narratedRecentAntimalarial?: boolean;
  priorMalariaMedicine?: string;
}

export interface NarrativeExtractionResult {
  childName: string;
  gender: 'Male' | 'Female';
  caregiver: string;
  ageMonths: number;
  ageDisplay: string;
  village: string;
  englishSummary?: string;
  clinicalRationale?: string;
  sourceEngine: 'gemini' | 'offline-rules';
  symptoms: ExtractedSymptoms;
}

export interface RecentMalariaHistoryMatch {
  visit: VisitRecord;
  daysAgo: number;
  chwName?: string;
  sameChw: boolean;
  medicationTaken: string;
}

export interface ParsedProfile {
  patientId: string;
  isReturnPatient: boolean;
  priorVisits: VisitRecord[];
  recentMalariaHistoryVisit?: VisitRecord;
  recentMalariaHistoryMatch?: RecentMalariaHistoryMatch;
  narratedRecentAntimalarial: boolean;
  narratedPriorMalariaMedicine?: string;
  caregiverConsent: boolean;
  consentTimestamp?: string;
  childName: string;
  gender: 'Male' | 'Female';
  caregiver: string;
  ageMonths: number;
  ageDisplay: string;
  village: string;
  englishSummary?: string;
  clinicalRationale?: string;
  sourceEngine: 'gemini' | 'offline-rules';
  symptoms: ExtractedSymptoms;
  prompts: {
    needRdt: boolean;
    needRespVideo: boolean;
    needNutritionCheck: boolean;
    needBruiseCheck: boolean;
  };
  ragCitations: string[];
}

export interface ActDeduction {
  sku: string;
  qty: number;
  label: string;
}

export interface ActPlan {
  canFulfill: boolean;
  requiredLabel: string;
  tabletsNeeded: number;
  isCombined: boolean;
  explanation: string;
  deductions: ActDeduction[];
}

export type RdtOutcome =
  | 'Pending AI Scan'
  | 'Positive (Pf)'
  | 'Negative'
  | 'Damaged / Invalid'
  | 'Unclear Frame';

export type OedemaGrade =
  | 'Pending AI Scan'
  | 'Absent (0)'
  | 'Mild (+)'
  | 'Moderate (++)'
  | 'Severe (+++)'
  | 'Unclear Frame';

export interface PreReferralRasPlan {
  recommended: boolean;
  contraindicatedUnder2Mos: boolean;
  overAgeLimit6Yrs: boolean;
  dosageLabel: string;
  suppositoriesNeeded: number;
  inStock: boolean;
  rationale: string;
}

export interface ClinicalSummary {
  dangerSigns: string[];
  conditionsDetected: string[];
  hasFastBreathing: boolean;
  hasChestIndrawing: boolean;
  hasSam: boolean;
  hasMam: boolean;
  malariaPositive: boolean;
  rdtDamaged: boolean;
  actContraindicatedRecent: boolean;
  isUnder2Months: boolean;
  isSevereMalaria: boolean;
  chwCannotTreatMalariaReason: string | null;
  preReferralRasPlan: PreReferralRasPlan | null;
  abuseSuspected: boolean;
  isUrgentReferral: boolean;
  actPlan: ActPlan | null;
  classification: string;
}

export interface ChartFilter {
  type: 'outreachPost' | 'village' | 'disease' | 'day' | 'gender' | 'ageGroup';
  value: string;
  displayLabel: string;
  parentOutreachPost?: string;
}

export interface SafeguardingToast {
  alertId: string;
  message: string;
  status?: 'queued' | 'sending' | 'sent' | 'error';
}

export interface EmailAttachment {
  filename: string;
  mimeType: string;
  contentBase64: string;
}

export interface PendingEmailAlert {
  id: string;
  alertType:
    | 'diarrhoea_outbreak'
    | 'safeguarding_abuse'
    | 'overdue_referral'
    | 'weekly_facility_report'
    | 'monthly_facility_report'
    | 'maternal_danger_sign'
    | 'maternal_delivery_alert'
    | 'tele_consult_sensecheck';
  recipient: string;
  subject: string;
  village: string;
  summaryText: string;
  bodyText: string;
  attachments?: EmailAttachment[];
  status: 'pending_confirmation' | 'sending' | 'sent' | 'error';
  errorMessage?: string;
}

export interface NutritionFoodItem {
  name: string;
  localName: string;
  nutrients: string;
  availabilityNote: string;
}

export interface NutritionRecipe {
  title: string;
  prepTime: string;
  ageAdaptation: string;
  ingredients: string[];
  steps: string[];
}

export interface NutritionVideoRecommendation {
  title: string;
  url: string;
  videoId: string | null;
  channelOrSource: string;
}

export interface NutritionRecommendationPlan {
  malnutritionType: string;
  seasonLabel: string;
  village: string;
  ageDisplay: string;
  safetyNote: string;
  localFoods: NutritionFoodItem[];
  recipes: NutritionRecipe[];
  youtubeVideos: NutritionVideoRecommendation[];
  sourceEngine: 'gemini' | 'offline-moh';
}

export type WaterPointStatus = 'Functional' | 'Damaged' | 'Contaminated' | 'Disused';

export interface WaterPoint {
  id: string;
  mWaterId: string;
  name: string;
  sourceType:
    | 'Borehole (India Mark II)'
    | 'Protected Shallow Well'
    | 'Unprotected Spring'
    | 'Piped Kiosk'
    | 'River / Stream Intake';
  lat: number;
  lng: number;
  status: WaterPointStatus;
  nearestVillage: string;
  sharedByPosts: string[];
  lastInspected: string;
  ecoliRisk: 'Low / Safe' | 'Moderate' | 'High (Contaminated)' | 'Dry / Non-Flowing';
  notes: string;
  sourceSystem: 'mwater-api' | 'mwater-catchment-seed' | 'manual-chw';
}

export interface VillageGeoCoord {
  village: string;
  lat: number;
  lng: number;
  outreachPosts: string[];
}

export interface Dhis2DataValue {
  dataElement: string;
  label: string;
  categoryOptionCombo?: string;
  value: number;
}

export interface Dhis2DataValueSetPayload {
  dataSet: string;
  period: string;
  orgUnit: string;
  orgUnitName: string;
  completeDate: string;
  status: 'Awaiting MoH DHIS2 Approval (Verified Pre-Entry Format)' | 'Ready for Direct DHIS2 API Sync';
  dataValues: Dhis2DataValue[];
}

export type GestationalAgeMethod = 'lmp' | 'edd' | 'weeks' | 'months' | 'unknown';
export type UnknownGaReason = 'visibly_pregnant' | 'positive_test' | 'missed_periods_no_fp';

export interface PregnancyRiskFactors {
  isFirstPregnancy: boolean;
  priorMiscarriagesOrStillbirths: boolean;
  previousChildbirthDifficulties: boolean;
  deliveredFourOrMore: boolean;
  lastBabyUnderOneYear: boolean;
  heartCondition: boolean;
  asthma: boolean;
  highBloodPressure: boolean;
  diabetes: boolean;
  otherHighRiskText?: string;
}

export interface SafePregnancyPractices {
  usesLlin: boolean;
  iptpSpTaken: boolean;
  takingMmsDaily: boolean;
  mmsBottlesDispensed: number;
  mmsTabletsRemaining?: number;
  takingIronFolateDaily: boolean;
  dewormingReceived: boolean;
  ttImmunized: boolean;
  hivTestedLast3Months: boolean;
  birthPlanDiscussed?: boolean;
}

export interface PregnancyHomeVisitRecord {
  id: string;
  visitDate: string;
  visitType:
    | 'registration'
    | 'home_visit'
    | 'danger_sign_check'
    | 'danger_sign_followup'
    | 'anc_reminder';
  outcomeStatus: 'visited' | 'miscarriage' | 'abortion' | 'refused_care' | 'migrated_out';
  eventDate?: string;
  weeksPregnantAtVisit?: number;
  pastAncVisitsRecorded: number;
  pastAncVisitDates: string[];
  scheduledAncDateAttended?: boolean;
  upcomingAncDate?: string;
  dangerSigns: string[];
  attendedFacilityAfterDangerSign?: boolean;
  remindedWomanForAnc?: boolean;
  mmsSuppliedQty?: number;
  notes?: string;
  audioNarrativeSummary?: string;
  chwName: string;
}

export interface DeliveredBabyOutcome {
  babyIndex: number;
  alive: boolean;
  condition?: 'Alive and well' | 'Alive and unwell';
  name?: string;
  gender?: 'Male' | 'Female';
  birthWeightKg?: number | null;
  birthLengthCm?: number | null;
  lowBirthWeightFlag?: boolean;
  birthStuntingRiskFlag?: boolean;
  vaccinesReceived?: 'BCG only' | 'Birth Polio only' | 'BCG and Birth Polio' | 'None';
  exclusivelyBreastfeeding?: boolean;
  initiatedWithin1Hour?: boolean;
  dangerSigns: string[];
  createdPatientId?: string;
  dateOfDeath?: string;
  placeOfDeath?: 'Health facility' | 'Home' | 'Other';
  stillbirth?: boolean;
  deathNotes?: string;
}

export interface DeliveryOutcomeRecord {
  id: string;
  recordedAt: string;
  womanCondition: 'Alive and well' | 'Alive and unwell' | 'Deceased';
  womanDeathDate?: string;
  womanDeathPlace?: 'Health facility' | 'Home' | 'Other';
  deliveredBeforeDeath?: boolean;
  womanDeathNotes?: string;
  womanDangerSigns: string[];
  babiesDelivered: number;
  babiesAlive: number;
  deliveryDate?: string;
  placeOfDelivery?: 'Health facility' | 'Home' | 'Other';
  placeOther?: string;
  facilityDeliveryType?: 'Vaginal' | 'Cesarean';
  conductedBy?: 'Skilled health care provider' | 'Traditional birth attendant' | 'Other';
  conductedByOther?: string;
  babies: DeliveredBabyOutcome[];
  pncVisitsCompleted: Array<'24 hours' | '3 days' | '7 days' | '6 weeks'>;
  additionalPncVisits: number;
  safePostnatalCounseled: boolean;
  lactatingMmsContinued: boolean;
  chwName: string;
  audioNarrativeSummary?: string;
}

export interface PastPregnancyCardSummary {
  outcomeType: 'Delivery' | 'Miscarriage' | 'Abortion';
  dateEnded: string;
  placeOfDelivery?: string;
  babiesDelivered?: number;
  babiesDeceased?: number;
  ancVisits: number;
  highRiskList: string[];
  weeksAtEnd?: number;
}

export interface PncBabyPendingFollowUp {
  babyName: string;
  sinceDate: string;
  dangerSigns: string[];
  unwellStatus?: boolean;
}

export interface MaternalProfile {
  id: string;
  fullName: string;
  ageYears: number;
  village: string;
  outreachPost: string;
  chwName: string;
  registeredDate: string;
  status: 'Active Pregnancy' | 'Delivered' | 'Miscarriage' | 'Abortion' | 'Deceased';
  changeInCare: 'None' | 'Refusing care' | 'Migrated out of area';
  tasksEnabled: boolean;
  careEndedDate?: string;
  weeksPregnantAtEnd?: number;
  gestationalAgeMethod: GestationalAgeMethod;
  unknownGaReason?: UnknownGaReason;
  lmpDate?: string;
  eddDate?: string;
  completedAncClinicVisits: number;
  nextAncClinicVisit?: string;
  lastVisitedDate: string;
  riskFactors: PregnancyRiskFactors;
  currentDangerSigns: string[];
  dangerSignPendingFollowUpSince?: string;
  pncMotherDangerSignSince?: string;
  pncMotherDangerSigns?: string[];
  pncBabyDangerSignsPending?: PncBabyPendingFollowUp[];
  safePregnancyPractices: SafePregnancyPractices;
  mmsCumulativeTablets: number;
  mmsLastDispensedDate?: string;
  visits: PregnancyHomeVisitRecord[];
  deliveryOutcome?: DeliveryOutcomeRecord;
  pastPregnancies?: PastPregnancyCardSummary[];
}

export type MaternalTaskType =
  | 'pregnancy_home_visit'
  | 'pregnancy_visit_unknown_ga'
  | 'health_facility_anc_reminder'
  | 'pregnancy_danger_sign_follow_up'
  | 'delivery'
  | 'pnc_danger_sign_follow_up_mother'
  | 'pnc_danger_sign_follow_up_baby';

export interface MaternalTask {
  id: string;
  maternalId: string;
  womanName: string;
  village: string;
  taskType: MaternalTaskType;
  title: string;
  subtitle: string;
  dueDate: string;
  windowStartDate: string;
  windowEndDate: string;
  isOverdue: boolean;
  isHighRisk: boolean;
  isUrgent: boolean;
  babyName?: string;
  ancTouchpointWeek?: number;
}

export interface MaternalNarrativeSample {
  id: string;
  mode: 'registration' | 'visit' | 'delivery';
  shortTitle: string;
  label: string;
  english: string;
  bemba: string;
  nyanja: string;
}

export interface MaternalNarrativeExtraction {
  mode: 'registration' | 'visit' | 'delivery';
  womanName?: string;
  ageYears?: number;
  village?: string;
  gestationalAgeMethod?: GestationalAgeMethod;
  lmpDate?: string;
  eddDate?: string;
  weeksPregnant?: number;
  monthsPregnant?: number;
  pastAncVisitsCount?: number;
  upcomingAncDate?: string;
  riskFactorsDetected?: string[];
  pregnancyDangerSigns?: string[];
  takingMmsDaily?: boolean;
  mmsBottlesDispensed?: number;
  usesLlin?: boolean;
  takingIronFolateDaily?: boolean;
  dewormingReceived?: boolean;
  ttImmunized?: boolean;
  hivTestedLast3Months?: boolean;
  outcomeStatus?: 'visited' | 'miscarriage' | 'abortion' | 'refused_care' | 'migrated_out';
  deliveryWomanCondition?: 'Alive and well' | 'Alive and unwell' | 'Deceased';
  maternalPostnatalDangerSigns?: string[];
  babiesDelivered?: number;
  babiesAlive?: number;
  placeOfDelivery?: 'Health facility' | 'Home' | 'Other';
  facilityDeliveryType?: 'Vaginal' | 'Cesarean';
  babyName?: string;
  babyGender?: 'Male' | 'Female';
  birthWeightKg?: number | null;
  birthLengthCm?: number | null;
  vaccinesReceived?: 'BCG only' | 'Birth Polio only' | 'BCG and Birth Polio' | 'None';
  exclusivelyBreastfeeding?: boolean;
  initiatedWithin1Hour?: boolean;
  newbornDangerSigns?: string[];
  englishSummary: string;
  sourceEngine: 'gemini' | 'offline-rules';
}

export type RegisterType = 'Passive Register' | 'Active Register';
export type ImciDiseaseArea = 'Malaria' | 'ARI / Respiratory' | 'Diarrhoea' | 'Malnutrition';

export interface RegisterDiseaseCounts {
  testsTotal: number;
  testsU5: number;
  positivesTotal: number;
  positivesU5: number;
  treatmentsTotal: number;
  treatmentsU5: number;
  referralsTotal: number;
  travelledCases: number;
}

export interface RegisterTotalsBlock {
  malaria: RegisterDiseaseCounts;
  ari: RegisterDiseaseCounts;
  diarrhoea: RegisterDiseaseCounts;
  malnutrition: RegisterDiseaseCounts;
}

export interface RegisterStockBalanceItem {
  sku: string;
  name: string;
  unit: string;
  closingBalance: number;
}

export interface RegisterTallyDiscrepancy {
  diseaseArea: ImciDiseaseArea;
  metricKey: keyof RegisterDiseaseCounts;
  metricLabel: string;
  auraCount: number;
  chwWrittenCount: number;
  difference: number;
}

export interface ScannedRegisterPage {
  pageNumber: number;
  rowsCounted: number;
  pageQuality: 'Clear' | 'Unclear Frame';
  confidenceNote: string;
  auraTotals: RegisterTotalsBlock;
  chwWrittenTotals: RegisterTotalsBlock;
  stockBalances: RegisterStockBalanceItem[];
}

export interface RegisterScanRecord {
  id: string;
  monthKey: string;
  registerType: RegisterType;
  chwName: string;
  outreachPost: string;
  facility: string;
  scannedAt: string;
  pageCount: number;
  rowsCounted: number;
  auraTotals: RegisterTotalsBlock;
  chwWrittenTotals: RegisterTotalsBlock;
  stockBalances: RegisterStockBalanceItem[];
  discrepancies: RegisterTallyDiscrepancy[];
  tallyStatus: 'Tallied' | 'Discrepancy Flagged';
  facilityVerificationStatus:
    | 'Pending Verification'
    | 'Verified · Ready for DHIS2'
    | 'Flagged for Recount';
  verifiedBy?: string;
  verifiedAt?: string;
  chwCorrectionNote?: string;
}


