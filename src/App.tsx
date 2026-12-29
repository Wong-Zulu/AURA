import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Baby,
  Ban,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Cpu,
  Droplets,
  HeartPulse,
  History,
  Home,
  LifeBuoy,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Stethoscope,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AnalyticsChartsBlock } from './components/AnalyticsChartsBlock';
import { AuraErrorBoundary, AuraLogo, useCatClock } from './components/AuraBrand';
import { AuraHelpGuide } from './components/AuraHelpGuide';
import { ChwTrainingModule } from './components/ChwTrainingModule';
import { Dhis2RegisterPanel } from './components/Dhis2RegisterPanel';
import { FacilityMaternalPanel } from './components/FacilityMaternalPanel';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { LiveMediaCaptureCard } from './components/LiveMediaCaptureCard';
import { MaternalHealthModule } from './components/MaternalHealthModule';
import {
  AttendReferralModal,
  PatientHistoryModal,
  TeleConsultReviewModal,
} from './components/Modals';
import { NutritionCounselingCard } from './components/NutritionCounselingCard';
import { OfflineIndicator, PWAInstallButton } from './components/PWAComponents';
import { RegisterScanModule } from './components/RegisterScanModule';
import { RotatableBodyMap } from './components/RotatableBodyMap';
import { WaterPointsMapPanel } from './components/WaterPointsMapPanel';
import { ICCM_TRAINING_CHAPTERS } from './data/iccmTrainingData';
import {
  CHW_ACCOUNTS,
  INITIAL_CASES,
  INITIAL_MATERNAL_PROFILES,
  INITIAL_OPENING_STOCK,
  INITIAL_PATIENT_RECORDS,
  INITIAL_STOCK,
  INITIAL_STOCK_RECEIPTS,
  INITIAL_WATER_POINTS,
  OUTREACH_POST_VILLAGES,
  SAMPLE_NARRATIVES,
} from './data/kasamaData';
import {
  BirthCertificateStatus,
  CaseItem,
  ChartFilter,
  ChwScreen,
  ChwUser,
  ExtractedSymptoms,
  FacilityTab,
  FollowUpAudioOrder,
  FollowUpValidationFlag,
  LanguageCode,
  MaternalProfile,
  NarrativeExtractionResult,
  NutritionRecommendationPlan,
  OedemaGrade,
  ParsedProfile,
  PatientRecord,
  PendingEmailAlert,
  RdtOutcome,
  RegisterScanRecord,
  SafeguardingToast,
  SchoolGoingStatus,
  StockItem,
  StockReceipt,
  TeleConsultDecision,
  TeleConsultRequest,
  ViewMode,
  WaterPoint,
  WaterPointStatus,
  WelfareAlert,
} from './types/aura';
import {
  buildClinicalSummary,
  buildOfflineNutritionPlan,
  buildProfileFromExtraction,
  buildSuggestedFollowUpForCase,
  buildTeleConsultSmsText,
  classifyMalnutritionType,
  countWeeklyDiarrhoeaInVillage,
  createAnonymousSafeguardingAlertPayload,
  createEducationalNeglectAlertPayload,
  createOverdueReferralAlertPayload,
  createTeleConsultAlertPayload,
  createWaterPointAlertPayload,
  findMatchingPatientCandidates,
  findRecentMalariaTreatmentMatch,
  generateNewPatientId,
  getDaysElapsedSinceIsoDate,
  getIsoWeekKey,
  getKasamaSeasonInfo,
  getOverdueReferredCases,
  isSchoolGoingAge,
  normalizeVillageName,
  parseNarrativeLocally,
  resolvePatientIdentity,
  validateFollowUpOrderLocally,
} from './utils/clinicalEngine';
import { getActiveMaternalTasks } from './utils/maternalEngine';
import { createMonthlyReportEmailPayload } from './utils/monthlyReportExport';
import { createWeeklyReportEmailPayload } from './utils/weeklyReportExport';
import { sanitizeNarrativeForCloud } from './utils/piiSanitizer';
import {
  analyzeBruiseOnDevice,
  analyzeOedemaOnDevice,
  analyzeRdtOnDevice,
  analyzeRespiratoryOnDevice,
} from './utils/edgeVision';
import {
  auth,
  signInForCloudSync,
  signOutFromCloud,
  testConnection,
} from './firebase';
import {
  addWorkspaceStaffMember,
  CloudSyncBootstrapResult,
  createCloudCase,
  createCloudRegisterScan,
  createCloudSafeguardingAlert,
  createCloudStockReceipt,
  DEFAULT_WORKSPACE_ID,
  ensureUserAndWorkspace,
  seedCatchmentWorkspaceOnce,
  subscribeWorkspaceData,
  syncCloudStockItems,
  updateCloudCaseClinical,
  updateCloudCaseDhis2,
  updateCloudRegisterScanVerification,
  updateCloudSafeguardingAlertStatus,
  upsertCloudMaternalRecord,
  upsertCloudPatient,
  upsertCloudWaterPoint,
} from './services/firestoreSync';
import {
  getGmailAccessToken,
  googleSignInForGmail,
  initGmailAuth,
  logoutGmail,
  markGmailConsentRequired,
} from './utils/gmailAuth';

const STORAGE_KEYS = {
  cases: 'aura_kasama_cases_v1',
  patients: 'aura_kasama_patients_v1',
  maternalProfiles: 'aura_kasama_maternal_v1',
  stock: 'aura_kasama_stock_v1',
  stockReceipts: 'aura_kasama_stock_receipts_v1',
  waterPoints: 'aura_kasama_waterpoints_v1',
  registerScans: 'aura_kasama_register_scans_v1',
  overdueAlertSentDay: 'aura_kasama_overdue_alert_day_v1',
  weeklyReportSentWeek: 'aura_kasama_weekly_report_week_v1',
  monthlyReportSentMonth: 'aura_kasama_monthly_report_month_v1',
  trainingProgress: 'aura_kasama_training_v1',
};

function loadStoredState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getOutreachPostForChw(chwName?: string, village?: string): string {
  const byName = CHW_ACCOUNTS.find(
    (a) => a.fullName.toLowerCase() === (chwName || '').trim().toLowerCase()
  );
  if (byName) return byName.outreachPost;
  const vLower = (village || '').toLowerCase();
  if (vLower.includes('mulenga')) return 'Kampamba Outreach Post';
  if (vLower.includes('milima')) return 'Kapongolo Outreach Post';
  return 'Chilengwa Lesa Outreach Post';
}

function normalizeStoredCases(rawCases: unknown[]): CaseItem[] {
  if (!Array.isArray(rawCases) || rawCases.length === 0) return INITIAL_CASES;
  return rawCases.map((raw) => {
    const item = raw as CaseItem & { zone?: string };
    const village = normalizeVillageName(item.village || item.zone);
    const isLegacySeed2003 = item.id === 'AUR-2003' && item.timestamp === '12:05 CAT';
    const isLegacySeed2004 = item.id === 'AUR-2004' && item.timestamp === '14:20 CAT';
    const chwName =
      isLegacySeed2003 || isLegacySeed2004
        ? 'Mutale Mwansa'
        : item.chwName || 'Mutale Mwansa';
    const outreachPost =
      isLegacySeed2003 || isLegacySeed2004
        ? 'Chilengwa Lesa Outreach Post'
        : item.outreachPost || getOutreachPostForChw(chwName, village);
    const malariaTravelStatus: CaseItem['malariaTravelStatus'] =
      item.malariaTravelStatus ||
      (item.id === 'AUR-2001'
        ? 'Local Case'
        : isLegacySeed2004
          ? 'Travelled Case'
          : undefined);
    const malariaTravelDestination =
      item.malariaTravelDestination ||
      (isLegacySeed2004 ? 'Mungwi District' : undefined);

    return {
      ...item,
      village,
      chwName,
      outreachPost,
      malariaTravelStatus,
      malariaTravelDestination,
    };
  });
}

function normalizeStoredPatients(rawPatients: unknown[]): PatientRecord[] {
  if (!Array.isArray(rawPatients) || rawPatients.length === 0) return INITIAL_PATIENT_RECORDS;
  return rawPatients.map((raw) => {
    const rec = raw as PatientRecord & { zone?: string };
    const village = normalizeVillageName(rec.village || rec.zone);
    const visits = (rec.visits || []).map((v) => {
      const isLegacySeed2003 = v.visitId === 'AUR-2003' && v.date === '2026-12-08';
      const isLegacySeed2004 = v.visitId === 'AUR-2004' && v.date === '2026-12-09';
      const chwName =
        isLegacySeed2003 || isLegacySeed2004
          ? 'Mutale Mwansa'
          : v.chwName || (v.source?.toLowerCase().includes('clinic') ? 'Mutale Mwansa' : undefined);
      const outreachPost =
        isLegacySeed2003 || isLegacySeed2004
          ? 'Chilengwa Lesa Outreach Post'
          : v.outreachPost || (chwName ? getOutreachPostForChw(chwName, village) : undefined);

      return {
        ...v,
        village: normalizeVillageName(v.village || village, village),
        chwName,
        outreachPost,
        malariaTravelStatus: (v.malariaTravelStatus ||
          (v.visitId === 'AUR-2001'
            ? 'Local Case'
            : isLegacySeed2004
              ? 'Travelled Case'
              : undefined)) as CaseItem['malariaTravelStatus'],
        malariaTravelDestination:
          v.malariaTravelDestination || (isLegacySeed2004 ? 'Mungwi District' : undefined),
      };
    });
    const latestVisit = visits[visits.length - 1];
    const outreachPost =
      rec.outreachPost ||
      latestVisit?.outreachPost ||
      getOutreachPostForChw(latestVisit?.chwName, village);

    return {
      ...rec,
      village,
      outreachPost,
      visits,
    };
  });
}

async function safeReadJsonResponse(
  response: Response
): Promise<{ data?: any; error?: string; code?: string; ok?: boolean; messageId?: string }> {
  const rawText = await response.text();
  if (!rawText.trim()) {
    return { error: `Server returned empty response (HTTP ${response.status}).` };
  }
  try {
    return JSON.parse(rawText) as {
      data?: any;
      error?: string;
      code?: string;
      ok?: boolean;
      messageId?: string;
    };
  } catch {
    return {
      error: `AURA AI server returned HTTP ${response.status}. Please retry or use Offline Zambia MoH Rules.`,
    };
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function AuraAppContent() {
  const catTime = useCatClock();

  // Authentication State ([first_name][last_name] convention)
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginUsername, setLoginUsername] = useState('mutalemwansa');
  const [loginPassword, setLoginPassword] = useState('••••••••••••');
  const [loginError, setLoginError] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [chwUser, setChwUser] = useState<ChwUser>(CHW_ACCOUNTS[0]);

  // View Mode & Navigation (supports standalone /chw and /facility routes)
  const lockedView: 'mobile' | 'facility' | null = (() => {
    if (typeof window === 'undefined') return null;
    const p = window.location.pathname.replace(/\/+$/, '') || '/';
    if (p === '/chw' || p.startsWith('/chw/')) return 'mobile';
    if (p === '/facility' || p.startsWith('/facility/')) return 'facility';
    const v = new URLSearchParams(window.location.search).get('view');
    if (v === 'mobile' || v === 'chw') return 'mobile';
    if (v === 'facility' || v === 'rhc') return 'facility';
    return null;
  })();
  const [viewMode, setViewMode] = useState<ViewMode>(lockedView ?? 'split');
  const [chwScreen, setChwScreen] = useState<ChwScreen>('home');
  const [language, setLanguage] = useState<LanguageCode>('en');

  // Core Shared State (Persisted to localStorage)
  const [cases, setCases] = useState<CaseItem[]>(() =>
    normalizeStoredCases(loadStoredState<unknown[]>(STORAGE_KEYS.cases, INITIAL_CASES))
  );
  const [patientRecords, setPatientRecords] = useState<PatientRecord[]>(() =>
    normalizeStoredPatients(
      loadStoredState<unknown[]>(STORAGE_KEYS.patients, INITIAL_PATIENT_RECORDS)
    )
  );
  const [stock, setStock] = useState<StockItem[]>(() => {
    const stored = loadStoredState(STORAGE_KEYS.stock, INITIAL_STOCK);
    return INITIAL_STOCK.map((canonical) => {
      const saved = stored.find((s) => s.sku === canonical.sku);
      return saved
        ? { ...canonical, count: saved.count, max: Math.max(canonical.max, saved.max || canonical.max) }
        : canonical;
    });
  });
  const [stockReceipts, setStockReceipts] = useState<StockReceipt[]>(() =>
    loadStoredState(STORAGE_KEYS.stockReceipts, INITIAL_STOCK_RECEIPTS)
  );
  const [waterPoints, setWaterPoints] = useState<WaterPoint[]>(() =>
    loadStoredState(STORAGE_KEYS.waterPoints, INITIAL_WATER_POINTS)
  );
  const [maternalProfiles, setMaternalProfiles] = useState<MaternalProfile[]>(() =>
    loadStoredState<MaternalProfile[]>(STORAGE_KEYS.maternalProfiles, INITIAL_MATERNAL_PROFILES)
  );
  const [completedTrainingChapters, setCompletedTrainingChapters] = useState<string[]>(() =>
    loadStoredState<string[]>(STORAGE_KEYS.trainingProgress, [])
  );
  const [registerScans, setRegisterScans] = useState<RegisterScanRecord[]>(() =>
    loadStoredState<RegisterScanRecord[]>(STORAGE_KEYS.registerScans, [])
  );
  const [showChwModulesMenu, setShowChwModulesMenu] = useState(false);
  const [showChwSyncModal, setShowChwSyncModal] = useState(false);
  const chwModulesMenuRef = useRef<HTMLDivElement | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [showReceiptForm, setShowReceiptForm] = useState(false);
  const [receiptSku, setReceiptSku] = useState('RDT');
  const [receiptQty, setReceiptQty] = useState(10);
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptSource, setReceiptSource] = useState('Kasakula RHC Monthly Resupply Kit');
  const [receiptNote, setReceiptNote] = useState('');

  // Keep safeguarding alerts strictly out of CHW device localStorage.
  const [welfareAlerts, setWelfareAlerts] = useState<WelfareAlert[]>([]);

  // Firebase Cloud Database Sync State
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [isConnectingCloud, setIsConnectingCloud] = useState(false);
  const [cloudWorkspaceState, setCloudWorkspaceState] =
    useState<CloudSyncBootstrapResult | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState('');
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [staffFormEmail, setStaffFormEmail] = useState('');
  const [staffFormUid, setStaffFormUid] = useState('');
  const [staffFormRole, setStaffFormRole] = useState<'chw' | 'facility' | 'admin'>('chw');
  const [staffFormPost, setStaffFormPost] = useState('Chilengwa Lesa Outreach Post');
  const [staffSaveFeedback, setStaffSaveFeedback] = useState('');

  // Gmail OAuth & Automated Silent Alert Dispatch State (in-memory only)
  const [isGmailConnected, setIsGmailConnected] = useState(false);
  const [gmailUserEmail, setGmailUserEmail] = useState<string | null>(null);
  const [isConnectingGmail, setIsConnectingGmail] = useState(false);
  const [emailAlertQueue, setEmailAlertQueue] = useState<PendingEmailAlert[]>([]);
  const [gmailBannerError, setGmailBannerError] = useState('');
  const [silentWaterAlertSentVillages, setSilentWaterAlertSentVillages] = useState<
    Record<string, boolean>
  >({});
  const [overdueEmailSentDay, setOverdueEmailSentDay] = useState<string>(() =>
    loadStoredState<string>(STORAGE_KEYS.overdueAlertSentDay, '')
  );
  const [lastWeeklyReportSentWeek, setLastWeeklyReportSentWeek] = useState<string>(() =>
    loadStoredState<string>(STORAGE_KEYS.weeklyReportSentWeek, '')
  );
  const [lastMonthlyReportSentMonth, setLastMonthlyReportSentMonth] = useState<string>(() =>
    loadStoredState<string>(STORAGE_KEYS.monthlyReportSentMonth, '')
  );
  const dispatchingAlertIdsRef = useRef<Set<string>>(new Set());
  const overdueQueuedKeysRef = useRef<Set<string>>(new Set());
  const weeklyAutoQueuedWeekRef = useRef<string>('');
  const monthlyAutoQueuedMonthRef = useRef<string>('');

  const formatCloudSyncError = useCallback((err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err || '');
    let extracted = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        extracted = parsed.error;
      }
    } catch {
      // Non-JSON error message
    }
    const lower = extracted.toLowerCase();
    if (
      lower.includes('client is offline') ||
      lower.includes('unavailable') ||
      lower.includes("backend didn't respond")
    ) {
      return 'Cloud database is temporarily unreachable (working offline). Your data is saved locally — click Retry Sync when online.';
    }
    if (lower.includes('missing or insufficient permissions')) {
      return 'Cloud database permission denied for this workspace. Open Cloud DB settings to check staff authorisation.';
    }
    return extracted || 'Unable to connect to Cloud Database workspace.';
  }, []);

  const bootstrapCloudWorkspace = useCallback(
    async (fbUser: User) => {
      setIsConnectingCloud(true);
      try {
        await testConnection();
        const boot = await ensureUserAndWorkspace(fbUser, DEFAULT_WORKSPACE_ID);
        if (boot.authorized && !boot.seeded) {
          await seedCatchmentWorkspaceOnce(fbUser, boot.workspaceId, false);
          boot.seeded = true;
        }
        setCloudWorkspaceState(boot);
        setCloudSyncError('');
      } catch (err) {
        setCloudSyncError(formatCloudSyncError(err));
      } finally {
        setIsConnectingCloud(false);
      }
    },
    [formatCloudSyncError]
  );

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    try {
      localStorage.removeItem('aura_kasama_welfare_v1');
    } catch {
      // Ignore storage errors
    }
    void testConnection();
    const unsubscribeGmail = initGmailAuth(
      (user) => {
        setIsGmailConnected(true);
        setGmailUserEmail(user.email);
      },
      () => {
        setIsGmailConnected(false);
        setGmailUserEmail(null);
      }
    );
    const unsubscribeCloudAuth = onAuthStateChanged(auth, (fbUser) => {
      setCloudUser(fbUser);
      if (!fbUser) {
        setCloudWorkspaceState(null);
        setCloudSyncError('');
        return;
      }
      void bootstrapCloudWorkspace(fbUser);
    });
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
      unsubscribeGmail();
      unsubscribeCloudAuth();
    };
  }, [bootstrapCloudWorkspace]);

  useEffect(() => {
    if (!cloudUser || !cloudWorkspaceState?.authorized) return;
    const unsubscribeWorkspace = subscribeWorkspaceData(
      cloudWorkspaceState.workspaceId,
      cloudWorkspaceState.isAdminOrFacility,
      {
        onCases: (remoteCases) => setCases(remoteCases),
        onPatients: (remotePatients) => setPatientRecords(remotePatients),
        onStock: (remoteStock) => setStock(remoteStock),
        onStockReceipts: (remoteReceipts) => setStockReceipts(remoteReceipts),
        onWaterPoints: (remoteWps) => setWaterPoints(remoteWps),
        onMaternalProfiles: (remoteMaternal) => setMaternalProfiles(remoteMaternal),
        onRegisterScans: (remoteScans) => setRegisterScans(remoteScans),
        onSafeguardingAlerts: (remoteAlerts) => setWelfareAlerts(remoteAlerts),
        onSyncError: (msg) => setCloudSyncError(formatCloudSyncError(msg)),
      }
    );
    return () => {
      unsubscribeWorkspace();
    };
  }, [
    cloudUser?.uid,
    cloudWorkspaceState?.authorized,
    cloudWorkspaceState?.isAdminOrFacility,
    cloudWorkspaceState?.workspaceId,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.cases, JSON.stringify(cases));
      localStorage.setItem(STORAGE_KEYS.patients, JSON.stringify(patientRecords));
      localStorage.setItem(STORAGE_KEYS.maternalProfiles, JSON.stringify(maternalProfiles));
      localStorage.setItem(STORAGE_KEYS.stock, JSON.stringify(stock));
      localStorage.setItem(STORAGE_KEYS.stockReceipts, JSON.stringify(stockReceipts));
      localStorage.setItem(STORAGE_KEYS.waterPoints, JSON.stringify(waterPoints));
      localStorage.setItem(STORAGE_KEYS.registerScans, JSON.stringify(registerScans));
    } catch {
      // Ignore storage quota errors
    }
  }, [cases, patientRecords, maternalProfiles, stock, stockReceipts, waterPoints, registerScans]);

  useEffect(() => {
    if (!showChwModulesMenu) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (
        chwModulesMenuRef.current &&
        !chwModulesMenuRef.current.contains(ev.target as Node)
      ) {
        setShowChwModulesMenu(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setShowChwModulesMenu(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showChwModulesMenu]);

  // Search & History Drill-Down State
  const [chwSearchQuery, setChwSearchQuery] = useState('');
  const [chwVoiceSearching, setChwVoiceSearching] = useState(false);
  const [facilitySearchQuery, setFacilitySearchQuery] = useState('');
  const [selectedPatientHistory, setSelectedPatientHistory] = useState<PatientRecord | null>(null);

  // Interactive Chart Filters
  const [chwChartFilter, setChwChartFilter] = useState<ChartFilter | null>(null);
  const [facilityChartFilter, setFacilityChartFilter] = useState<ChartFilter | null>(null);

  // Assessment Stepper State
  const [assessStep, setAssessStep] = useState<1 | 2 | 3>(1);
  const [assessSearchQuery, setAssessSearchQuery] = useState('');
  const [assessVoiceSearching, setAssessVoiceSearching] = useState(false);
  const [assessSearchMicNote, setAssessSearchMicNote] = useState('');
  const [linkedReturningPatient, setLinkedReturningPatient] = useState<PatientRecord | null>(null);
  const [pendingIdentityMatch, setPendingIdentityMatch] = useState<{
    extraction: NarrativeExtractionResult;
    candidates: PatientRecord[];
    selectedIdx: number;
  } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [micStatusNote, setMicStatusNote] = useState('');
  const [narrativeText, setNarrativeText] = useState('');
  const [caregiverConsentGiven, setCaregiverConsentGiven] = useState(false);
  const [consentTimestamp, setConsentTimestamp] = useState('');
  const [caregiverConsentError, setCaregiverConsentError] = useState(false);
  const [zambiaDpaEdgeMode, setZambiaDpaEdgeMode] = useState<boolean>(false);
  const [pendingExitAssessmentTarget, setPendingExitAssessmentTarget] = useState<
    'home' | 'maternal' | 'stock' | 'training' | 'register_scan' | 'help' | null
  >(null);
  const [isAnalyzingNarrative, setIsAnalyzingNarrative] = useState(false);
  const [aiErrorBanner, setAiErrorBanner] = useState('');
  const [parsedProfile, setParsedProfile] = useState<ParsedProfile | null>(null);

  const speechRecognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceSearchRecognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const assessSearchRecognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const priorMalariaMedRecognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Step 2 Multimodal Check States
  const [rdtCaptured, setRdtCaptured] = useState(false);
  const [rdtOutcome, setRdtOutcome] = useState<RdtOutcome>('Pending AI Scan');
  const [rdtAiNote, setRdtAiNote] = useState('');
  const [rdtAnalyzing, setRdtAnalyzing] = useState(false);
  const [rdtApiError, setRdtApiError] = useState('');
  const [rdtBandDetails, setRdtBandDetails] = useState<{
    controlLineVisible?: boolean;
    testLineVisible?: boolean;
    faintLineDetected?: boolean;
    damagedReason?: string;
  } | null>(null);
  const [recentMalariaMed3Wks, setRecentMalariaMed3Wks] = useState(false);
  const [priorMalariaMedName, setPriorMalariaMedName] = useState('');
  const [priorMalariaMedVoiceActive, setPriorMalariaMedVoiceActive] = useState(false);
  const [priorMalariaMedMicNote, setPriorMalariaMedMicNote] = useState('');
  const [malariaTravelStatus, setMalariaTravelStatus] = useState<
    'unset' | 'Travelled Case' | 'Local Case'
  >('unset');
  const [malariaTravelDestination, setMalariaTravelDestination] = useState('');
  const [malariaTravelError, setMalariaTravelError] = useState(false);
  const [rasAdministered, setRasAdministered] = useState(true);

  const [respCaptured, setRespCaptured] = useState(false);
  const [respAnalyzing, setRespAnalyzing] = useState(false);
  const [respAiNote, setRespAiNote] = useState('');
  const [respApiError, setRespApiError] = useState('');
  const [respBpm, setRespBpm] = useState(0);
  const [chestIndrawing, setChestIndrawing] = useState(false);

  const [muacMm, setMuacMm] = useState(118);
  const [oedemaVideoCaptured, setOedemaVideoCaptured] = useState(false);
  const [oedemaAnalyzing, setOedemaAnalyzing] = useState(false);
  const [oedemaAiNote, setOedemaAiNote] = useState('');
  const [oedemaApiError, setOedemaApiError] = useState('');
  const [oedemaGrade, setOedemaGrade] = useState<OedemaGrade>('Pending AI Scan');
  const [pittingOedema, setPittingOedema] = useState(false);

  const [selectedBruiseLocation, setSelectedBruiseLocation] = useState('Left Elbow / Forearm');
  const [bruiseCaptured, setBruiseCaptured] = useState(false);
  const [bruiseAiNote, setBruiseAiNote] = useState('');
  const [bruiseAnalyzing, setBruiseAnalyzing] = useState(false);
  const [bruiseAgeColor, setBruiseAgeColor] = useState('Purple-Blue (1–3 days old)');
  const [bruisePatterned, setBruisePatterned] = useState(true);
  const [birthCertStatus, setBirthCertStatus] = useState<BirthCertificateStatus>('Unknown');
  const [birthCertNumber, setBirthCertNumber] = useState('');
  const [schoolGoingStatus, setSchoolGoingStatus] = useState<SchoolGoingStatus>('Unknown');
  const [schoolAbsenceReason, setSchoolAbsenceReason] = useState('Kept Home / Caregiver Neglect');
  const [showOptionalSchoolCheck, setShowOptionalSchoolCheck] = useState(false);

  // Safeguarding Purge Toast
  const [safeguardingToast, setSafeguardingToast] = useState<SafeguardingToast | null>(null);

  // Malnutrition Caregiver Nutrition & Recipe State
  const [nutritionPlan, setNutritionPlan] = useState<NutritionRecommendationPlan | null>(null);
  const [nutritionLoading, setNutritionLoading] = useState(false);
  const [nutritionError, setNutritionError] = useState('');
  const lastNutritionQueryKeyRef = useRef<string>('');

  // Facility Dashboard State
  const [facilityTab, setFacilityTab] = useState<FacilityTab>('referrals');
  const [attendingCase, setAttendingCase] = useState<CaseItem | null>(null);
  const [facilityTreatmentInput, setFacilityTreatmentInput] = useState('');
  const [facilityFollowUpInput, setFacilityFollowUpInput] = useState('');
  const [facilityFollowUpAudio, setFacilityFollowUpAudio] = useState<FollowUpAudioOrder | null>(null);
  const [followUpValidationWarning, setFollowUpValidationWarning] =
    useState<FollowUpValidationFlag | null>(null);
  const [isValidatingFollowUp, setIsValidatingFollowUp] = useState(false);
  const [delayedArrivalReason, setDelayedArrivalReason] = useState('');
  const [delayedArrivalOtherNote, setDelayedArrivalOtherNote] = useState('');
  const [delayedArrivalError, setDelayedArrivalError] = useState('');

  // Tele-Consult Sense-Check State (Step 3 CHW + Facility Review)
  const [showConsultPanel, setShowConsultPanel] = useState(false);
  const [consultDoubtArea, setConsultDoubtArea] = useState('Fast Breathing / Chest Indrawing');
  const [consultQuestion, setConsultQuestion] = useState('');
  const [consultVoiceListening, setConsultVoiceListening] = useState(false);
  const [consultAudioLanguage, setConsultAudioLanguage] = useState('Icibemba');
  const [consultChwAudio, setConsultChwAudio] = useState<FollowUpAudioOrder | null>(null);
  const [isRecordingConsultAudio, setIsRecordingConsultAudio] = useState(false);
  const [consultRecordingSec, setConsultRecordingSec] = useState(0);
  const [consultAudioError, setConsultAudioError] = useState('');
  const [consultCaseForReview, setConsultCaseForReview] = useState<CaseItem | null>(null);
  const [smsCopiedCaseId, setSmsCopiedCaseId] = useState<string | null>(null);

  const consultSpeechRef = useRef<SpeechRecognitionInstance | null>(null);
  const consultMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const consultMediaStreamRef = useRef<MediaStream | null>(null);
  const consultChunksRef = useRef<Blob[]>([]);
  const consultTimerRef = useRef<number | null>(null);
  const consultStartTimeRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (consultTimerRef.current) window.clearInterval(consultTimerRef.current);
      if (consultMediaStreamRef.current) {
        consultMediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      try {
        consultSpeechRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
    };
  }, []);

  const handleResetDemoData = () => {
    setCases(INITIAL_CASES);
    setPatientRecords(INITIAL_PATIENT_RECORDS);
    setMaternalProfiles(INITIAL_MATERNAL_PROFILES);
    setStock(INITIAL_STOCK);
    setStockReceipts(INITIAL_STOCK_RECEIPTS);
    setWaterPoints(INITIAL_WATER_POINTS);
    setRegisterScans([]);
    setShowChwModulesMenu(false);
    setShowReceiptForm(false);
    setWelfareAlerts([]);
    setEmailAlertQueue([]);
    dispatchingAlertIdsRef.current.clear();
    overdueQueuedKeysRef.current.clear();
    weeklyAutoQueuedWeekRef.current = '';
    setSilentWaterAlertSentVillages({});
    setOverdueEmailSentDay('');
    setGmailBannerError('');
    setChwChartFilter(null);
    setFacilityChartFilter(null);
    setSafeguardingToast(null);
    setAssessStep(1);
    setAssessSearchQuery('');
    setAssessSearchMicNote('');
    setLinkedReturningPatient(null);
    setPendingIdentityMatch(null);
    setCaregiverConsentGiven(false);
    setConsentTimestamp('');
    setCaregiverConsentError(false);
    setMalariaTravelStatus('unset');
    setMalariaTravelDestination('');
    setMalariaTravelError(false);
    setBirthCertStatus('Unknown');
    setBirthCertNumber('');
    setSchoolGoingStatus('Unknown');
    setSchoolAbsenceReason('Kept Home / Caregiver Neglect');
    setShowOptionalSchoolCheck(false);
    setParsedProfile(null);
    setAiErrorBanner('');
    setNutritionPlan(null);
    setNutritionError('');
    lastNutritionQueryKeyRef.current = '';
    try {
      localStorage.removeItem(STORAGE_KEYS.cases);
      localStorage.removeItem(STORAGE_KEYS.patients);
      localStorage.removeItem(STORAGE_KEYS.maternalProfiles);
      localStorage.removeItem(STORAGE_KEYS.stock);
      localStorage.removeItem(STORAGE_KEYS.stockReceipts);
      localStorage.removeItem(STORAGE_KEYS.waterPoints);
      localStorage.removeItem(STORAGE_KEYS.registerScans);
      localStorage.removeItem(STORAGE_KEYS.overdueAlertSentDay);
      localStorage.removeItem('aura_kasama_welfare_v1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleConnectCloudSync = async () => {
    setIsConnectingCloud(true);
    setCloudSyncError('');
    try {
      await signInForCloudSync();
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Cloud Sync Sign-In cancelled or failed.';
      setCloudSyncError(msg);
    } finally {
      setIsConnectingCloud(false);
    }
  };

  const handleDisconnectCloudSync = async () => {
    await signOutFromCloud();
    setShowCloudModal(false);
    setCloudWorkspaceState(null);
    setIsGmailConnected(false);
    setGmailUserEmail(null);
  };

  const handleAddStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudWorkspaceState?.authorized) return;
    if (!staffFormUid.trim() || !staffFormEmail.trim()) {
      setStaffSaveFeedback('Enter both the staff Firebase UID and Google email.');
      return;
    }
    setStaffSaveFeedback('Saving...');
    try {
      await addWorkspaceStaffMember(cloudWorkspaceState.workspaceId, {
        uid: staffFormUid.trim(),
        email: staffFormEmail.trim(),
        role: staffFormRole,
        outreachPost: staffFormPost.trim() || undefined,
      });
      setStaffFormUid('');
      setStaffFormEmail('');
      setStaffSaveFeedback('Staff member authorised for Kasakula RHC cloud sync.');
    } catch (err) {
      setStaffSaveFeedback(err instanceof Error ? err.message : 'Failed to authorise staff UID.');
    }
  };

  const handleConnectGmail = async () => {
    setIsConnectingGmail(true);
    setGmailBannerError('');
    try {
      const result = await googleSignInForGmail();
      if (result) {
        setIsGmailConnected(true);
        setGmailUserEmail(result.user.email);
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Google Sign-In cancelled or failed.';
      setGmailBannerError(msg);
    } finally {
      setIsConnectingGmail(false);
    }
  };

  const handleDisconnectGmail = async () => {
    await logoutGmail();
    setIsGmailConnected(false);
    setGmailUserEmail(null);
    setCloudWorkspaceState(null);
  };

  const dispatchEmailAlertSilently = async (targetAlert: PendingEmailAlert) => {
    const token = getGmailAccessToken();
    if (!token) {
      setIsGmailConnected(false);
      return;
    }
    if (dispatchingAlertIdsRef.current.has(targetAlert.id)) {
      return;
    }

    dispatchingAlertIdsRef.current.add(targetAlert.id);
    setEmailAlertQueue((prev) =>
      prev.map((item) =>
        item.id === targetAlert.id
          ? { ...item, status: 'sending', errorMessage: undefined }
          : item
      )
    );

    try {
      const response = await fetch('/api/aura/send-alert-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          alertType: targetAlert.alertType,
          subject: targetAlert.subject,
          bodyText: targetAlert.bodyText,
          ...(targetAlert.attachments && targetAlert.attachments.length > 0
            ? { attachments: targetAlert.attachments }
            : {}),
        }),
      });
      const payload = await safeReadJsonResponse(response);
      if (!response.ok) {
        dispatchingAlertIdsRef.current.delete(targetAlert.id);
        const errText =
          payload.error || 'Failed to send alert silently via Gmail.';
        const needsReauth =
          response.status === 401 ||
          payload.code === 'GMAIL_SCOPE_MISSING' ||
          payload.code === 'GMAIL_AUTH_EXPIRED' ||
          (response.status === 403 &&
            errText.toLowerCase().includes('insufficient'));

        if (needsReauth) {
          markGmailConsentRequired();
          setIsGmailConnected(false);
          setGmailBannerError(
            payload.code === 'GMAIL_SCOPE_MISSING'
              ? 'Gmail Send permission was not granted. Sign in with Google again and tick "Send email on your behalf".'
              : 'Gmail session expired. Sign in with Google again to send queued alerts.'
          );
          setEmailAlertQueue((prev) =>
            prev.map((item) =>
              item.id === targetAlert.id
                ? {
                    ...item,
                    status: 'pending_confirmation',
                    errorMessage: errText,
                  }
                : item
            )
          );
          if (targetAlert.alertType === 'safeguarding_abuse') {
            setSafeguardingToast((prev) =>
              prev && prev.alertId === targetAlert.id
                ? {
                    ...prev,
                    status: 'queued',
                    message:
                      'Alert queued (device wiped). Sign in with Google and allow Gmail Send to dispatch.',
                  }
                : prev
            );
          }
          return;
        }

        setEmailAlertQueue((prev) =>
          prev.map((item) =>
            item.id === targetAlert.id
              ? {
                  ...item,
                  status: 'error',
                  errorMessage: errText,
                }
              : item
          )
        );
        if (targetAlert.alertType === 'safeguarding_abuse') {
          const failedStatus = `Gmail Dispatch Failed: ${errText}`;
          setWelfareAlerts((prev) =>
            prev.map((w) =>
              w.id === targetAlert.id
                ? { ...w, status: failedStatus }
                : w
            )
          );
          if (cloudUser && cloudWorkspaceState?.isAdminOrFacility) {
            void updateCloudSafeguardingAlertStatus(
              cloudWorkspaceState.workspaceId,
              targetAlert.id,
              failedStatus
            ).catch(() => {});
          }
          setSafeguardingToast((prev) =>
            prev && prev.alertId === targetAlert.id
              ? {
                  ...prev,
                  status: 'error',
                  message: `Gmail send failed: ${errText}`,
                }
              : prev
          );
        }
        return;
      }

      dispatchingAlertIdsRef.current.delete(targetAlert.id);
      setEmailAlertQueue((prev) => prev.filter((item) => item.id !== targetAlert.id));

      if (targetAlert.alertType === 'safeguarding_abuse') {
        const sentStatus =
          'Anonymous Alert Sent Silently via Gmail to wonganii@wong-zulu.guru & Kasama MCDSS';
        setWelfareAlerts((prev) =>
          prev.map((w) =>
            w.id === targetAlert.id
              ? {
                  ...w,
                  status: sentStatus,
                }
              : w
          )
        );
        if (cloudUser && cloudWorkspaceState?.isAdminOrFacility) {
          void updateCloudSafeguardingAlertStatus(
            cloudWorkspaceState.workspaceId,
            targetAlert.id,
            sentStatus
          ).catch(() => {});
        }
        setSafeguardingToast((prev) =>
          prev && prev.alertId === targetAlert.id
            ? {
                ...prev,
                status: 'sent',
                message:
                  'Anonymous safeguarding alert dispatched silently via Gmail to wonganii@wong-zulu.guru. All safeguarding photos & notes wiped from CHW device.',
              }
            : prev
        );
      } else if (targetAlert.alertType === 'diarrhoea_outbreak') {
        setSilentWaterAlertSentVillages((prev) => ({
          ...prev,
          [targetAlert.village]: true,
        }));
      } else if (targetAlert.alertType === 'overdue_referral') {
        const sentDay = new Date().toISOString().slice(0, 10);
        setOverdueEmailSentDay(sentDay);
        try {
          localStorage.setItem(STORAGE_KEYS.overdueAlertSentDay, JSON.stringify(sentDay));
        } catch {
          // Ignore storage errors
        }
      } else if (targetAlert.alertType === 'weekly_facility_report') {
        const sentWeek = getIsoWeekKey();
        setLastWeeklyReportSentWeek(sentWeek);
        try {
          localStorage.setItem(STORAGE_KEYS.weeklyReportSentWeek, JSON.stringify(sentWeek));
        } catch {
          // Ignore storage errors
        }
      } else if (targetAlert.alertType === 'monthly_facility_report') {
        const idMonthMatch = targetAlert.id.match(/^MONTHLY-RPT-(\d{4}-\d{2})-/);
        const sentMonth = idMonthMatch?.[1] || new Date().toISOString().slice(0, 7);
        setLastMonthlyReportSentMonth(sentMonth);
        try {
          localStorage.setItem(STORAGE_KEYS.monthlyReportSentMonth, JSON.stringify(sentMonth));
        } catch {
          // Ignore storage errors
        }
      }
    } catch {
      dispatchingAlertIdsRef.current.delete(targetAlert.id);
      setEmailAlertQueue((prev) =>
        prev.map((item) =>
          item.id === targetAlert.id
            ? {
                ...item,
                status: 'error',
                errorMessage: 'Network error reaching AURA server to auto-send Gmail alert.',
              }
            : item
        )
      );
      if (targetAlert.alertType === 'safeguarding_abuse') {
        setSafeguardingToast((prev) =>
          prev && prev.alertId === targetAlert.id
            ? {
                ...prev,
                status: 'error',
                message: 'Network error reaching AURA server to dispatch Gmail alert.',
              }
            : prev
        );
      }
    }
  };

  useEffect(() => {
    if (!isGmailConnected) return;
    if (!getGmailAccessToken()) {
      setIsGmailConnected(false);
      return;
    }
    const readyAlerts = emailAlertQueue.filter(
      (item) =>
        item.status === 'pending_confirmation' && !dispatchingAlertIdsRef.current.has(item.id)
    );
    readyAlerts.forEach((alert) => {
      void dispatchEmailAlertSilently(alert);
    });
  }, [emailAlertQueue, isGmailConnected]);

  // Automated 2-day overdue referral DHO escalation email trigger (once per day per overdue set)
  useEffect(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const overdueEntries = getOverdueReferredCases(cases, todayIso, 2);
    if (overdueEntries.length === 0) return;

    const batchKey = `${todayIso}::${overdueEntries.map((e) => e.caseItem.id).join(',')}`;
    if (overdueEmailSentDay === todayIso || overdueQueuedKeysRef.current.has(batchKey)) {
      return;
    }
    const alreadyInQueue = emailAlertQueue.some((a) => a.alertType === 'overdue_referral');
    if (alreadyInQueue) return;

    overdueQueuedKeysRef.current.add(batchKey);
    const payload = createOverdueReferralAlertPayload(overdueEntries, todayIso);
    setEmailAlertQueue((prev) => [...prev, payload]);
  }, [cases, emailAlertQueue, overdueEmailSentDay]);

  // Automated weekly facility & DHIS2 report email (2 Excel attachments) when Gmail is connected
  useEffect(() => {
    if (!isGmailConnected || cases.length === 0) return;
    if (!getGmailAccessToken()) return;
    const currentWeekKey = getIsoWeekKey();
    if (
      lastWeeklyReportSentWeek === currentWeekKey ||
      weeklyAutoQueuedWeekRef.current === currentWeekKey
    ) {
      return;
    }
    const alreadyQueued = emailAlertQueue.some(
      (a) => a.alertType === 'weekly_facility_report'
    );
    if (alreadyQueued) return;

    weeklyAutoQueuedWeekRef.current = currentWeekKey;
    const weeklyPayload = createWeeklyReportEmailPayload({
      cases,
      outreachPost: 'All Outreach Posts',
      monthKey: new Date().toISOString().slice(0, 7),
      weekKey: currentWeekKey,
    });
    setEmailAlertQueue((prev) => [...prev, weeklyPayload]);
  }, [cases, emailAlertQueue, isGmailConnected, lastWeeklyReportSentWeek]);

  // Automated monthly District Health Meeting 2-page report (.docx) when Gmail is connected
  useEffect(() => {
    if (!isGmailConnected || cases.length === 0) return;
    if (!getGmailAccessToken()) return;
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    if (
      lastMonthlyReportSentMonth === currentMonthKey ||
      monthlyAutoQueuedMonthRef.current === currentMonthKey
    ) {
      return;
    }
    const alreadyQueued = emailAlertQueue.some(
      (a) => a.alertType === 'monthly_facility_report'
    );
    if (alreadyQueued) return;

    monthlyAutoQueuedMonthRef.current = currentMonthKey;
    void createMonthlyReportEmailPayload({
      cases,
      maternalProfiles,
      stock,
      waterPoints,
      welfareAlerts,
      monthKey: currentMonthKey,
      outreachPost: 'All Outreach Posts',
    })
      .then((monthlyPayload) => {
        setEmailAlertQueue((prev) =>
          prev.some((a) => a.alertType === 'monthly_facility_report')
            ? prev
            : [...prev, monthlyPayload]
        );
      })
      .catch(() => {
        if (monthlyAutoQueuedMonthRef.current === currentMonthKey) {
          monthlyAutoQueuedMonthRef.current = '';
        }
      });
  }, [
    cases,
    maternalProfiles,
    stock,
    waterPoints,
    welfareAlerts,
    emailAlertQueue,
    isGmailConnected,
    lastMonthlyReportSentMonth,
  ]);

  const handleSendOverdueDhoEmailNow = () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const overdueEntries = getOverdueReferredCases(cases, todayIso, 2);
    if (overdueEntries.length === 0) return;
    const payload = createOverdueReferralAlertPayload(overdueEntries, todayIso);
    setEmailAlertQueue((prev) => [...prev, payload]);
  };

  const handleSendWeeklyReportEmailNow = (scope?: {
    outreachPost: string;
    monthKey: string;
  }) => {
    const currentWeekKey = getIsoWeekKey();
    const payload = createWeeklyReportEmailPayload({
      cases,
      outreachPost: scope?.outreachPost || 'All Outreach Posts',
      monthKey: scope?.monthKey || new Date().toISOString().slice(0, 7),
      weekKey: currentWeekKey,
    });
    setEmailAlertQueue((prev) => [...prev, payload]);
  };

  const handleSendMonthlyReportEmailNow = (scope?: {
    outreachPost: string;
    monthKey: string;
  }) => {
    const targetMonthKey = scope?.monthKey || new Date().toISOString().slice(0, 7);
    void createMonthlyReportEmailPayload({
      cases,
      maternalProfiles,
      stock,
      waterPoints,
      welfareAlerts,
      outreachPost: scope?.outreachPost || 'All Outreach Posts',
      monthKey: targetMonthKey,
    }).then((payload) => {
      setEmailAlertQueue((prev) => [...prev, payload]);
    });
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = loginUsername.trim().toLowerCase().replace(/\s+/g, '');
    if (!cleanUser || !loginPassword.trim()) {
      setLoginError('Select your CHW name and enter your password.');
      return;
    }
    const matchedAccount = CHW_ACCOUNTS.find((acc) => acc.username === cleanUser);
    if (!matchedAccount) {
      setLoginError('Select a registered CHW name from the dropdown.');
      return;
    }
    setLoginError('');
    setChwUser(matchedAccount);
    setChwChartFilter(null);
    setIsAuthenticated(true);
    setChwScreen('home');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setChwScreen('home');
    setAssessStep(1);
    setChwChartFilter(null);
    setLinkedReturningPatient(null);
    setPendingIdentityMatch(null);
    setParsedProfile(null);
    setAiErrorBanner('');
    setMicStatusNote('');
    setNarrativeText('');
    setCaregiverConsentGiven(false);
    setConsentTimestamp('');
    setCaregiverConsentError(false);
    setMalariaTravelStatus('unset');
    setMalariaTravelDestination('');
    setMalariaTravelError(false);
    setPendingExitAssessmentTarget(null);
    setShowChwModulesMenu(false);
  };

  const handleSaveRegisterScan = (record: RegisterScanRecord) => {
    setRegisterScans((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
    if (cloudUser && cloudWorkspaceState?.authorized) {
      void createCloudRegisterScan(
        cloudWorkspaceState.workspaceId,
        cloudUser.uid,
        record
      ).catch((e) => setCloudSyncError(String(e)));
    }
  };

  const handleUpdateRegisterScanVerification = (
    scanId: string,
    status: RegisterScanRecord['facilityVerificationStatus'],
    verifiedBy: string
  ) => {
    const verifiedAt = `${new Date().toISOString().slice(0, 10)} ${catTime}`;
    setRegisterScans((prev) =>
      prev.map((s) =>
        s.id === scanId
          ? {
              ...s,
              facilityVerificationStatus: status,
              verifiedBy,
              verifiedAt,
            }
          : s
      )
    );
    if (cloudUser && cloudWorkspaceState?.authorized) {
      void updateCloudRegisterScanVerification(cloudWorkspaceState.workspaceId, scanId, {
        facilityVerificationStatus: status,
        verifiedBy,
        verifiedAt,
      }).catch((e) => setCloudSyncError(String(e)));
    }
  };

  const isAssessmentInProgress =
    chwScreen === 'assess' &&
    (assessStep > 1 ||
      Boolean(parsedProfile) ||
      Boolean(linkedReturningPatient) ||
      narrativeText.trim().length > 0 ||
      caregiverConsentGiven ||
      isRecording ||
      rdtCaptured ||
      respCaptured ||
      oedemaVideoCaptured ||
      bruiseCaptured);

  const resetActiveAssessment = () => {
    try {
      speechRecognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    try {
      assessSearchRecognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    try {
      priorMalariaMedRecognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    setIsRecording(false);
    setAssessStep(1);
    setAssessSearchQuery('');
    setAssessSearchMicNote('');
    setLinkedReturningPatient(null);
    setPendingIdentityMatch(null);
    setCaregiverConsentGiven(false);
    setConsentTimestamp('');
    setCaregiverConsentError(false);
    setNarrativeText('');
    setAiErrorBanner('');
    setMicStatusNote('');
    setParsedProfile(null);
    setRdtCaptured(false);
    setRdtOutcome('Pending AI Scan');
    setRdtAiNote('');
    setRdtApiError('');
    setRdtBandDetails(null);
    setRecentMalariaMed3Wks(false);
    setPriorMalariaMedName('');
    setMalariaTravelStatus('unset');
    setMalariaTravelDestination('');
    setMalariaTravelError(false);
    setRespCaptured(false);
    setRespAiNote('');
    setRespApiError('');
    setRespBpm(0);
    setChestIndrawing(false);
    setMuacMm(118);
    setOedemaVideoCaptured(false);
    setOedemaAiNote('');
    setOedemaApiError('');
    setOedemaGrade('Pending AI Scan');
    setPittingOedema(false);
    setBruiseCaptured(false);
    setBruiseAiNote('');
    setBirthCertStatus('Unknown');
    setBirthCertNumber('');
    setSchoolGoingStatus('Unknown');
    setSchoolAbsenceReason('Kept Home / Caregiver Neglect');
    setShowOptionalSchoolCheck(false);
    setShowConsultPanel(false);
    setConsultQuestion('');
    setConsultChwAudio(null);
    setConsultAudioError('');
    setNutritionPlan(null);
    setNutritionError('');
    lastNutritionQueryKeyRef.current = '';
  };

  const requestChwNavigate = (
    target: 'home' | 'maternal' | 'stock' | 'training' | 'register_scan' | 'help'
  ) => {
    setShowChwModulesMenu(false);
    if (isAssessmentInProgress) {
      setPendingExitAssessmentTarget(target);
      return;
    }
    setChwScreen(target);
    if (target === 'home') {
      setAssessStep(1);
    }
  };

  const confirmCancelAssessmentAndNavigate = () => {
    const target = pendingExitAssessmentTarget || 'home';
    resetActiveAssessment();
    setPendingExitAssessmentTarget(null);
    setShowChwModulesMenu(false);
    setChwScreen(target);
  };

  const handleLanguageSwitch = (lang: LanguageCode) => {
    setLanguage(lang);
    const matchedSample = SAMPLE_NARRATIVES.find(
      (s) =>
        s.english === narrativeText ||
        s.bemba === narrativeText ||
        s.nyanja === narrativeText
    );
    if (matchedSample) {
      if (lang === 'bemba') setNarrativeText(matchedSample.bemba);
      else if (lang === 'nyanja') setNarrativeText(matchedSample.nyanja);
      else setNarrativeText(matchedSample.english);
    }
  };

  // Browser Speech-to-Text for CHW Narration
  const toggleNarrationRecording = () => {
    if (isRecording) {
      try {
        speechRecognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsRecording(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setMicStatusNote(
        'Live speech-to-text is unavailable in this browser. Type or load a sample narration below.'
      );
      setIsRecording(false);
      return;
    }

    try {
      setMicStatusNote('');
      setAiErrorBanner('');
      setNarrativeText('');
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'en' ? 'en-ZM' : 'en-US';
      recognition.interimResults = true;
      recognition.continuous = true;

      recognition.onstart = () => setIsRecording(true);
      recognition.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript?.trim();
          if (piece) parts.push(piece);
        }
        const combined = parts.join(' ').trim();
        if (combined) {
          setNarrativeText(combined);
        }
      };
      recognition.onerror = (event) => {
        setIsRecording(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicStatusNote('Microphone permission blocked. Allow mic access or type directly.');
        } else if (event.error === 'no-speech') {
          setMicStatusNote('No speech detected. Speak closer to the microphone.');
        } else {
          setMicStatusNote(`Speech recognition unavailable (${event.error}). Type narration below.`);
        }
      };
      recognition.onend = () => setIsRecording(false);

      speechRecognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsRecording(false);
      setMicStatusNote('Could not start speech recognition. Type narration directly.');
    }
  };

  // Real Speech-to-Text for CHW Patient Directory Search
  const triggerChwVoiceSearch = () => {
    if (chwVoiceSearching) {
      try {
        voiceSearchRecognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setChwVoiceSearching(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setChwSearchQuery((prev) => (prev ? '' : 'Grace'));
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-ZM';
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.onstart = () => setChwVoiceSearching(true);
      recognition.onresult = (event) => {
        const spoken = event.results[0]?.[0]?.transcript?.trim();
        if (spoken) setChwSearchQuery(spoken);
      };
      recognition.onerror = () => setChwVoiceSearching(false);
      recognition.onend = () => setChwVoiceSearching(false);
      voiceSearchRecognitionRef.current = recognition;
      recognition.start();
    } catch {
      setChwVoiceSearching(false);
    }
  };

  // Real Speech-to-Text for Assess Screen Patient Search (Name or ID)
  const triggerAssessVoiceSearch = () => {
    if (assessVoiceSearching) {
      try {
        assessSearchRecognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setAssessVoiceSearching(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setAssessSearchMicNote('Voice search is unavailable in this browser. Type a patient name or ID.');
      return;
    }

    try {
      setAssessSearchMicNote('');
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-ZM';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = () => setAssessVoiceSearching(true);
      recognition.onresult = (event) => {
        const spoken = event.results[0]?.[0]?.transcript?.trim();
        if (spoken) setAssessSearchQuery(spoken);
      };
      recognition.onerror = (event) => {
        setAssessVoiceSearching(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setAssessSearchMicNote('Microphone access blocked. Type patient name or ID instead.');
        } else if (event.error === 'no-speech') {
          setAssessSearchMicNote('No speech detected. Try speaking closer to the microphone.');
        }
      };
      recognition.onend = () => setAssessVoiceSearching(false);
      assessSearchRecognitionRef.current = recognition;
      recognition.start();
    } catch {
      setAssessVoiceSearching(false);
      setAssessSearchMicNote('Could not start voice search. Type patient name or ID instead.');
    }
  };

  // Real Speech-to-Text for Prior Malaria Medicine Taken (<3 Wks)
  const triggerPriorMalariaMedVoiceInput = () => {
    if (priorMalariaMedVoiceActive) {
      try {
        priorMalariaMedRecognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setPriorMalariaMedVoiceActive(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setPriorMalariaMedMicNote('Voice input unavailable in this browser. Type medicine name.');
      return;
    }

    try {
      setPriorMalariaMedMicNote('');
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-ZM';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = () => setPriorMalariaMedVoiceActive(true);
      recognition.onresult = (event) => {
        const spoken = event.results[0]?.[0]?.transcript?.trim();
        if (spoken) setPriorMalariaMedName(spoken);
      };
      recognition.onerror = (event) => {
        setPriorMalariaMedVoiceActive(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setPriorMalariaMedMicNote('Microphone blocked. Type malaria medicine name instead.');
        } else if (event.error === 'no-speech') {
          setPriorMalariaMedMicNote('No speech detected. Speak clearly or type below.');
        }
      };
      recognition.onend = () => setPriorMalariaMedVoiceActive(false);
      priorMalariaMedRecognitionRef.current = recognition;
      recognition.start();
    } catch {
      setPriorMalariaMedVoiceActive(false);
      setPriorMalariaMedMicNote('Could not start voice input. Type malaria medicine name instead.');
    }
  };

  useEffect(() => {
    return () => {
      try {
        speechRecognitionRef.current?.stop();
        voiceSearchRecognitionRef.current?.stop();
        assessSearchRecognitionRef.current?.stop();
        priorMalariaMedRecognitionRef.current?.stop();
      } catch {
        // Cleanup guard
      }
    };
  }, []);

  const applyExtractedProfile = (
    extraction: NarrativeExtractionResult,
    identityOverride?: PatientRecord | 'force-new'
  ) => {
    const profile = buildProfileFromExtraction(
      extraction,
      patientRecords,
      identityOverride,
      cases,
      chwUser.fullName,
      {
        caregiverConsent: caregiverConsentGiven,
        consentTimestamp: consentTimestamp || `${new Date().toISOString().slice(0, 10)} ${catTime}`,
      }
    );
    const initialRecentMalariaFlag = Boolean(
      profile.recentMalariaHistoryMatch ||
        profile.recentMalariaHistoryVisit ||
        profile.narratedRecentAntimalarial
    );
    const autoPriorMed =
      profile.recentMalariaHistoryMatch?.medicationTaken ||
      profile.narratedPriorMalariaMedicine ||
      '';

    setParsedProfile(profile);
    setRdtCaptured(false);
    setRdtOutcome('Pending AI Scan');
    setRdtAiNote('');
    setRdtApiError('');
    setRdtBandDetails(null);
    setRecentMalariaMed3Wks(initialRecentMalariaFlag);
    setPriorMalariaMedName(autoPriorMed);
    setPriorMalariaMedMicNote('');
    setMalariaTravelStatus('unset');
    setMalariaTravelDestination('');
    setMalariaTravelError(false);
    setRasAdministered(true);
    setRespCaptured(false);
    setRespAiNote('');
    setRespApiError('');
    setRespBpm(0);
    setChestIndrawing(false);
    setMuacMm(
      profile.symptoms.oldMansFaceOrMalnutrition ||
        profile.symptoms.reddishThinHair ||
        profile.symptoms.swollenAbdomen
        ? 112
        : 132
    );
    setOedemaVideoCaptured(false);
    setOedemaAiNote('');
    setOedemaApiError('');
    setOedemaGrade('Pending AI Scan');
    setPittingOedema(false);
    setSelectedBruiseLocation('Left Elbow / Forearm');
    setBruiseCaptured(false);
    setBruiseAiNote('');
    setBruiseAgeColor('Purple-Blue (1–3 days old)');
    setBruisePatterned(true);

    const existingRec = patientRecords.find((p) => p.patientId === profile.patientId);
    const schoolAge = isSchoolGoingAge(profile.ageMonths, profile.ageDisplay);
    setBirthCertStatus(existingRec?.birthCertificateStatus || 'Unknown');
    setBirthCertNumber(existingRec?.birthCertificateNumber || '');
    setSchoolGoingStatus(
      existingRec?.schoolGoingStatus || (schoolAge ? 'Unknown' : 'Too Young / Pre-School')
    );
    setSchoolAbsenceReason(existingRec?.schoolAbsenceReason || 'Kept Home / Caregiver Neglect');
    setShowOptionalSchoolCheck(false);

    setNutritionPlan(null);
    setNutritionError('');
    lastNutritionQueryKeyRef.current = '';
    setPendingIdentityMatch(null);
    setAssessStep(2);
  };

  const proceedWithExtraction = (extraction: NarrativeExtractionResult) => {
    if (linkedReturningPatient) {
      applyExtractedProfile(extraction, linkedReturningPatient);
      return;
    }

    const candidates = findMatchingPatientCandidates(extraction, patientRecords);
    if (candidates.length > 0) {
      setPendingIdentityMatch({
        extraction,
        candidates,
        selectedIdx: 0,
      });
      return;
    }

    applyExtractedProfile(extraction, 'force-new');
  };

  const handleAnalyzeWithGemini = async () => {
    if (!narrativeText.trim()) {
      setAiErrorBanner('Please enter or record the child’s symptoms first.');
      return;
    }
    if (!caregiverConsentGiven) {
      setCaregiverConsentError(true);
      setAiErrorBanner(
        'Confirm Caregiver Digital & AI Triage Consent above before running AURA analysis.'
      );
      return;
    }

    setCaregiverConsentError(false);
    setAiErrorBanner('');
    setIsAnalyzingNarrative(true);

    const localIdentity = parseNarrativeLocally(narrativeText, chwUser.primaryVillage);

    if (zambiaDpaEdgeMode) {
      proceedWithExtraction(localIdentity);
      setIsAnalyzingNarrative(false);
      return;
    }

    const { sanitizedText } = sanitizeNarrativeForCloud(narrativeText, {
      knownNames: [localIdentity.childName, localIdentity.caregiver],
      knownVillages: [localIdentity.village],
    });

    try {
      const response = await fetch('/api/aura/parse-narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ narrativeText: sanitizedText, language }),
      });
      const payload = await safeReadJsonResponse(response);

      if (!response.ok || !payload.data) {
        proceedWithExtraction(localIdentity);
        return;
      }

      const d = payload.data;
      const safeCloudChildName =
        d.childName && !/unregistered|patient_name|\[/i.test(String(d.childName))
          ? String(d.childName)
          : localIdentity.childName;
      const safeCloudCaregiver =
        d.caregiver && !/caregiver|patient_name|\[/i.test(String(d.caregiver))
          ? String(d.caregiver)
          : localIdentity.caregiver;
      const safeCloudVillage =
        d.village && !/village|\[/i.test(String(d.village))
          ? String(d.village)
          : localIdentity.village;

      const extraction: NarrativeExtractionResult = {
        childName:
          localIdentity.childName !== 'Unregistered Child'
            ? localIdentity.childName
            : safeCloudChildName || 'Unregistered Child',
        gender: d.gender === 'Male' ? 'Male' : 'Female',
        caregiver:
          localIdentity.caregiver !== 'Caregiver'
            ? localIdentity.caregiver
            : safeCloudCaregiver || 'Caregiver',
        ageMonths: Number.isFinite(d.ageMonths) ? d.ageMonths : localIdentity.ageMonths,
        ageDisplay: d.ageDisplay || localIdentity.ageDisplay,
        village: normalizeVillageName(
          localIdentity.village || safeCloudVillage,
          chwUser.primaryVillage
        ),
        englishSummary: d.englishSummary,
        clinicalRationale: d.clinicalRationale,
        sourceEngine: 'gemini',
        symptoms: {
          vomitingEverything: Boolean(d.symptoms?.vomitingEverything),
          fever: Boolean(d.symptoms?.fever),
          headache: Boolean(d.symptoms?.headache),
          sunkenEyes: Boolean(d.symptoms?.sunkenEyes),
          diarrhoea: Boolean(d.symptoms?.diarrhoea),
          coughOrBreathing: Boolean(d.symptoms?.coughOrBreathing),
          swollenFeetOrLegs: Boolean(d.symptoms?.swollenFeetOrLegs),
          reddishThinHair: Boolean(d.symptoms?.reddishThinHair),
          swollenAbdomen: Boolean(d.symptoms?.swollenAbdomen),
          oldMansFaceOrMalnutrition: Boolean(d.symptoms?.oldMansFaceOrMalnutrition),
          bruiseDetected: Boolean(d.symptoms?.bruiseDetected),
          convulsions: Boolean(d.symptoms?.convulsions),
          narratedRecentAntimalarial: Boolean(d.symptoms?.narratedRecentAntimalarial),
          priorMalariaMedicine:
            typeof d.symptoms?.priorMalariaMedicine === 'string'
              ? d.symptoms.priorMalariaMedicine.trim()
              : undefined,
        },
      };

      proceedWithExtraction(extraction);
    } catch {
      proceedWithExtraction(localIdentity);
    } finally {
      setIsAnalyzingNarrative(false);
    }
  };

  const handleAnalyzeOfflineRules = () => {
    if (!caregiverConsentGiven) {
      setCaregiverConsentError(true);
      setAiErrorBanner(
        'Confirm Caregiver Digital & AI Triage Consent above before running AURA analysis.'
      );
      return;
    }
    setCaregiverConsentError(false);
    setAiErrorBanner('');
    const localExtraction = parseNarrativeLocally(narrativeText, chwUser.primaryVillage);
    proceedWithExtraction(localExtraction);
  };

  const handleRdtCapture = async (mediaDataUrl?: string, mimeType?: string) => {
    setRdtCaptured(true);
    setRdtApiError('');
    if (!mediaDataUrl) {
      setRdtApiError('No RDT photo captured. Allow camera access or upload an RDT image.');
      return;
    }

    setRdtAnalyzing(true);
    setRdtAiNote('');
    try {
      if (zambiaDpaEdgeMode) {
        const edgeRes = await analyzeRdtOnDevice(mediaDataUrl);
        setRdtAiNote(edgeRes.confidenceNote);
        setRdtApiError(
          'Zambia DPA Edge Mode active (no image uploaded) — inspect the cassette and tap Positive, Negative, or Damaged below.'
        );
        return;
      }

      const response = await fetch('/api/aura/analyze-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaBase64: mediaDataUrl,
          mimeType: mimeType || 'image/jpeg',
          checkType: 'rdt',
        }),
      });
      const payload = await safeReadJsonResponse(response);
      if (!response.ok || !payload.data) {
        setRdtApiError(
          'Cloud RDT reader is offline or busy — inspect the cassette window and tap Positive, Negative, or Damaged below.'
        );
        return;
      }
      const {
        result,
        controlLineVisible,
        testLineVisible,
        faintLineDetected,
        damagedReason,
        confidenceNote,
      } = payload.data;
      if (
        result === 'Positive (Pf)' ||
        result === 'Negative' ||
        result === 'Damaged / Invalid' ||
        result === 'Unclear Frame'
      ) {
        setRdtOutcome(result);
      } else {
        setRdtOutcome('Unclear Frame');
      }
      setRdtBandDetails({
        controlLineVisible: Boolean(controlLineVisible),
        testLineVisible: Boolean(testLineVisible),
        faintLineDetected: Boolean(faintLineDetected),
        damagedReason: typeof damagedReason === 'string' ? damagedReason : '',
      });
      setRdtAiNote(confidenceNote || 'RDT cassette analysed by AURA AI.');
    } catch {
      setRdtApiError(
        'Cloud RDT reader is offline or busy — inspect the cassette window and tap Positive, Negative, or Damaged below.'
      );
    } finally {
      setRdtAnalyzing(false);
    }
  };

  const handleRespVideoCapture = async (
    mediaDataUrl?: string,
    mimeType?: string,
    actualDurationSeconds?: number
  ) => {
    setRespCaptured(true);
    setRespApiError('');
    if (!mediaDataUrl) {
      setRespApiError('No respiratory clip captured. Record or upload a 60s chest video.');
      return;
    }

    setRespAnalyzing(true);
    setRespAiNote('');
    try {
      if (zambiaDpaEdgeMode) {
        const edgeResp = await analyzeRespiratoryOnDevice(
          mediaDataUrl,
          mimeType || 'video/webm',
          parsedProfile?.ageMonths ?? 24,
          actualDurationSeconds || 60
        );
        setRespBpm(edgeResp.estimatedBpm);
        setChestIndrawing(edgeResp.chestIndrawingDetected);
        setRespAiNote(edgeResp.confidenceNote);
        setRespApiError(
          'Zambia DPA Edge Mode (zero video upload) — verify breaths/min and lower chest in-drawing below.'
        );
        return;
      }

      const response = await fetch('/api/aura/analyze-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaBase64: mediaDataUrl,
          mimeType: mimeType || 'video/webm',
          checkType: 'respiratory',
          context: {
            ageMonths: parsedProfile?.ageMonths ?? 24,
            durationSeconds: actualDurationSeconds || 60,
          },
        }),
      });
      const payload = await safeReadJsonResponse(response);
      if (!response.ok || !payload.data) {
        setRespApiError(
          'Cloud breath counter is offline or busy — count chest movements for 60s and enter breaths/min below.'
        );
        return;
      }
      const {
        estimatedBpm,
        chestIndrawingDetected,
        frameQuality,
        confidenceNote,
      } = payload.data;
      if (frameQuality === 'Unclear Frame') {
        setRespBpm(0);
        setChestIndrawing(false);
      } else {
        setRespBpm(Number.isFinite(estimatedBpm) ? Math.max(0, Number(estimatedBpm)) : 0);
        setChestIndrawing(Boolean(chestIndrawingDetected));
      }
      setRespAiNote(confidenceNote || 'Respiratory video analysed by AURA AI.');
    } catch {
      setRespApiError(
        'Cloud breath counter is offline or busy — count chest movements for 60s and enter breaths/min below.'
      );
    } finally {
      setRespAnalyzing(false);
    }
  };

  const handleOedemaVideoCapture = async (mediaDataUrl?: string, mimeType?: string) => {
    setOedemaVideoCaptured(true);
    setOedemaApiError('');
    if (!mediaDataUrl) {
      setOedemaApiError('No feet video captured. Record or upload a 5s pitting check clip.');
      return;
    }

    setOedemaAnalyzing(true);
    setOedemaAiNote('');
    try {
      if (zambiaDpaEdgeMode) {
        const edgeOedema = await analyzeOedemaOnDevice(mediaDataUrl, mimeType || 'video/webm');
        setOedemaGrade(edgeOedema.oedemaGrade);
        setPittingOedema(edgeOedema.pittingOedemaDetected);
        setOedemaAiNote(edgeOedema.confidenceNote);
        setOedemaApiError(
          'Zambia DPA Edge Mode (zero video upload) — press both feet gently for 3s and select Absent or Present below.'
        );
        return;
      }

      const response = await fetch('/api/aura/analyze-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaBase64: mediaDataUrl,
          mimeType: mimeType || 'video/webm',
          checkType: 'oedema',
        }),
      });
      const payload = await safeReadJsonResponse(response);
      if (!response.ok || !payload.data) {
        setOedemaApiError(
          'Cloud oedema check is offline or busy — press both feet gently for 3s and select Present or Absent below.'
        );
        return;
      }
      const { pittingOedemaDetected, oedemaGrade: aiGrade, confidenceNote } = payload.data;
      const validGrades: OedemaGrade[] = [
        'Absent (0)',
        'Mild (+)',
        'Moderate (++)',
        'Severe (+++)',
        'Unclear Frame',
      ];
      setOedemaGrade(
        validGrades.includes(aiGrade) ? (aiGrade as OedemaGrade) : 'Unclear Frame'
      );
      setPittingOedema(aiGrade === 'Unclear Frame' ? false : Boolean(pittingOedemaDetected));
      setOedemaAiNote(confidenceNote || 'Feet pitting oedema video analysed by AURA AI.');
    } catch {
      setOedemaApiError(
        'Cloud oedema check is offline or busy — press both feet gently for 3s and select Present or Absent below.'
      );
    } finally {
      setOedemaAnalyzing(false);
    }
  };

  const handleBruiseCapture = async (mediaDataUrl?: string) => {
    setBruiseCaptured(true);
    if (!mediaDataUrl) {
      setBruiseAiNote('Photo locked locally. Verify bruise stage and pattern markings below.');
      return;
    }

    setBruiseAnalyzing(true);
    setBruiseAiNote('');
    try {
      // Safeguarding bruise photos of minors are ALWAYS processed 100% on-device (never uploaded off-phone)
      const edgeBruise = await analyzeBruiseOnDevice(mediaDataUrl, selectedBruiseLocation);
      setBruiseAgeColor(edgeBruise.estimatedAgeStage);
      setBruisePatterned(edgeBruise.patternedSuspected);
      setBruiseAiNote(edgeBruise.visualNote);
    } finally {
      setBruiseAnalyzing(false);
    }
  };

  const summaryPreview =
    assessStep === 3
      ? buildClinicalSummary({
          parsedProfile,
          rdtOutcome,
          recentMalariaMed3Wks,
          priorMalariaMedName,
          respBpm,
          chestIndrawing,
          muacMm,
          pittingOedema,
          bruisePatterned,
          selectedBruiseLocation,
          stock,
        })
      : null;

  const hasMalnutritionInStep3 =
    chwScreen === 'assess' &&
    assessStep === 3 &&
    Boolean(parsedProfile) &&
    Boolean(summaryPreview?.hasSam || summaryPreview?.hasMam);

  const currentMalnutritionType = hasMalnutritionInStep3
    ? classifyMalnutritionType({
        hasSam: Boolean(summaryPreview?.hasSam),
        hasMam: Boolean(summaryPreview?.hasMam),
        pittingOedema,
        muacMm,
      })
    : '';

  const requestNutritionGuide = async (forceRefresh = false) => {
    if (!parsedProfile || !hasMalnutritionInStep3) return;
    const season = getKasamaSeasonInfo();
    const queryKey = `${parsedProfile.patientId}|${currentMalnutritionType}|${parsedProfile.ageMonths}|${parsedProfile.village}|${season.seasonLabel}`;
    if (!forceRefresh && lastNutritionQueryKeyRef.current === queryKey) return;

    lastNutritionQueryKeyRef.current = queryKey;
    setNutritionLoading(true);
    setNutritionError('');

    if (zambiaDpaEdgeMode) {
      setNutritionPlan(
        buildOfflineNutritionPlan({
          malnutritionType: currentMalnutritionType,
          ageMonths: parsedProfile.ageMonths,
          ageDisplay: parsedProfile.ageDisplay,
          village: parsedProfile.village,
        })
      );
      setNutritionLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/aura/nutrition-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          malnutritionType: currentMalnutritionType,
          ageMonths: parsedProfile.ageMonths,
          ageDisplay: parsedProfile.ageDisplay,
          village: parsedProfile.village,
          seasonLabel: season.seasonLabel,
          seasonalFoodsHint: season.seasonalFoodsHint,
        }),
      });
      const payload = await safeReadJsonResponse(response);
      if (!response.ok || !payload.data) {
        setNutritionError('');
        setNutritionPlan(
          buildOfflineNutritionPlan({
            malnutritionType: currentMalnutritionType,
            ageMonths: parsedProfile.ageMonths,
            ageDisplay: parsedProfile.ageDisplay,
            village: parsedProfile.village,
          })
        );
        return;
      }
      setNutritionPlan(payload.data as NutritionRecommendationPlan);
    } catch {
      setNutritionError('');
      setNutritionPlan(
        buildOfflineNutritionPlan({
          malnutritionType: currentMalnutritionType,
          ageMonths: parsedProfile.ageMonths,
          ageDisplay: parsedProfile.ageDisplay,
          village: parsedProfile.village,
        })
      );
    } finally {
      setNutritionLoading(false);
    }
  };

  useEffect(() => {
    if (!hasMalnutritionInStep3 || !parsedProfile) return;
    void requestNutritionGuide(false);
  }, [
    hasMalnutritionInStep3,
    parsedProfile?.patientId,
    parsedProfile?.ageMonths,
    parsedProfile?.village,
    currentMalnutritionType,
  ]);

  const handleLoadOfflineNutritionPlan = () => {
    if (!parsedProfile || !hasMalnutritionInStep3) return;
    setNutritionError('');
    setNutritionPlan(
      buildOfflineNutritionPlan({
        malnutritionType: currentMalnutritionType,
        ageMonths: parsedProfile.ageMonths,
        ageDisplay: parsedProfile.ageDisplay,
        village: parsedProfile.village,
      })
    );
  };

  const buildAuraMetricsSummary = (): string => {
    if (!parsedProfile) return 'Standard iCCM assessment';
    const parts: string[] = [];
    if (parsedProfile.prompts.needRespVideo) {
      parts.push(
        `Resp: ${respBpm > 0 ? `${respBpm} bpm` : 'Unmeasured'}, Chest indrawing: ${
          chestIndrawing ? 'Yes' : 'No'
        }`
      );
    }
    if (parsedProfile.prompts.needRdt) {
      parts.push(`mRDT: ${rdtOutcome}`);
    }
    if (parsedProfile.prompts.needNutritionCheck) {
      parts.push(`MUAC: ${muacMm}mm, Oedema: ${pittingOedema ? oedemaGrade : 'Absent'}`);
    }
    if (parts.length === 0) {
      parts.push(summaryPreview?.conditionsDetected.join(', ') || 'General symptoms screened');
    }
    return parts.join(' · ');
  };

  const openConsultHealthFacilityPanel = () => {
    if (summaryPreview?.hasFastBreathing || summaryPreview?.hasChestIndrawing) {
      setConsultDoubtArea('Fast Breathing / Chest Indrawing');
    } else if (summaryPreview?.malariaPositive || parsedProfile?.prompts.needRdt) {
      setConsultDoubtArea('Malaria mRDT / Fever');
    } else if (summaryPreview?.hasSam || summaryPreview?.hasMam) {
      setConsultDoubtArea('MUAC / Oedema Grade');
    } else {
      setConsultDoubtArea('Clinical Second Opinion');
    }
    setConsultAudioError('');
    setShowConsultPanel(true);
  };

  const toggleConsultSpeech = () => {
    if (consultVoiceListening) {
      try {
        consultSpeechRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setConsultVoiceListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setConsultAudioError('Speech-to-text unavailable here; type your observation or record a voice clip below.');
      return;
    }

    try {
      setConsultAudioError('');
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'en' ? 'en-ZM' : 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.onstart = () => setConsultVoiceListening(true);
      recognition.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript?.trim();
          if (piece) parts.push(piece);
        }
        const combined = parts.join(' ').trim();
        if (combined) {
          setConsultQuestion(combined);
        }
      };
      recognition.onerror = () => {
        setConsultVoiceListening(false);
        setConsultAudioError('Voice dictation could not capture audio; type or use audio clip.');
      };
      recognition.onend = () => setConsultVoiceListening(false);
      consultSpeechRef.current = recognition;
      recognition.start();
    } catch {
      setConsultVoiceListening(false);
    }
  };

  const handleStartConsultAudio = async () => {
    setConsultAudioError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setConsultAudioError('Audio recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      consultMediaStreamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      consultChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) consultChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        if (consultTimerRef.current) window.clearInterval(consultTimerRef.current);
        stream.getTracks().forEach((t) => t.stop());
        consultMediaStreamRef.current = null;
        const blob = new Blob(consultChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl.length > 680000) {
            setConsultAudioError('Voice clip exceeded 680KB; keep under 45 seconds for low-bandwidth sync.');
            return;
          }
          setConsultChwAudio({
            dataUrl,
            mimeType: blob.type || 'audio/webm',
            languageLabel: consultAudioLanguage,
            durationSec: Math.max(1, Math.round((Date.now() - consultStartTimeRef.current) / 1000)),
            recordedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            recordedBy: chwUser.fullName,
          });
        };
        reader.readAsDataURL(blob);
      };
      consultMediaRecorderRef.current = recorder;
      consultStartTimeRef.current = Date.now();
      setConsultRecordingSec(0);
      setIsRecordingConsultAudio(true);
      recorder.start();
      consultTimerRef.current = window.setInterval(() => {
        setConsultRecordingSec((prev) => {
          if (prev + 1 >= 45) {
            consultMediaRecorderRef.current?.stop();
            setIsRecordingConsultAudio(false);
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setConsultAudioError('Microphone access denied. Type your question or send SMS summary.');
    }
  };

  const handleStopConsultAudio = () => {
    if (consultMediaRecorderRef.current && consultMediaRecorderRef.current.state !== 'inactive') {
      consultMediaRecorderRef.current.stop();
    }
    setIsRecordingConsultAudio(false);
  };

  const handleCompleteAssessment = (teleConsultOverride?: TeleConsultRequest) => {
    if (!summaryPreview || !parsedProfile) return;
    const isTeleConsult = Boolean(teleConsultOverride);

    const commoditiesUsedLabels: string[] = [];
    const updatedStock = stock.map((item) => ({ ...item }));

    if (!isTeleConsult) {
      if (parsedProfile.prompts.needRdt) {
        const rdtItem = updatedStock.find((s) => s.sku === 'RDT');
        if (rdtItem && rdtItem.count > 0) {
          rdtItem.count -= 1;
          commoditiesUsedLabels.push('Malaria RDT (1)');
        }
      }

      if (summaryPreview.actPlan && summaryPreview.actPlan.canFulfill) {
        summaryPreview.actPlan.deductions.forEach((d) => {
          const target = updatedStock.find((s) => s.sku === d.sku);
          if (target && target.count >= d.qty) {
            target.count -= d.qty;
            commoditiesUsedLabels.push(`${d.label} (${d.qty} pack)`);
          }
        });
        if (summaryPreview.actPlan.isCombined) {
          commoditiesUsedLabels.push(`Verified Dose: ${summaryPreview.actPlan.requiredLabel}`);
        }
      }

      if (
        summaryPreview.preReferralRasPlan?.recommended &&
        summaryPreview.preReferralRasPlan.inStock &&
        rasAdministered
      ) {
        const rasItem = updatedStock.find((s) => s.sku === 'RAS_100');
        const qtyNeeded = summaryPreview.preReferralRasPlan.suppositoriesNeeded;
        if (rasItem && rasItem.count >= qtyNeeded) {
          rasItem.count -= qtyNeeded;
          commoditiesUsedLabels.push(
            `Rectal Artesunate 100mg (${qtyNeeded} cap pre-referral stat)`
          );
        }
      }

      if (
        (summaryPreview.hasFastBreathing || summaryPreview.hasChestIndrawing) &&
        !summaryPreview.isUrgentReferral
      ) {
        const amox = updatedStock.find((s) => s.sku === 'AMOX_250');
        if (amox && amox.count > 0) {
          amox.count -= 1;
          commoditiesUsedLabels.push('Amoxicillin DT 250mg (1 strip)');
        }
      }

      if (parsedProfile.symptoms.diarrhoea || parsedProfile.symptoms.sunkenEyes) {
        const ors = updatedStock.find((s) => s.sku === 'ORS_ZINC');
        if (ors && ors.count > 0) {
          ors.count -= 1;
          commoditiesUsedLabels.push('ORS + Zinc Co-Pack (1 kit)');
        }
      }

      setStock(updatedStock);
      if (cloudUser && cloudWorkspaceState?.authorized) {
        void syncCloudStockItems(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          updatedStock
        ).catch((e) => setCloudSyncError(String(e)));
      }
    }

    const alertsToQueue: PendingEmailAlert[] = [];

    if (summaryPreview.abuseSuspected) {
      const hasGmailSession = Boolean(isGmailConnected && getGmailAccessToken());
      const anonAlert: WelfareAlert = {
        id: `MCDSS-${Math.floor(1000 + Math.random() * 9000)}`,
        timestamp: catTime,
        village: parsedProfile.village,
        childAge: parsedProfile.ageDisplay,
        bruiseLocation: selectedBruiseLocation,
        bruiseStage: bruiseAgeColor,
        patterned: bruisePatterned,
        status: hasGmailSession
          ? 'Dispatching Anonymous Alert Silently to wonganii@wong-zulu.guru & Kasama MCDSS'
          : 'Anonymous Alert Queued for Silent Gmail Dispatch to Kasama MCDSS',
      };
      setWelfareAlerts((prev) => [anonAlert, ...prev]);
      if (cloudUser && cloudWorkspaceState?.authorized) {
        void createCloudSafeguardingAlert(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          anonAlert
        ).catch((e) => setCloudSyncError(String(e)));
      }
      alertsToQueue.push(createAnonymousSafeguardingAlertPayload(anonAlert));

      // Immediately wipe all safeguarding / bruise / narration data from CHW device state.
      setBruiseCaptured(false);
      setBruiseAiNote('');
      setSelectedBruiseLocation('Left Elbow / Forearm');
      setBruiseAgeColor('Purple-Blue (1–3 days old)');
      setBruisePatterned(false);
      setNarrativeText('');
      setMicStatusNote('');

      setSafeguardingToast({
        alertId: anonAlert.id,
        status: hasGmailSession ? 'sending' : 'queued',
        message: hasGmailSession
          ? 'Dispatching anonymous safeguarding notification silently via Gmail. All safeguarding photos & notes wiped from CHW device.'
          : 'All safeguarding photos & notes wiped from CHW device. Sign in with Google in the top bar once to auto-send queued alert silently.',
      });
    }

    const isChildSchoolAge = isSchoolGoingAge(parsedProfile.ageMonths, parsedProfile.ageDisplay);
    const educationalNeglectSuspected =
      (isChildSchoolAge || showOptionalSchoolCheck) &&
      schoolGoingStatus === 'Not Attending School';

    if (educationalNeglectSuspected) {
      const hasGmailSession = Boolean(isGmailConnected && getGmailAccessToken());
      const cleanNeglectReason =
        schoolAbsenceReason.trim() || 'Kept Home / Caregiver Neglect';
      const neglectAlert: WelfareAlert = {
        id: `MCDSS-EDU-${Math.floor(1000 + Math.random() * 9000)}`,
        timestamp: catTime,
        village: parsedProfile.village,
        childAge: parsedProfile.ageDisplay,
        bruiseLocation: 'Educational Neglect — Not Attending School',
        bruiseStage: `${cleanNeglectReason} (Zambia Free Education Law)`,
        patterned: false,
        alertCategory: 'educational_neglect',
        neglectReason: cleanNeglectReason,
        status: hasGmailSession
          ? 'Dispatching Educational Neglect Alert to wonganii@wong-zulu.guru & Kasama MCDSS'
          : 'Educational Neglect Alert Queued for Silent Gmail Dispatch to Kasama MCDSS',
      };
      setWelfareAlerts((prev) => [neglectAlert, ...prev]);
      if (cloudUser && cloudWorkspaceState?.authorized) {
        void createCloudSafeguardingAlert(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          neglectAlert
        ).catch((e) => setCloudSyncError(String(e)));
      }
      alertsToQueue.push(createEducationalNeglectAlertPayload(neglectAlert));
      if (!summaryPreview.abuseSuspected) {
        setSafeguardingToast({
          alertId: neglectAlert.id,
          status: hasGmailSession ? 'sending' : 'queued',
          message: hasGmailSession
            ? 'School-age child marked Not Attending School. Discreetly notifying Kasama MCDSS Social Welfare under Zambia Free Education Law.'
            : 'School-age non-attendance logged for Kasama MCDSS Social Welfare. Connect Google in top bar to auto-send alert silently.',
        });
      }
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const visitId = `AUR-${Math.floor(2010 + Math.random() * 900)}`;
    const cleanPriorMed = priorMalariaMedName.trim();
    const treatmentSummary = isTeleConsult
      ? 'Stock held — awaiting Kasakula RHC clinician sense-check'
      : commoditiesUsedLabels.length > 0
        ? commoditiesUsedLabels.join(', ')
        : summaryPreview.isUnder2Months && summaryPreview.malariaPositive
          ? 'ACT withheld (<2 mos iCCM exclusion) — Urgent RHC referral'
          : summaryPreview.isSevereMalaria
            ? 'ACT withheld (Severe Malaria) — Urgent RHC referral'
            : summaryPreview.actContraindicatedRecent
              ? `ACT withheld (prior ${cleanPriorMed || 'malaria meds'} <3 wks) — Urgent RHC referral`
              : 'Pre-referral stabilisation & urgent referral';

    const resolvedTravelStatus: CaseItem['malariaTravelStatus'] =
      summaryPreview.malariaPositive
        ? malariaTravelStatus === 'Travelled Case'
          ? 'Travelled Case'
          : 'Local Case'
        : undefined;
    const resolvedTravelDestination =
      resolvedTravelStatus === 'Travelled Case'
        ? malariaTravelDestination.trim() || undefined
        : undefined;

    const existingPatient = patientRecords.find(
      (p) => p.patientId === parsedProfile.patientId
    );
    const resolvedBirthCertStatus: BirthCertificateStatus | undefined =
      birthCertStatus !== 'Unknown'
        ? birthCertStatus
        : existingPatient?.birthCertificateStatus;
    const resolvedBirthCertNum =
      resolvedBirthCertStatus === 'Registered (Certificate Issued)' ||
      resolvedBirthCertStatus === 'Birth Notification Only'
        ? birthCertNumber.trim() || existingPatient?.birthCertificateNumber
        : undefined;
    const resolvedSchoolStatus: SchoolGoingStatus | undefined =
      isChildSchoolAge || showOptionalSchoolCheck
        ? schoolGoingStatus !== 'Unknown'
          ? schoolGoingStatus
          : existingPatient?.schoolGoingStatus
        : existingPatient?.schoolGoingStatus || 'Too Young / Pre-School';
    const resolvedAbsenceReason =
      resolvedSchoolStatus === 'Not Attending School'
        ? schoolAbsenceReason.trim() || 'Kept Home / Caregiver Neglect'
        : undefined;

    const newCase: CaseItem = {
      id: visitId,
      patientId: parsedProfile.patientId,
      date: todayIso,
      childName: parsedProfile.childName,
      gender: parsedProfile.gender,
      age: parsedProfile.ageDisplay,
      guardian: parsedProfile.caregiver,
      village: parsedProfile.village,
      chwName: chwUser.fullName,
      outreachPost: chwUser.outreachPost,
      timestamp: catTime,
      conditions: summaryPreview.conditionsDetected,
      classification: summaryPreview.classification,
      dangerSigns: summaryPreview.dangerSigns,
      isUrgentReferral: summaryPreview.isUrgentReferral,
      status:
        isTeleConsult || summaryPreview.isUrgentReferral
          ? 'Pending Facility Arrival'
          : 'Community Managed',
      commoditiesUsed: commoditiesUsedLabels,
      facilityNotes: '',
      followUpInstructions: [],
      caregiverConsent: parsedProfile.caregiverConsent,
      consentTimestamp: parsedProfile.consentTimestamp,
      malariaTravelStatus: resolvedTravelStatus,
      malariaTravelDestination: resolvedTravelDestination,
      dhis2SyncStatus: 'Pending Verification',
      birthCertificateStatus: resolvedBirthCertStatus,
      birthCertificateNumber: resolvedBirthCertNum,
      schoolGoingStatus: resolvedSchoolStatus,
      schoolAbsenceReason: resolvedAbsenceReason,
      teleConsult: teleConsultOverride,
    };

    if (teleConsultOverride) {
      alertsToQueue.push(createTeleConsultAlertPayload(newCase));
    }

    const nextCases = [newCase, ...cases];
    setCases(nextCases);
    if (cloudUser && cloudWorkspaceState?.authorized) {
      void createCloudCase(
        cloudWorkspaceState.workspaceId,
        cloudUser.uid,
        newCase
      ).catch((e) => setCloudSyncError(String(e)));
    }

    if (summaryPreview.conditionsDetected.includes('Diarrhoea')) {
      const weeklyDiarrhoea = countWeeklyDiarrhoeaInVillage(
        nextCases,
        parsedProfile.village,
        todayIso,
        chwUser.outreachPost
      );
      if (weeklyDiarrhoea.count >= 5) {
        alertsToQueue.push(
          createWaterPointAlertPayload(
            parsedProfile.village,
            weeklyDiarrhoea.count,
            todayIso,
            chwUser.outreachPost
          )
        );
      }
    }

    if (alertsToQueue.length > 0) {
      setEmailAlertQueue((prev) => [...prev, ...alertsToQueue]);
    }

    const newVisitEntry = {
      visitId,
      date: todayIso,
      daysAgo: 0,
      source: isTeleConsult
        ? 'CHW → Kasakula RHC Tele-Consult'
        : summaryPreview.isUrgentReferral
          ? 'CHW → Kasakula RHC Referral'
          : 'CHW Community Visit',
      village: parsedProfile.village,
      conditions: summaryPreview.conditionsDetected,
      classification: summaryPreview.classification,
      dangerSigns: summaryPreview.dangerSigns,
      treatment: treatmentSummary,
      outcome: isTeleConsult
        ? 'Awaiting clinician sense-check from Kasakula RHC'
        : summaryPreview.isUrgentReferral
          ? 'Referred to Kasakula RHC'
          : 'Managed at community level',
      chwName: chwUser.fullName,
      outreachPost: chwUser.outreachPost,
      caregiverConsent: parsedProfile.caregiverConsent,
      consentTimestamp: parsedProfile.consentTimestamp,
      malariaTravelStatus: resolvedTravelStatus,
      malariaTravelDestination: resolvedTravelDestination,
    };

    const updatedPatientRecord: PatientRecord = existingPatient
      ? {
          ...existingPatient,
          outreachPost: existingPatient.outreachPost || chwUser.outreachPost,
          birthCertificateStatus: resolvedBirthCertStatus,
          birthCertificateNumber: resolvedBirthCertNum,
          schoolGoingStatus: resolvedSchoolStatus,
          schoolAbsenceReason: resolvedAbsenceReason,
          visits: [...existingPatient.visits, newVisitEntry],
        }
      : {
          patientId: parsedProfile.patientId,
          childName: parsedProfile.childName,
          gender: parsedProfile.gender,
          age: parsedProfile.ageDisplay,
          guardian: parsedProfile.caregiver,
          village: parsedProfile.village,
          outreachPost: chwUser.outreachPost,
          birthCertificateStatus: resolvedBirthCertStatus,
          birthCertificateNumber: resolvedBirthCertNum,
          schoolGoingStatus: resolvedSchoolStatus,
          schoolAbsenceReason: resolvedAbsenceReason,
          visits: [newVisitEntry],
        };

    setPatientRecords((prev) =>
      existingPatient
        ? prev.map((p) => (p.patientId === updatedPatientRecord.patientId ? updatedPatientRecord : p))
        : [updatedPatientRecord, ...prev]
    );
    if (cloudUser && cloudWorkspaceState?.authorized) {
      void upsertCloudPatient(
        cloudWorkspaceState.workspaceId,
        cloudUser.uid,
        updatedPatientRecord
      ).catch((e) => setCloudSyncError(String(e)));
    }

    setAssessStep(1);
    setAssessSearchQuery('');
    setAssessSearchMicNote('');
    setLinkedReturningPatient(null);
    setPendingIdentityMatch(null);
    setCaregiverConsentGiven(false);
    setConsentTimestamp('');
    setCaregiverConsentError(false);
    setMalariaTravelStatus('unset');
    setMalariaTravelDestination('');
    setMalariaTravelError(false);
    setBirthCertStatus('Unknown');
    setBirthCertNumber('');
    setSchoolGoingStatus('Unknown');
    setSchoolAbsenceReason('Kept Home / Caregiver Neglect');
    setShowOptionalSchoolCheck(false);
    setShowConsultPanel(false);
    setConsultQuestion('');
    setConsultChwAudio(null);
    setConsultAudioError('');
    setParsedProfile(null);
    setNutritionPlan(null);
    setNutritionError('');
    lastNutritionQueryKeyRef.current = '';
    setChwScreen(isTeleConsult || summaryPreview.isUrgentReferral ? 'referrals' : 'home');
  };

  const handleSubmitTeleConsult = () => {
    const canSyncNow =
      Boolean(cloudUser && cloudWorkspaceState?.authorized) &&
      (typeof navigator === 'undefined' ? true : navigator.onLine);
    const tcPayload: TeleConsultRequest = {
      status: 'Awaiting Clinician Review',
      doubtArea: consultDoubtArea.trim() || 'Clinical Second Opinion',
      chwQuestion:
        consultQuestion.trim() ||
        'Doubtful of AURA automated finding; kindly sense-check before final drug dispensing or referral.',
      auraMetricsSummary: buildAuraMetricsSummary(),
      requestedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
      deliveryMode: canSyncNow ? 'cloud-live' : 'offline-queued',
      chwAudioQuery: consultChwAudio || undefined,
    };
    handleCompleteAssessment(tcPayload);
  };

  const handleToggleTrainingChapter = (chapterId: string, reviewed: boolean) => {
    setCompletedTrainingChapters((prev) => {
      const next = reviewed
        ? prev.includes(chapterId)
          ? prev
          : [...prev, chapterId]
        : prev.filter((id) => id !== chapterId);
      try {
        localStorage.setItem(STORAGE_KEYS.trainingProgress, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleUpdateChildRights = (
    patientId: string,
    patch: {
      birthCertificateStatus: BirthCertificateStatus;
      birthCertificateNumber?: string;
      schoolGoingStatus: SchoolGoingStatus;
      schoolAbsenceReason?: string;
    }
  ) => {
    const existing = patientRecords.find((p) => p.patientId === patientId);
    if (!existing) return;

    const updated: PatientRecord = {
      ...existing,
      birthCertificateStatus: patch.birthCertificateStatus,
      birthCertificateNumber: patch.birthCertificateNumber,
      schoolGoingStatus: patch.schoolGoingStatus,
      schoolAbsenceReason: patch.schoolAbsenceReason,
    };

    setPatientRecords((prev) =>
      prev.map((p) => (p.patientId === patientId ? updated : p))
    );
    setSelectedPatientHistory((prev) =>
      prev && prev.patientId === patientId ? updated : prev
    );
    if (cloudUser && cloudWorkspaceState?.authorized) {
      void upsertCloudPatient(
        cloudWorkspaceState.workspaceId,
        cloudUser.uid,
        updated
      ).catch((e) => setCloudSyncError(String(e)));
    }

    if (
      isSchoolGoingAge(undefined, existing.age) &&
      patch.schoolGoingStatus === 'Not Attending School' &&
      existing.schoolGoingStatus !== 'Not Attending School'
    ) {
      const hasGmailSession = Boolean(isGmailConnected && getGmailAccessToken());
      const cleanReason =
        patch.schoolAbsenceReason?.trim() || 'Kept Home / Caregiver Neglect';
      const neglectAlert: WelfareAlert = {
        id: `MCDSS-EDU-${Math.floor(1000 + Math.random() * 9000)}`,
        timestamp: catTime,
        village: existing.village,
        childAge: existing.age,
        bruiseLocation: 'Educational Neglect — Not Attending School',
        bruiseStage: `${cleanReason} (Zambia Free Education Law)`,
        patterned: false,
        alertCategory: 'educational_neglect',
        neglectReason: cleanReason,
        status: hasGmailSession
          ? 'Dispatching Educational Neglect Alert to wonganii@wong-zulu.guru & Kasama MCDSS'
          : 'Educational Neglect Alert Queued for Silent Gmail Dispatch to Kasama MCDSS',
      };
      setWelfareAlerts((prev) => [neglectAlert, ...prev]);
      if (cloudUser && cloudWorkspaceState?.authorized) {
        void createCloudSafeguardingAlert(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          neglectAlert
        ).catch((e) => setCloudSyncError(String(e)));
      }
      setEmailAlertQueue((prev) => [
        ...prev,
        createEducationalNeglectAlertPayload(neglectAlert),
      ]);
      setSafeguardingToast({
        alertId: neglectAlert.id,
        status: hasGmailSession ? 'sending' : 'queued',
        message: hasGmailSession
          ? 'School-age child marked Not Attending School. Discreetly notifying Kasama MCDSS Social Welfare.'
          : 'School-age non-attendance logged for Kasama MCDSS Social Welfare.',
      });
    }
  };

  const commitFacilityUpdate = (validationMeta?: FollowUpValidationFlag) => {
    if (!attendingCase) return;

    const customOrders = facilityFollowUpInput
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const finalOrders =
      customOrders.length > 0
        ? customOrders
        : facilityFollowUpAudio
          ? []
          : buildSuggestedFollowUpForCase({
              conditions: attendingCase.conditions,
              classification: attendingCase.classification,
              dangerSigns: attendingCase.dangerSigns,
            })
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean);

    const finalTreatment =
      facilityTreatmentInput.trim() ||
      'Stabilised at Kasakula RHC; IV fluids & first-line parenteral therapy administered.';

    const audioToSave = facilityFollowUpAudio || undefined;

    const referralDaysElapsed = getDaysElapsedSinceIsoDate(attendingCase.date);
    const shouldCaptureDelayReason =
      attendingCase.isUrgentReferral &&
      ((attendingCase.status === 'Pending Facility Arrival' && referralDaysElapsed >= 2) ||
        Boolean(attendingCase.delayedArrivalReason));
    const trimmedDelayReason = delayedArrivalReason.trim();
    const trimmedDelayOtherNote =
      trimmedDelayReason === 'Other (specify)' ? delayedArrivalOtherNote.trim() : '';
    const savedArrivalDays = shouldCaptureDelayReason
      ? attendingCase.arrivalDaysElapsed ?? referralDaysElapsed
      : undefined;
    const delayPatch =
      shouldCaptureDelayReason && trimmedDelayReason
        ? {
            delayedArrivalReason: trimmedDelayReason,
            ...(trimmedDelayOtherNote ? { delayedArrivalOtherNote: trimmedDelayOtherNote } : {}),
            ...(typeof savedArrivalDays === 'number' ? { arrivalDaysElapsed: savedArrivalDays } : {}),
          }
        : {};

    setCases((prev) =>
      prev.map((c) =>
        c.id === attendingCase.id
          ? {
              ...c,
              status: 'Attended - Follow-up Needed',
              facilityNotes: finalTreatment,
              followUpInstructions: finalOrders,
              followUpValidation: validationMeta,
              followUpAudioOrder: audioToSave,
              ...delayPatch,
            }
          : c
      )
    );

    const targetPatient = patientRecords.find(
      (p) => p.patientId === attendingCase.patientId
    );
    const updatedPatient = targetPatient
      ? {
          ...targetPatient,
          visits: targetPatient.visits.map((v) =>
            v.visitId === attendingCase.id
              ? {
                  ...v,
                  treatment: `${v.treatment} | Facility: ${finalTreatment}`,
                  outcome: audioToSave
                    ? `Attended at Kasakula RHC — CHW follow-up ordered (${audioToSave.languageLabel} voice note)`
                    : 'Attended at Kasakula RHC — CHW follow-up ordered',
                  ...delayPatch,
                }
              : v
          ),
        }
      : null;

    setPatientRecords((prev) =>
      updatedPatient
        ? prev.map((p) => (p.patientId === updatedPatient.patientId ? updatedPatient : p))
        : prev
    );

    if (cloudUser && cloudWorkspaceState?.authorized) {
      void updateCloudCaseClinical(cloudWorkspaceState.workspaceId, attendingCase.id, {
        status: 'Attended - Follow-up Needed',
        facilityNotes: finalTreatment,
        followUpInstructions: finalOrders,
        followUpValidation: validationMeta,
        followUpAudioOrder: audioToSave,
        ...delayPatch,
      }).catch((e) => setCloudSyncError(String(e)));

      if (updatedPatient) {
        void upsertCloudPatient(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          updatedPatient
        ).catch((e) => setCloudSyncError(String(e)));
      }
    }

    setAttendingCase(null);
    setFacilityTreatmentInput('');
    setFacilityFollowUpInput('');
    setFacilityFollowUpAudio(null);
    setFollowUpValidationWarning(null);
    setDelayedArrivalReason('');
    setDelayedArrivalOtherNote('');
    setDelayedArrivalError('');
  };

  const handleFacilitySubmitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attendingCase) return;

    const daysElapsed = getDaysElapsedSinceIsoDate(attendingCase.date);
    const requiresDelayReason =
      attendingCase.isUrgentReferral &&
      ((attendingCase.status === 'Pending Facility Arrival' && daysElapsed >= 2) ||
        Boolean(attendingCase.delayedArrivalReason));
    if (requiresDelayReason) {
      if (!delayedArrivalReason.trim()) {
        setDelayedArrivalError(
          'Please select why this overdue patient took long to reach the facility.'
        );
        return;
      }
      if (delayedArrivalReason === 'Other (specify)' && !delayedArrivalOtherNote.trim()) {
        setDelayedArrivalError('Please enter the specific reason for the delayed arrival.');
        return;
      }
    }
    setDelayedArrivalError('');

    const trimmedFollowUp = facilityFollowUpInput.trim();
    if (!trimmedFollowUp) {
      commitFacilityUpdate(
        facilityFollowUpAudio
          ? {
              isAppropriate: true,
              isClearForChw: true,
              severity: 'ok',
              flagReason: 'Vernacular audio order attached directly for CHW listening.',
              checkedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
            }
          : undefined
      );
      return;
    }

    // Immediate deterministic clinical appropriateness + clarity check
    const localResult = validateFollowUpOrderLocally({
      followUpText: trimmedFollowUp,
      treatmentText: facilityTreatmentInput.trim(),
      classification: attendingCase.classification,
      conditions: attendingCase.conditions,
      dangerSigns: attendingCase.dangerSigns,
    });

    if (localResult.severity === 'warning') {
      setFollowUpValidationWarning({
        ...localResult,
        checkedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
      });
      return;
    }

    // Secondary semantic check for nuanced clinical alignment & CHW comprehension (skipped in Edge-Only DPA Mode)
    if (zambiaDpaEdgeMode) {
      commitFacilityUpdate({
        ...localResult,
        checkedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
      });
      return;
    }
    setIsValidatingFollowUp(true);
    try {
      const resp = await fetch('/api/aura/validate-followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          followUpText: trimmedFollowUp,
          treatmentText: facilityTreatmentInput.trim(),
          classification: attendingCase.classification,
          conditions: attendingCase.conditions,
          dangerSigns: attendingCase.dangerSigns,
          childAge: attendingCase.age,
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { data?: FollowUpValidationFlag };
        if (json.data && json.data.severity === 'warning') {
          setFollowUpValidationWarning({
            ...json.data,
            checkedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
          });
          return;
        }
        if (json.data) {
          commitFacilityUpdate({
            ...json.data,
            checkedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
          });
          return;
        }
      }
    } catch {
      // Offline or transient API issue — fallback cleanly to deterministic local clinical check
    } finally {
      setIsValidatingFollowUp(false);
    }

    commitFacilityUpdate({
      ...localResult,
      checkedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
    });
  };

  const handleMarkFollowUpDone = (caseId: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, status: 'Follow-up Completed' } : c))
    );
    if (cloudUser && cloudWorkspaceState?.authorized && targetCase) {
      void updateCloudCaseClinical(cloudWorkspaceState.workspaceId, caseId, {
        status: 'Follow-up Completed',
        facilityNotes: targetCase.facilityNotes,
        followUpInstructions: targetCase.followUpInstructions,
        followUpValidation: targetCase.followUpValidation,
        followUpAudioOrder: targetCase.followUpAudioOrder,
        classification: targetCase.classification,
        isUrgentReferral: targetCase.isUrgentReferral,
        teleConsult: targetCase.teleConsult,
      }).catch((e) => setCloudSyncError(String(e)));
    }
  };

  const handleAcknowledgeTeleConsult = (caseId: string) => {
    const targetCase = cases.find((c) => c.id === caseId);
    if (!targetCase?.teleConsult) return;
    const updatedTc: TeleConsultRequest = {
      ...targetCase.teleConsult,
      status: 'Acknowledged by CHW',
    };
    const nextStatus =
      targetCase.teleConsult.clinicianDecision === 'Override / Downgrade'
        ? 'Follow-up Completed'
        : targetCase.status;
    setCases((prev) =>
      prev.map((c) =>
        c.id === caseId ? { ...c, status: nextStatus, teleConsult: updatedTc } : c
      )
    );
    if (cloudUser && cloudWorkspaceState?.authorized) {
      void updateCloudCaseClinical(cloudWorkspaceState.workspaceId, caseId, {
        status: nextStatus,
        facilityNotes: targetCase.facilityNotes,
        followUpInstructions: targetCase.followUpInstructions,
        followUpValidation: targetCase.followUpValidation,
        followUpAudioOrder: targetCase.followUpAudioOrder,
        classification: targetCase.classification,
        isUrgentReferral: targetCase.isUrgentReferral,
        teleConsult: updatedTc,
      }).catch((e) => setCloudSyncError(String(e)));
    }
  };

  const handleSubmitTeleConsultReview = (payload: {
    caseId: string;
    decision: TeleConsultDecision;
    revisedClassification: string;
    clinicianReply: string;
    audioOrder: FollowUpAudioOrder | null;
  }) => {
    const targetCase = cases.find((c) => c.id === payload.caseId);
    if (!targetCase?.teleConsult) return;

    const updatedTc: TeleConsultRequest = {
      ...targetCase.teleConsult,
      status: 'Clinician Replied',
      clinicianDecision: payload.decision,
      revisedClassification: payload.revisedClassification,
      clinicianReply: payload.clinicianReply,
      reviewedBy: 'Kasakula RHC Clinician',
      reviewedAt: `${new Date().toISOString().slice(0, 10)} ${catTime}`,
    };

    const nextUrgent =
      payload.decision === 'Escalate to Urgent Referral'
        ? true
        : payload.decision === 'Override / Downgrade'
          ? false
          : targetCase.isUrgentReferral;

    const nextStatus: CaseItem['status'] =
      payload.decision === 'Escalate to Urgent Referral'
        ? 'Pending Facility Arrival'
        : 'Attended - Follow-up Needed';

    const nextNotes = `Tele-Consult Sense-Check (${payload.decision}): ${payload.clinicianReply}`;
    const nextOrders = [payload.clinicianReply];
    const nextAudio = payload.audioOrder || targetCase.followUpAudioOrder;

    setCases((prev) =>
      prev.map((c) =>
        c.id === payload.caseId
          ? {
              ...c,
              classification: payload.revisedClassification,
              isUrgentReferral: nextUrgent,
              status: nextStatus,
              facilityNotes: nextNotes,
              followUpInstructions: nextOrders,
              followUpAudioOrder: nextAudio,
              teleConsult: updatedTc,
            }
          : c
      )
    );

    const targetPatient = patientRecords.find(
      (p) => p.patientId === targetCase.patientId
    );
    const updatedPatient = targetPatient
      ? {
          ...targetPatient,
          visits: targetPatient.visits.map((v) =>
            v.visitId === targetCase.id
              ? {
                  ...v,
                  classification: payload.revisedClassification,
                  treatment: `Clinician Sense-Check (${payload.decision}): ${payload.clinicianReply}`,
                  outcome:
                    payload.decision === 'Override / Downgrade'
                      ? 'Clinician overrode AURA alert — CHW advised'
                      : 'Clinician sense-check reply sent to CHW',
                }
              : v
          ),
        }
      : null;

    if (updatedPatient) {
      setPatientRecords((prev) =>
        prev.map((p) => (p.patientId === updatedPatient.patientId ? updatedPatient : p))
      );
    }

    if (cloudUser && cloudWorkspaceState?.authorized) {
      void updateCloudCaseClinical(cloudWorkspaceState.workspaceId, payload.caseId, {
        status: nextStatus,
        classification: payload.revisedClassification,
        isUrgentReferral: nextUrgent,
        facilityNotes: nextNotes,
        followUpInstructions: nextOrders,
        followUpValidation: targetCase.followUpValidation,
        followUpAudioOrder: nextAudio,
        teleConsult: updatedTc,
      }).catch((e) => setCloudSyncError(String(e)));

      if (updatedPatient) {
        void upsertCloudPatient(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          updatedPatient
        ).catch((e) => setCloudSyncError(String(e)));
      }
    }

    setConsultCaseForReview(null);
  };

  // Derived Analytics (Facility-wide vs CHW Outreach Post scoped)
  const todayIsoDate = new Date().toISOString().slice(0, 10);
  const referredCases = cases.filter((c) => c.isUrgentReferral || Boolean(c.teleConsult));
  const pendingTeleConsultCases = cases.filter(
    (c) => c.teleConsult?.status === 'Awaiting Clinician Review'
  );
  const overdueReferrals = getOverdueReferredCases(cases, todayIsoDate, 2);
  const overdueReferralIdSet = new Set(overdueReferrals.map((e) => e.caseItem.id));
  const chwCases = cases.filter(
    (c) =>
      (c.outreachPost || getOutreachPostForChw(c.chwName, c.village)) ===
      chwUser.outreachPost
  );
  const chwReferredCases = chwCases.filter((c) => c.isUrgentReferral || Boolean(c.teleConsult));
  const chwOverdueReferrals = getOverdueReferredCases(chwCases, todayIsoDate, 2);
  const weeklyReportSending = emailAlertQueue.some(
    (a) => a.alertType === 'weekly_facility_report' && a.status === 'sending'
  );
  const monthlyReportSending = emailAlertQueue.some(
    (a) => a.alertType === 'monthly_facility_report' && a.status === 'sending'
  );
  const overdueEmailSending = emailAlertQueue.some(
    (a) => a.alertType === 'overdue_referral' && a.status === 'sending'
  );
  const activeFollowUpsCount = chwReferredCases.filter(
    (c) =>
      c.status === 'Attended - Follow-up Needed' ||
      c.status === 'Pending Facility Arrival' ||
      c.teleConsult?.status === 'Awaiting Clinician Review' ||
      c.teleConsult?.status === 'Clinician Replied'
  ).length;
  const childrenAttendedCount = cases.length;
  const totalConditionsDetected = cases.reduce(
    (acc, c) => acc + (c.conditions?.length || 0),
    0
  );
  const chwChildrenAttendedCount = chwCases.length;
  const chwTotalConditionsDetected = chwCases.reduce(
    (acc, c) => acc + (c.conditions?.length || 0),
    0
  );
  const activeMaternalTasks = getActiveMaternalTasks(maternalProfiles, todayIsoDate);
  const urgentMaternalTasksCount = activeMaternalTasks.filter((t) => t.isUrgent).length;

  const handleSaveMaternalProfile = (
    profile: MaternalProfile,
    mmsBottlesDispensedNow = 0
  ) => {
    setMaternalProfiles((prev) => {
      const exists = prev.some((m) => m.id === profile.id);
      return exists ? prev.map((m) => (m.id === profile.id ? profile : m)) : [profile, ...prev];
    });

    if (mmsBottlesDispensedNow > 0) {
      const updatedStock = stock.map((item) =>
        item.sku === 'MMS_UNIMMAP'
          ? { ...item, count: Math.max(0, item.count - mmsBottlesDispensedNow) }
          : item
      );
      setStock(updatedStock);
      if (cloudUser && cloudWorkspaceState?.authorized) {
        void syncCloudStockItems(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          updatedStock
        ).catch((e) => setCloudSyncError(String(e)));
      }
    }

    if (cloudUser && cloudWorkspaceState?.authorized) {
      void upsertCloudMaternalRecord(
        cloudWorkspaceState.workspaceId,
        cloudUser.uid,
        profile
      ).catch((e) => setCloudSyncError(String(e)));
    }
  };

  const handleCreateNewbornPatients = (newborns: PatientRecord[]) => {
    if (newborns.length === 0) return;
    setPatientRecords((prev) => {
      const existingIds = new Set(prev.map((p) => p.patientId));
      const fresh = newborns.filter((n) => !existingIds.has(n.patientId));
      return [...fresh, ...prev];
    });
    if (cloudUser && cloudWorkspaceState?.authorized) {
      newborns.forEach((babyPatient) => {
        void upsertCloudPatient(
          cloudWorkspaceState.workspaceId,
          cloudUser.uid,
          babyPatient
        ).catch((e) => setCloudSyncError(String(e)));
      });
    }
  };

  const activeDangerGlow =
    chwScreen === 'assess' && assessStep === 3 && Boolean(summaryPreview?.isUrgentReferral);

  const getPatientOutreachPost = (rec: PatientRecord): string => {
    const latestVisit = rec.visits[rec.visits.length - 1];
    return (
      latestVisit?.outreachPost ||
      rec.outreachPost ||
      getOutreachPostForChw(latestVisit?.chwName, rec.village)
    );
  };

  const filterPatientDirectory = (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return patientRecords;
    return patientRecords.filter(
      (p) =>
        p.childName.toLowerCase().includes(q) ||
        p.patientId.toLowerCase().includes(q) ||
        p.village.toLowerCase().includes(q) ||
        p.guardian.toLowerCase().includes(q) ||
        getPatientOutreachPost(p).toLowerCase().includes(q)
    );
  };

  const handleRecordStockReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Math.floor(Number(receiptQty) || 0));
    const targetItem = stock.find((s) => s.sku === receiptSku);
    if (!targetItem || qty <= 0) return;
    const cleanDate = receiptDate || new Date().toISOString().slice(0, 10);
    const monthKey = cleanDate.slice(0, 7);

    const newReceipt: StockReceipt = {
      id: `REC-${Math.floor(200 + Math.random() * 800)}`,
      date: cleanDate,
      monthKey,
      sku: targetItem.sku,
      itemName: targetItem.name,
      qty,
      source: receiptSource.trim() || 'Kasakula RHC Resupply',
      receivedByChw: chwUser.fullName,
      outreachPost: chwUser.outreachPost,
      note: receiptNote.trim() || undefined,
    };

    const nextStock = stock.map((item) =>
      item.sku === targetItem.sku
        ? {
            ...item,
            count: item.count + qty,
            max: Math.max(item.max, item.count + qty),
          }
        : item
    );

    setStockReceipts((prev) => [newReceipt, ...prev]);
    setStock(nextStock);
    if (cloudUser && cloudWorkspaceState?.authorized) {
      void createCloudStockReceipt(
        cloudWorkspaceState.workspaceId,
        cloudUser.uid,
        newReceipt
      ).catch((e) => setCloudSyncError(String(e)));
      void syncCloudStockItems(
        cloudWorkspaceState.workspaceId,
        cloudUser.uid,
        nextStock
      ).catch((e) => setCloudSyncError(String(e)));
    }
    setReceiptNote('');
    setShowReceiptForm(false);
  };

  return (
    <div
      className={`min-h-dvh text-slate-900 flex flex-col ${
        lockedView === 'mobile' ? 'bg-white sm:bg-slate-100' : 'bg-slate-100'
      }`}
    >
      {/* GOOGLE MAPS DEMO QUOTA BANNER */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm print:hidden">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* CLEAN 3-ZONE TOP BAR (hidden in standalone /chw mobile app so it runs full-screen like a native app) */}
      {lockedView !== 'mobile' && (
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
        <AuraLogo size="sm" />

        {lockedView ? (
          <div className="hidden sm:flex items-center px-3 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap">
            Kasakula RHC Dashboard
          </div>
        ) : (
          <nav className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto">
            {(
              [
                { id: 'split', label: 'Live Loop' },
                { id: 'mobile', label: 'CHW App' },
                { id: 'facility', label: 'Kasakula RHC' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <span className="h-4 w-px bg-slate-300 mx-1 hidden md:inline-block shrink-0" />
            <a
              href="/chw"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-[#0F4C5C] hover:bg-white transition-colors whitespace-nowrap shrink-0"
              title="Open CHW Mobile App in its own window"
            >
              CHW ↗
            </a>
            <a
              href="/facility"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold text-indigo-700 hover:bg-white transition-colors whitespace-nowrap shrink-0"
              title="Open Kasakula RHC Dashboard in its own window"
            >
              RHC ↗
            </a>
          </nav>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          {cloudUser && cloudWorkspaceState?.authorized ? (
            <button
              type="button"
              onClick={() => setShowCloudModal(true)}
              className="px-2.5 py-1.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold hover:bg-teal-100 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title={`Cloud DB synced to ${cloudWorkspaceState.workspaceId} as ${cloudUser.email} (Click to manage)`}
            >
              <Cloud className="w-3.5 h-3.5 text-teal-700" />
              <span className="hidden md:inline">Cloud DB Live</span>
            </button>
          ) : cloudUser && cloudWorkspaceState && !cloudWorkspaceState.authorized ? (
            <button
              type="button"
              onClick={() => setShowCloudModal(true)}
              className="px-2.5 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title="Staff authorisation needed for Kasakula RHC Cloud DB"
            >
              <CloudOff className="w-3.5 h-3.5 text-amber-700" />
              <span className="hidden md:inline">Cloud Access Pending</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectCloudSync}
              disabled={isConnectingCloud}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              title="Sign in with Google to enable live multi-device Firestore cloud sync"
            >
              {isConnectingCloud ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F4C5C]" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-[#0F4C5C]" />
              )}
              <span className="hidden md:inline">Connect Cloud DB</span>
            </button>
          )}

          {isGmailConnected ? (
            <button
              type="button"
              onClick={handleDisconnectGmail}
              className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              title={`Gmail alert sender connected: ${gmailUserEmail || 'Google Account'} (Click to sign out)`}
            >
              <Mail className="w-3.5 h-3.5 text-emerald-700" />
              <span className="hidden md:inline">Gmail Alerts Ready</span>
            </button>
          ) : (
            <GoogleSignInButton
              compact
              onClick={handleConnectGmail}
              loading={isConnectingGmail}
            />
          )}

          <button
            type="button"
            onClick={handleResetDemoData}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            title="Reset local view to initial Kasakula RHC baseline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset Data</span>
          </button>
        </div>
      </header>
      )}

      {(cloudSyncError || (cloudWorkspaceState && !cloudWorkspaceState.authorized)) && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 print:hidden">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <div className="flex items-center gap-2 font-medium">
              <CloudOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                {cloudSyncError ||
                  cloudWorkspaceState?.message ||
                  'Cloud database access pending staff enrolment.'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {cloudUser && cloudSyncError && (
                <button
                  type="button"
                  onClick={() => void bootstrapCloudWorkspace(cloudUser)}
                  disabled={isConnectingCloud}
                  className="text-[11px] font-bold text-teal-900 underline disabled:opacity-50"
                >
                  {isConnectingCloud ? 'Retrying...' : 'Retry Sync'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCloudSyncError('');
                  if (cloudWorkspaceState && !cloudWorkspaceState.authorized) {
                    setShowCloudModal(true);
                  }
                }}
                className="text-[11px] font-bold text-amber-900 underline"
              >
                {cloudWorkspaceState && !cloudWorkspaceState.authorized ? 'View UID' : 'Dismiss'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SILENT QUEUE NOTICE (Only visible if Gmail isn't signed in yet or a background send fails — never displays email content) */}
      {(() => {
        const unsentAlerts = emailAlertQueue.filter((item) => item.status !== 'sent');
        const failedAlert = unsentAlerts.find((item) => item.status === 'error');
        const showNeedsAuth = !isGmailConnected && unsentAlerts.length > 0;
        const showBanner = showNeedsAuth || Boolean(failedAlert) || Boolean(gmailBannerError);
        if (!showBanner) return null;

        return (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 print:hidden">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
              <div className="flex items-center gap-2 font-medium">
                <Mail className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                {showNeedsAuth ? (
                  <span>
                    {unsentAlerts.length === 1
                      ? '1 critical alert queued for silent dispatch — sign in with Google once to send automatically.'
                      : `${unsentAlerts.length} critical alerts queued for silent dispatch — sign in with Google once to send automatically.`}
                    {gmailBannerError ? ` (${gmailBannerError})` : ''}
                  </span>
                ) : failedAlert ? (
                  <span>
                    Background Gmail alert could not be sent automatically:{' '}
                    {failedAlert.errorMessage || 'Check connection and retry.'}
                  </span>
                ) : (
                  <span>{gmailBannerError}</span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isGmailConnected ? (
                  <GoogleSignInButton
                    compact
                    onClick={handleConnectGmail}
                    loading={isConnectingGmail}
                  />
                ) : failedAlert ? (
                  <button
                    type="button"
                    onClick={() =>
                      setEmailAlertQueue((prev) =>
                        prev.map((item) =>
                          item.status === 'error'
                            ? { ...item, status: 'pending_confirmation', errorMessage: undefined }
                            : item
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-amber-700 text-white text-[11px] font-bold hover:bg-amber-800 transition-colors"
                  >
                    Retry Auto-Send
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setGmailBannerError('');
                    if (failedAlert && isGmailConnected) {
                      setEmailAlertQueue((prev) => prev.filter((i) => i.status !== 'error'));
                    }
                  }}
                  className="p-1 rounded-lg text-amber-700 hover:bg-amber-100"
                  aria-label="Dismiss alert status"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MAIN WORKSPACE */}
      <main
        className={`flex-1 w-full mx-auto ${
          lockedView === 'mobile'
            ? 'max-w-[460px] p-0 sm:px-6 sm:py-8 flex flex-col justify-center'
            : lockedView === 'facility'
              ? 'max-w-7xl p-3 sm:p-6'
              : 'max-w-7xl p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
        } print:block print:p-0 print:max-w-none`}
      >
        {/* LEFT PANE: CHW MOBILE APP */}
        {(viewMode === 'split' || viewMode === 'mobile') && (
          <section
            className={`${
              lockedView === 'mobile'
                ? 'w-full flex justify-center flex-1 sm:flex-initial'
                : viewMode === 'split'
                  ? 'lg:col-span-5 flex justify-center'
                  : 'lg:col-span-6 lg:col-start-4 flex justify-center'
            } print:hidden`}
          >
            <div
              className={`w-full ${
                lockedView === 'mobile'
                  ? 'sm:max-w-[420px] min-h-dvh sm:min-h-[730px] bg-white sm:rounded-3xl sm:border transition-all duration-300'
                  : 'max-w-[400px] min-h-[730px] bg-white rounded-[2.6rem] border-[7px] transition-all duration-300'
              } flex flex-col justify-between overflow-hidden relative ${
                activeDangerGlow
                  ? 'border-rose-600 shadow-[0_0_40px_rgba(225,29,72,0.45)]'
                  : lockedView === 'mobile'
                    ? 'sm:border-slate-200 sm:shadow-lg'
                    : 'border-slate-900 shadow-xl'
              }`}
            >
              {/* Phone Status Notch Bar (shown in simulator/desktop frame only) */}
              {lockedView !== 'mobile' && (
                <div className="bg-slate-900 text-white px-5 py-2 flex items-center justify-between text-[11px] font-medium">
                  <span className="flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-teal-400" />
                    {catTime}
                  </span>
                  <div className="w-20 h-4 bg-black rounded-full" />
                  <span className="text-emerald-400 font-semibold">3G Sync</span>
                </div>
              )}

              {/* AUTHENTICATION GATE */}
              {!isAuthenticated ? (
                <div className="flex-1 flex flex-col justify-between px-6 py-8 bg-white">
                  <div className="pt-4 flex flex-col items-center">
                    <AuraLogo size="lg" />
                  </div>

                  <form onSubmit={handleLoginSubmit} className="space-y-3.5 my-auto">
                    <div>
                      <label
                        htmlFor="chw-username-select"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        CHW Username
                      </label>
                      <select
                        id="chw-username-select"
                        value={loginUsername}
                        onChange={(e) => {
                          setLoginUsername(e.target.value);
                          setLoginError('');
                        }}
                        className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C] bg-slate-50"
                      >
                        {CHW_ACCOUNTS.map((acc) => (
                          <option key={acc.username} value={acc.username}>
                            {acc.fullName} ({acc.outreachPost})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="chw-password-input"
                        className="block text-xs font-semibold text-slate-600 mb-1"
                      >
                        Password
                      </label>
                      <input
                        id="chw-password-input"
                        type="password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-4 py-2.5 rounded-2xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C] bg-slate-50"
                      />
                    </div>

                    {loginError && (
                      <p className="text-xs font-bold text-rose-600 text-center">{loginError}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full min-h-[44px] py-3 rounded-2xl bg-[#0F4C5C] text-white font-bold text-sm hover:bg-[#0B3945] transition-colors"
                    >
                      Sign In
                    </button>

                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setResetSent(false);
                          setShowForgotModal(true);
                        }}
                        className="text-xs font-semibold text-[#F25C19] hover:underline py-1 px-3"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2.5 text-center">
                    {lockedView === 'mobile' && (
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <PWAInstallButton showLabel />
                        <button
                          type="button"
                          onClick={() => setShowChwSyncModal(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                        >
                          {cloudUser && cloudWorkspaceState?.authorized ? (
                            <Cloud className="w-3.5 h-3.5 text-teal-700" />
                          ) : (
                            <Cloud className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>
                            {cloudUser && cloudWorkspaceState?.authorized
                              ? 'Cloud DB Live · Account'
                              : 'Sync & Account'}
                          </span>
                        </button>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500 text-center">
                      Kasama DHO · Kasakula RHC · Level 5 Outreach Posts
                    </p>
                  </div>

                  {showForgotModal && (
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-5 z-40">
                      <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl space-y-3 border border-slate-200">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-slate-900">Reset Password</h3>
                          <button
                            type="button"
                            onClick={() => setShowForgotModal(false)}
                            className="p-1.5 text-slate-400 hover:text-slate-700"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {!resetSent ? (
                          <>
                            <p className="text-xs text-slate-600">
                              Send a PIN reset SMS to your Kasakula RHC supervisor line for{' '}
                              <span className="font-bold text-slate-900">
                                {CHW_ACCOUNTS.find((a) => a.username === loginUsername)
                                  ?.fullName ||
                                  loginUsername ||
                                  'Mutale Mwansa'}
                              </span>
                              ?
                            </p>
                            <button
                              type="button"
                              onClick={() => setResetSent(true)}
                              className="w-full py-2.5 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold"
                            >
                              Send Reset SMS
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
                              Temporary PIN sent to Kasama DHO registered phone.
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowForgotModal(false)}
                              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
                            >
                              Back to Login
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* CHW App Top Bar */}
                  <div
                    className={`px-4 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between gap-2 ${
                      lockedView === 'mobile' ? 'sticky top-0 z-30' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {chwScreen !== 'home' ? (
                        <button
                          type="button"
                          onClick={() => requestChwNavigate('home')}
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors flex items-center justify-center"
                          aria-label="Back to Home"
                        >
                          <Home className="w-4 h-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#F25C19] shrink-0" />
                          <span className="truncate">
                            {chwUser.fullName} · {chwUser.outreachPost}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleLanguageSwitch(
                            language === 'en'
                              ? 'bemba'
                              : language === 'bemba'
                                ? 'nyanja'
                                : 'en'
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200 transition-colors"
                        title="Switch language: English / Icibemba / Cinyanja"
                      >
                        {language === 'en' ? 'EN' : language === 'bemba' ? 'BEM' : 'NYA'}
                      </button>

                      <div ref={chwModulesMenuRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setShowChwModulesMenu((prev) => !prev)}
                          aria-expanded={showChwModulesMenu}
                          aria-haspopup="menu"
                          className={`relative px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors ${
                            chwScreen === 'register_scan' ||
                            chwScreen === 'maternal' ||
                            chwScreen === 'stock' ||
                            chwScreen === 'training' ||
                            chwScreen === 'help'
                              ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                              : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                          }`}
                          title="Open CHW Modules (Register Scanner, Maternal ANC, Stock, Refresher, Help)"
                        >
                          <span>
                            {chwScreen === 'register_scan'
                              ? 'Registers'
                              : chwScreen === 'maternal'
                                ? 'ANC'
                                : chwScreen === 'stock'
                                  ? 'Stock'
                                  : chwScreen === 'training'
                                    ? 'Guide'
                                    : chwScreen === 'help'
                                      ? 'Help'
                                      : 'Modules'}
                          </span>
                          {(urgentMaternalTasksCount > 0 || activeMaternalTasks.length > 0) && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none tabular-nums ${
                                urgentMaternalTasksCount > 0
                                  ? 'bg-rose-600 text-white'
                                  : chwScreen === 'register_scan' ||
                                      chwScreen === 'maternal' ||
                                      chwScreen === 'stock' ||
                                      chwScreen === 'training' ||
                                      chwScreen === 'help'
                                    ? 'bg-white text-[#0F4C5C]'
                                    : 'bg-[#0F4C5C] text-white'
                              }`}
                            >
                              {urgentMaternalTasksCount > 0
                                ? urgentMaternalTasksCount
                                : activeMaternalTasks.length}
                            </span>
                          )}
                          <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                        </button>

                        {showChwModulesMenu && (
                          <div
                            role="menu"
                            className="absolute right-0 mt-1.5 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-40"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => requestChwNavigate('register_scan')}
                              className={`w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-slate-50 transition-colors ${
                                chwScreen === 'register_scan' ? 'bg-teal-50/70' : ''
                              }`}
                            >
                              <ScanLine className="w-4 h-4 text-[#0F4C5C] shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-extrabold text-slate-900">
                                  Scan Paper Register
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  Passive &amp; Active books · DHIS2 tally
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => requestChwNavigate('maternal')}
                              className={`w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-slate-50 transition-colors border-t border-slate-100 ${
                                chwScreen === 'maternal' ? 'bg-teal-50/70' : ''
                              }`}
                            >
                              <Baby className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-extrabold text-slate-900">
                                    Maternal Health &amp; ANC
                                  </p>
                                  {(urgentMaternalTasksCount > 0 || activeMaternalTasks.length > 0) && (
                                    <span
                                      className={`text-[10px] font-extrabold tabular-nums ${
                                        urgentMaternalTasksCount > 0
                                          ? 'text-rose-700'
                                          : 'text-teal-800'
                                      }`}
                                    >
                                      {urgentMaternalTasksCount > 0
                                        ? `${urgentMaternalTasksCount} urgent`
                                        : `${activeMaternalTasks.length} due`}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-slate-500">
                                  Pregnancies, MMS &amp; home visits
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => requestChwNavigate('stock')}
                              className={`w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-slate-50 transition-colors border-t border-slate-100 ${
                                chwScreen === 'stock' ? 'bg-teal-50/70' : ''
                              }`}
                            >
                              <Package className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-extrabold text-slate-900">
                                  Commodity Stock
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  Balances &amp; monthly receipts
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => requestChwNavigate('training')}
                              className={`w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-slate-50 transition-colors border-t border-slate-100 ${
                                chwScreen === 'training' ? 'bg-teal-50/70' : ''
                              }`}
                            >
                              <BookOpen className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-extrabold text-slate-900">
                                  iCCM Refresher Guide
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  {completedTrainingChapters.length}/{ICCM_TRAINING_CHAPTERS.length} chapters · EN · BEM · NYA
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => requestChwNavigate('help')}
                              className={`w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-slate-50 transition-colors border-t border-slate-100 ${
                                chwScreen === 'help' ? 'bg-teal-50/70' : ''
                              }`}
                            >
                              <LifeBuoy className="w-4 h-4 text-[#0F4C5C] shrink-0 mt-0.5" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-extrabold text-slate-900">
                                  AURA Field Help
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  How to use AURA · EN · BEM · NYA
                                </p>
                              </div>
                            </button>

                            {lockedView === 'mobile' && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setShowChwModulesMenu(false);
                                  setShowChwSyncModal(true);
                                }}
                                className="w-full px-3 py-2.5 text-left flex items-start gap-2.5 hover:bg-slate-50 transition-colors border-t border-slate-100"
                              >
                                {cloudUser && cloudWorkspaceState?.authorized ? (
                                  <Cloud className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                                ) : (
                                  <Cloud className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-extrabold text-slate-900">
                                    Sync &amp; Account
                                  </p>
                                  <p className="text-[10px] text-slate-500">
                                    {cloudUser && cloudWorkspaceState?.authorized
                                      ? 'Cloud DB Live'
                                      : 'Connect Cloud DB'}
                                    {' · '}
                                    {isGmailConnected ? 'Gmail ready' : 'Gmail alerts'}
                                  </p>
                                </div>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="px-2 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold flex items-center gap-1 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0"
                        title="Logout and return to CHW Sign In"
                        aria-label="Logout"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Logout
                      </button>
                    </div>
                  </div>

                  {/* Safeguarding Zero-Trace Banner */}
                  {safeguardingToast && (
                    <div className="mx-3 mt-2.5 p-3 rounded-2xl bg-purple-950 text-white text-xs border border-purple-700 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="font-bold text-purple-200 text-[11px]">
                          MCDSS Alert #{safeguardingToast.alertId}{' '}
                          {safeguardingToast.status === 'sent'
                            ? 'Sent Silently'
                            : safeguardingToast.status === 'sending'
                              ? 'Dispatching Silently...'
                              : safeguardingToast.status === 'error'
                                ? 'Email Error'
                                : 'Queued (Device Wiped)'}
                        </p>
                        <p className="text-[11px] text-purple-100 mt-0.5 leading-snug">
                          {safeguardingToast.message}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSafeguardingToast(null)}
                        className="text-purple-300 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* SCREEN 1: 3-BUTTON CHW HOMESCREEN */}
                  {chwScreen === 'home' && (
                    <div className="flex-1 flex flex-col justify-between px-5 pt-4 pb-6 bg-gradient-to-b from-white via-slate-50/40 to-slate-100/70">
                      <div className="flex-1 flex flex-col items-center justify-center space-y-3">
                        <AuraLogo size="xl" />
                        <div className="w-full max-w-[300px] rounded-2xl bg-white border border-slate-200 p-3 text-center space-y-1">
                          <p className="text-[11px] font-bold text-[#0F4C5C]">
                            {chwUser.outreachPost}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            Est. {chwUser.catchmentPop} pop. · DHIS2 GPS {chwUser.latLong}
                          </p>
                        </div>

                        {chwOverdueReferrals.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setChwScreen('referrals')}
                            className="w-full max-w-[300px] text-left rounded-2xl bg-rose-50 border border-rose-300 p-3 space-y-1 hover:bg-rose-100/80 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-extrabold text-rose-800 flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                {chwOverdueReferrals.length}{' '}
                                {chwOverdueReferrals.length === 1
                                  ? 'Referral Overdue (>=2 Days)'
                                  : 'Referrals Overdue (>=2 Days)'}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-rose-700 shrink-0" />
                            </div>
                            <p className="text-[10px] text-rose-900 leading-snug">
                              {chwOverdueReferrals[0].caseItem.childName} (
                              {chwOverdueReferrals[0].daysElapsed}d ago) has not reached Kasakula RHC. Tap to trace household &amp; escort.
                            </p>
                          </button>
                        )}
                      </div>

                      <div className="pt-2">
                        <div className="grid grid-cols-3 gap-3 items-center">
                          <button
                            type="button"
                            onClick={() => setChwScreen('referrals')}
                            className="relative flex flex-col items-center justify-center py-5 px-2 rounded-3xl bg-amber-600 text-white shadow-md hover:bg-amber-700 active:scale-95 transition-all"
                          >
                            {activeFollowUpsCount > 0 && (
                              <span className="absolute -top-2 -right-1.5 w-6 h-6 rounded-full bg-rose-600 border-2 border-white text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                                {activeFollowUpsCount}
                              </span>
                            )}
                            <ClipboardList className="w-7 h-7 mb-1.5" />
                            <span className="text-xs font-bold">Referrals</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setAssessStep(1);
                              setAssessSearchQuery('');
                              setAssessSearchMicNote('');
                              setLinkedReturningPatient(null);
                              setPendingIdentityMatch(null);
                              setCaregiverConsentGiven(false);
                              setConsentTimestamp('');
                              setCaregiverConsentError(false);
                              setNarrativeText('');
                              setAiErrorBanner('');
                              setMicStatusNote('');
                              setParsedProfile(null);
                              setChwScreen('assess');
                            }}
                            className="flex flex-col items-center justify-center py-6 px-2 rounded-[2rem] bg-[#0F4C5C] text-white shadow-lg ring-4 ring-teal-100 hover:bg-[#0B3945] active:scale-95 transition-all"
                          >
                            <Mic className="w-8 h-8 mb-1.5" />
                            <span className="text-xs font-extrabold">Assess</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setChwScreen('dashboard')}
                            className="flex flex-col items-center justify-center py-5 px-2 rounded-3xl bg-indigo-600 text-white shadow-md hover:bg-indigo-700 active:scale-95 transition-all"
                          >
                            <BarChart3 className="w-7 h-7 mb-1.5" />
                            <span className="text-xs font-bold">Cases</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SCREEN 2: GUIDED SPEECH & MULTIMODAL ASSESSMENT */}
                  {chwScreen === 'assess' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 bg-slate-50">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span className={assessStep >= 1 ? 'text-[#0F4C5C] font-bold' : ''}>
                          1. Speak
                        </span>
                        <span aria-hidden="true">→</span>
                        <span className={assessStep >= 2 ? 'text-[#0F4C5C] font-bold' : ''}>
                          2. Scan
                        </span>
                        <span aria-hidden="true">→</span>
                        <span className={assessStep >= 3 ? 'text-[#0F4C5C] font-bold' : ''}>
                          3. Action
                        </span>
                      </div>

                      {/* STEP 1: RETURNING PATIENT SEARCH + VOICE NARRATION */}
                      {assessStep === 1 && (
                        <div className="space-y-3 pt-1">
                          {/* Returning Patient Search Box (Text & Audio) */}
                          <div className="bg-white rounded-2xl p-3 border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                                <Search className="w-3.5 h-3.5 text-[#0F4C5C]" />
                                Returning Patient Search (Name or ID)
                              </span>
                              <span className="text-[10px] font-semibold text-slate-500">
                                Text or Audio
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={triggerAssessVoiceSearch}
                                className={`p-2 rounded-xl text-white shrink-0 transition-colors ${
                                  assessVoiceSearching
                                    ? 'bg-rose-600 animate-pulse'
                                    : 'bg-[#0F4C5C] hover:bg-[#0B3945]'
                                }`}
                                title="Speak patient name or Patient ID"
                                aria-label="Voice search patient on assess screen"
                              >
                                <Mic className="w-4 h-4" />
                              </button>
                              <div className="relative flex-1">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                                <input
                                  type="text"
                                  value={assessSearchQuery}
                                  onChange={(e) => setAssessSearchQuery(e.target.value)}
                                  placeholder={
                                    assessVoiceSearching
                                      ? 'Listening for name or ID...'
                                      : 'Type or speak child name / AURA-2026-...'
                                  }
                                  aria-label="Search returning patient by name or ID"
                                  className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                                />
                                {assessSearchQuery && (
                                  <button
                                    type="button"
                                    onClick={() => setAssessSearchQuery('')}
                                    aria-label="Clear patient search"
                                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {assessSearchMicNote && (
                              <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
                                {assessSearchMicNote}
                              </p>
                            )}

                            {assessSearchQuery.trim() !== '' && (
                              <div className="space-y-1.5 pt-1 border-t border-slate-100 max-h-48 overflow-y-auto">
                                {filterPatientDirectory(assessSearchQuery).length === 0 ? (
                                  <p className="text-[11px] text-slate-500 px-1">
                                    No existing patient matches &ldquo;{assessSearchQuery}&rdquo;. Continue below to register as a new child.
                                  </p>
                                ) : (
                                  filterPatientDirectory(assessSearchQuery).map((rec) => {
                                    const isLinked = linkedReturningPatient?.patientId === rec.patientId;
                                    return (
                                      <div
                                        key={rec.patientId}
                                        className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                                          isLinked
                                            ? 'bg-teal-50 border-teal-400'
                                            : 'bg-slate-50 border-slate-200 hover:border-teal-300'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLinkedReturningPatient(rec);
                                            setAssessSearchQuery('');
                                            setPendingIdentityMatch(null);
                                          }}
                                          className="flex-1 text-left min-w-0"
                                        >
                                          <p className="text-xs font-bold text-slate-900 truncate">
                                            {rec.childName}{' '}
                                            <span className="font-normal text-slate-600">
                                              · {rec.gender} · {rec.age}
                                            </span>
                                          </p>
                                          <p className="text-[10px] font-mono text-teal-800 truncate">
                                            {rec.patientId}
                                          </p>
                                          <p className="text-[10px] text-slate-500 truncate">
                                            {rec.village} · {rec.visits.length}{' '}
                                            {rec.visits.length === 1 ? 'visit' : 'visits'}
                                          </p>
                                        </button>
                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => setSelectedPatientHistory(rec)}
                                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                                            title="View patient visit history"
                                          >
                                            <History className="w-3 h-3" />
                                            History
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setLinkedReturningPatient(rec);
                                              setAssessSearchQuery('');
                                              setPendingIdentityMatch(null);
                                            }}
                                            className="px-2.5 py-1 rounded-lg bg-[#0F4C5C] text-white text-[10px] font-bold hover:bg-[#0B3945]"
                                          >
                                            {isLinked ? 'Linked' : 'Select'}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}

                            {linkedReturningPatient && (
                              <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-300 space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[10px] font-bold uppercase tracking-wide text-teal-800">
                                      Linked Returning Patient
                                    </p>
                                    <p className="text-xs font-bold text-slate-900 truncate">
                                      {linkedReturningPatient.childName} ·{' '}
                                      {linkedReturningPatient.gender} · {linkedReturningPatient.age}
                                    </p>
                                    <p className="text-[10px] font-mono text-teal-900">
                                      {linkedReturningPatient.patientId} · {linkedReturningPatient.village}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedPatientHistory(linkedReturningPatient)}
                                      className="px-2 py-1 rounded-lg bg-white border border-teal-200 text-[10px] font-bold text-teal-900 hover:bg-teal-100"
                                    >
                                      History ({linkedReturningPatient.visits.length})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setLinkedReturningPatient(null)}
                                      aria-label="Unlink returning patient"
                                      className="p-1 rounded-lg bg-white border border-teal-200 text-slate-600 hover:text-rose-600"
                                      title="Unlink and assess a different/new child"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="bg-white rounded-3xl p-4 border border-slate-200 text-center space-y-3">
                            <button
                              type="button"
                              onClick={toggleNarrationRecording}
                              className={`mx-auto w-20 h-20 rounded-full flex items-center justify-center text-white shadow-md transition-transform ${
                                isRecording
                                  ? 'bg-rose-600 animate-pulse ring-8 ring-rose-100'
                                  : 'bg-[#0F4C5C] hover:scale-105'
                              }`}
                              aria-label={isRecording ? 'Stop recording' : 'Start voice narration'}
                            >
                              {isRecording ? (
                                <MicOff className="w-8 h-8" />
                              ) : (
                                <Mic className="w-8 h-8" />
                              )}
                            </button>

                            <div>
                              <h3 className="text-sm font-bold text-slate-900 leading-snug px-1">
                                {isRecording
                                  ? `Listening (${
                                      language === 'bemba'
                                        ? 'Icibemba'
                                        : language === 'nyanja'
                                          ? 'Cinyanja'
                                          : 'English'
                                    })...`
                                  : 'Give details of the child and signs or symptoms'}
                              </h3>
                              {micStatusNote && (
                                <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">
                                  {micStatusNote}
                                </p>
                              )}
                            </div>

                            <textarea
                              rows={4}
                              value={narrativeText}
                              onChange={(e) => setNarrativeText(e.target.value)}
                              className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-2xl p-3 focus:outline-none focus:ring-2 focus:ring-teal-600"
                              placeholder="Speak or type child name, age, village, and symptoms..."
                            />
                          </div>

                          {/* Caregiver Digital & AI Triage Consent Card */}
                          {(() => {
                            const facilityName = chwUser.facility || 'Kasakula RHC';
                            const consentCopy =
                              language === 'bemba'
                                ? {
                                    title: 'Ukuzumila kwa Mulondolozi (Digital & AI Triage)',
                                    body: `Shinikizheni ukuti umulondolozi azumila ukulonganika ifishibilo fya bulwele, ifikope/vidio, no kwafwilisha kwa AURA (AI) pa kubombela pamo ne cipatala ca ${facilityName}.`,
                                    confirmBtn: 'Tap to Confirm · Tinikeni pa Kusuminisha',
                                    confirmedBtn: '✓ Ukuzumila kwa Mulondolozi Kwasuminishiwa',
                                    requiredTag: 'Kufwaikwa',
                                    recordedTag: 'Kwalembwa',
                                  }
                                : language === 'nyanja'
                                  ? {
                                      title: 'Kuvomereza kwa Wosamalira (Digital & AI Triage)',
                                      body: `Tsimikizani kuti wosamalira mwana wavomereza kutolera zizindikiro za matenda, zithunzi/vidiyo, ndi thandizo la AURA (AI) kuti tigwirizane ndi chipatala cha ${facilityName}.`,
                                      confirmBtn: 'Tap to Confirm · Dinani Kuti Mutsimikize',
                                      confirmedBtn: '✓ Kuvomereza kwa Wosamalira Kwatsimikizidwa',
                                      requiredTag: 'Kufunika',
                                      recordedTag: 'Kwalembedwa',
                                    }
                                  : {
                                      title: 'Caregiver Digital & AI Triage Consent',
                                      body: `Confirm that the caregiver agrees to digital collection of symptoms, photos/video, and AI-assisted triage in AURA for care coordination with ${facilityName}.`,
                                      confirmBtn: 'Tap to Confirm Caregiver Consent',
                                      confirmedBtn: '✓ Caregiver Informed Consent Confirmed',
                                      requiredTag: 'Required',
                                      recordedTag: 'Recorded',
                                    };
                            return (
                              <div
                                className={`rounded-2xl p-3 border space-y-2 transition-colors ${
                                  caregiverConsentGiven
                                    ? 'bg-emerald-50 border-emerald-300'
                                    : caregiverConsentError
                                      ? 'bg-rose-50 border-rose-400'
                                      : 'bg-white border-slate-200'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                    <ShieldCheck
                                      className={`w-4 h-4 shrink-0 ${
                                        caregiverConsentGiven ? 'text-emerald-700' : 'text-[#0F4C5C]'
                                      }`}
                                    />
                                    {consentCopy.title}
                                  </div>
                                  {caregiverConsentGiven && consentTimestamp && (
                                    <span className="text-[10px] font-semibold text-emerald-800 tabular-nums">
                                      {consentTimestamp}
                                    </span>
                                  )}
                                </div>

                                <p className="text-[11px] text-slate-600 leading-snug">
                                  {consentCopy.body}
                                </p>

                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={caregiverConsentGiven}
                                  onClick={() => {
                                    const nextVal = !caregiverConsentGiven;
                                    setCaregiverConsentGiven(nextVal);
                                    setCaregiverConsentError(false);
                                    if (nextVal) {
                                      setConsentTimestamp(
                                        `${new Date().toISOString().slice(0, 10)} ${catTime}`
                                      );
                                      if (aiErrorBanner.includes('Consent')) {
                                        setAiErrorBanner('');
                                      }
                                    } else {
                                      setConsentTimestamp('');
                                    }
                                  }}
                                  className={`w-full min-h-[44px] py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                                    caregiverConsentGiven
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                                  }`}
                                >
                                  <span className="text-left">
                                    {caregiverConsentGiven
                                      ? consentCopy.confirmedBtn
                                      : consentCopy.confirmBtn}
                                  </span>
                                  <span className="text-[10px] font-semibold opacity-90 shrink-0">
                                    {caregiverConsentGiven
                                      ? consentCopy.recordedTag
                                      : consentCopy.requiredTag}
                                  </span>
                                </button>

                                <div className="pt-1 border-t border-slate-200/80 space-y-1">
                                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-600">
                                    <span>Zambia DPA AI Privacy Mode</span>
                                    <span className="text-[#0F4C5C]">
                                      {zambiaDpaEdgeMode ? 'Zero Cloud Egress' : 'PII-Stripped Cloud'}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setZambiaDpaEdgeMode(true)}
                                      className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-colors ${
                                        zambiaDpaEdgeMode
                                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      On-Device Edge AI
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setZambiaDpaEdgeMode(false)}
                                      className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-colors ${
                                        !zambiaDpaEdgeMode
                                          ? 'bg-slate-800 text-white border-slate-800'
                                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      PII-Stripped Cloud Assist
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })()}

                          {aiErrorBanner && (
                            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-2">
                              <p className="font-semibold">{aiErrorBanner}</p>
                              <button
                                type="button"
                                onClick={handleAnalyzeOfflineRules}
                                className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
                              >
                                Continue with Offline Zambia MoH Rules
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={handleAnalyzeWithGemini}
                            disabled={isAnalyzingNarrative}
                            className="w-full min-h-[48px] py-3.5 rounded-2xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                          >
                            {isAnalyzingNarrative ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin text-teal-300" />
                                Analysing Symptoms...
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-4 h-4 text-emerald-400" />
                                Analyse and Diagnose
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {/* STEP 2: MULTIMODAL AI CHECKS */}
                      {assessStep === 2 && parsedProfile && (
                        <div className="space-y-3">
                          <div className="bg-white rounded-2xl p-3 border border-slate-200 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 space-y-1.5 min-w-0">
                                <input
                                  type="text"
                                  value={parsedProfile.childName}
                                  onChange={(e) => {
                                    const nextName = e.target.value;
                                    const identity = resolvePatientIdentity(
                                      nextName,
                                      parsedProfile.village,
                                      patientRecords
                                    );
                                    const recentMatch = findRecentMalariaTreatmentMatch({
                                      patientId: identity.patientId,
                                      priorVisits: identity.priorVisits,
                                      cases,
                                      currentChwName: chwUser.fullName,
                                    });
                                    setParsedProfile((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            childName: nextName,
                                            patientId: identity.patientId,
                                            isReturnPatient: identity.isReturnPatient,
                                            priorVisits: identity.priorVisits,
                                            recentMalariaHistoryMatch: recentMatch,
                                            recentMalariaHistoryVisit: recentMatch?.visit,
                                          }
                                        : null
                                    );
                                    if (recentMatch) {
                                      setRecentMalariaMed3Wks(true);
                                      if (!priorMalariaMedName.trim()) {
                                        setPriorMalariaMedName(recentMatch.medicationTaken);
                                      }
                                    }
                                  }}
                                  aria-label="Child full name"
                                  placeholder="Enter child full name"
                                  className="w-full text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-teal-600"
                                />
                                <p className="text-[11px] text-slate-500">
                                  {parsedProfile.ageDisplay} · {parsedProfile.village} · Caregiver:{' '}
                                  {parsedProfile.caregiver}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <span
                                  className={`text-[11px] font-bold ${
                                    parsedProfile.isReturnPatient
                                      ? 'text-indigo-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {parsedProfile.isReturnPatient ? 'Return Patient' : 'New Patient'}
                                </span>
                                {parsedProfile.isReturnPatient && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setParsedProfile((prev) =>
                                        prev
                                          ? {
                                              ...prev,
                                              isReturnPatient: false,
                                              priorVisits: [],
                                              recentMalariaHistoryVisit: undefined,
                                              recentMalariaHistoryMatch: undefined,
                                              patientId: generateNewPatientId(
                                                prev.village,
                                                patientRecords
                                              ),
                                            }
                                          : null
                                      );
                                      if (!parsedProfile.narratedRecentAntimalarial) {
                                        setRecentMalariaMed3Wks(false);
                                        setPriorMalariaMedName('');
                                      }
                                    }}
                                    className="text-[10px] font-semibold text-slate-600 underline hover:text-slate-900"
                                  >
                                    Register as New
                                  </button>
                                )}
                              </div>
                            </div>

                            {parsedProfile.englishSummary && (
                              <p className="text-[11px] text-slate-700 bg-slate-50 rounded-xl p-2 border border-slate-100">
                                {parsedProfile.englishSummary}
                              </p>
                            )}

                            {/* Detected Symptoms Verification Chips */}
                            <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wide">
                                  Detected Symptoms (Tap to confirm or adjust)
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {(
                                  [
                                    { key: 'diarrhoea', label: 'Diarrhoea / Loose Stools' },
                                    { key: 'fever', label: 'Fever' },
                                    { key: 'coughOrBreathing', label: 'Cough / Fast Breathing' },
                                    { key: 'vomitingEverything', label: 'Vomiting Everything' },
                                    { key: 'sunkenEyes', label: 'Sunken Eyes' },
                                    { key: 'convulsions', label: 'Convulsions' },
                                  ] as const
                                ).map((item) => {
                                  const active = Boolean(parsedProfile.symptoms[item.key]);
                                  return (
                                    <button
                                      key={item.key}
                                      type="button"
                                      onClick={() =>
                                        setParsedProfile((prev) => {
                                          if (!prev) return null;
                                          const nextSymptoms = {
                                            ...prev.symptoms,
                                            [item.key]: !prev.symptoms[item.key],
                                          };
                                          return {
                                            ...prev,
                                            symptoms: nextSymptoms,
                                            prompts: {
                                              needRdt:
                                                nextSymptoms.fever ||
                                                nextSymptoms.headache ||
                                                nextSymptoms.vomitingEverything ||
                                                nextSymptoms.convulsions,
                                              needRespVideo: nextSymptoms.coughOrBreathing,
                                              needNutritionCheck:
                                                nextSymptoms.sunkenEyes ||
                                                nextSymptoms.swollenFeetOrLegs ||
                                                nextSymptoms.reddishThinHair ||
                                                nextSymptoms.swollenAbdomen ||
                                                nextSymptoms.oldMansFaceOrMalnutrition ||
                                                nextSymptoms.diarrhoea,
                                              needBruiseCheck: nextSymptoms.bruiseDetected,
                                            },
                                          };
                                        })
                                      }
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                                        active
                                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                          : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      {active ? '✓ ' : '+ '}
                                      {item.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                              <span className="text-[10px] font-mono font-semibold text-slate-600 tabular-nums">
                                {parsedProfile.patientId}
                              </span>
                              <div className="flex items-center gap-1">
                                {(['Female', 'Male'] as const).map((g) => (
                                  <button
                                    key={g}
                                    type="button"
                                    onClick={() =>
                                      setParsedProfile((prev) =>
                                        prev ? { ...prev, gender: g } : null
                                      )
                                    }
                                    className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                      parsedProfile.gender === g
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                    }`}
                                  >
                                    {g}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* 1. BRUISE CHECK */}
                          {parsedProfile.prompts.needBruiseCheck && (
                            <div className="bg-white rounded-2xl p-3 border border-purple-200 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                                  <ShieldAlert className="w-4 h-4 text-purple-600" />
                                  Bruise Body Map &amp; Photo Check
                                </span>
                                <span className="text-[11px] font-semibold text-purple-800">
                                  TEN-4-FACESp
                                </span>
                              </div>

                              <RotatableBodyMap
                                selectedRegion={selectedBruiseLocation}
                                onSelectRegion={(region) => setSelectedBruiseLocation(region)}
                              />

                              <LiveMediaCaptureCard
                                mode="photo"
                                title="2. Photograph Bruise for AI Dating"
                                subtitle={`Target: ${selectedBruiseLocation}`}
                                guideOverlayText="ALIGN BRUISE IN FRAME"
                                captured={bruiseCaptured}
                                onCaptureComplete={handleBruiseCapture}
                                aiAnalysisNote={bruiseAiNote}
                                aiAnalyzing={bruiseAnalyzing}
                                badgeColor="rose"
                              />

                              {bruiseCaptured && (
                                <div className="grid grid-cols-2 gap-2 pt-1">
                                  <select
                                    value={bruiseAgeColor}
                                    onChange={(e) => setBruiseAgeColor(e.target.value)}
                                    className="text-[11px] font-semibold bg-slate-50 border border-slate-200 rounded-xl p-2"
                                  >
                                    <option>Purple-Blue (1–3 days old)</option>
                                    <option>Green-Brown (4–7 days old)</option>
                                    <option>Yellow-Orange (7–10 days old)</option>
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => setBruisePatterned(!bruisePatterned)}
                                    className={`text-[11px] font-bold rounded-xl p-2 border transition-colors ${
                                      bruisePatterned
                                        ? 'bg-purple-700 text-white border-purple-700'
                                        : 'bg-slate-50 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    {bruisePatterned ? 'Patterned Mark: YES' : 'Non-Patterned'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* 2. MALARIA RDT + 3-WEEK MEDICATION CHECK */}
                          {parsedProfile.prompts.needRdt && (
                            <div className="bg-white rounded-2xl p-3 border border-amber-200 space-y-2.5">
                              <LiveMediaCaptureCard
                                mode="photo"
                                title="Malaria RDT AI Reader"
                                subtitle="Automatically reads Positive (Pf), Negative, or Damaged / Invalid strip"
                                guideOverlayText="C [  ] T — ALIGN RDT"
                                captured={rdtCaptured}
                                onCaptureComplete={handleRdtCapture}
                                aiAnalysisNote={rdtAiNote}
                                aiAnalyzing={rdtAnalyzing}
                                badgeColor="amber"
                              />

                              <div
                                className={`rounded-xl p-2.5 border space-y-1.5 ${
                                  rdtOutcome === 'Positive (Pf)'
                                    ? 'bg-rose-50 border-rose-300 text-rose-950'
                                    : rdtOutcome === 'Negative'
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                      : rdtOutcome === 'Damaged / Invalid'
                                        ? 'bg-amber-50 border-amber-400 text-amber-950'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold opacity-80">
                                    AI RDT Verdict
                                  </span>
                                  <span className="text-xs font-extrabold">
                                    {rdtAnalyzing ? 'Reading Strip...' : rdtOutcome}
                                  </span>
                                </div>

                                {rdtBandDetails && !rdtAnalyzing && (
                                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                                    <span>
                                      Control (C):{' '}
                                      {rdtBandDetails.controlLineVisible ? 'Visible' : 'Missing'}
                                    </span>
                                    <span>·</span>
                                    <span>
                                      Test (T):{' '}
                                      {rdtBandDetails.testLineVisible
                                        ? rdtBandDetails.faintLineDetected
                                          ? 'Faint Line'
                                          : 'Visible'
                                        : 'Absent'}
                                    </span>
                                  </div>
                                )}

                                {rdtOutcome === 'Damaged / Invalid' && (
                                  <p className="text-[11px] font-semibold text-amber-900 leading-snug">
                                    {rdtBandDetails?.damagedReason
                                      ? `${rdtBandDetails.damagedReason} `
                                      : ''}
                                    Discard cassette and retake photo using a fresh Malaria RDT.
                                  </p>
                                )}

                                {rdtOutcome === 'Unclear Frame' && (
                                  <p className="text-[11px] font-semibold text-slate-700 leading-snug">
                                    Hold cassette flat in clear light and snap or upload another photo.
                                  </p>
                                )}
                              </div>

                              {rdtApiError && (
                                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                                  <p className="text-[11px] font-semibold text-amber-950">
                                    {rdtApiError}
                                  </p>
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {(
                                      ['Positive (Pf)', 'Negative', 'Damaged / Invalid'] as const
                                    ).map((res) => (
                                      <button
                                        key={res}
                                        type="button"
                                        onClick={() => setRdtOutcome(res)}
                                        className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition-colors ${
                                          rdtOutcome === res
                                            ? 'bg-slate-900 text-white border-slate-900'
                                            : 'bg-white text-slate-700 border-slate-200'
                                        }`}
                                      >
                                        {res === 'Damaged / Invalid' ? 'Damaged' : res}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {parsedProfile.ageMonths < 2 && (
                                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-[11px] font-semibold leading-snug">
                                  <strong>Zambia iCCM Young Infant Rule (&lt;2 mos):</strong> CHWs are not allowed to treat malaria in infants under 2 months old. Do not dispense oral ACT — refer urgently to Kasakula RHC.
                                </div>
                              )}

                              {rdtOutcome === 'Positive (Pf)' && (
                                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                                  <p className="text-[11px] font-bold text-amber-950 leading-snug">
                                    Ask Caregiver: Did {parsedProfile.childName} take ANY malaria medicine in the past 3 weeks?
                                  </p>
                                  {parsedProfile.recentMalariaHistoryMatch && (
                                    <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-900 font-semibold leading-snug">
                                      Auto-Detected (&lt;3 Wks): Treated{' '}
                                      {parsedProfile.recentMalariaHistoryMatch.daysAgo} day(s) ago (
                                      {parsedProfile.recentMalariaHistoryMatch.visit.date}
                                      {parsedProfile.recentMalariaHistoryMatch.sameChw
                                        ? ` by CHW ${parsedProfile.recentMalariaHistoryMatch.chwName}`
                                        : ''}
                                      ) — {parsedProfile.recentMalariaHistoryMatch.medicationTaken}.
                                    </div>
                                  )}
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setRecentMalariaMed3Wks(true)}
                                      className={`min-h-[40px] py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                                        recentMalariaMed3Wks
                                          ? 'bg-rose-600 text-white border-rose-600'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      Yes (&lt;3 Wks) · Refer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRecentMalariaMed3Wks(false);
                                        setPriorMalariaMedName('');
                                      }}
                                      className={`min-h-[40px] py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                                        !recentMalariaMed3Wks
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      No (Safe for ACT)
                                    </button>
                                  </div>

                                  {recentMalariaMed3Wks && (
                                    <div className="pt-1.5 border-t border-amber-200 space-y-1.5">
                                      <label className="block text-[11px] font-bold text-slate-800">
                                        Malaria Medicine Taken (&lt;3 Wks) — Voice or Type
                                      </label>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={triggerPriorMalariaMedVoiceInput}
                                          className={`p-2 rounded-xl text-white shrink-0 transition-colors ${
                                            priorMalariaMedVoiceActive
                                              ? 'bg-rose-600 animate-pulse'
                                              : 'bg-[#0F4C5C] hover:bg-[#0B3945]'
                                          }`}
                                          title="Speak malaria medicine name (e.g., ACT, DHAp)"
                                          aria-label="Dictate prior malaria medicine"
                                        >
                                          <Mic className="w-4 h-4" />
                                        </button>
                                        <input
                                          type="text"
                                          value={priorMalariaMedName}
                                          onChange={(e) => setPriorMalariaMedName(e.target.value)}
                                          placeholder={
                                            priorMalariaMedVoiceActive
                                              ? 'Listening... say ACT, DHAp, Coartem...'
                                              : 'e.g. ACT, Coartem, DHAp, Quinine...'
                                          }
                                          className="flex-1 text-xs font-semibold text-slate-900 bg-white border border-amber-300 rounded-xl px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
                                        />
                                      </div>
                                      <div className="flex flex-wrap gap-1">
                                        {['ACT (Coartem)', 'DHAp', 'Artesunate', 'Quinine'].map(
                                          (med) => (
                                            <button
                                              key={med}
                                              type="button"
                                              onClick={() => setPriorMalariaMedName(med)}
                                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                                                priorMalariaMedName === med
                                                  ? 'bg-slate-900 text-white border-slate-900'
                                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                              }`}
                                            >
                                              {med}
                                            </button>
                                          )
                                        )}
                                      </div>
                                      {priorMalariaMedMicNote && (
                                        <p className="text-[10px] text-rose-700 font-medium">
                                          {priorMalariaMedMicNote}
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  {/* Community Malaria Surveillance: Travel History Guide */}
                                  <div
                                    className={`pt-2 border-t space-y-2 ${
                                      malariaTravelError
                                        ? 'border-rose-400'
                                        : 'border-amber-200'
                                    }`}
                                  >
                                    <div className="p-2 rounded-lg bg-white border border-teal-200 text-[11px] text-slate-700 leading-snug space-y-0.5">
                                      <p className="font-bold text-[#0F4C5C]">
                                        Malaria Surveillance: Is this a Travelled Case?
                                      </p>
                                      <p>
                                        <span className="font-semibold text-slate-900">
                                          AURA Guide:
                                        </span>{' '}
                                        A <span className="font-bold">Travelled Case</span> is a
                                        patient who spent{' '}
                                        <span className="font-bold">
                                          at least one night in a different district in the past 1
                                          month (30 days)
                                        </span>
                                        . Day visits without an overnight stay or travel inside
                                        Kasama District do not count.
                                      </p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setMalariaTravelStatus('Travelled Case');
                                          setMalariaTravelError(false);
                                        }}
                                        className={`min-h-[40px] py-1.5 px-2 rounded-xl text-xs font-bold border transition-colors ${
                                          malariaTravelStatus === 'Travelled Case'
                                            ? 'bg-amber-700 text-white border-amber-700'
                                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                        }`}
                                      >
                                        Yes — Travelled Case
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setMalariaTravelStatus('Local Case');
                                          setMalariaTravelDestination('');
                                          setMalariaTravelError(false);
                                        }}
                                        className={`min-h-[40px] py-1.5 px-2 rounded-xl text-xs font-bold border transition-colors ${
                                          malariaTravelStatus === 'Local Case'
                                            ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                        }`}
                                      >
                                        No — Local Case
                                      </button>
                                    </div>

                                    {malariaTravelStatus === 'Travelled Case' && (
                                      <div className="space-y-1.5">
                                        <label className="block text-[10px] font-bold text-slate-700">
                                          District Visited (≥1 night in past 30 days)
                                        </label>
                                        <input
                                          type="text"
                                          value={malariaTravelDestination}
                                          onChange={(e) =>
                                            setMalariaTravelDestination(e.target.value)
                                          }
                                          placeholder="e.g., Mungwi District, Luwingu, Mbala..."
                                          className="w-full text-xs font-semibold text-slate-900 bg-white border border-amber-300 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
                                        />
                                        <div className="flex flex-wrap gap-1">
                                          {[
                                            'Mungwi District',
                                            'Luwingu District',
                                            'Mbala District',
                                            'Mpika District',
                                          ].map((dist) => (
                                            <button
                                              key={dist}
                                              type="button"
                                              onClick={() => setMalariaTravelDestination(dist)}
                                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                                                malariaTravelDestination === dist
                                                  ? 'bg-slate-900 text-white border-slate-900'
                                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                              }`}
                                            >
                                              {dist.replace(' District', '')}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    )}

                                    {malariaTravelError && (
                                      <p className="text-[11px] font-bold text-rose-700">
                                        Confirm whether this positive malaria case is a Travelled
                                        Case or Local Case before viewing decision.
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* 3. RESPIRATORY VIDEO CHECK */}
                          {parsedProfile.prompts.needRespVideo && (
                            <div className="bg-white rounded-2xl p-3 border border-rose-200 space-y-2.5">
                              <LiveMediaCaptureCard
                                mode="video"
                                durationSeconds={60}
                                title="Chest Wall & Breathing Video AI"
                                subtitle="Single 60s MoH iCCM clip counts breaths/min & detects chest in-drawing (keep face out of frame)"
                                guideOverlayText="BARE CHEST ONLY · NO FACE (60S)"
                                captured={respCaptured}
                                onCaptureComplete={handleRespVideoCapture}
                                aiAnalysisNote={respAiNote}
                                aiAnalyzing={respAnalyzing}
                                badgeColor="rose"
                              />
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div
                                  className={`p-2.5 rounded-xl border ${
                                    respCaptured &&
                                    respBpm >=
                                      (parsedProfile.ageMonths < 2
                                        ? 60
                                        : parsedProfile.ageMonths < 12
                                          ? 50
                                          : 40)
                                      ? 'bg-rose-50 border-rose-300 text-rose-950'
                                      : 'bg-slate-50 border-slate-200 text-slate-900'
                                  }`}
                                >
                                  <span className="text-[11px] opacity-80 block">
                                    AI Breathing Rate
                                  </span>
                                  <span className="text-xs font-bold tabular-nums">
                                    {respAnalyzing
                                      ? 'Counting...'
                                      : respCaptured && respBpm > 0
                                        ? `${respBpm} bpm (${
                                            respBpm >=
                                            (parsedProfile.ageMonths < 2
                                              ? 60
                                              : parsedProfile.ageMonths < 12
                                                ? 50
                                                : 40)
                                              ? 'FAST'
                                              : 'Normal'
                                          })`
                                        : 'Pending Video'}
                                  </span>
                                </div>
                                <div
                                  className={`p-2.5 rounded-xl border ${
                                    chestIndrawing
                                      ? 'bg-rose-600 text-white border-rose-600 font-bold'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  <span className="text-[11px] opacity-85 block">
                                    AI Chest In-Drawing
                                  </span>
                                  <span className="text-xs font-bold">
                                    {respAnalyzing
                                      ? 'Checking...'
                                      : !respCaptured
                                        ? 'Pending Video'
                                        : chestIndrawing
                                          ? 'DETECTED'
                                          : 'None'}
                                  </span>
                                </div>
                              </div>

                              {respApiError && (
                                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                                  <p className="text-[11px] font-semibold text-amber-950">
                                    {respApiError}
                                  </p>
                                  <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="bg-white p-2 rounded-lg border border-slate-200">
                                      <label className="text-[10px] text-slate-500 block">
                                        Manual Breaths / min
                                      </label>
                                      <input
                                        type="number"
                                        value={respBpm}
                                        onChange={(e) => setRespBpm(Number(e.target.value))}
                                        className="w-full font-bold text-slate-900 bg-transparent focus:outline-none tabular-nums"
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setChestIndrawing(!chestIndrawing)}
                                      className={`p-2 rounded-lg border text-left font-bold text-[11px] ${
                                        chestIndrawing
                                          ? 'bg-rose-600 text-white border-rose-600'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      Chest In-Drawing: {chestIndrawing ? 'YES' : 'No'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* 4. MUAC & PITTING OEDEMA CHECK */}
                          {parsedProfile.prompts.needNutritionCheck && (
                            <div className="bg-white rounded-2xl p-3 border border-indigo-200 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                  <Baby className="w-4 h-4 text-indigo-600" />
                                  MUAC Tape &amp; Feet Oedema Check
                                </span>
                                <span
                                  className={`text-xs font-bold tabular-nums ${
                                    muacMm < 115
                                      ? 'text-rose-700'
                                      : muacMm < 125
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                  }`}
                                >
                                  {muacMm} mm ({muacMm < 115 ? 'RED' : muacMm < 125 ? 'YELLOW' : 'GREEN'})
                                </span>
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                                  <span>Mid-Upper Arm Circumference:</span>
                                  <span className="tabular-nums">{muacMm} mm</span>
                                </div>
                                <input
                                  type="range"
                                  min="95"
                                  max="155"
                                  value={muacMm}
                                  onChange={(e) => setMuacMm(Number(e.target.value))}
                                  className="w-full accent-indigo-600"
                                />
                              </div>

                              <LiveMediaCaptureCard
                                mode="video"
                                durationSeconds={5}
                                title="Feet Pitting Oedema Video AI"
                                subtitle="Press thumb on dorsum of both feet for 3s, release & hold 2s"
                                guideOverlayText="PRESS TOP OF FEET (5S)"
                                captured={oedemaVideoCaptured}
                                onCaptureComplete={handleOedemaVideoCapture}
                                aiAnalysisNote={oedemaAiNote}
                                aiAnalyzing={oedemaAnalyzing}
                                badgeColor="indigo"
                              />

                              <div
                                className={`w-full rounded-xl px-3 py-2.5 border flex items-center justify-between text-xs ${
                                  pittingOedema
                                    ? 'bg-rose-600 text-white border-rose-600 font-bold'
                                    : oedemaGrade === 'Absent (0)'
                                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200 font-semibold'
                                      : 'bg-slate-50 text-slate-700 border-slate-200 font-semibold'
                                }`}
                              >
                                <span>AI Bilateral Pitting Oedema</span>
                                <span>
                                  {oedemaAnalyzing
                                    ? 'Analysing...'
                                    : pittingOedema
                                      ? `PRESENT (${oedemaGrade})`
                                      : oedemaGrade}
                                </span>
                              </div>

                              {oedemaApiError && (
                                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                                  <p className="text-[11px] font-semibold text-amber-950">
                                    {oedemaApiError}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = !pittingOedema;
                                      setPittingOedema(next);
                                      setOedemaGrade(next ? 'Moderate (++)' : 'Absent (0)');
                                    }}
                                    className={`w-full py-2 rounded-lg text-xs font-bold border ${
                                      pittingOedema
                                        ? 'bg-rose-600 text-white border-rose-600'
                                        : 'bg-white text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    Manual Fallback: {pittingOedema ? 'Pitting Oedema PRESENT' : 'Absent'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {parsedProfile.prompts.needRdt &&
                            rdtOutcome === 'Positive (Pf)' &&
                            malariaTravelError && (
                              <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                                Confirm Malaria Travel History (Travelled vs. Local Case) in the RDT card above before proceeding.
                              </p>
                            )}

                          {/* 5. CHILD RIGHTS: BIRTH REGISTRATION & SCHOOL ATTENDANCE */}
                          {(() => {
                            const isSchoolAge = isSchoolGoingAge(
                              parsedProfile.ageMonths,
                              parsedProfile.ageDisplay
                            );
                            const showSchoolButtons = isSchoolAge || showOptionalSchoolCheck;

                            return (
                              <div className="bg-white rounded-2xl p-3 border border-slate-200 space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                    <ShieldCheck className="w-4 h-4 text-[#0F4C5C]" />
                                    Child Rights Check
                                  </span>
                                  {!isSchoolAge && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowOptionalSchoolCheck((prev) => !prev)
                                      }
                                      className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 underline"
                                    >
                                      {showOptionalSchoolCheck ? 'Hide school check' : '+ School check'}
                                    </button>
                                  )}
                                </div>

                                <div className="space-y-1.5">
                                  <p className="text-[11px] font-semibold text-slate-700">
                                    Birth Certificate / Registration
                                  </p>
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {(
                                      [
                                        {
                                          value: 'Registered (Certificate Issued)',
                                          label: 'Has Cert',
                                        },
                                        {
                                          value: 'Birth Notification Only',
                                          label: 'Notification',
                                        },
                                        {
                                          value: 'Not Registered',
                                          label: 'None',
                                        },
                                      ] as const
                                    ).map((opt) => (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setBirthCertStatus(opt.value)}
                                        className={`min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                                          birthCertStatus === opt.value
                                            ? opt.value === 'Not Registered'
                                              ? 'bg-amber-700 text-white border-amber-700'
                                              : 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>

                                  {(birthCertStatus === 'Registered (Certificate Issued)' ||
                                    birthCertStatus === 'Birth Notification Only') && (
                                    <input
                                      type="text"
                                      value={birthCertNumber}
                                      onChange={(e) => setBirthCertNumber(e.target.value)}
                                      placeholder="Certificate / Notification Ref # (optional)"
                                      className="w-full text-[11px] font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
                                    />
                                  )}
                                </div>

                                {showSchoolButtons && (
                                  <div className="space-y-2 pt-2 border-t border-slate-100">
                                    <p className="text-[11px] font-semibold text-slate-700">
                                      School Attendance (Zambia Free Gov. Education)
                                    </p>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setSchoolGoingStatus('Attending School')}
                                        className={`min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                                          schoolGoingStatus === 'Attending School'
                                            ? 'bg-emerald-700 text-white border-emerald-700'
                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                        }`}
                                      >
                                        Attending School
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSchoolGoingStatus('Not Attending School')
                                        }
                                        className={`min-h-[38px] px-2 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                                          schoolGoingStatus === 'Not Attending School'
                                            ? 'bg-purple-800 text-white border-purple-800'
                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                        }`}
                                      >
                                        Not Attending
                                      </button>
                                    </div>

                                    {schoolGoingStatus === 'Not Attending School' && (
                                      <div className="space-y-1.5">
                                        <select
                                          value={schoolAbsenceReason}
                                          onChange={(e) => setSchoolAbsenceReason(e.target.value)}
                                          className="w-full text-[11px] font-semibold bg-purple-50 text-purple-950 border border-purple-200 rounded-xl px-2.5 py-2"
                                        >
                                          <option value="Kept Home / Caregiver Neglect">
                                            Kept Home / Possible Neglect
                                          </option>
                                          <option value="Uniform / Supplies Barrier">
                                            Uniform / Supplies Barrier
                                          </option>
                                          <option value="Chronic Illness / Disability">
                                            Chronic Illness / Disability
                                          </option>
                                          <option value="Distance / No School Nearby">
                                            Distance / No School Nearby
                                          </option>
                                          <option value="Other Reason">Other Reason</option>
                                        </select>
                                        <p className="text-[10px] text-purple-800 leading-snug">
                                          Discreetly flagged for Kasama MCDSS Social Welfare support (Zambia Free Education Law).
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })()}

                          <button
                            type="button"
                            onClick={() => {
                              if (
                                parsedProfile.prompts.needRdt &&
                                rdtOutcome === 'Positive (Pf)' &&
                                malariaTravelStatus === 'unset'
                              ) {
                                setMalariaTravelError(true);
                                return;
                              }
                              setMalariaTravelError(false);
                              setAssessStep(3);
                            }}
                            className="w-full min-h-[48px] py-3 rounded-2xl bg-[#0F4C5C] text-white font-bold text-sm hover:bg-[#0B3945] flex items-center justify-center gap-2 transition-colors"
                          >
                            View Clinical Decision
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* STEP 3: CLINICAL DECISION */}
                      {assessStep === 3 && summaryPreview && parsedProfile && (
                        <div className="space-y-3">
                          {summaryPreview.isUrgentReferral ? (
                            <div className="p-3.5 rounded-2xl bg-rose-600 text-white space-y-1.5">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="w-5 h-5 shrink-0" />
                                <span className="text-xs font-bold uppercase tracking-wide">
                                  Urgent Referral — Kasakula RHC
                                </span>
                              </div>
                              <p className="text-sm font-bold">{summaryPreview.classification}</p>
                              <p className="text-xs text-rose-100">
                                {summaryPreview.dangerSigns.join(' · ')}
                              </p>
                            </div>
                          ) : (
                            <div className="p-3.5 rounded-2xl bg-emerald-600 text-white space-y-1">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-5 h-5 shrink-0" />
                                <span className="text-xs font-bold uppercase tracking-wide">
                                  Treat at Community Level
                                </span>
                              </div>
                              <p className="text-sm font-bold">{summaryPreview.classification}</p>
                            </div>
                          )}

                          {summaryPreview.rdtDamaged && (
                            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-1">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                Damaged / Invalid Malaria RDT Detected
                              </div>
                              <p className="text-[11px] leading-snug text-amber-900">
                                Control line absent or test strip damaged. Repeat the mRDT with a new cassette before dispensing ACT, or refer if symptoms persist.
                              </p>
                            </div>
                          )}

                          {summaryPreview.chwCannotTreatMalariaReason && (
                            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                                <Ban className="w-4 h-4 text-rose-600 shrink-0" />
                                {summaryPreview.isUnder2Months
                                  ? 'Do NOT Treat Malaria (<2 Months Old — iCCM Exclusion)'
                                  : summaryPreview.isSevereMalaria
                                    ? 'Do NOT Dispense Oral ACT (Severe Malaria — Refer)'
                                    : 'Do NOT Dispense ACT (Treated <3 Weeks Ago)'}
                              </div>
                              <p className="text-[11px] leading-snug text-rose-900">
                                {summaryPreview.chwCannotTreatMalariaReason}
                              </p>
                            </div>
                          )}

                          {summaryPreview.preReferralRasPlan && (
                            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                  Pre-Referral Treatment (Zambia iCCM)
                                </div>
                                <span className="text-[10px] font-bold text-amber-900">
                                  {summaryPreview.preReferralRasPlan.recommended
                                    ? 'Rectal Artesunate'
                                    : 'Urgent Transfer'}
                                </span>
                              </div>
                              <p className="text-xs font-extrabold text-slate-900">
                                {summaryPreview.preReferralRasPlan.dosageLabel}
                              </p>
                              <p className="text-[11px] text-amber-900 leading-snug">
                                {summaryPreview.preReferralRasPlan.rationale}
                              </p>
                              {summaryPreview.preReferralRasPlan.recommended &&
                                summaryPreview.preReferralRasPlan.inStock && (
                                  <button
                                    type="button"
                                    onClick={() => setRasAdministered((prev) => !prev)}
                                    className={`w-full py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-between transition-colors ${
                                      rasAdministered
                                        ? 'bg-emerald-700 text-white border-emerald-700'
                                        : 'bg-white text-slate-700 border-amber-300'
                                    }`}
                                  >
                                    <span>
                                      {rasAdministered
                                        ? `✓ Administering ${summaryPreview.preReferralRasPlan.suppositoriesNeeded}× RAS 100mg stat`
                                        : 'Mark Pre-Referral RAS 100mg as Administered'}
                                    </span>
                                    <span className="text-[10px] font-mono">
                                      -{summaryPreview.preReferralRasPlan.suppositoriesNeeded} cap
                                    </span>
                                  </button>
                                )}
                            </div>
                          )}

                          {/* Zambia MoH RAG Audit Card */}
                          <div className="bg-slate-900 text-white rounded-2xl p-3 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-teal-300 flex items-center gap-1">
                                <Cpu className="w-3.5 h-3.5" />
                                {parsedProfile.sourceEngine === 'gemini'
                                  ? 'Gemini AI + MoH Rules'
                                  : 'Offline MoH Rule Engine'}
                              </span>
                              <span className="font-semibold text-emerald-300 flex items-center gap-1">
                                <BookOpen className="w-3 h-3" /> Zambia MoH RAG
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-teal-200">
                              {parsedProfile.patientId}
                            </p>
                            <p className="text-[11px] text-slate-300 leading-relaxed">
                              {parsedProfile.ragCitations.join(' · ')}
                            </p>
                            <p className="text-[10px] text-emerald-300 font-semibold pt-0.5">
                              CHW: {chwUser.fullName} ({chwUser.outreachPost}) ·{' '}
                              {parsedProfile.caregiverConsent
                                ? `Caregiver Consent Verified (${parsedProfile.consentTimestamp || catTime})`
                                : 'Consent Pending'}
                            </p>
                            {summaryPreview.malariaPositive && (
                              <p className="text-[10px] text-amber-300 font-semibold">
                                Malaria Surveillance:{' '}
                                {malariaTravelStatus === 'Travelled Case'
                                  ? `Travelled Case (≥1 night outside district <1 mo${
                                      malariaTravelDestination.trim()
                                        ? ` — ${malariaTravelDestination.trim()}`
                                        : ''
                                    })`
                                  : 'Local Case (No overnight travel outside district <1 mo)'}
                              </p>
                            )}
                          </div>

                          {/* Age-Based ACT Dosing & Smart Pack Combiner */}
                          {summaryPreview.actPlan && (
                            <div className="bg-white rounded-2xl p-3 border border-amber-300 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  Age-Based ACT Dosing ({parsedProfile.ageDisplay})
                                </span>
                                {summaryPreview.actPlan.isCombined && (
                                  <span className="text-[11px] font-bold text-amber-800">
                                    Smart Pack Combine
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-teal-800">
                                Required: {summaryPreview.actPlan.requiredLabel}
                              </p>
                              <p className="text-[11px] text-slate-600 leading-snug">
                                {summaryPreview.actPlan.explanation}
                              </p>
                              <p className="text-[11px] font-mono font-semibold text-slate-800">
                                {summaryPreview.actPlan.deductions
                                  .map((d) => `-${d.qty} × ${d.label}`)
                                  .join(' · ')}
                              </p>
                            </div>
                          )}

                          {(summaryPreview.hasSam || summaryPreview.hasMam) && (
                            <NutritionCounselingCard
                              plan={nutritionPlan}
                              loading={nutritionLoading}
                              error={nutritionError}
                              onRetry={() => {
                                void requestNutritionGuide(true);
                              }}
                              onUseOfflineFallback={handleLoadOfflineNutritionPlan}
                            />
                          )}

                          {summaryPreview.abuseSuspected && (
                            <div className="p-3 rounded-2xl bg-purple-50 border border-purple-300 text-purple-950 space-y-1">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900">
                                <Lock className="w-3.5 h-3.5 text-purple-700" />
                                Safeguarding Relay ({selectedBruiseLocation} · {bruiseAgeColor})
                              </div>
                              <p className="text-[11px] leading-snug text-purple-800">
                                Anonymous alert dispatches to Kasama MCDSS Social Welfare and erases abuse photos/notes from this phone on save.
                              </p>
                            </div>
                          )}

                          {(birthCertStatus === 'Not Registered' ||
                            birthCertStatus === 'Birth Notification Only') && (
                            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-0.5">
                              <p className="text-xs font-bold">
                                Birth Registration Right ({birthCertStatus})
                              </p>
                              <p className="text-[11px] text-amber-900 leading-snug">
                                Counsel caregiver gently to obtain an official Birth Certificate at Kasakula RHC / Civil Registration.
                              </p>
                            </div>
                          )}

                          {(isSchoolGoingAge(parsedProfile.ageMonths, parsedProfile.ageDisplay) ||
                            showOptionalSchoolCheck) &&
                            schoolGoingStatus === 'Not Attending School' && (
                              <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200 text-purple-950 space-y-0.5">
                                <p className="text-xs font-bold flex items-center gap-1.5">
                                  <Lock className="w-3.5 h-3.5 text-purple-700" />
                                  Education Rights Follow-Up Queued
                                </p>
                                <p className="text-[11px] text-purple-900 leading-snug">
                                  Discreetly notifies Kasama MCDSS Social Welfare for supportive follow-up under Zambia Free Education Law.
                                </p>
                              </div>
                            )}

                          {showConsultPanel && (
                            <div className="p-3.5 rounded-2xl bg-indigo-50 border-2 border-indigo-300 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                                    <Stethoscope className="w-4 h-4 text-indigo-700 shrink-0" />
                                    Consult Health Facility (Clinician Sense-Check)
                                  </p>
                                  <p className="text-[10px] text-indigo-800 leading-snug mt-0.5">
                                    Hold medication dispensing while Kasakula RHC verifies AURA&apos;s analysis. Works offline via local queue + compact SMS fallback.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setShowConsultPanel(false)}
                                  className="p-1 rounded-lg bg-white text-slate-500 hover:text-slate-800 border border-indigo-200"
                                  aria-label="Close consult panel"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/90 border border-indigo-200 px-2.5 py-1.5 text-[10px]">
                                <span className="font-bold text-slate-700 flex items-center gap-1">
                                  {cloudUser && cloudWorkspaceState?.authorized && (typeof navigator === 'undefined' || navigator.onLine) ? (
                                    <>
                                      <Cloud className="w-3.5 h-3.5 text-teal-700" />
                                      Online · Live Sync to Kasakula RHC + Email
                                    </>
                                  ) : (
                                    <>
                                      <WifiOff className="w-3.5 h-3.5 text-amber-700" />
                                      Offline Mode · Queues + 1-Tap SMS Summary
                                    </>
                                  )}
                                </span>
                                <span className="font-semibold text-indigo-800">Stock Held</span>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-900">
                                  What are you unsure about?
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {[
                                    'Fast Breathing / Chest Indrawing',
                                    'Malaria mRDT / Fever',
                                    'MUAC / Oedema Grade',
                                    'Clinical Second Opinion',
                                  ].map((topic) => (
                                    <button
                                      key={topic}
                                      type="button"
                                      onClick={() => setConsultDoubtArea(topic)}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                                        consultDoubtArea === topic
                                          ? 'bg-indigo-700 text-white border-indigo-700'
                                          : 'bg-white text-indigo-900 border-indigo-200 hover:bg-indigo-100'
                                      }`}
                                    >
                                      {topic}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-[10px] font-bold text-indigo-950">
                                    CHW Observation / Doubt
                                  </label>
                                  <button
                                    type="button"
                                    onClick={toggleConsultSpeech}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition-colors ${
                                      consultVoiceListening
                                        ? 'bg-rose-600 text-white border-rose-600 animate-pulse'
                                        : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                                    }`}
                                  >
                                    {consultVoiceListening ? (
                                      <>
                                        <MicOff className="w-3 h-3" /> Listening...
                                      </>
                                    ) : (
                                      <>
                                        <Mic className="w-3 h-3" /> Dictate Doubt
                                      </>
                                    )}
                                  </button>
                                </div>
                                <textarea
                                  rows={2}
                                  value={consultQuestion}
                                  onChange={(e) => setConsultQuestion(e.target.value)}
                                  placeholder="e.g. Child was crying during respiratory video; looks calm now without fast breathing. Please verify before antibiotics."
                                  className="w-full text-xs bg-white border border-indigo-200 rounded-xl p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                              </div>

                              <div className="rounded-xl bg-white/90 border border-indigo-200 p-2 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold text-slate-800 flex items-center gap-1">
                                    <Volume2 className="w-3 h-3 text-indigo-700" />
                                    Optional Voice Clip (Bemba / Nyanja / EN)
                                  </span>
                                  <select
                                    value={consultAudioLanguage}
                                    onChange={(e) => setConsultAudioLanguage(e.target.value)}
                                    className="text-[10px] font-bold bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5"
                                  >
                                    <option value="Icibemba">Icibemba</option>
                                    <option value="Cinyanja">Cinyanja</option>
                                    <option value="English">English</option>
                                  </select>
                                </div>
                                {consultAudioError && (
                                  <p className="text-[10px] font-semibold text-rose-700">
                                    {consultAudioError}
                                  </p>
                                )}
                                {!consultChwAudio ? (
                                  !isRecordingConsultAudio ? (
                                    <button
                                      type="button"
                                      onClick={handleStartConsultAudio}
                                      className="px-2.5 py-1.5 rounded-lg bg-indigo-700 text-white text-[10px] font-bold flex items-center gap-1"
                                    >
                                      <Mic className="w-3 h-3" />
                                      Record Short Voice Question (≤45s)
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={handleStopConsultAudio}
                                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1 animate-pulse"
                                    >
                                      <Square className="w-3 h-3 fill-current" />
                                      Stop Recording · {consultRecordingSec}s
                                    </button>
                                  )
                                ) : (
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="font-bold text-indigo-900">
                                        Clip ready ({consultChwAudio.languageLabel} · {consultChwAudio.durationSec}s)
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setConsultChwAudio(null)}
                                        className="text-rose-700 font-bold flex items-center gap-0.5"
                                      >
                                        <Trash2 className="w-3 h-3" /> Remove
                                      </button>
                                    </div>
                                    <audio controls src={consultChwAudio.dataUrl} className="w-full h-8" />
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={handleSubmitTeleConsult}
                                disabled={isRecordingConsultAudio}
                                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-indigo-700 text-white font-bold text-xs hover:bg-indigo-800 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Send Sense-Check to Kasakula RHC (Hold Stock)
                              </button>
                            </div>
                          )}

                          <div className="space-y-2">
                            {!showConsultPanel && (
                              <button
                                type="button"
                                onClick={openConsultHealthFacilityPanel}
                                className="w-full min-h-[44px] py-2.5 px-3 rounded-2xl bg-indigo-50 border border-indigo-300 text-indigo-900 font-bold text-xs hover:bg-indigo-100 flex items-center justify-center gap-1.5 transition-colors"
                              >
                                <Stethoscope className="w-4 h-4 text-indigo-700" />
                                Consult Health Facility (Unsure / Sense-Check)
                              </button>
                            )}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setAssessStep(2)}
                                className="px-3.5 min-h-[48px] py-3.5 rounded-2xl bg-white border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-100 transition-colors shrink-0"
                              >
                                Re-Scan
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCompleteAssessment()}
                                className="flex-1 min-h-[48px] py-3.5 rounded-2xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 flex items-center justify-center gap-2 transition-colors"
                              >
                                <Check className="w-4 h-4 text-emerald-400" />
                                Save, Sync &amp; Update Stock
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* SCREEN 3: REFERRALS & FOLLOW-UPS */}
                  {chwScreen === 'referrals' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            Referrals &amp; Tele-Consults
                          </h3>
                          <p className="text-[11px] text-slate-500">{chwUser.outreachPost}</p>
                        </div>
                        <span className="text-xs font-semibold text-amber-800 tabular-nums">
                          {chwReferredCases.length} active
                        </span>
                      </div>

                      {chwReferredCases.length === 0 ? (
                        <div className="bg-white rounded-2xl p-5 border border-slate-200 text-center text-xs text-slate-500">
                          No active referrals or tele-consults logged for {chwUser.outreachPost}.
                        </div>
                      ) : (
                        chwReferredCases.map((item) => {
                          const isAttended = item.status === 'Attended - Follow-up Needed';
                          const isCompleted = item.status === 'Follow-up Completed';
                          const daysElapsed = getDaysElapsedSinceIsoDate(item.date, todayIsoDate);
                          const isOverdue2Days =
                            item.isUrgentReferral &&
                            item.status === 'Pending Facility Arrival' &&
                            daysElapsed >= 2;
                          const tc = item.teleConsult;
                          const smsPayload = tc ? buildTeleConsultSmsText(item) : '';

                          return (
                            <div
                              key={item.id}
                              className={`rounded-2xl p-3.5 border space-y-2.5 ${
                                tc?.status === 'Clinician Replied'
                                  ? 'bg-indigo-50/70 border-indigo-300'
                                  : isAttended
                                    ? 'bg-emerald-50/70 border-emerald-300'
                                    : isCompleted
                                      ? 'bg-white border-slate-200 opacity-80'
                                      : isOverdue2Days
                                        ? 'bg-rose-50/80 border-rose-400'
                                        : 'bg-amber-50/60 border-amber-300'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="text-xs font-bold text-slate-900">
                                    {item.childName} · {item.age}
                                  </p>
                                  <p className="text-[11px] font-mono text-slate-500">
                                    {item.patientId}
                                  </p>
                                  <p className="text-[11px] text-slate-600">
                                    {item.village} · Logged {item.date}
                                  </p>
                                  {item.malariaTravelStatus && (
                                    <p className="text-[10px] font-semibold text-amber-800">
                                      {item.malariaTravelStatus}
                                      {item.malariaTravelDestination
                                        ? ` (${item.malariaTravelDestination})`
                                        : ''}
                                    </p>
                                  )}
                                </div>
                                <span
                                  className={`text-[11px] font-bold shrink-0 text-right ${
                                    tc?.status === 'Clinician Replied'
                                      ? 'text-indigo-700'
                                      : tc?.status === 'Awaiting Clinician Review'
                                        ? 'text-amber-800'
                                        : isAttended
                                          ? 'text-emerald-700'
                                          : isCompleted
                                            ? 'text-slate-600'
                                            : 'text-rose-700'
                                  }`}
                                >
                                  {tc?.status === 'Awaiting Clinician Review'
                                    ? 'Sense-Check Pending'
                                    : tc?.status === 'Clinician Replied'
                                      ? 'Clinician Replied'
                                      : isAttended
                                        ? 'Follow-Up Ready'
                                        : isCompleted
                                          ? 'Done'
                                          : isOverdue2Days
                                            ? `OVERDUE · ${daysElapsed}d`
                                            : 'Pending Arrival (<48h)'}
                                </span>
                              </div>

                              {tc && (
                                <div className="rounded-xl bg-white/95 border border-indigo-200 p-2.5 space-y-1.5 text-[11px]">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-indigo-900 flex items-center gap-1">
                                      <Stethoscope className="w-3.5 h-3.5 text-indigo-700" />
                                      Tele-Consult · {tc.doubtArea}
                                    </span>
                                    <span className="text-[10px] font-semibold text-slate-500">
                                      {tc.deliveryMode === 'offline-queued' ? 'Offline Queue' : 'Cloud Synced'}
                                    </span>
                                  </div>
                                  <p className="text-slate-700">
                                    <strong>CHW Doubt:</strong> {tc.chwQuestion}
                                  </p>
                                  {tc.auraMetricsSummary && (
                                    <p className="text-[10px] text-slate-500">
                                      {tc.auraMetricsSummary}
                                    </p>
                                  )}
                                  {tc.status === 'Awaiting Clinician Review' && (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (navigator.clipboard) {
                                            void navigator.clipboard.writeText(smsPayload);
                                          }
                                          setSmsCopiedCaseId(item.id);
                                          window.setTimeout(() => setSmsCopiedCaseId(null), 2500);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold flex items-center gap-1"
                                      >
                                        <Copy className="w-3 h-3" />
                                        {smsCopiedCaseId === item.id ? 'SMS Text Copied' : 'Copy SMS Consult'}
                                      </button>
                                      <a
                                        href={`sms:?body=${encodeURIComponent(smsPayload)}`}
                                        className="px-2.5 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[10px] font-bold flex items-center gap-1"
                                      >
                                        <MessageSquare className="w-3 h-3" />
                                        Send Low-Signal SMS
                                      </a>
                                    </div>
                                  )}
                                  {tc.clinicianDecision && (
                                    <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-2 space-y-1 mt-1">
                                      <p className="font-extrabold text-indigo-950">
                                        Clinician Decision: {tc.clinicianDecision}
                                      </p>
                                      {tc.revisedClassification && (
                                        <p className="text-slate-800 font-semibold">
                                          Final Dx: {tc.revisedClassification}
                                        </p>
                                      )}
                                      {tc.clinicianReply && (
                                        <p className="text-slate-700">{tc.clinicianReply}</p>
                                      )}
                                    </div>
                                  )}
                                  {tc.status === 'Clinician Replied' && (
                                    <button
                                      type="button"
                                      onClick={() => handleAcknowledgeTeleConsult(item.id)}
                                      className="w-full py-2 rounded-lg bg-indigo-700 text-white text-[11px] font-bold hover:bg-indigo-800 flex items-center justify-center gap-1 mt-1"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      Acknowledge Clinician Sense-Check
                                    </button>
                                  )}
                                </div>
                              )}

                              {isOverdue2Days && (
                                <div className="rounded-xl bg-rose-100/90 border border-rose-300 px-2.5 py-2 text-[11px] text-rose-950 space-y-0.5">
                                  <p className="font-extrabold flex items-center gap-1 text-rose-800">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    Not reached Kasakula RHC within 2 days ({daysElapsed}d elapsed)
                                  </p>
                                  <p className="text-[10px] leading-snug">
                                    Trace {item.guardian}&apos;s household urgently, assist referral transport, and notify Kasakula RHC / DHO.
                                  </p>
                                </div>
                              )}

                              {item.dangerSigns.length > 0 && (
                                <p className="text-[11px] font-semibold text-rose-700">
                                  {item.dangerSigns.join(' · ')}
                                </p>
                              )}

                              {(item.followUpInstructions.length > 0 || item.followUpAudioOrder) && (
                                <div className="bg-white rounded-xl p-2.5 border border-emerald-200 space-y-2">
                                  <p className="text-[11px] font-bold text-emerald-800">
                                    Kasakula RHC Orders:
                                  </p>
                                  {item.followUpAudioOrder && (
                                    <div className="rounded-lg bg-teal-50 border border-teal-200 p-2 space-y-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-bold text-teal-900 flex items-center gap-1">
                                          <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                                          Voice Order ({item.followUpAudioOrder.languageLabel} ·{' '}
                                          {item.followUpAudioOrder.durationSec}s)
                                        </span>
                                      </div>
                                      <audio
                                        controls
                                        src={item.followUpAudioOrder.dataUrl}
                                        className="w-full h-8"
                                      />
                                    </div>
                                  )}
                                  {item.followUpInstructions.length > 0 && (
                                    <ul className="space-y-1">
                                      {item.followUpInstructions.map((step, i) => (
                                        <li
                                          key={i}
                                          className="text-xs font-medium text-slate-800 flex items-start gap-1.5"
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                                          <span>{step}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              )}

                              {isAttended && tc?.status !== 'Clinician Replied' && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkFollowUpDone(item.id)}
                                  className="w-full min-h-[42px] py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5"
                                >
                                  <UserCheck className="w-4 h-4" />
                                  Mark Home Visit Done
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* SCREEN 4: CHW OUTREACH POST CASES DASHBOARD */}
                  {chwScreen === 'dashboard' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {chwUser.outreachPost} Cases
                          </h3>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {chwChildrenAttendedCount} children · {chwTotalConditionsDetected}{' '}
                            conditions
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold text-indigo-700 shrink-0">
                          Synced
                        </span>
                      </div>

                      <div className="bg-white rounded-2xl p-2.5 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-slate-500">
                          <span className="font-semibold text-slate-700">
                            Catchment Patient Lookup (All Outreach Posts)
                          </span>
                          <span>Voice or Type</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={triggerChwVoiceSearch}
                            className={`p-2 rounded-xl text-white shrink-0 transition-colors ${
                              chwVoiceSearching
                                ? 'bg-rose-600 animate-pulse'
                                : 'bg-[#0F4C5C] hover:bg-[#0B3945]'
                            }`}
                            title="Voice Search Patient by Name or ID"
                            aria-label="Voice search patient"
                          >
                            <Mic className="w-4 h-4" />
                          </button>
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                            <input
                              type="text"
                              value={chwSearchQuery}
                              onChange={(e) => setChwSearchQuery(e.target.value)}
                              placeholder={
                                chwVoiceSearching
                                  ? 'Listening for name or ID...'
                                  : 'Voice or type name / AURA-2026-...'
                              }
                              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                            />
                            {chwSearchQuery && (
                              <button
                                type="button"
                                onClick={() => setChwSearchQuery('')}
                                className="absolute right-2 top-2 text-slate-400 hover:text-slate-700"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {chwSearchQuery.trim() !== '' && (
                          <div className="space-y-1.5 pt-1 border-t border-slate-100">
                            {filterPatientDirectory(chwSearchQuery).length === 0 ? (
                              <p className="text-[11px] text-slate-500 px-1">
                                No matching child ID or name found.
                              </p>
                            ) : (
                              filterPatientDirectory(chwSearchQuery).map((rec) => (
                                <button
                                  key={rec.patientId}
                                  type="button"
                                  onClick={() => setSelectedPatientHistory(rec)}
                                  className="w-full text-left p-2 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200 flex items-center justify-between transition-colors"
                                >
                                  <div className="min-w-0 pr-2">
                                    <p className="text-xs font-bold text-slate-900 truncate">
                                      {rec.childName}{' '}
                                      <span className="text-[11px] font-normal text-slate-600">
                                        ({rec.age})
                                      </span>
                                    </p>
                                    <p className="text-[10px] font-mono text-indigo-800 truncate">
                                      {rec.patientId}
                                    </p>
                                    <p className="text-[10px] text-slate-500 truncate">
                                      {rec.village} · {getPatientOutreachPost(rec)}
                                    </p>
                                  </div>
                                  <span className="text-[11px] font-bold text-indigo-700 flex items-center gap-0.5 tabular-nums shrink-0">
                                    {rec.visits.length} visits{' '}
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <AnalyticsChartsBlock
                        compact={true}
                        outreachPostName={chwUser.outreachPost}
                        cases={chwCases}
                        patientRecords={patientRecords}
                        activeFilter={chwChartFilter}
                        onSelectFilter={setChwChartFilter}
                        onSelectPatientHistory={setSelectedPatientHistory}
                      />

                      <div className="space-y-2 pt-1">
                        <p className="text-xs font-bold text-slate-600">
                          {chwUser.outreachPost} Recent Visits (Tap for History)
                        </p>
                        {chwCases.length === 0 ? (
                          <div className="bg-white rounded-2xl p-4 border border-slate-200 text-xs text-slate-500 text-center">
                            No cases recorded at {chwUser.outreachPost} yet. Tap Assess to record your first patient visit.
                          </div>
                        ) : (
                          chwCases.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                const rec = patientRecords.find((p) => p.patientId === c.patientId);
                                if (rec) setSelectedPatientHistory(rec);
                              }}
                              className="w-full text-left bg-white rounded-2xl p-3 border border-slate-200 flex items-center justify-between hover:border-indigo-300 transition-colors"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {c.childName} · {c.gender} · {c.age}
                                </p>
                                <p className="text-[10px] font-mono text-slate-500">{c.patientId}</p>
                                <p className="text-[11px] text-slate-600 mt-0.5 truncate">
                                  {(c.conditions || []).join(' + ')} · {c.village}
                                  {c.malariaTravelStatus ? ` · ${c.malariaTravelStatus}` : ''}
                                </p>
                                <p className="text-[10px] text-slate-500 truncate">
                                  CHW {c.chwName} ({c.outreachPost})
                                </p>
                              </div>
                              <span
                                className={`text-[11px] font-bold shrink-0 ${
                                  c.isUrgentReferral ? 'text-rose-700' : 'text-emerald-700'
                                }`}
                              >
                                {c.isUrgentReferral ? 'Referred' : 'Treated'}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* SCREEN 5: COMMODITY STOCK & MONTHLY RECEIPTS */}
                  {chwScreen === 'stock' &&
                    (() => {
                      const currentMonthKey = new Date().toISOString().slice(0, 7);
                      const monthLabel = new Date().toLocaleString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      });
                      const monthlyReceipts = stockReceipts.filter(
                        (r) => r.monthKey === currentMonthKey
                      );
                      const ledgerRows = stock.map((item) => {
                        const opening = INITIAL_OPENING_STOCK[item.sku] ?? item.count;
                        const received = monthlyReceipts
                          .filter((r) => r.sku === item.sku)
                          .reduce((sum, r) => sum + r.qty, 0);
                        const dispensed = Math.max(0, opening + received - item.count);
                        return { item, opening, received, dispensed };
                      });
                      const totals = ledgerRows.reduce(
                        (acc, row) => ({
                          opening: acc.opening + row.opening,
                          received: acc.received + row.received,
                          dispensed: acc.dispensed + row.dispensed,
                          closing: acc.closing + row.item.count,
                        }),
                        { opening: 0, received: 0, dispensed: 0, closing: 0 }
                      );

                      return (
                        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-slate-900">
                                Commodity Stock &amp; Receipts
                              </h3>
                              <p className="text-[11px] text-slate-500">
                                {chwUser.outreachPost} · {monthLabel}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setStock(INITIAL_STOCK);
                                setStockReceipts(INITIAL_STOCK_RECEIPTS);
                                if (cloudUser && cloudWorkspaceState?.authorized) {
                                  void syncCloudStockItems(
                                    cloudWorkspaceState.workspaceId,
                                    cloudUser.uid,
                                    INITIAL_STOCK
                                  ).catch((e) => setCloudSyncError(String(e)));
                                }
                              }}
                              className="text-[11px] font-bold text-[#0F4C5C] flex items-center gap-1 hover:underline shrink-0"
                            >
                              <RefreshCw className="w-3 h-3" /> Reset
                            </button>
                          </div>

                          {/* Monthly Balance Strip */}
                          <div className="grid grid-cols-4 gap-1.5 text-center bg-white rounded-2xl p-2.5 border border-slate-200">
                            <div>
                              <span className="text-[10px] text-slate-500 block">Opening</span>
                              <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                                {totals.opening}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-emerald-700 block">+Received</span>
                              <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                                +{totals.received}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-amber-700 block">-Dispensed</span>
                              <span className="text-xs font-extrabold text-amber-700 tabular-nums">
                                -{totals.dispensed}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-[#0F4C5C] block">Closing</span>
                              <span className="text-xs font-extrabold text-[#0F4C5C] tabular-nums">
                                {totals.closing}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setShowReceiptForm((prev) => !prev)}
                            className="w-full min-h-[42px] py-2 px-3 rounded-2xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center justify-center gap-1.5"
                          >
                            <Plus className="w-4 h-4" />
                            {showReceiptForm
                              ? 'Close Receipt Form'
                              : 'Log Commodity Receipt (Resupply)'}
                          </button>

                          {showReceiptForm && (
                            <form
                              onSubmit={handleRecordStockReceipt}
                              className="bg-white rounded-2xl p-3 border border-teal-300 space-y-2.5"
                            >
                              <p className="text-xs font-bold text-slate-900">
                                Record Monthly Commodity Receipt
                              </p>
                              <div className="space-y-1">
                                <label className="block text-[10px] font-bold text-slate-600">
                                  Commodity
                                </label>
                                <select
                                  value={receiptSku}
                                  onChange={(e) => setReceiptSku(e.target.value)}
                                  className="w-full text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl p-2"
                                >
                                  {stock.map((s) => (
                                    <option key={s.sku} value={s.sku}>
                                      {s.name} ({s.unit})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                    Qty Received
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={200}
                                    value={receiptQty}
                                    onChange={(e) => setReceiptQty(Number(e.target.value))}
                                    className="w-full text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl p-2 tabular-nums"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                    Date Received
                                  </label>
                                  <input
                                    type="date"
                                    value={receiptDate}
                                    onChange={(e) => setReceiptDate(e.target.value)}
                                    className="w-full text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl p-2 tabular-nums"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                  Supply Source / Voucher
                                </label>
                                <input
                                  type="text"
                                  value={receiptSource}
                                  onChange={(e) => setReceiptSource(e.target.value)}
                                  placeholder="e.g. Kasakula RHC Monthly Resupply Kit"
                                  className="w-full text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl p-2"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                  Batch / Note (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={receiptNote}
                                  onChange={(e) => setReceiptNote(e.target.value)}
                                  placeholder="e.g. Batch #KAS-26-12B"
                                  className="w-full text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl p-2"
                                />
                              </div>

                              <button
                                type="submit"
                                className="w-full py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-colors"
                              >
                                Save Receipt &amp; Update Balance
                              </button>
                            </form>
                          )}

                          <div className="space-y-2">
                            {ledgerRows.map(({ item, opening, received, dispensed }) => {
                              const pct = Math.min(100, Math.round((item.count / item.max) * 100));
                              const isLow = item.count <= 2;
                              return (
                                <div
                                  key={item.sku}
                                  className="bg-white rounded-2xl p-3 border border-slate-200 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-slate-900 truncate">
                                        {item.name}
                                      </p>
                                      <p className="text-[10px] text-slate-500 tabular-nums">
                                        Open: {opening} · +Rec: {received} · -Used: {dispensed}
                                      </p>
                                    </div>
                                    <div className="text-right tabular-nums shrink-0">
                                      <span
                                        className={`text-sm font-extrabold ${
                                          item.count === 0
                                            ? 'text-rose-600'
                                            : isLow
                                              ? 'text-amber-600'
                                              : 'text-emerald-700'
                                        }`}
                                      >
                                        {item.count}
                                      </span>
                                      <span className="text-[11px] font-medium text-slate-400">
                                        {' '}
                                        / {item.max} {item.unit}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                      style={{ width: `${pct}%` }}
                                      className={`h-full rounded-full transition-all duration-300 ${
                                        item.count === 0
                                          ? 'bg-rose-500'
                                          : isLow
                                            ? 'bg-amber-500'
                                            : 'bg-emerald-600'
                                      }`}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Monthly Receipts Audit Log */}
                          <div className="space-y-2 pt-1">
                            <div className="flex items-center justify-between">
                              <p className="text-xs font-bold text-slate-700">
                                Monthly Receipts Log ({monthlyReceipts.length})
                              </p>
                              <span className="text-[10px] text-slate-500">{monthLabel}</span>
                            </div>

                            {monthlyReceipts.length === 0 ? (
                              <div className="bg-white rounded-2xl p-3 border border-slate-200 text-[11px] text-slate-500">
                                No commodity receipts logged for {monthLabel}. Tap &ldquo;Log Commodity Receipt&rdquo; above to add stock received.
                              </div>
                            ) : (
                              monthlyReceipts.map((rec) => (
                                <div
                                  key={rec.id}
                                  className="bg-white rounded-xl p-2.5 border border-slate-200 flex items-start justify-between gap-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 truncate">
                                      {rec.itemName}
                                    </p>
                                    <p className="text-[10px] text-slate-600 truncate">
                                      {rec.source}
                                      {rec.note ? ` · ${rec.note}` : ''}
                                    </p>
                                    <p className="text-[10px] text-slate-500 tabular-nums">
                                      {rec.date} · {rec.receivedByChw} ({rec.outreachPost})
                                    </p>
                                  </div>
                                  <span className="text-xs font-extrabold text-emerald-700 tabular-nums shrink-0">
                                    +{rec.qty}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })()}

                  {/* SCREEN 6: MATERNAL HEALTH, ANC, MMS & DELIVERY WORKFLOWS */}
                  {chwScreen === 'maternal' && (
                    <div className="flex-1 overflow-y-auto bg-slate-50">
                      <MaternalHealthModule
                        chwUser={chwUser}
                        language={language}
                        onLanguageChange={handleLanguageSwitch}
                        maternalProfiles={maternalProfiles}
                        patientRecords={patientRecords}
                        stock={stock}
                        onSaveMaternalProfile={handleSaveMaternalProfile}
                        onCreateNewbornPatients={handleCreateNewbornPatients}
                        onQueueEmailAlert={(alert) =>
                          setEmailAlertQueue((prev) => [...prev, alert])
                        }
                        zambiaDpaEdgeMode={zambiaDpaEdgeMode}
                      />
                    </div>
                  )}

                  {/* SCREEN 7: SELF-PACED iCCM REFRESHER TRAINING (EN / BEM / NYA) */}
                  {chwScreen === 'training' && (
                    <div className="flex-1 overflow-y-auto bg-slate-50">
                      <ChwTrainingModule
                        language={language}
                        onLanguageChange={handleLanguageSwitch}
                        completedChapterIds={completedTrainingChapters}
                        onToggleChapterReviewed={handleToggleTrainingChapter}
                      />
                    </div>
                  )}

                  {/* SCREEN 8: CHW PAPER REGISTER SCANNER & RECONCILIATION */}
                  {chwScreen === 'register_scan' && (
                    <div className="flex-1 overflow-y-auto bg-slate-50">
                      <RegisterScanModule
                        chwUser={chwUser}
                        registerScans={registerScans}
                        onSaveRegisterScan={handleSaveRegisterScan}
                      />
                    </div>
                  )}

                  {/* SCREEN 9: AURA FIELD HELP GUIDE (EN / BEM / NYA) */}
                  {chwScreen === 'help' && (
                    <div className="flex-1 overflow-y-auto bg-slate-50">
                      <AuraHelpGuide
                        language={language}
                        onLanguageChange={handleLanguageSwitch}
                        onOpenIccmRefresher={() => requestChwNavigate('training')}
                      />
                    </div>
                  )}
                </>
              )}

              {/* Confirm Cancel In-Progress Assessment Modal */}
              {pendingExitAssessmentTarget && (
                <div
                  className="absolute inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-50"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="cancel-assessment-title"
                >
                  <div className="bg-white rounded-3xl p-4 w-full max-w-[335px] shadow-2xl border border-slate-200 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div className="space-y-1">
                        <h4
                          id="cancel-assessment-title"
                          className="text-sm font-extrabold text-slate-900 leading-tight"
                        >
                          Cancel current assessment?
                        </h4>
                        <p className="text-xs text-slate-600 leading-snug">
                          Do you want to cancel the current assessment? Any unsaved symptoms, scans, or notes for this child will be cleared.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPendingExitAssessmentTarget(null)}
                        className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 transition-colors"
                      >
                        Keep Assessing
                      </button>
                      <button
                        type="button"
                        onClick={confirmCancelAssessmentAndNavigate}
                        className="py-2.5 px-3 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors"
                      >
                        {pendingExitAssessmentTarget === 'home'
                          ? 'Yes, Go Home'
                          : 'Yes, Cancel'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Returning Patient Match Confirmation Modal */}
              {pendingIdentityMatch && (
                <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 z-40">
                  {(() => {
                    const { extraction, candidates, selectedIdx } = pendingIdentityMatch;
                    const candidate = candidates[selectedIdx] || candidates[0];
                    const latestVisit = candidate.visits[candidate.visits.length - 1];
                    const matchingCase = cases.find((c) => c.patientId === candidate.patientId);
                    const lastVillage = latestVisit?.village || candidate.village;
                    const lastDate = latestVisit?.date || matchingCase?.date || 'a prior visit';
                    const lastChw =
                      latestVisit?.chwName || matchingCase?.chwName || 'Previous CHW';
                    const lastPost =
                      latestVisit?.outreachPost ||
                      matchingCase?.outreachPost ||
                      getOutreachPostForChw(lastChw, lastVillage);
                    const isCrossChw =
                      lastChw.trim().toLowerCase() !== chwUser.fullName.trim().toLowerCase();

                    return (
                      <div className="bg-white rounded-3xl p-4 w-full max-w-[355px] shadow-2xl border border-slate-200 space-y-3 max-h-[90%] overflow-y-auto">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 text-[#0F4C5C] flex items-center justify-center shrink-0">
                              <UserCheck className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className="text-xs font-extrabold text-slate-900">
                                Returning Patient Match?
                              </h4>
                              <p className="text-[10px] text-slate-500">
                                Confirm before creating or linking ID
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPendingIdentityMatch(null)}
                            aria-label="Edit narration"
                            className="p-1 text-slate-400 hover:text-slate-700"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <p className="text-xs font-semibold text-slate-800 leading-snug">
                          Is this the same{' '}
                          <span className="font-bold text-[#0F4C5C]">
                            {candidate.childName}
                          </span>{' '}
                          ({candidate.gender}, {candidate.age}) who was attended to in{' '}
                          <span className="font-bold">{lastVillage}</span> on{' '}
                          <span className="font-bold tabular-nums">{lastDate}</span> by{' '}
                          <span className="font-bold">CHW {lastChw}</span> ({lastPost})?
                        </p>

                        {isCrossChw && (
                          <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-950 font-medium leading-snug">
                            Cross-Outreach Post Continuity: Previously attended by CHW{' '}
                            <strong>{lastChw}</strong> ({lastPost}). Linking adds today&apos;s visit under CHW{' '}
                            <strong>{chwUser.fullName}</strong> ({chwUser.outreachPost}).
                          </div>
                        )}

                        {candidates.length > 1 && (
                          <div className="flex flex-wrap gap-1">
                            {candidates.map((cand, idx) => (
                              <button
                                key={cand.patientId}
                                type="button"
                                onClick={() =>
                                  setPendingIdentityMatch((prev) =>
                                    prev ? { ...prev, selectedIdx: idx } : null
                                  )
                                }
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                                  idx === selectedIdx
                                    ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                {cand.childName} ({cand.village.replace(' Village', '')})
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {candidate.childName} · {candidate.gender} · {candidate.age}
                              </p>
                              <p className="text-[10px] font-mono text-teal-800">
                                {candidate.patientId}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedPatientHistory(candidate)}
                              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-700 hover:bg-slate-100 shrink-0 flex items-center gap-1"
                            >
                              <History className="w-3 h-3" />
                              History ({candidate.visits.length})
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            Guardian: {candidate.guardian} · {candidate.village}
                          </p>
                          {latestVisit && (
                            <p className="text-[10px] text-slate-500 leading-snug pt-1 border-t border-slate-200">
                              Last visit ({latestVisit.date} · CHW {lastChw}): {latestVisit.classification}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2 pt-1">
                          <button
                            type="button"
                            onClick={() => applyExtractedProfile(extraction, candidate)}
                            className="w-full py-2.5 px-3 rounded-2xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center justify-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4 text-teal-300 shrink-0" />
                            Yes, Same Child — Add to History
                          </button>

                          <button
                            type="button"
                            onClick={() => applyExtractedProfile(extraction, 'force-new')}
                            className="w-full py-2.5 px-3 rounded-2xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
                          >
                            No, Different Child — Create New Patient ID
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Bottom Home Indicator */}
              <div className="bg-white py-2 flex justify-center">
                <div className="w-28 h-1 bg-slate-300 rounded-full" />
              </div>
            </div>
          </section>
        )}

        {/* RIGHT PANE: KASAKULA RURAL HEALTH CENTRE & DHO DASHBOARD */}
        {(viewMode === 'split' || viewMode === 'facility') && (
          <section
            className={`${viewMode === 'split' ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4 print:col-span-12`}
          >
            {/* Facility Header & KPI Strip */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-4 print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900">
                      Kasakula Rural Health Centre
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      National → Northern Province → Kasama DHO → Kasakula RHC → Outreach Posts · {catTime}
                    </p>
                  </div>
                </div>

                {/* Facility Tabs */}
                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setFacilityTab('referrals')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      facilityTab === 'referrals'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
                    Referrals ({referredCases.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacilityTab('maternal')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      facilityTab === 'maternal'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Baby className="w-3.5 h-3.5 text-[#0F4C5C]" />
                    Maternal &amp; ANC ({maternalProfiles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacilityTab('analytics')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      facilityTab === 'analytics'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                    Charts &amp; Directory
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacilityTab('waterpoints')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      facilityTab === 'waterpoints'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5 text-[#0F4C5C]" />
                    Water Points
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacilityTab('dhis2')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      facilityTab === 'dhis2'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-700" />
                    DHIS2 &amp; Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacilityTab('safeguarding')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      facilityTab === 'safeguarding'
                        ? 'bg-purple-900 text-white shadow-xs'
                        : 'text-purple-800 hover:bg-purple-100'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    MCDSS ({welfareAlerts.length})
                  </button>
                </div>
              </div>

              {/* 4-Metric KPI Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-xs font-medium text-slate-600">Children Attended</span>
                  <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    {childrenAttendedCount}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-teal-50/70 border border-teal-200">
                  <span className="text-xs font-medium text-teal-800">Conditions Detected</span>
                  <p className="text-xl font-bold text-teal-900 mt-0.5 tabular-nums">
                    {totalConditionsDetected}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200">
                  <span className="text-xs font-medium text-rose-700">Incoming Referrals</span>
                  <p className="text-xl font-bold text-rose-700 mt-0.5 tabular-nums">
                    {referredCases.filter((c) => c.status === 'Pending Facility Arrival').length}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                  <span className="text-xs font-medium text-emerald-700">CHW Follow-Ups</span>
                  <p className="text-xl font-bold text-emerald-700 mt-0.5 tabular-nums">
                    {referredCases.filter((c) => c.status === 'Attended - Follow-up Needed').length}
                  </p>
                </div>
              </div>
            </div>

            {/* TAB 1: INCOMING REFERRALS & TELE-CONSULT SENSE-CHECKS */}
            {facilityTab === 'referrals' && (
              <div className="space-y-3">
                {pendingTeleConsultCases.length > 0 && (
                  <div className="rounded-3xl bg-indigo-50 border-2 border-indigo-300 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <h3 className="text-xs sm:text-sm font-extrabold text-indigo-950 flex items-center gap-1.5">
                          <Stethoscope className="w-4 h-4 text-indigo-700 shrink-0" />
                          CHW Tele-Consult Sense-Checks Awaiting Clinician Review ({pendingTeleConsultCases.length})
                        </h3>
                        <p className="text-[11px] text-indigo-900 leading-snug">
                          CHWs flagged clinical doubt on AURA&apos;s automated finding and held treatment stock pending your rapid confirmation or override.
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {pendingTeleConsultCases.map((tcCase) => (
                        <div
                          key={`tc-queue-${tcCase.id}`}
                          className="rounded-2xl bg-white border border-indigo-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-bold text-slate-900">
                              {tcCase.childName} ({tcCase.age}) ·{' '}
                              <span className="text-indigo-700">{tcCase.teleConsult?.doubtArea}</span>
                            </p>
                            <p className="text-[11px] text-slate-600">
                              AURA Dx: <strong>{tcCase.classification}</strong> · CHW Doubt: {tcCase.teleConsult?.chwQuestion}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {tcCase.village} · CHW {tcCase.chwName} ({tcCase.outreachPost}) · {tcCase.teleConsult?.requestedAt}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setConsultCaseForReview(tcCase)}
                            className="px-3.5 py-2 rounded-xl bg-indigo-700 text-white text-xs font-bold hover:bg-indigo-800 transition-colors shrink-0 flex items-center gap-1.5"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            Review &amp; Sense-Check
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {overdueReferrals.length > 0 && (
                  <div className="rounded-3xl bg-rose-50 border border-rose-300 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
                          <h3 className="text-xs sm:text-sm font-extrabold text-rose-900">
                            Automated 2-Day Overdue Referral Alert ({overdueReferrals.length}{' '}
                            {overdueReferrals.length === 1 ? 'Child' : 'Children'} Not Reached Facility)
                          </h3>
                        </div>
                        <p className="text-[11px] text-rose-900 leading-snug">
                          These referred children have not been recorded as arriving at Kasakula RHC within 48 hours. CHW &amp; facility alerted · DHO escalation email target: <strong>wonganii@wong-zulu.guru</strong>.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleSendOverdueDhoEmailNow}
                        disabled={overdueEmailSending}
                        className="px-3 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 transition-colors flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {overdueEmailSending
                          ? 'Sending DHO Alert...'
                          : overdueEmailSentDay === todayIsoDate
                            ? 'Re-send DHO Email'
                            : 'Email DHO Alert Now'}
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {overdueReferrals.map(({ caseItem, daysElapsed }) => (
                        <div
                          key={`overdue-${caseItem.id}`}
                          className="rounded-2xl bg-white/90 border border-rose-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900">
                              {caseItem.childName} ({caseItem.age}) ·{' '}
                              <span className="text-rose-700">{daysElapsed} days overdue</span>
                            </p>
                            <p className="text-[11px] text-slate-600">
                              Referred {caseItem.date} · {caseItem.village} · CHW {caseItem.chwName} ({caseItem.outreachPost})
                            </p>
                          </div>
                          <span className="text-[10px] font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded-lg">
                            Pending Facility Arrival
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {referredCases.length === 0 ? (
                  <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-sm text-slate-500">
                    No urgent referrals or tele-consult sense-checks currently queued at Kasakula Rural Health Centre.
                  </div>
                ) : (
                  referredCases.map((refCase) => {
                    const daysElapsed = getDaysElapsedSinceIsoDate(refCase.date, todayIsoDate);
                    const isOverdue2Days = overdueReferralIdSet.has(refCase.id);
                    const tc = refCase.teleConsult;
                    return (
                    <div
                      key={refCase.id}
                      className={`bg-white rounded-3xl p-4 sm:p-5 border space-y-3 ${
                        tc?.status === 'Awaiting Clinician Review'
                          ? 'border-indigo-300 ring-1 ring-indigo-200'
                          : isOverdue2Days
                            ? 'border-rose-300 ring-1 ring-rose-200'
                            : 'border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">
                              {refCase.childName} ({refCase.gender} · {refCase.age})
                            </h3>
                            <span className="text-xs font-mono font-semibold text-indigo-700">
                              {refCase.patientId}
                            </span>
                            {tc && (
                              <span className="text-[10px] font-extrabold text-indigo-900 bg-indigo-100 border border-indigo-300 px-2 py-0.5 rounded-md">
                                TELE-CONSULT · {tc.status}
                              </span>
                            )}
                            {isOverdue2Days && (
                              <span className="text-[10px] font-extrabold text-rose-800 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded-md tabular-nums">
                                OVERDUE · {daysElapsed}d (&ge;48h)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {refCase.id} · {refCase.date} · {refCase.village} · CHW {refCase.chwName} (
                            {refCase.outreachPost}) · {refCase.timestamp}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              const rec = patientRecords.find(
                                (p) => p.patientId === refCase.patientId
                              );
                              if (rec) setSelectedPatientHistory(rec);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors"
                          >
                            <History className="w-3.5 h-3.5" /> History
                          </button>
                          <span
                            className={`text-xs font-bold ${
                              refCase.status === 'Pending Facility Arrival'
                                ? 'text-rose-700'
                                : refCase.status === 'Attended - Follow-up Needed'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {refCase.status}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs space-y-1">
                        <p className="font-bold text-slate-800">{refCase.classification}</p>
                        {refCase.dangerSigns.length > 0 && (
                          <p className="font-semibold text-rose-700">
                            Danger signs: {refCase.dangerSigns.join(' · ')}
                          </p>
                        )}
                        {tc && (
                          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-2.5 text-[11px] space-y-1">
                            <p className="font-bold text-indigo-950">
                              CHW Doubt ({tc.doubtArea}): {tc.chwQuestion}
                            </p>
                            <p className="text-slate-600">{tc.auraMetricsSummary}</p>
                            {tc.clinicianDecision && (
                              <p className="font-semibold text-indigo-800">
                                Clinician Decision: {tc.clinicianDecision}
                                {tc.clinicianReply ? ` — ${tc.clinicianReply}` : ''}
                              </p>
                            )}
                          </div>
                        )}
                        {refCase.malariaTravelStatus && (
                          <p className="text-[11px] font-semibold text-amber-800">
                            Malaria Surveillance: {refCase.malariaTravelStatus}
                            {refCase.malariaTravelDestination
                              ? ` (${refCase.malariaTravelDestination})`
                              : ''}
                          </p>
                        )}
                        {refCase.caregiverConsent && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            Caregiver Digital &amp; AI Triage Consent: Confirmed
                            {refCase.consentTimestamp ? ` (${refCase.consentTimestamp})` : ''}
                          </p>
                        )}
                      </div>

                      {(refCase.facilityNotes ||
                        refCase.followUpAudioOrder ||
                        refCase.delayedArrivalReason) && (
                        <div className="pt-2 border-t border-slate-100 text-xs space-y-1.5">
                          {refCase.delayedArrivalReason && (
                            <p className="text-amber-800 font-medium">
                              <span className="font-bold">
                                Delayed Arrival
                                {typeof refCase.arrivalDaysElapsed === 'number'
                                  ? ` (${refCase.arrivalDaysElapsed}d)`
                                  : ''}
                                :
                              </span>{' '}
                              {refCase.delayedArrivalReason}
                              {refCase.delayedArrivalOtherNote
                                ? ` — ${refCase.delayedArrivalOtherNote}`
                                : ''}
                            </p>
                          )}
                          {refCase.facilityNotes && (
                            <p className="text-slate-700">
                              <span className="font-bold text-slate-900">
                                Kasakula RHC Treatment:
                              </span>{' '}
                              {refCase.facilityNotes}
                            </p>
                          )}
                          {refCase.followUpInstructions.length > 0 && (
                            <p className="text-emerald-800 font-medium">
                              <span className="font-bold">CHW Follow-Up Orders:</span>{' '}
                              {refCase.followUpInstructions.join(' · ')}
                              {refCase.followUpValidation?.overriddenByStaff && (
                                <span className="ml-1.5 text-[10px] font-bold text-amber-800">
                                  (Staff confirmed override)
                                </span>
                              )}
                            </p>
                          )}
                          {refCase.followUpAudioOrder && (
                            <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-2 space-y-1">
                              <span className="text-[11px] font-bold text-teal-900 flex items-center gap-1">
                                <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                                CHW Voice Order ({refCase.followUpAudioOrder.languageLabel} ·{' '}
                                {refCase.followUpAudioOrder.durationSec}s)
                              </span>
                              <audio
                                controls
                                src={refCase.followUpAudioOrder.dataUrl}
                                className="w-full h-8"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap justify-end gap-2">
                        {tc && (
                          <button
                            type="button"
                            onClick={() => setConsultCaseForReview(refCase)}
                            className="px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-300 text-indigo-900 text-xs font-bold hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
                          >
                            <Stethoscope className="w-3.5 h-3.5 text-indigo-700" />
                            {tc.status === 'Awaiting Clinician Review'
                              ? 'Sense-Check & Reply to CHW'
                              : 'Edit Sense-Check'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAttendingCase(refCase);
                            setFacilityTreatmentInput(refCase.facilityNotes || '');
                            setFacilityFollowUpInput(refCase.followUpInstructions.join('\n'));
                            setFacilityFollowUpAudio(refCase.followUpAudioOrder || null);
                            setFollowUpValidationWarning(null);
                            setDelayedArrivalReason(refCase.delayedArrivalReason || '');
                            setDelayedArrivalOtherNote(refCase.delayedArrivalOtherNote || '');
                            setDelayedArrivalError('');
                          }}
                          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors flex items-center gap-1.5"
                        >
                          <Stethoscope className="w-4 h-4" />
                          {refCase.status === 'Pending Facility Arrival'
                            ? 'Attend & Send Follow-Up to CHW'
                            : 'Update Treatment & Follow-Up'}
                        </button>
                      </div>
                    </div>
                  );
                  })
                )}
              </div>
            )}

            {/* TAB 2: ANALYTICS & PATIENT DIRECTORY */}
            {facilityTab === 'analytics' && (
              <div className="space-y-4">
                <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Droplets className="w-4 h-4 text-[#0F4C5C]" />
                      <div>
                        <h4 className="text-xs font-bold text-slate-800">
                          7-Day Diarrhoea &amp; Water-Point Outbreak Monitor
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Level 5 Outreach Post → Village hierarchy · Alerts wonganii@wong-zulu.guru when ≥5 cases occur in a village within 1 week
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {CHW_ACCOUNTS.map((acc) => {
                      const todayIso = new Date().toISOString().slice(0, 10);
                      const baseVillages = OUTREACH_POST_VILLAGES[acc.outreachPost] || [];
                      const observedVillages = cases
                        .filter((c) => c.outreachPost === acc.outreachPost)
                        .map((c) => normalizeVillageName(c.village));
                      const postVillages = Array.from(
                        new Set([...baseVillages, ...observedVillages])
                      );
                      const villageStats = postVillages.map((village) => {
                        const { count } = countWeeklyDiarrhoeaInVillage(
                          cases,
                          village,
                          todayIso,
                          acc.outreachPost
                        );
                        return { village, count, alertTriggered: count >= 5 };
                      });
                      const postTotalCases = villageStats.reduce((sum, v) => sum + v.count, 0);
                      const postHasAlert = villageStats.some((v) => v.alertTriggered);

                      return (
                        <div
                          key={acc.outreachPost}
                          className={`rounded-2xl border p-3 space-y-2.5 ${
                            postHasAlert
                              ? 'border-amber-300 bg-amber-50/40'
                              : 'border-slate-200 bg-slate-50/50'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                {acc.outreachPost}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">
                                CHW {acc.fullName} · {postVillages.length}{' '}
                                {postVillages.length === 1 ? 'village' : 'villages'}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-bold tabular-nums shrink-0 ${
                                postHasAlert ? 'text-rose-700' : 'text-slate-700'
                              }`}
                            >
                              {postTotalCases} {postTotalCases === 1 ? 'case' : 'cases'} (7d)
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {villageStats.map(({ village, count, alertTriggered }) => {
                              const alertKey = `${acc.outreachPost}::${village}`;
                              const isSent = Boolean(
                                silentWaterAlertSentVillages[alertKey] ||
                                  silentWaterAlertSentVillages[village]
                              );
                              return (
                                <div
                                  key={village}
                                  className={`p-2.5 rounded-xl border space-y-1 ${
                                    alertTriggered
                                      ? 'bg-amber-50 border-amber-300'
                                      : 'bg-white border-slate-200'
                                  }`}
                                >
                                  <p className="text-[11px] font-bold text-slate-800 truncate">
                                    {village}
                                  </p>
                                  <p
                                    className={`text-sm font-extrabold tabular-nums ${
                                      alertTriggered ? 'text-rose-700' : 'text-slate-900'
                                    }`}
                                  >
                                    {count} / 5 cases
                                  </p>
                                  {alertTriggered ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSilentWaterAlertSentVillages((prev) => ({
                                          ...prev,
                                          [alertKey]: false,
                                        }));
                                        setEmailAlertQueue((prev) => [
                                          ...prev,
                                          createWaterPointAlertPayload(
                                            village,
                                            count,
                                            todayIso,
                                            acc.outreachPost
                                          ),
                                        ]);
                                      }}
                                      className={`w-full py-1 px-2 rounded-lg text-white text-[10px] font-bold transition-colors ${
                                        isSent
                                          ? 'bg-emerald-700 hover:bg-emerald-800'
                                          : 'bg-amber-600 hover:bg-amber-700'
                                      }`}
                                    >
                                      {emailAlertQueue.some(
                                        (a) =>
                                          a.alertType === 'diarrhoea_outbreak' &&
                                          a.village === village &&
                                          a.status === 'sending'
                                      )
                                        ? 'Sending Silently...'
                                        : isSent
                                          ? 'Alert Sent Silently'
                                          : 'Send Water Alert'}
                                    </button>
                                  ) : (
                                    <p className="text-[10px] text-slate-500">Below threshold</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <AnalyticsChartsBlock
                  compact={false}
                  cases={cases}
                  patientRecords={patientRecords}
                  activeFilter={facilityChartFilter}
                  onSelectFilter={setFacilityChartFilter}
                  onSelectPatientHistory={setSelectedPatientHistory}
                />

                <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">
                        Kasakula Catchment Patient Directory
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Search by child name, village, outreach post, or persistent Patient ID
                      </p>
                    </div>
                    <div className="relative w-full sm:w-72">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={facilitySearchQuery}
                        onChange={(e) => setFacilitySearchQuery(e.target.value)}
                        placeholder="Search name, post or AURA-2026-..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                          <th className="py-2 pr-2">Patient ID</th>
                          <th className="py-2 px-2">Child &amp; Age</th>
                          <th className="py-2 px-2">Village</th>
                          <th className="py-2 px-2">Outreach Post</th>
                          <th className="py-2 px-2 text-right">Visits</th>
                          <th className="py-2 pl-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filterPatientDirectory(facilitySearchQuery).length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-slate-500">
                              No patients match &ldquo;{facilitySearchQuery}&rdquo;.
                            </td>
                          </tr>
                        ) : (
                          filterPatientDirectory(facilitySearchQuery).map((rec) => (
                            <tr key={rec.patientId} className="hover:bg-slate-50">
                              <td className="py-2.5 pr-2 font-mono text-[11px] font-semibold text-indigo-700 tabular-nums">
                                {rec.patientId}
                              </td>
                              <td className="py-2.5 px-2 font-bold text-slate-900">
                                <div>
                                  {rec.childName}{' '}
                                  <span className="font-normal text-slate-500">
                                    ({rec.gender} · {rec.age})
                                  </span>
                                </div>
                                <div className="text-[10px] font-medium text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span
                                    className={
                                      rec.birthCertificateStatus === 'Not Registered'
                                        ? 'text-amber-700 font-semibold'
                                        : rec.birthCertificateStatus ===
                                            'Registered (Certificate Issued)'
                                          ? 'text-emerald-700 font-semibold'
                                          : ''
                                    }
                                  >
                                    Birth Reg: {rec.birthCertificateStatus || 'Unrecorded'}
                                  </span>
                                  {isSchoolGoingAge(undefined, rec.age) && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span
                                        className={
                                          rec.schoolGoingStatus === 'Not Attending School'
                                            ? 'text-rose-700 font-bold'
                                            : 'text-slate-600'
                                        }
                                      >
                                        {rec.schoolGoingStatus || 'School Unchecked'}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-slate-600">{rec.village}</td>
                              <td className="py-2.5 px-2 text-slate-600">
                                {getPatientOutreachPost(rec)}
                              </td>
                              <td className="py-2.5 px-2 font-bold text-slate-800 text-right tabular-nums">
                                {rec.visits.length}
                              </td>
                              <td className="py-2.5 pl-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPatientHistory(rec)}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[11px] hover:bg-indigo-100 transition-colors"
                                >
                                  View History
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2B: CATCHMENT WATER POINTS MAP (mWater Integration) */}
            {facilityTab === 'waterpoints' && (
              <WaterPointsMapPanel
                waterPoints={waterPoints}
                cases={cases}
                patientRecords={patientRecords}
                onUpdateWaterPointStatus={(wpId, nextStatus: WaterPointStatus) => {
                  const existingWp = waterPoints.find((w) => w.id === wpId);
                  if (!existingWp) return;
                  const updatedWp: WaterPoint = {
                    ...existingWp,
                    status: nextStatus,
                    ecoliRisk:
                      nextStatus === 'Contaminated'
                        ? 'High (Contaminated)'
                        : nextStatus === 'Functional'
                          ? 'Low / Safe'
                          : 'Dry / Non-Flowing',
                    lastInspected: new Date().toISOString().slice(0, 10),
                  };
                  setWaterPoints((prev) =>
                    prev.map((wp) => (wp.id === wpId ? updatedWp : wp))
                  );
                  if (cloudUser && cloudWorkspaceState?.authorized) {
                    void upsertCloudWaterPoint(
                      cloudWorkspaceState.workspaceId,
                      cloudUser.uid,
                      updatedWp
                    ).catch((e) => setCloudSyncError(String(e)));
                  }
                }}
                onAddWaterPoint={(newWp) => {
                  setWaterPoints((prev) => [newWp, ...prev]);
                  if (cloudUser && cloudWorkspaceState?.authorized) {
                    void upsertCloudWaterPoint(
                      cloudWorkspaceState.workspaceId,
                      cloudUser.uid,
                      newWp
                    ).catch((e) => setCloudSyncError(String(e)));
                  }
                }}
                onSyncFromMWater={(syncedPoints) => {
                  setWaterPoints(syncedPoints);
                  if (cloudUser && cloudWorkspaceState?.authorized) {
                    syncedPoints.forEach((wp) => {
                      void upsertCloudWaterPoint(
                        cloudWorkspaceState.workspaceId,
                        cloudUser.uid,
                        wp
                      ).catch((e) => setCloudSyncError(String(e)));
                    });
                  }
                }}
              />
            )}

            {/* TAB 2A: MATERNAL HEALTH, MMS & PRE-BIRTH STUNTING PREVENTION */}
            {facilityTab === 'maternal' && (
              <FacilityMaternalPanel
                maternalProfiles={maternalProfiles}
                patientRecords={patientRecords}
                stock={stock}
                onSelectChildPatient={(child) => setSelectedPatientHistory(child)}
              />
            )}

            {/* TAB 2C: DHIS2 VERIFICATION & OUTREACH POST PRINT REGISTER */}
            {facilityTab === 'dhis2' && (
              <Dhis2RegisterPanel
                cases={cases}
                maternalProfiles={maternalProfiles}
                stock={stock}
                waterPoints={waterPoints}
                welfareAlerts={welfareAlerts}
                registerScans={registerScans}
                onUpdateRegisterScanVerification={handleUpdateRegisterScanVerification}
                isGmailConnected={isGmailConnected}
                lastWeeklyReportSentWeek={lastWeeklyReportSentWeek}
                weeklyReportSending={weeklyReportSending}
                onSendWeeklyReportEmail={handleSendWeeklyReportEmailNow}
                lastMonthlyReportSentMonth={lastMonthlyReportSentMonth}
                monthlyReportSending={monthlyReportSending}
                onSendMonthlyReportEmail={handleSendMonthlyReportEmailNow}
                onUpdateCaseVerification={(caseId, status, verifiedBy) => {
                  const verifiedAt = `${new Date().toISOString().slice(0, 10)} ${catTime}`;
                  setCases((prev) =>
                    prev.map((c) =>
                      c.id === caseId
                        ? {
                            ...c,
                            dhis2SyncStatus: status,
                            dhis2VerifiedBy: verifiedBy,
                            dhis2VerifiedAt: verifiedAt,
                          }
                        : c
                    )
                  );
                  if (cloudUser && cloudWorkspaceState?.authorized) {
                    void updateCloudCaseDhis2(cloudWorkspaceState.workspaceId, caseId, {
                      dhis2SyncStatus: status,
                      dhis2VerifiedBy: verifiedBy,
                      dhis2VerifiedAt: verifiedAt,
                    }).catch((e) => setCloudSyncError(String(e)));
                  }
                }}
                onVerifyAllFiltered={(caseIds, verifiedBy) => {
                  const idSet = new Set(caseIds);
                  const verifiedAt = `${new Date().toISOString().slice(0, 10)} ${catTime}`;
                  setCases((prev) =>
                    prev.map((c) =>
                      idSet.has(c.id)
                        ? {
                            ...c,
                            dhis2SyncStatus: 'Verified · Ready for DHIS2',
                            dhis2VerifiedBy: verifiedBy,
                            dhis2VerifiedAt: verifiedAt,
                          }
                        : c
                    )
                  );
                  if (cloudUser && cloudWorkspaceState?.authorized) {
                    caseIds.forEach((caseId) => {
                      void updateCloudCaseDhis2(cloudWorkspaceState.workspaceId, caseId, {
                        dhis2SyncStatus: 'Verified · Ready for DHIS2',
                        dhis2VerifiedBy: verifiedBy,
                        dhis2VerifiedAt: verifiedAt,
                      }).catch((e) => setCloudSyncError(String(e)));
                    });
                  }
                }}
              />
            )}

            {/* TAB 3: MCDSS SOCIAL WELFARE VAULT */}
            {facilityTab === 'safeguarding' && (
              <div className="bg-purple-950 text-white rounded-3xl p-5 border border-purple-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-purple-300">
                      Restricted Access · MCDSS Social Welfare Only
                    </span>
                    <h3 className="text-base font-bold">
                      Anonymous Child Protection Alerts (Kasama)
                    </h3>
                  </div>
                  <Lock className="w-5 h-5 text-purple-300" />
                </div>

                {welfareAlerts.length === 0 ? (
                  <p className="text-xs text-purple-200 bg-purple-900/50 p-4 rounded-2xl border border-purple-800">
                    No active alerts. Run a bruise assessment on the CHW app (for example, Case C: Lubuto) to test anonymous MCDSS dispatch and device purge.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {welfareAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="p-3.5 rounded-2xl bg-purple-900/80 border border-purple-700 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-bold text-purple-200 tabular-nums">
                          <span>
                            Alert #{alert.id} ·{' '}
                            {alert.alertCategory === 'educational_neglect'
                              ? 'Educational Neglect (Free Education Law)'
                              : 'TEN-4 Physical Safeguarding'}
                          </span>
                          <span>{alert.timestamp}</span>
                        </div>
                        <p>
                          <strong>Village:</strong> {alert.village} · <strong>Child Age:</strong>{' '}
                          {alert.childAge}
                        </p>
                        <p>
                          {alert.alertCategory === 'educational_neglect' ? (
                            <>
                              <strong>Reported Reason:</strong>{' '}
                              {alert.neglectReason || alert.bruiseStage}
                            </>
                          ) : (
                            <>
                              <strong>Location &amp; Bruise Stage:</strong> {alert.bruiseLocation}{' '}
                              — {alert.bruiseStage}{' '}
                              {alert.patterned ? '(Patterned Mark Flagged)' : ''}
                            </>
                          )}
                        </p>
                        <p className="text-[11px] text-emerald-300 font-semibold pt-1">
                          ✓ {alert.status}{' '}
                          {alert.alertCategory !== 'educational_neglect'
                            ? '(Purged from CHW device)'
                            : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      <PatientHistoryModal
        patient={selectedPatientHistory}
        onClose={() => setSelectedPatientHistory(null)}
        onUpdateChildRights={handleUpdateChildRights}
      />

      <AttendReferralModal
        attendingCase={attendingCase}
        treatmentInput={facilityTreatmentInput}
        followUpInput={facilityFollowUpInput}
        audioOrder={facilityFollowUpAudio}
        validationWarning={followUpValidationWarning}
        isValidating={isValidatingFollowUp}
        delayedArrivalReason={delayedArrivalReason}
        delayedArrivalOtherNote={delayedArrivalOtherNote}
        delayedArrivalError={delayedArrivalError}
        onChangeTreatment={setFacilityTreatmentInput}
        onChangeFollowUp={setFacilityFollowUpInput}
        onChangeAudioOrder={setFacilityFollowUpAudio}
        onChangeDelayedArrivalReason={(val) => {
          setDelayedArrivalReason(val);
          if (val !== 'Other (specify)') {
            setDelayedArrivalOtherNote('');
          }
          setDelayedArrivalError('');
        }}
        onChangeDelayedArrivalOtherNote={(val) => {
          setDelayedArrivalOtherNote(val);
          setDelayedArrivalError('');
        }}
        onUseSuggestedFollowUp={(suggested) => {
          setFacilityFollowUpInput(suggested);
          setFollowUpValidationWarning(null);
        }}
        onConfirmSaveAnyway={() => {
          commitFacilityUpdate(
            followUpValidationWarning
              ? { ...followUpValidationWarning, overriddenByStaff: true }
              : undefined
          );
        }}
        onClearValidationWarning={() => setFollowUpValidationWarning(null)}
        onSubmit={handleFacilitySubmitUpdate}
        onClose={() => {
          setAttendingCase(null);
          setFacilityFollowUpAudio(null);
          setFollowUpValidationWarning(null);
          setDelayedArrivalReason('');
          setDelayedArrivalOtherNote('');
          setDelayedArrivalError('');
        }}
      />
      <TeleConsultReviewModal
        consultCase={consultCaseForReview}
        onClose={() => setConsultCaseForReview(null)}
        onSubmitReview={handleSubmitTeleConsultReview}
      />
      {showCloudModal && cloudUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Cloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Cloud Database Sync (Firestore)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Workspace: {cloudWorkspaceState?.workspaceId || DEFAULT_WORKSPACE_ID}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCloudModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close cloud database settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 text-xs space-y-1.5">
              <p>
                <strong>Signed in:</strong> {cloudUser.email}
              </p>
              <p className="break-all">
                <strong>Firebase UID:</strong>{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200 text-[11px]">
                  {cloudUser.uid}
                </code>
              </p>
              <p>
                <strong>Role &amp; Status:</strong>{' '}
                {cloudWorkspaceState?.authorized
                  ? `Authorised (${cloudWorkspaceState.role}) · Live multi-device sync active`
                  : 'Pending facility admin authorisation'}
              </p>
            </div>

            {cloudWorkspaceState?.role === 'admin' && (
              <form
                onSubmit={handleAddStaffSubmit}
                className="bg-teal-50/60 rounded-2xl p-3.5 border border-teal-200 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-teal-900">
                  <Users className="w-3.5 h-3.5" />
                  Authorise Another Staff Device
                </div>
                <input
                  type="email"
                  value={staffFormEmail}
                  onChange={(e) => setStaffFormEmail(e.target.value)}
                  placeholder="Colleague Google email"
                  className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <input
                  type="text"
                  value={staffFormUid}
                  onChange={(e) => setStaffFormUid(e.target.value)}
                  placeholder="Staff Firebase UID (shown in their Cloud Sync prompt)"
                  className="w-full px-3 py-2 rounded-xl border border-teal-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={staffFormRole}
                    onChange={(e) =>
                      setStaffFormRole(e.target.value as 'chw' | 'facility' | 'admin')
                    }
                    className="px-2.5 py-2 rounded-xl border border-teal-200 bg-white text-xs"
                  >
                    <option value="chw">CHW (Outreach Post)</option>
                    <option value="facility">Facility Officer</option>
                    <option value="admin">Catchment Admin</option>
                  </select>
                  <input
                    type="text"
                    value={staffFormPost}
                    onChange={(e) => setStaffFormPost(e.target.value)}
                    placeholder="Outreach Post"
                    className="px-2.5 py-2 rounded-xl border border-teal-200 bg-white text-xs"
                  />
                </div>
                {staffSaveFeedback && (
                  <p className="text-[11px] font-medium text-teal-900">{staffSaveFeedback}</p>
                )}
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors"
                >
                  Authorise Staff UID
                </button>
              </form>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-500">
                Offline writes queue automatically via local cache.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void bootstrapCloudWorkspace(cloudUser)}
                  disabled={isConnectingCloud}
                  className="px-3 py-1.5 rounded-xl border border-teal-200 text-teal-800 text-xs font-semibold hover:bg-teal-50 disabled:opacity-50"
                >
                  {isConnectingCloud ? 'Syncing...' : 'Retry Sync'}
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectCloudSync}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {showChwSyncModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => setShowChwSyncModal(false)}
        >
          <div
            className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 pb-7 sm:pb-5 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Sync &amp; Account</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage cloud sync, alert email, and device data.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowChwSyncModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center"
                aria-label="Close sync and account settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 border-y border-slate-100">
              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">Cloud Database</p>
                  <p className="text-xs text-slate-500 truncate">
                    {cloudUser && cloudWorkspaceState?.authorized
                      ? `Synced · ${cloudUser.email}`
                      : cloudUser && cloudWorkspaceState && !cloudWorkspaceState.authorized
                        ? 'Access pending staff authorisation'
                        : 'Offline local cache active'}
                  </p>
                </div>
                {cloudUser && cloudWorkspaceState?.authorized ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowChwSyncModal(false);
                      setShowCloudModal(true);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold hover:bg-teal-100 transition-colors flex items-center gap-1.5 shrink-0"
                  >
                    <Cloud className="w-3.5 h-3.5 text-teal-700" />
                    Manage
                  </button>
                ) : cloudUser && cloudWorkspaceState && !cloudWorkspaceState.authorized ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowChwSyncModal(false);
                      setShowCloudModal(true);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition-colors flex items-center gap-1.5 shrink-0"
                  >
                    <CloudOff className="w-3.5 h-3.5 text-amber-700" />
                    View UID
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowChwSyncModal(false);
                      void handleConnectCloudSync();
                    }}
                    disabled={isConnectingCloud}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                  >
                    {isConnectingCloud ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F4C5C]" />
                    ) : (
                      <Cloud className="w-3.5 h-3.5 text-[#0F4C5C]" />
                    )}
                    Connect
                  </button>
                )}
              </div>

              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">Gmail Alert Sender</p>
                  <p className="text-xs text-slate-500 truncate">
                    {isGmailConnected
                      ? `Ready · ${gmailUserEmail || 'Google Account'}`
                      : 'Required for silent safeguarding & reports'}
                  </p>
                </div>
                {isGmailConnected ? (
                  <button
                    type="button"
                    onClick={handleDisconnectGmail}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 transition-colors flex items-center gap-1.5 shrink-0"
                  >
                    <Mail className="w-3.5 h-3.5 text-emerald-700" />
                    Sign Out
                  </button>
                ) : (
                  <div className="shrink-0">
                    <GoogleSignInButton
                      compact
                      onClick={() => {
                        setShowChwSyncModal(false);
                        void handleConnectGmail();
                      }}
                      loading={isConnectingGmail}
                    />
                  </div>
                )}
              </div>

              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">Local Device Data</p>
                  <p className="text-xs text-slate-500">
                    Reset local view to Kasakula RHC baseline
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowChwSyncModal(false);
                    handleResetDemoData();
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Data
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <PWAInstallButton showLabel />
              <button
                type="button"
                onClick={() => setShowChwSyncModal(false)}
                className="ml-auto min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuraErrorBoundary>
      <AuraAppContent />
      <OfflineIndicator />
    </AuraErrorBoundary>
  );
}
