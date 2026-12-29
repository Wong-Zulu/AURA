import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Baby,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  HeartHandshake,
  HeartPulse,
  Lock,
  Mic,
  MicOff,
  Package,
  Pill,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { SAMPLE_MATERNAL_NARRATIVES, VILLAGES_LIST } from '../data/kasamaData';
import {
  ChwUser,
  DeliveredBabyOutcome,
  DeliveryOutcomeRecord,
  GestationalAgeMethod,
  LanguageCode,
  MaternalNarrativeExtraction,
  MaternalProfile,
  MaternalTask,
  PatientRecord,
  PendingEmailAlert,
  PregnancyHomeVisitRecord,
  PregnancyRiskFactors,
  StockItem,
  UnknownGaReason,
} from '../types/aura';
import {
  calculatePregnancyDates,
  createMaternalDangerSignEmailPayload,
  createMaternalDeliveryAlertPayload,
  evaluateNewbornStuntingAndLbw,
  formatShortDate,
  getActiveHighRiskList,
  getActiveMaternalTasks,
  getAvailablePncMilestones,
  getTailoredPregnancyCounseling,
  getWeeksPregnantNow,
  MATERNAL_POSTNATAL_DANGER_SIGNS,
  NEWBORN_DANGER_SIGNS,
  parseMaternalNarrativeLocally,
  PREGNANCY_DANGER_SIGNS,
} from '../utils/maternalEngine';
import { generateNewPatientId, normalizeVillageName } from '../utils/clinicalEngine';
import { sanitizeNarrativeForCloud } from '../utils/piiSanitizer';

interface SpeechRecInstance {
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

interface MaternalHealthModuleProps {
  chwUser: ChwUser;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  maternalProfiles: MaternalProfile[];
  patientRecords: PatientRecord[];
  stock: StockItem[];
  onSaveMaternalProfile: (profile: MaternalProfile, mmsBottlesDispensedNow?: number) => void;
  onCreateNewbornPatients: (newborns: PatientRecord[]) => void;
  onQueueEmailAlert: (alert: PendingEmailAlert) => void;
  zambiaDpaEdgeMode?: boolean;
}

type MaternalSubView =
  | 'tasks'
  | 'directory'
  | 'profile'
  | 'register'
  | 'home_visit'
  | 'danger_sign_check'
  | 'anc_reminder'
  | 'danger_followup'
  | 'delivery';

function YesNoToggle({
  label,
  value,
  onChange,
  dangerHighlight,
}: {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
  dangerHighlight?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
        value && dangerHighlight
          ? 'bg-rose-50 border-rose-300 text-rose-950'
          : 'bg-white border-slate-200 text-slate-800'
      }`}
    >
      <span className="font-medium leading-snug">{label}</span>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition-colors ${
            value
              ? dangerHighlight
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          Yes
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition-colors ${
            !value
              ? 'bg-slate-800 text-white border-slate-800'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
        >
          No
        </button>
      </div>
    </div>
  );
}

function MaternalAudioInputCard({
  mode,
  language,
  onLanguageChange,
  onExtracted,
  zambiaDpaEdgeMode = false,
}: {
  mode: 'registration' | 'visit' | 'delivery';
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onExtracted: (result: MaternalNarrativeExtraction, rawText: string) => void;
  zambiaDpaEdgeMode?: boolean;
}) {
  const [text, setText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [micNote, setMicNote] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedNote, setExtractedNote] = useState('');
  const recRef = useRef<SpeechRecInstance | null>(null);

  const matchingSamples = SAMPLE_MATERNAL_NARRATIVES.filter((s) => s.mode === mode);

  const toggleMic = () => {
    if (isRecording) {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      setIsRecording(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setMicNote('Voice dictation is unavailable in this browser. Type or load a sample narration below.');
      return;
    }

    try {
      setMicNote('');
      const rec = new Ctor();
      rec.lang = language === 'en' ? 'en-ZM' : 'en-US';
      rec.interimResults = true;
      rec.continuous = true;
      rec.onstart = () => setIsRecording(true);
      rec.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i += 1) {
          const piece = event.results[i]?.[0]?.transcript?.trim();
          if (piece) parts.push(piece);
        }
        if (parts.length > 0) setText(parts.join(' ').trim());
      };
      rec.onerror = (event) => {
        setIsRecording(false);
        setMicNote(
          event.error === 'not-allowed'
            ? 'Microphone blocked. Allow mic permission or type narration.'
            : 'Speech recognition paused. Type or load a sample below.'
        );
      };
      rec.onend = () => setIsRecording(false);
      recRef.current = rec;
      rec.start();
    } catch {
      setIsRecording(false);
      setMicNote('Could not start microphone.');
    }
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_MATERNAL_NARRATIVES.find((s) => s.id === sampleId);
    if (!sample) return;
    if (language === 'bemba') setText(sample.bemba);
    else if (language === 'nyanja') setText(sample.nyanja);
    else setText(sample.english);
    setExtractedNote('');
  };

  const handleAnalyze = async () => {
    if (!text.trim()) {
      setMicNote('Speak or enter maternal visit notes first.');
      return;
    }
    setIsExtracting(true);
    setMicNote('');
    const localIdentity = parseMaternalNarrativeLocally(text.trim(), mode);
    if (zambiaDpaEdgeMode) {
      setExtractedNote(`${localIdentity.englishSummary} (On-Device Edge AI · Zero Cloud Egress)`);
      onExtracted(localIdentity, text.trim());
      setIsExtracting(false);
      return;
    }

    const { sanitizedText } = sanitizeNarrativeForCloud(text.trim(), {
      knownNames: [localIdentity.womanName, localIdentity.babyName],
      knownVillages: [localIdentity.village],
    });

    try {
      const resp = await fetch('/api/aura/parse-maternal-narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ narrativeText: sanitizedText, language, mode }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { data?: MaternalNarrativeExtraction };
        if (json?.data) {
          const merged: MaternalNarrativeExtraction = {
            ...json.data,
            womanName: localIdentity.womanName || json.data.womanName,
            village: localIdentity.village || json.data.village,
            babyName: localIdentity.babyName || json.data.babyName,
          };
          setExtractedNote(merged.englishSummary || 'Extracted via PII-Stripped Cloud Assist.');
          onExtracted(merged, text.trim());
          setIsExtracting(false);
          return;
        }
      }
      setExtractedNote(`${localIdentity.englishSummary} (Offline MoH rules)`);
      onExtracted(localIdentity, text.trim());
    } catch {
      setExtractedNote(`${localIdentity.englishSummary} (Offline MoH rules)`);
      onExtracted(localIdentity, text.trim());
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-teal-50/70 border border-teal-200 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[#0F4C5C] flex items-center gap-1.5">
          <Mic className="w-3.5 h-3.5" />
          Voice / Audio Narration ({language === 'en' ? 'English' : language === 'bemba' ? 'Icibemba' : 'Cinyanja'})
        </span>
        <div className="flex items-center gap-1">
          {(['en', 'bemba', 'nyanja'] as LanguageCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onLanguageChange(code)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                language === code
                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {code === 'en' ? 'EN' : code === 'bemba' ? 'BEM' : 'NYA'}
            </button>
          ))}
        </div>
      </div>

      <textarea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tap Speak or describe age/weeks, MMS bottles, danger signs, or delivery outcome..."
        className="w-full rounded-xl border border-teal-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
      />

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={toggleMic}
          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors ${
            isRecording
              ? 'bg-rose-600 text-white animate-pulse'
              : 'bg-white text-[#0F4C5C] border border-teal-300 hover:bg-teal-100'
          }`}
        >
          {isRecording ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          {isRecording ? 'Stop Mic' : 'Speak'}
        </button>

        <button
          type="button"
          disabled={isExtracting}
          onClick={handleAnalyze}
          className="px-2.5 py-1.5 rounded-xl bg-[#0F4C5C] text-white text-[11px] font-bold flex items-center gap-1 hover:bg-[#0B3945] disabled:opacity-60"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {isExtracting ? 'Filling...' : 'Auto-Fill Form'}
        </button>

        {matchingSamples.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => handleLoadSample(s.id)}
            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            Sample: {s.shortTitle}
          </button>
        ))}
      </div>

      {micNote && <p className="text-[11px] text-amber-800 font-medium">{micNote}</p>}
      {extractedNote && (
        <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
          Auto-filled: {extractedNote}
        </p>
      )}
    </div>
  );
}

export const MaternalHealthModule: React.FC<MaternalHealthModuleProps> = ({
  chwUser,
  language,
  onLanguageChange,
  maternalProfiles,
  patientRecords,
  stock,
  onSaveMaternalProfile,
  onCreateNewbornPatients,
  onQueueEmailAlert,
  zambiaDpaEdgeMode = false,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const mmsStockCount = stock.find((s) => s.sku === 'MMS_UNIMMAP')?.count ?? 0;

  const activeTasks = useMemo(
    () => getActiveMaternalTasks(maternalProfiles, todayIso),
    [maternalProfiles, todayIso]
  );

  const [subView, setSubView] = useState<MaternalSubView>('tasks');
  const [selectedMotherId, setSelectedMotherId] = useState<string | null>(
    maternalProfiles[0]?.id || null
  );
  const [activeTaskContext, setActiveTaskContext] = useState<MaternalTask | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceSearching, setVoiceSearching] = useState(false);
  const searchRecRef = useRef<SpeechRecInstance | null>(null);
  const [statusBanner, setStatusBanner] = useState('');

  const selectedMother = useMemo(
    () => maternalProfiles.find((m) => m.id === selectedMotherId) || null,
    [maternalProfiles, selectedMotherId]
  );

  // ===========================================================================
  // REGISTRATION FORM STATE (PDF Pregnancy Registration)
  // ===========================================================================
  const [regStep, setRegStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [regName, setRegName] = useState('');
  const [regAge, setRegAge] = useState(24);
  const [regVillage, setRegVillage] = useState(chwUser.primaryVillage || 'Chiba Village');
  const [regGaMethod, setRegGaMethod] = useState<GestationalAgeMethod>('weeks');
  const [regLmpDate, setRegLmpDate] = useState('');
  const [regEddDate, setRegEddDate] = useState('');
  const [regWeeks, setRegWeeks] = useState(16);
  const [regMonths, setRegMonths] = useState(4);
  const [regUnknownReason, setRegUnknownReason] =
    useState<UnknownGaReason>('visibly_pregnant');
  const [regPastAncCount, setRegPastAncCount] = useState(0);
  const [regPastAncDates, setRegPastAncDates] = useState<string[]>([]);
  const [regUpcomingKnown, setRegUpcomingKnown] = useState(false);
  const [regUpcomingAncDate, setRegUpcomingAncDate] = useState('');
  const [regRisk, setRegRisk] = useState<PregnancyRiskFactors>({
    isFirstPregnancy: false,
    priorMiscarriagesOrStillbirths: false,
    previousChildbirthDifficulties: false,
    deliveredFourOrMore: false,
    lastBabyUnderOneYear: false,
    heartCondition: false,
    asthma: false,
    highBloodPressure: false,
    diabetes: false,
    otherHighRiskText: '',
  });
  const [regHasOtherRisk, setRegHasOtherRisk] = useState(false);
  const [regDangerMap, setRegDangerMap] = useState<Record<string, boolean>>({});
  const [regLlin, setRegLlin] = useState(true);
  const [regIptp, setRegIptp] = useState(false);
  const [regDeworm, setRegDeworm] = useState(false);
  const [regMmsDaily, setRegMmsDaily] = useState(true);
  const [regMmsBottles, setRegMmsBottles] = useState(1);
  const [regIfaDaily, setRegIfaDaily] = useState(true);
  const [regTt, setRegTt] = useState(false);
  const [regHiv, setRegHiv] = useState(false);
  const [regAudioSummary, setRegAudioSummary] = useState('');

  const resetRegistrationForm = () => {
    setRegStep(1);
    setRegName('');
    setRegAge(24);
    setRegVillage(chwUser.primaryVillage || 'Chiba Village');
    setRegGaMethod('weeks');
    setRegLmpDate('');
    setRegEddDate('');
    setRegWeeks(16);
    setRegMonths(4);
    setRegUnknownReason('visibly_pregnant');
    setRegPastAncCount(0);
    setRegPastAncDates([]);
    setRegUpcomingKnown(false);
    setRegUpcomingAncDate('');
    setRegRisk({
      isFirstPregnancy: false,
      priorMiscarriagesOrStillbirths: false,
      previousChildbirthDifficulties: false,
      deliveredFourOrMore: false,
      lastBabyUnderOneYear: false,
      heartCondition: false,
      asthma: false,
      highBloodPressure: false,
      diabetes: false,
      otherHighRiskText: '',
    });
    setRegHasOtherRisk(false);
    setRegDangerMap({});
    setRegLlin(true);
    setRegIptp(false);
    setRegDeworm(false);
    setRegMmsDaily(true);
    setRegMmsBottles(1);
    setRegIfaDaily(true);
    setRegTt(false);
    setRegHiv(false);
    setRegAudioSummary('');
  };

  // ===========================================================================
  // HOME VISIT / DANGER SIGN CHECK FORM STATE (PDF Pregnancy Home Visit)
  // ===========================================================================
  const [hvStep, setHvStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [hvOutcome, setHvOutcome] = useState<PregnancyHomeVisitRecord['outcomeStatus']>('visited');
  const [hvEventDate, setHvEventDate] = useState(todayIso);
  const [hvTurnTasksOff, setHvTurnTasksOff] = useState(false);
  const [hvUpdateGa, setHvUpdateGa] = useState(false);
  const [hvGaUpdateType, setHvGaUpdateType] = useState<'weeks' | 'edd'>('weeks');
  const [hvNewWeeks, setHvNewWeeks] = useState(24);
  const [hvNewEdd, setHvNewEdd] = useState('');
  const [hvAttendedScheduledAnc, setHvAttendedScheduledAnc] = useState(true);
  const [hvExtraAncCount, setHvExtraAncCount] = useState(0);
  const [hvExtraAncDates, setHvExtraAncDates] = useState<string[]>([]);
  const [hvUpcomingKnown, setHvUpcomingKnown] = useState(false);
  const [hvUpcomingDate, setHvUpcomingDate] = useState('');
  const [hvRiskPatch, setHvRiskPatch] = useState<Partial<PregnancyRiskFactors>>({});
  const [hvOtherRiskText, setHvOtherRiskText] = useState('');
  const [hvDangerMap, setHvDangerMap] = useState<Record<string, boolean>>({});
  const [hvLlin, setHvLlin] = useState(true);
  const [hvMmsDaily, setHvMmsDaily] = useState(true);
  const [hvMmsBottles, setHvMmsBottles] = useState(1);
  const [hvIfaDaily, setHvIfaDaily] = useState(true);
  const [hvDeworm, setHvDeworm] = useState(false);
  const [hvTt, setHvTt] = useState(false);
  const [hvHiv, setHvHiv] = useState(false);
  const [hvAudioSummary, setHvAudioSummary] = useState('');

  const initHomeVisitForMother = (mother: MaternalProfile, dangerSignOnly = false) => {
    setSelectedMotherId(mother.id);
    setHvStep(dangerSignOnly ? 4 : 1);
    setHvOutcome('visited');
    setHvEventDate(todayIso);
    setHvTurnTasksOff(false);
    setHvUpdateGa(false);
    setHvGaUpdateType('weeks');
    setHvNewWeeks(getWeeksPregnantNow(mother, todayIso) ?? 20);
    setHvNewEdd(mother.eddDate || '');
    setHvAttendedScheduledAnc(true);
    setHvExtraAncCount(0);
    setHvExtraAncDates([]);
    setHvUpcomingKnown(false);
    setHvUpcomingDate('');
    setHvRiskPatch({});
    setHvOtherRiskText('');
    const initialDanger: Record<string, boolean> = {};
    for (const ds of PREGNANCY_DANGER_SIGNS) {
      initialDanger[ds] = dangerSignOnly ? false : mother.currentDangerSigns.includes(ds);
    }
    setHvDangerMap(initialDanger);
    setHvLlin(mother.safePregnancyPractices.usesLlin);
    setHvMmsDaily(mother.safePregnancyPractices.takingMmsDaily);
    setHvMmsBottles(0);
    setHvIfaDaily(mother.safePregnancyPractices.takingIronFolateDaily);
    setHvDeworm(mother.safePregnancyPractices.dewormingReceived);
    setHvTt(mother.safePregnancyPractices.ttImmunized);
    setHvHiv(mother.safePregnancyPractices.hivTestedLast3Months);
    setHvAudioSummary('');
    setSubView(dangerSignOnly ? 'danger_sign_check' : 'home_visit');
  };

  // ===========================================================================
  // TASK SPECIFIC COMPLETION STATES (ANC Reminder & Danger Sign Follow-up)
  // ===========================================================================
  const [taskConfirmedBoolean, setTaskConfirmedBoolean] = useState(true);
  const [taskNotes, setTaskNotes] = useState('');

  // ===========================================================================
  // DELIVERY WORKFLOW FORM STATE (PDF Delivery.pdf)
  // ===========================================================================
  const [delStep, setDelStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [delWomanCond, setDelWomanCond] =
    useState<'Alive and well' | 'Alive and unwell' | 'Deceased'>('Alive and well');
  const [delWomanDeathDate, setDelWomanDeathDate] = useState(todayIso);
  const [delWomanDeathPlace, setDelWomanDeathPlace] =
    useState<'Health facility' | 'Home' | 'Other'>('Health facility');
  const [delDeliveredBeforeDeath, setDelDeliveredBeforeDeath] = useState(false);
  const [delWomanDeathNotes, setDelWomanDeathNotes] = useState('');
  const [delWomanDangerMap, setDelWomanDangerMap] = useState<Record<string, boolean>>({});
  const [delBabiesDelivered, setDelBabiesDelivered] = useState(1);
  const [delBabiesAlive, setDelBabiesAlive] = useState(1);
  const [delDate, setDelDate] = useState(todayIso);
  const [delPlace, setDelPlace] = useState<'Health facility' | 'Home' | 'Other'>('Health facility');
  const [delPlaceOther, setDelPlaceOther] = useState('');
  const [delFacilityType, setDelFacilityType] = useState<'Vaginal' | 'Cesarean'>('Vaginal');
  const [delConductedBy, setDelConductedBy] =
    useState<'Skilled health care provider' | 'Traditional birth attendant' | 'Other'>(
      'Skilled health care provider'
    );
  const [delConductedByOther, setDelConductedByOther] = useState('');
  const [delBabiesList, setDelBabiesList] = useState<DeliveredBabyOutcome[]>([]);
  const [delPncVisits, setDelPncVisits] = useState<Array<'24 hours' | '3 days' | '7 days' | '6 weeks'>>([
    '24 hours',
  ]);
  const [delAdditionalPnc, setDelAdditionalPnc] = useState(0);
  const [delSafeCounseled, setDelSafeCounseled] = useState(true);
  const [delLactatingMms, setDelLactatingMms] = useState(true);
  const [delAudioSummary, setDelAudioSummary] = useState('');

  const rebuildBabiesSlots = (deliveredCount: number, aliveCount: number) => {
    const safeDelivered = Math.max(1, Math.min(5, deliveredCount));
    const safeAlive = Math.max(0, Math.min(safeDelivered, aliveCount));
    const slots: DeliveredBabyOutcome[] = [];
    for (let i = 0; i < safeDelivered; i += 1) {
      const existing = delBabiesList[i];
      const isAlive = i < safeAlive;
      if (isAlive) {
        slots.push({
          babyIndex: i + 1,
          alive: true,
          condition: existing?.condition || 'Alive and well',
          name: existing?.name || '',
          gender: existing?.gender || 'Female',
          birthWeightKg: existing?.birthWeightKg ?? 3.0,
          birthLengthCm: existing?.birthLengthCm ?? 49.5,
          vaccinesReceived: existing?.vaccinesReceived || 'BCG and Birth Polio',
          exclusivelyBreastfeeding: existing?.exclusivelyBreastfeeding ?? true,
          initiatedWithin1Hour: existing?.initiatedWithin1Hour ?? true,
          dangerSigns: existing?.dangerSigns || [],
        });
      } else {
        slots.push({
          babyIndex: i + 1,
          alive: false,
          dangerSigns: [],
          dateOfDeath: existing?.dateOfDeath || delDate,
          placeOfDeath: existing?.placeOfDeath || delPlace,
          stillbirth: existing?.stillbirth ?? true,
          deathNotes: existing?.deathNotes || '',
        });
      }
    }
    setDelBabiesList(slots);
  };

  const initDeliveryForMother = (mother: MaternalProfile) => {
    setSelectedMotherId(mother.id);
    setDelStep(1);
    setDelWomanCond('Alive and well');
    setDelWomanDeathDate(todayIso);
    setDelWomanDeathPlace('Health facility');
    setDelDeliveredBeforeDeath(false);
    setDelWomanDeathNotes('');
    setDelWomanDangerMap({});
    setDelBabiesDelivered(1);
    setDelBabiesAlive(1);
    setDelDate(todayIso);
    setDelPlace('Health facility');
    setDelPlaceOther('');
    setDelFacilityType('Vaginal');
    setDelConductedBy('Skilled health care provider');
    setDelConductedByOther('');
    setDelBabiesList([
      {
        babyIndex: 1,
        alive: true,
        condition: 'Alive and well',
        name: '',
        gender: 'Female',
        birthWeightKg: 3.0,
        birthLengthCm: 49.5,
        vaccinesReceived: 'BCG and Birth Polio',
        exclusivelyBreastfeeding: true,
        initiatedWithin1Hour: true,
        dangerSigns: [],
      },
    ]);
    setDelPncVisits(['24 hours']);
    setDelAdditionalPnc(0);
    setDelSafeCounseled(true);
    setDelLactatingMms(true);
    setDelAudioSummary('');
    setSubView('delivery');
  };

  // ===========================================================================
  // VOICE SEARCH FOR DIRECTORY
  // ===========================================================================
  const toggleDirectoryVoiceSearch = () => {
    if (voiceSearching) {
      try {
        searchRecRef.current?.stop();
      } catch {
        // Ignore
      }
      setVoiceSearching(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      rec.lang = 'en-ZM';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onstart = () => setVoiceSearching(true);
      rec.onresult = (e) => {
        const spoken = e.results[0]?.[0]?.transcript?.trim();
        if (spoken) setSearchQuery(spoken);
      };
      rec.onerror = () => setVoiceSearching(false);
      rec.onend = () => setVoiceSearching(false);
      searchRecRef.current = rec;
      rec.start();
    } catch {
      setVoiceSearching(false);
    }
  };

  const filteredMothers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return maternalProfiles;
    return maternalProfiles.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.village.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
    );
  }, [maternalProfiles, searchQuery]);

  // ===========================================================================
  // HANDLERS: REGISTRATION / HOME VISIT / TASKS / DELIVERY SUBMIT
  // ===========================================================================
  const applyExtractedToRegistration = (ex: MaternalNarrativeExtraction, rawText: string) => {
    if (ex.womanName) setRegName(ex.womanName);
    if (ex.ageYears && ex.ageYears >= 14) setRegAge(ex.ageYears);
    if (ex.village) setRegVillage(normalizeVillageName(ex.village));
    if (ex.gestationalAgeMethod) setRegGaMethod(ex.gestationalAgeMethod);
    if (ex.lmpDate) setRegLmpDate(ex.lmpDate);
    if (ex.eddDate) setRegEddDate(ex.eddDate);
    if (ex.weeksPregnant) {
      setRegGaMethod('weeks');
      setRegWeeks(ex.weeksPregnant);
    } else if (ex.monthsPregnant) {
      setRegGaMethod('months');
      setRegMonths(ex.monthsPregnant);
    }
    if (typeof ex.pastAncVisitsCount === 'number') setRegPastAncCount(ex.pastAncVisitsCount);
    if (ex.upcomingAncDate) {
      setRegUpcomingKnown(true);
      setRegUpcomingAncDate(ex.upcomingAncDate);
    }
    if (ex.pregnancyDangerSigns && ex.pregnancyDangerSigns.length > 0) {
      const nextMap: Record<string, boolean> = {};
      for (const ds of ex.pregnancyDangerSigns) nextMap[ds] = true;
      setRegDangerMap(nextMap);
    }
    if (typeof ex.takingMmsDaily === 'boolean') setRegMmsDaily(ex.takingMmsDaily);
    if (typeof ex.mmsBottlesDispensed === 'number' && ex.mmsBottlesDispensed > 0) {
      setRegMmsBottles(ex.mmsBottlesDispensed);
    }
    if (typeof ex.usesLlin === 'boolean') setRegLlin(ex.usesLlin);
    if (typeof ex.takingIronFolateDaily === 'boolean') setRegIfaDaily(ex.takingIronFolateDaily);
    if (typeof ex.dewormingReceived === 'boolean') setRegDeworm(ex.dewormingReceived);
    if (typeof ex.ttImmunized === 'boolean') setRegTt(ex.ttImmunized);
    if (typeof ex.hivTestedLast3Months === 'boolean') setRegHiv(ex.hivTestedLast3Months);
    setRegAudioSummary(ex.englishSummary || rawText);
  };

  const applyExtractedToHomeVisit = (ex: MaternalNarrativeExtraction, rawText: string) => {
    if (ex.outcomeStatus) setHvOutcome(ex.outcomeStatus);
    if (ex.weeksPregnant) {
      setHvUpdateGa(true);
      setHvGaUpdateType('weeks');
      setHvNewWeeks(ex.weeksPregnant);
    } else if (ex.eddDate) {
      setHvUpdateGa(true);
      setHvGaUpdateType('edd');
      setHvNewEdd(ex.eddDate);
    }
    if (ex.pregnancyDangerSigns && ex.pregnancyDangerSigns.length > 0) {
      const next: Record<string, boolean> = { ...hvDangerMap };
      for (const ds of ex.pregnancyDangerSigns) next[ds] = true;
      setHvDangerMap(next);
    }
    if (typeof ex.takingMmsDaily === 'boolean') setHvMmsDaily(ex.takingMmsDaily);
    if (typeof ex.mmsBottlesDispensed === 'number' && ex.mmsBottlesDispensed > 0) {
      setHvMmsBottles(ex.mmsBottlesDispensed);
    }
    if (typeof ex.usesLlin === 'boolean') setHvLlin(ex.usesLlin);
    if (typeof ex.dewormingReceived === 'boolean') setHvDeworm(ex.dewormingReceived);
    if (typeof ex.ttImmunized === 'boolean') setHvTt(ex.ttImmunized);
    if (typeof ex.hivTestedLast3Months === 'boolean') setHvHiv(ex.hivTestedLast3Months);
    setHvAudioSummary(ex.englishSummary || rawText);
  };

  const applyExtractedToDelivery = (ex: MaternalNarrativeExtraction, rawText: string) => {
    if (ex.deliveryWomanCondition) setDelWomanCond(ex.deliveryWomanCondition);
    if (ex.placeOfDelivery) setDelPlace(ex.placeOfDelivery);
    if (ex.facilityDeliveryType) setDelFacilityType(ex.facilityDeliveryType);
    const totalDel = ex.babiesDelivered && ex.babiesDelivered >= 1 ? ex.babiesDelivered : 1;
    const totalAlive =
      typeof ex.babiesAlive === 'number' ? Math.min(totalDel, Math.max(0, ex.babiesAlive)) : totalDel;
    setDelBabiesDelivered(totalDel);
    setDelBabiesAlive(totalAlive);
    if (ex.maternalPostnatalDangerSigns && ex.maternalPostnatalDangerSigns.length > 0) {
      const next: Record<string, boolean> = {};
      for (const ds of ex.maternalPostnatalDangerSigns) next[ds] = true;
      setDelWomanDangerMap(next);
    }
    const updatedBaby0: DeliveredBabyOutcome = {
      babyIndex: 1,
      alive: totalAlive > 0,
      condition:
        ex.newbornDangerSigns && ex.newbornDangerSigns.length > 0 ? 'Alive and unwell' : 'Alive and well',
      name: ex.babyName || '',
      gender: ex.babyGender || 'Female',
      birthWeightKg: ex.birthWeightKg && ex.birthWeightKg > 0 ? ex.birthWeightKg : 3.0,
      birthLengthCm: ex.birthLengthCm && ex.birthLengthCm > 0 ? ex.birthLengthCm : 49.5,
      vaccinesReceived: ex.vaccinesReceived || 'BCG and Birth Polio',
      exclusivelyBreastfeeding: ex.exclusivelyBreastfeeding ?? true,
      initiatedWithin1Hour: ex.initiatedWithin1Hour ?? true,
      dangerSigns: ex.newbornDangerSigns || [],
    };
    setDelBabiesList([updatedBaby0]);
    setDelAudioSummary(ex.englishSummary || rawText);
  };

  const handleRegistrationSubmit = () => {
    const cleanName = regName.trim() || 'Unregistered Expectant Mother';
    const dates = calculatePregnancyDates({
      method: regGaMethod,
      lmpDate: regLmpDate,
      eddDate: regEddDate,
      weeks: regWeeks,
      months: regMonths,
      referenceDateIso: todayIso,
    });
    const selectedDangerSigns = PREGNANCY_DANGER_SIGNS.filter((d) => regDangerMap[d]);
    const nextMatSerial = maternalProfiles.length + 1;
    const newId = `MAT-${todayIso.slice(0, 4)}-${String(nextMatSerial).padStart(3, '0')}-${Math.floor(
      100 + Math.random() * 900
    )}`;
    const bottlesDispensed = Math.min(mmsStockCount, Math.max(0, regMmsBottles));
    const tabletsAdded = bottlesDispensed * 30;

    const profile: MaternalProfile = {
      id: newId,
      fullName: cleanName,
      ageYears: Math.max(14, Math.min(55, regAge)),
      village: normalizeVillageName(regVillage),
      outreachPost: chwUser.outreachPost,
      chwName: chwUser.fullName,
      registeredDate: todayIso,
      status: 'Active Pregnancy',
      changeInCare: 'None',
      tasksEnabled: true,
      gestationalAgeMethod: regGaMethod,
      unknownGaReason: regGaMethod === 'unknown' ? regUnknownReason : undefined,
      lmpDate: dates.lmpDate,
      eddDate: dates.eddDate,
      completedAncClinicVisits: Math.max(0, regPastAncCount),
      nextAncClinicVisit: regUpcomingKnown && regUpcomingAncDate ? regUpcomingAncDate : undefined,
      lastVisitedDate: todayIso,
      riskFactors: {
        ...regRisk,
        otherHighRiskText: regHasOtherRisk ? regRisk.otherHighRiskText?.trim() : undefined,
      },
      currentDangerSigns: selectedDangerSigns,
      dangerSignPendingFollowUpSince: selectedDangerSigns.length > 0 ? todayIso : undefined,
      safePregnancyPractices: {
        usesLlin: regLlin,
        iptpSpTaken: regIptp,
        takingMmsDaily: regMmsDaily,
        mmsBottlesDispensed: bottlesDispensed,
        mmsTabletsRemaining: tabletsAdded,
        takingIronFolateDaily: regIfaDaily,
        dewormingReceived: regDeworm,
        ttImmunized: regTt,
        hivTestedLast3Months: regHiv,
      },
      mmsCumulativeTablets: tabletsAdded,
      mmsLastDispensedDate: bottlesDispensed > 0 ? todayIso : undefined,
      visits: [
        {
          id: `MV-${Date.now().toString().slice(-6)}`,
          visitDate: todayIso,
          visitType: 'registration',
          outcomeStatus: 'visited',
          weeksPregnantAtVisit: dates.weeksPregnant ?? undefined,
          pastAncVisitsRecorded: regPastAncCount,
          pastAncVisitDates: regPastAncDates.filter(Boolean),
          upcomingAncDate: regUpcomingKnown && regUpcomingAncDate ? regUpcomingAncDate : undefined,
          dangerSigns: selectedDangerSigns,
          mmsSuppliedQty: bottlesDispensed,
          audioNarrativeSummary: regAudioSummary || undefined,
          notes:
            regGaMethod === 'unknown'
              ? `Registered with unknown GA (${regUnknownReason}); 2-weekly follow-ups started.`
              : `Registered at ${dates.weeksPregnant ?? '?'} wks; EDD ${dates.eddDate || 'N/A'}.`,
          chwName: chwUser.fullName,
        },
      ],
      pastPregnancies: [],
    };

    onSaveMaternalProfile(profile, bottlesDispensed);
    if (selectedDangerSigns.length > 0) {
      onQueueEmailAlert(
        createMaternalDangerSignEmailPayload({
          profile,
          dangerSigns: selectedDangerSigns,
          eventLabel: 'Pregnancy Registration Danger Sign',
          chwName: chwUser.fullName,
        })
      );
    }
    setSelectedMotherId(profile.id);
    setStatusBanner(
      `${profile.fullName} registered${
        selectedDangerSigns.length > 0
          ? ' — URGENT referral & email notification queued!'
          : ' — WHO ANC & MMS schedule active.'
      }`
    );
    resetRegistrationForm();
    setSubView('profile');
  };

  const handleHomeVisitSubmit = (dangerSignOnly = false) => {
    if (!selectedMother) return;
    const isEnded = hvOutcome === 'miscarriage' || hvOutcome === 'abortion';
    const isStoppedCare = hvOutcome === 'refused_care' || hvOutcome === 'migrated_out';
    const selectedDanger = PREGNANCY_DANGER_SIGNS.filter((d) => hvDangerMap[d]);

    let nextLmp = selectedMother.lmpDate;
    let nextEdd = selectedMother.eddDate;
    let nextGaMethod = selectedMother.gestationalAgeMethod;
    if (hvOutcome === 'visited' && hvUpdateGa) {
      const calc = calculatePregnancyDates({
        method: hvGaUpdateType,
        weeks: hvNewWeeks,
        eddDate: hvNewEdd,
        referenceDateIso: todayIso,
      });
      nextLmp = calc.lmpDate;
      nextEdd = calc.eddDate;
      nextGaMethod = hvGaUpdateType;
    }

    const addedClinicVisits =
      (selectedMother.nextAncClinicVisit && hvAttendedScheduledAnc ? 1 : 0) +
      Math.max(0, hvExtraAncCount);
    const bottlesDispensed =
      hvOutcome === 'visited' && !dangerSignOnly
        ? Math.min(mmsStockCount, Math.max(0, hvMmsBottles))
        : 0;
    const weeksNow =
      nextLmp && nextEdd
        ? getWeeksPregnantNow({ ...selectedMother, lmpDate: nextLmp, eddDate: nextEdd }, todayIso)
        : null;

    const mergedRisk: PregnancyRiskFactors = {
      ...selectedMother.riskFactors,
      ...hvRiskPatch,
      otherHighRiskText: [selectedMother.riskFactors.otherHighRiskText, hvOtherRiskText.trim()]
        .filter(Boolean)
        .join('; ') || undefined,
    };

    const visitRecord: PregnancyHomeVisitRecord = {
      id: `MV-${Date.now().toString().slice(-6)}`,
      visitDate: todayIso,
      visitType: dangerSignOnly ? 'danger_sign_check' : 'home_visit',
      outcomeStatus: hvOutcome,
      eventDate: isEnded ? hvEventDate : undefined,
      weeksPregnantAtVisit: weeksNow ?? undefined,
      pastAncVisitsRecorded: addedClinicVisits,
      pastAncVisitDates: hvExtraAncDates.filter(Boolean),
      scheduledAncDateAttended: selectedMother.nextAncClinicVisit ? hvAttendedScheduledAnc : undefined,
      upcomingAncDate: hvUpcomingKnown && hvUpcomingDate ? hvUpcomingDate : undefined,
      dangerSigns: hvOutcome === 'visited' ? selectedDanger : [],
      mmsSuppliedQty: bottlesDispensed,
      audioNarrativeSummary: hvAudioSummary || undefined,
      notes: isEnded
        ? `${hvOutcome === 'miscarriage' ? 'Miscarriage' : 'Abortion'} reported on ${hvEventDate}. Facility check advised.`
        : isStoppedCare
          ? `${hvOutcome === 'refused_care' ? 'Refusing care' : 'Migrated out of area'} (${hvTurnTasksOff ? 'Tasks turned Off' : 'Cleared visit only'}).`
          : selectedDanger.length > 0
            ? `Danger signs flagged: ${selectedDanger.join(', ')}`
            : 'Routine pregnancy home visit & MMS check completed.',
      chwName: chwUser.fullName,
    };

    const nextPast = [...(selectedMother.pastPregnancies || [])];
    if (isEnded) {
      nextPast.unshift({
        outcomeType: hvOutcome === 'miscarriage' ? 'Miscarriage' : 'Abortion',
        dateEnded: hvEventDate,
        ancVisits: selectedMother.completedAncClinicVisits,
        highRiskList: getActiveHighRiskList(mergedRisk),
        weeksAtEnd: weeksNow ?? undefined,
      });
    }

    const updatedProfile: MaternalProfile = {
      ...selectedMother,
      status:
        hvOutcome === 'miscarriage'
          ? 'Miscarriage'
          : hvOutcome === 'abortion'
            ? 'Abortion'
            : 'Active Pregnancy',
      changeInCare:
        hvOutcome === 'refused_care'
          ? 'Refusing care'
          : hvOutcome === 'migrated_out'
            ? 'Migrated out of area'
            : 'None',
      tasksEnabled: isEnded ? false : isStoppedCare ? !hvTurnTasksOff : true,
      careEndedDate: isEnded ? hvEventDate : selectedMother.careEndedDate,
      weeksPregnantAtEnd: isEnded ? weeksNow ?? undefined : selectedMother.weeksPregnantAtEnd,
      gestationalAgeMethod: nextGaMethod,
      lmpDate: nextLmp,
      eddDate: nextEdd,
      completedAncClinicVisits: selectedMother.completedAncClinicVisits + addedClinicVisits,
      nextAncClinicVisit:
        hvOutcome === 'visited'
          ? hvUpcomingKnown && hvUpcomingDate
            ? hvUpcomingDate
            : hvAttendedScheduledAnc
              ? undefined
              : selectedMother.nextAncClinicVisit
          : undefined,
      lastVisitedDate: todayIso,
      riskFactors: mergedRisk,
      currentDangerSigns: hvOutcome === 'visited' ? selectedDanger : [],
      dangerSignPendingFollowUpSince:
        hvOutcome === 'visited' && selectedDanger.length > 0
          ? todayIso
          : selectedMother.dangerSignPendingFollowUpSince,
      safePregnancyPractices: {
        ...selectedMother.safePregnancyPractices,
        usesLlin: hvLlin,
        takingMmsDaily: hvMmsDaily,
        mmsBottlesDispensed:
          selectedMother.safePregnancyPractices.mmsBottlesDispensed + bottlesDispensed,
        takingIronFolateDaily: hvIfaDaily,
        dewormingReceived: hvDeworm || selectedMother.safePregnancyPractices.dewormingReceived,
        ttImmunized: hvTt || selectedMother.safePregnancyPractices.ttImmunized,
        hivTestedLast3Months: hvHiv || selectedMother.safePregnancyPractices.hivTestedLast3Months,
      },
      mmsCumulativeTablets: selectedMother.mmsCumulativeTablets + bottlesDispensed * 30,
      mmsLastDispensedDate:
        bottlesDispensed > 0 ? todayIso : selectedMother.mmsLastDispensedDate,
      visits: [...selectedMother.visits, visitRecord],
      pastPregnancies: nextPast,
    };

    onSaveMaternalProfile(updatedProfile, bottlesDispensed);

    if (hvOutcome === 'visited' && selectedDanger.length > 0) {
      onQueueEmailAlert(
        createMaternalDangerSignEmailPayload({
          profile: updatedProfile,
          dangerSigns: selectedDanger,
          eventLabel: dangerSignOnly
            ? 'Standalone Pregnancy Danger Sign Check'
            : 'Pregnancy Home Visit Danger Sign',
          chwName: chwUser.fullName,
        })
      );
    } else if (isEnded) {
      onQueueEmailAlert(
        createMaternalDangerSignEmailPayload({
          profile: updatedProfile,
          dangerSigns: [
            hvOutcome === 'miscarriage'
              ? `Miscarriage reported (${hvEventDate}) — verify facility post-care`
              : `Abortion reported (${hvEventDate}) — verify facility post-care`,
          ],
          eventLabel: 'Early End to Pregnancy Facility Check',
          chwName: chwUser.fullName,
        })
      );
    }

    setStatusBanner(
      isEnded
        ? `${updatedProfile.fullName} updated (${hvOutcome}). Facility notification queued.`
        : selectedDanger.length > 0
          ? `Urgent referral & 3-day Danger Sign Follow-Up activated for ${updatedProfile.fullName}.`
          : `Home visit saved for ${updatedProfile.fullName}.`
    );
    setSubView('profile');
  };

  const handleTaskActionOpen = (task: MaternalTask) => {
    const mother = maternalProfiles.find((m) => m.id === task.maternalId);
    if (!mother) return;
    setSelectedMotherId(mother.id);
    setActiveTaskContext(task);
    setTaskConfirmedBoolean(true);
    setTaskNotes('');

    if (
      task.taskType === 'pregnancy_home_visit' ||
      task.taskType === 'pregnancy_visit_unknown_ga'
    ) {
      initHomeVisitForMother(mother, false);
    } else if (task.taskType === 'health_facility_anc_reminder') {
      setSubView('anc_reminder');
    } else if (
      task.taskType === 'pregnancy_danger_sign_follow_up' ||
      task.taskType === 'pnc_danger_sign_follow_up_mother' ||
      task.taskType === 'pnc_danger_sign_follow_up_baby'
    ) {
      setSubView('danger_followup');
    } else if (task.taskType === 'delivery') {
      initDeliveryForMother(mother);
    }
  };

  const handleCompleteAncReminder = () => {
    if (!selectedMother || !activeTaskContext) return;
    const visit: PregnancyHomeVisitRecord = {
      id: `MV-${Date.now().toString().slice(-6)}`,
      visitDate: todayIso,
      visitType: 'anc_reminder',
      outcomeStatus: 'visited',
      eventDate: activeTaskContext.dueDate,
      pastAncVisitsRecorded: 0,
      pastAncVisitDates: [],
      dangerSigns: [],
      remindedWomanForAnc: taskConfirmedBoolean,
      notes:
        taskNotes.trim() ||
        `CHW ${taskConfirmedBoolean ? 'reminded' : 'attempted to remind'} woman for facility ANC on ${activeTaskContext.dueDate}.`,
      chwName: chwUser.fullName,
    };
    onSaveMaternalProfile({
      ...selectedMother,
      visits: [...selectedMother.visits, visit],
    });
    setStatusBanner(`ANC facility reminder recorded for ${selectedMother.fullName}.`);
    setActiveTaskContext(null);
    setSubView('tasks');
  };

  const handleCompleteDangerFollowUp = () => {
    if (!selectedMother || !activeTaskContext) return;
    const attended = taskConfirmedBoolean;
    const visit: PregnancyHomeVisitRecord = {
      id: `MV-${Date.now().toString().slice(-6)}`,
      visitDate: todayIso,
      visitType: 'danger_sign_followup',
      outcomeStatus: 'visited',
      pastAncVisitsRecorded: attended ? 1 : 0,
      pastAncVisitDates: attended ? [todayIso] : [],
      dangerSigns: attended ? [] : selectedMother.currentDangerSigns,
      attendedFacilityAfterDangerSign: attended,
      notes:
        taskNotes.trim() ||
        (attended
          ? `Confirmed facility attendance for ${activeTaskContext.title}.`
          : `Woman has NOT yet attended facility — new 3-day Danger Sign Follow-Up triggered.`),
      chwName: chwUser.fullName,
    };

    let updated: MaternalProfile = {
      ...selectedMother,
      completedAncClinicVisits:
        selectedMother.completedAncClinicVisits + (attended ? 1 : 0),
      lastVisitedDate: todayIso,
      visits: [...selectedMother.visits, visit],
    };

    if (activeTaskContext.taskType === 'pregnancy_danger_sign_follow_up') {
      updated = {
        ...updated,
        currentDangerSigns: attended ? [] : selectedMother.currentDangerSigns,
        dangerSignPendingFollowUpSince: attended ? undefined : todayIso,
      };
    } else if (activeTaskContext.taskType === 'pnc_danger_sign_follow_up_mother') {
      updated = {
        ...updated,
        pncMotherDangerSigns: attended ? [] : selectedMother.pncMotherDangerSigns,
        pncMotherDangerSignSince: attended ? undefined : todayIso,
      };
    } else if (activeTaskContext.taskType === 'pnc_danger_sign_follow_up_baby') {
      const targetBaby = activeTaskContext.babyName;
      const nextBabiesPending = (selectedMother.pncBabyDangerSignsPending || [])
        .map((bp) => {
          if (bp.babyName !== targetBaby) return bp;
          return attended ? null : { ...bp, sinceDate: todayIso };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      updated = {
        ...updated,
        pncBabyDangerSignsPending: nextBabiesPending,
      };
    }

    onSaveMaternalProfile(updated);
    if (!attended) {
      onQueueEmailAlert(
        createMaternalDangerSignEmailPayload({
          profile: updated,
          dangerSigns:
            activeTaskContext.taskType === 'pnc_danger_sign_follow_up_mother'
              ? updated.pncMotherDangerSigns || ['Postnatal danger sign follow-up missed']
              : updated.currentDangerSigns.length > 0
                ? updated.currentDangerSigns
                : [activeTaskContext.subtitle],
          eventLabel: 'Missed Danger Sign Facility Follow-Up — Escalation',
          chwName: chwUser.fullName,
          notes: taskNotes.trim() || 'Follow-up after 3 days found patient had not yet attended clinic.',
        })
      );
    }

    setStatusBanner(
      attended
        ? `Danger sign follow-up cleared for ${selectedMother.fullName}.`
        : `Facility non-attendance logged — new 3-day follow-up task & alert queued!`
    );
    setActiveTaskContext(null);
    setSubView('tasks');
  };

  const handleDeliverySubmit = () => {
    if (!selectedMother) return;
    const isDeceased = delWomanCond === 'Deceased';
    const deliveredAny = !isDeceased || delDeliveredBeforeDeath;
    const womanDangerSigns = isDeceased
      ? []
      : MATERNAL_POSTNATAL_DANGER_SIGNS.filter((d) => delWomanDangerMap[d]);

    const finalBabies: DeliveredBabyOutcome[] = deliveredAny
      ? delBabiesList.map((b, idx) => {
          if (!b.alive) return { ...b, babyIndex: idx + 1 };
          const lbwCheck = evaluateNewbornStuntingAndLbw(b.birthWeightKg, b.birthLengthCm);
          return {
            ...b,
            babyIndex: idx + 1,
            lowBirthWeightFlag: lbwCheck.lowBirthWeight,
            birthStuntingRiskFlag: lbwCheck.birthStuntingRisk,
          };
        })
      : [];

    // Auto-create child PatientRecord(s) for every live baby!
    const createdNewborns: PatientRecord[] = [];
    let runningPatients = [...patientRecords];
    for (const b of finalBabies) {
      if (!b.alive) continue;
      const newPid = generateNewPatientId(selectedMother.village, runningPatients);
      b.createdPatientId = newPid;
      const lbwAlerts = evaluateNewbornStuntingAndLbw(b.birthWeightKg, b.birthLengthCm).alerts;
      const newbornRecord: PatientRecord = {
        patientId: newPid,
        childName: (b.name || `Baby of ${selectedMother.fullName}`).trim(),
        gender: b.gender || 'Female',
        age: 'Newborn (0m)',
        guardian: selectedMother.fullName,
        village: selectedMother.village,
        outreachPost: selectedMother.outreachPost,
        visits: [
          {
            visitId: `DEL-${Date.now().toString().slice(-5)}-${b.babyIndex}`,
            date: delDate,
            daysAgo: 0,
            source: `CHW Delivery Record (${delPlace})`,
            village: selectedMother.village,
            conditions: [
              'Newborn Registration',
              ...(b.dangerSigns.length > 0 ? ['Newborn Danger Sign'] : []),
              ...(lbwAlerts.length > 0 ? ['LBW / Stunting Prevention Watch'] : []),
            ],
            classification:
              b.dangerSigns.length > 0 || b.condition === 'Alive and unwell'
                ? `Newborn ${b.condition} (${b.dangerSigns.join(', ') || 'Unwell'})`
                : lbwAlerts.length > 0
                  ? `Live Newborn · ${lbwAlerts[0]}`
                  : `Live Newborn (${b.condition || 'Alive and well'})`,
            dangerSigns: b.dangerSigns,
            treatment: `Vaccines: ${b.vaccinesReceived || 'None'} · EBF: ${
              b.exclusivelyBreastfeeding ? 'Yes' : 'No'
            }`,
            outcome:
              b.dangerSigns.length > 0 || b.condition === 'Alive and unwell'
                ? 'Urgent Kasakula RHC Neonatal Referral'
                : 'Enrolled in AURA Under-5 Stunting & iCCM Directory',
            chwName: chwUser.fullName,
            outreachPost: selectedMother.outreachPost,
          },
        ],
      };
      createdNewborns.push(newbornRecord);
      runningPatients = [...runningPatients, newbornRecord];
    }

    if (createdNewborns.length > 0) {
      onCreateNewbornPatients(createdNewborns);
    }

    const effectivePncVisits =
      delPlace === 'Health facility' && deliveredAny && !delPncVisits.includes('24 hours')
        ? (['24 hours', ...delPncVisits] as DeliveryOutcomeRecord['pncVisitsCompleted'])
        : delPncVisits;

    const deliveryRecord: DeliveryOutcomeRecord = {
      id: `DEL-${Date.now().toString().slice(-6)}`,
      recordedAt: todayIso,
      womanCondition: delWomanCond,
      womanDeathDate: isDeceased ? delWomanDeathDate : undefined,
      womanDeathPlace: isDeceased ? delWomanDeathPlace : undefined,
      deliveredBeforeDeath: isDeceased ? delDeliveredBeforeDeath : undefined,
      womanDeathNotes: isDeceased ? delWomanDeathNotes : undefined,
      womanDangerSigns,
      babiesDelivered: deliveredAny ? delBabiesDelivered : 0,
      babiesAlive: deliveredAny ? delBabiesAlive : 0,
      deliveryDate: deliveredAny ? delDate : undefined,
      placeOfDelivery: deliveredAny ? delPlace : undefined,
      placeOther: deliveredAny && delPlace === 'Other' ? delPlaceOther : undefined,
      facilityDeliveryType:
        deliveredAny && delPlace === 'Health facility' ? delFacilityType : undefined,
      conductedBy:
        deliveredAny && (delPlace === 'Home' || delPlace === 'Other')
          ? delConductedBy
          : undefined,
      conductedByOther:
        deliveredAny && delConductedBy === 'Other' ? delConductedByOther : undefined,
      babies: finalBabies,
      pncVisitsCompleted: effectivePncVisits,
      additionalPncVisits: delAdditionalPnc,
      safePostnatalCounseled: delSafeCounseled,
      lactatingMmsContinued: delLactatingMms,
      chwName: chwUser.fullName,
      audioNarrativeSummary: delAudioSummary || undefined,
    };

    const pncBabyPending = finalBabies
      .filter((b) => b.alive && (b.dangerSigns.length > 0 || b.condition === 'Alive and unwell'))
      .map((b) => ({
        babyName: b.name || `Baby #${b.babyIndex}`,
        sinceDate: todayIso,
        dangerSigns: b.dangerSigns,
        unwellStatus: b.condition === 'Alive and unwell',
      }));

    const momNeedsFollowUp =
      !isDeceased && (womanDangerSigns.length > 0 || delWomanCond === 'Alive and unwell');

    const nextPast = [...(selectedMother.pastPregnancies || [])];
    if (deliveredAny) {
      nextPast.unshift({
        outcomeType: 'Delivery',
        dateEnded: delDate,
        placeOfDelivery: delPlace,
        babiesDelivered: delBabiesDelivered,
        babiesDeceased: Math.max(0, delBabiesDelivered - delBabiesAlive),
        ancVisits: selectedMother.completedAncClinicVisits,
        highRiskList: getActiveHighRiskList(selectedMother.riskFactors),
      });
    }

    const updatedProfile: MaternalProfile = {
      ...selectedMother,
      status: isDeceased ? 'Deceased' : 'Delivered',
      tasksEnabled: false,
      lastVisitedDate: todayIso,
      currentDangerSigns: [],
      dangerSignPendingFollowUpSince: undefined,
      pncMotherDangerSignSince: momNeedsFollowUp ? todayIso : undefined,
      pncMotherDangerSigns: momNeedsFollowUp ? womanDangerSigns : undefined,
      pncBabyDangerSignsPending: pncBabyPending,
      deliveryOutcome: deliveryRecord,
      pastPregnancies: nextPast,
    };

    onSaveMaternalProfile(updatedProfile, 0);

    // Determine whether silent clinical email alert should be fired
    const alertsSummary: string[] = [];
    if (isDeceased) alertsSummary.push(`Maternal Death reported (${delWomanDeathDate})`);
    if (delWomanCond === 'Alive and unwell') alertsSummary.push('Mother Alive and unwell');
    if (womanDangerSigns.length > 0) {
      alertsSummary.push(`Maternal Postnatal Danger Signs: ${womanDangerSigns.join(', ')}`);
    }
    for (const b of finalBabies) {
      if (!b.alive) {
        alertsSummary.push(
          `Baby #${b.babyIndex}: ${b.stillbirth ? 'Stillbirth' : 'Neonatal Death'}`
        );
      } else {
        if (b.condition === 'Alive and unwell') {
          alertsSummary.push(`Baby ${b.name || `#${b.babyIndex}`} Alive and unwell`);
        }
        if (b.dangerSigns.length > 0) {
          alertsSummary.push(
            `Baby ${b.name || `#${b.babyIndex}`} Danger Signs: ${b.dangerSigns.join(', ')}`
          );
        }
        if (b.lowBirthWeightFlag || b.birthStuntingRiskFlag) {
          alertsSummary.push(
            `Baby ${b.name || `#${b.babyIndex}`} LBW/Stunting Alert (${b.birthWeightKg ?? '?'} kg, ${b.birthLengthCm ?? '?'} cm)`
          );
        }
      }
    }

    if (alertsSummary.length > 0) {
      onQueueEmailAlert(
        createMaternalDeliveryAlertPayload({
          profile: updatedProfile,
          delivery: deliveryRecord,
          alertsSummary,
        })
      );
    }

    setStatusBanner(
      `Delivery saved for ${updatedProfile.fullName}. ${createdNewborns.length} newborn profile(s) added to AURA directory.${
        alertsSummary.length > 0 ? ' Urgent clinic email notification queued.' : ''
      }`
    );
    setSubView('profile');
  };

  const handleUndoDeathReport = () => {
    if (!selectedMother || selectedMother.status !== 'Deceased') return;
    onSaveMaternalProfile({
      ...selectedMother,
      status: selectedMother.deliveryOutcome?.babiesDelivered ? 'Delivered' : 'Active Pregnancy',
      tasksEnabled: !selectedMother.deliveryOutcome?.babiesDelivered,
      deliveryOutcome: selectedMother.deliveryOutcome
        ? { ...selectedMother.deliveryOutcome, womanCondition: 'Alive and well' }
        : undefined,
    });
    setStatusBanner(`Death lock reversed for ${selectedMother.fullName}.`);
  };

  // ===========================================================================
  // RENDER
  // ===========================================================================
  const regCalc = useMemo(
    () =>
      calculatePregnancyDates({
        method: regGaMethod,
        lmpDate: regLmpDate,
        eddDate: regEddDate,
        weeks: regWeeks,
        months: regMonths,
        referenceDateIso: todayIso,
      }),
    [regGaMethod, regLmpDate, regEddDate, regWeeks, regMonths, todayIso]
  );

  const regSelectedDanger = PREGNANCY_DANGER_SIGNS.filter((d) => regDangerMap[d]);
  const hvSelectedDanger = PREGNANCY_DANGER_SIGNS.filter((d) => hvDangerMap[d]);
  const delWomanSelectedDanger = MATERNAL_POSTNATAL_DANGER_SIGNS.filter((d) => delWomanDangerMap[d]);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
      {/* Top Sub-Nav */}
      <div className="px-3 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setSubView('tasks')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
              subView === 'tasks'
                ? 'bg-white text-[#0F4C5C] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tasks ({activeTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('directory')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
              subView === 'directory' || subView === 'profile'
                ? 'bg-white text-[#0F4C5C] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mothers ({maternalProfiles.length})
          </button>
          <button
            type="button"
            onClick={() => {
              resetRegistrationForm();
              setSubView('register');
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
              subView === 'register'
                ? 'bg-[#0F4C5C] text-white'
                : 'text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Register
          </button>
        </div>

        <div className="text-[10px] font-semibold text-slate-600 flex items-center gap-1 shrink-0">
          <Pill className="w-3.5 h-3.5 text-amber-600" />
          MMS: <span className="tabular-nums font-bold">{mmsStockCount}</span>
        </div>
      </div>

      {statusBanner && (
        <div className="mx-3 mt-2.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] flex items-center justify-between gap-2">
          <span className="font-medium leading-snug">{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-emerald-700 font-bold shrink-0"
          >
            OK
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* ================================================================= */}
        {/* SUB-VIEW 1: ACTIVE CHW MNCH TASK LIST                             */}
        {/* ================================================================= */}
        {subView === 'tasks' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-extrabold text-slate-900">
                  Maternal &amp; Newborn Tasks
                </h3>
                <p className="text-[11px] text-slate-500">
                  WHO 8-ANC touchpoints, 3-day danger follow-ups &amp; 42-week deliveries
                </p>
              </div>
            </div>

            {activeTasks.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-5 text-center space-y-1.5">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                <p className="text-xs font-bold text-slate-800">All MNCH tasks up to date</p>
                <p className="text-[11px] text-slate-500">
                  Register a new pregnancy or open Mothers directory to start a visit.
                </p>
              </div>
            ) : (
              activeTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => handleTaskActionOpen(task)}
                  className={`w-full text-left rounded-2xl border p-3 transition-all hover:shadow-xs space-y-1 ${
                    task.isUrgent
                      ? 'bg-rose-50/90 border-rose-300'
                      : task.isOverdue
                        ? 'bg-amber-50/80 border-amber-300'
                        : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {task.isUrgent ? (
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        ) : task.taskType === 'delivery' ? (
                          <Baby className="w-4 h-4 text-indigo-600 shrink-0" />
                        ) : (
                          <HeartPulse className="w-4 h-4 text-[#0F4C5C] shrink-0" />
                        )}
                        <span className="text-xs font-extrabold text-slate-900 truncate">
                          {task.womanName}
                        </span>
                        {task.isHighRisk && (
                          <span
                            title="High-Risk Pregnancy"
                            className="text-[10px] font-extrabold text-rose-700"
                          >
                            · HIGH RISK
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-bold text-slate-800 mt-0.5">{task.title}</p>
                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
                        {task.subtitle}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                    <span>{task.village}</span>
                    <span className={task.isOverdue ? 'font-bold text-rose-700' : 'font-semibold'}>
                      {task.isOverdue ? 'Overdue · ' : 'Due '}
                      {formatShortDate(task.dueDate)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-VIEW 2: MOTHERS DIRECTORY                                     */}
        {/* ================================================================= */}
        {subView === 'directory' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search mother name, village, ID..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
                />
              </div>
              <button
                type="button"
                onClick={toggleDirectoryVoiceSearch}
                className={`p-2 rounded-xl border ${
                  voiceSearching
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
                aria-label="Voice search mothers"
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>

            {filteredMothers.map((m) => {
              const wks = getWeeksPregnantNow(m, todayIso);
              const rfList = getActiveHighRiskList(m.riskFactors);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMotherId(m.id);
                    setSubView('profile');
                  }}
                  className="w-full text-left rounded-2xl bg-white border border-slate-200 p-3 space-y-1 hover:border-[#0F4C5C] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      {m.fullName} ({m.ageYears} yrs)
                    </span>
                    <span className="text-[10px] font-bold text-slate-600">
                      {m.status === 'Active Pregnancy'
                        ? wks !== null
                          ? `${wks} wks`
                          : 'EDD Unknown'
                        : m.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-1.5">
                    <span>{m.village}</span>
                    <span>·</span>
                    <span>ANC {m.completedAncClinicVisits}/8</span>
                    <span>·</span>
                    <span>MMS {m.mmsCumulativeTablets} tabs</span>
                    {!m.tasksEnabled && m.status === 'Active Pregnancy' && (
                      <span className="text-amber-700 font-bold">· Tasks Off</span>
                    )}
                  </div>
                  {(m.currentDangerSigns.length > 0 || rfList.length > 0) && (
                    <div className="text-[10px] font-bold pt-0.5 space-y-0.5">
                      {m.currentDangerSigns.length > 0 && (
                        <p className="text-rose-700">
                          Danger Signs: {m.currentDangerSigns.join(', ')}
                        </p>
                      )}
                      {rfList.length > 0 && (
                        <p className="text-amber-800">High Risk: {rfList.join('; ')}</p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-VIEW 3: MOTHER PROFILE & CHT CONDITION CARDS                  */}
        {/* ================================================================= */}
        {subView === 'profile' && selectedMother && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setSubView('directory')}
              className="text-xs font-bold text-[#0F4C5C] flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Mothers
            </button>

            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {selectedMother.fullName}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {selectedMother.ageYears} yrs · {selectedMother.village} · {selectedMother.id}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#0F4C5C]">
                  {selectedMother.status}
                </span>
              </div>

              {selectedMother.status === 'Active Pregnancy' && (
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => initHomeVisitForMother(selectedMother, false)}
                    className="py-2 px-2 rounded-xl bg-[#0F4C5C] text-white text-[11px] font-bold text-center hover:bg-[#0B3945]"
                  >
                    Home Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => initHomeVisitForMother(selectedMother, true)}
                    className="py-2 px-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold text-center hover:bg-rose-100"
                  >
                    Danger Signs
                  </button>
                  <button
                    type="button"
                    onClick={() => initDeliveryForMother(selectedMother)}
                    className="py-2 px-2 rounded-xl bg-indigo-600 text-white text-[11px] font-bold text-center hover:bg-indigo-700"
                  >
                    Delivery
                  </button>
                </div>
              )}
            </div>

            {/* DEATH CONDITION CARD (Top card if deceased, per PDF spec) */}
            {selectedMother.status === 'Deceased' && (
              <div className="rounded-2xl bg-slate-900 text-white p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-rose-400" />
                    Death Condition Card (Profile Locked)
                  </span>
                  <button
                    type="button"
                    onClick={handleUndoDeathReport}
                    className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-bold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Undo Death Report
                  </button>
                </div>
                <div className="text-[11px] text-slate-200 space-y-0.5">
                  <p>
                    Date of death:{' '}
                    {formatShortDate(selectedMother.deliveryOutcome?.womanDeathDate)}
                  </p>
                  <p>Place of death: {selectedMother.deliveryOutcome?.womanDeathPlace || 'N/A'}</p>
                </div>
              </div>
            )}

            {/* ACTIVE PREGNANCY CONDITION CARD (Exact PDF fields) */}
            {selectedMother.status === 'Active Pregnancy' && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#0F4C5C]">Active Pregnancy</span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Tasks: {selectedMother.tasksEnabled ? 'On' : 'Off'}
                  </span>
                </div>

                {selectedMother.changeInCare !== 'None' && (
                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                    <span>Change in care: {selectedMother.changeInCare}</span>
                    {!selectedMother.tasksEnabled && (
                      <button
                        type="button"
                        onClick={() => initHomeVisitForMother(selectedMother, false)}
                        className="px-2 py-0.5 rounded bg-amber-700 text-white font-bold text-[10px]"
                      >
                        Return to Care
                      </button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Weeks pregnant</span>
                    <span className="font-bold text-slate-900">
                      {getWeeksPregnantNow(selectedMother, todayIso) ?? 'Unknown'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Expected delivery date</span>
                    <span className="font-bold text-slate-900">
                      {selectedMother.eddDate ? formatShortDate(selectedMother.eddDate) : 'Unknown'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Completed ANC clinic visits</span>
                    <span className="font-bold text-slate-900">
                      {selectedMother.completedAncClinicVisits} of 8
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Next ANC clinic visit</span>
                    <span className="font-bold text-slate-900">
                      {selectedMother.nextAncClinicVisit
                        ? formatShortDate(selectedMother.nextAncClinicVisit)
                        : 'Not scheduled'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Last visited</span>
                    <span className="font-bold text-slate-900">
                      {formatShortDate(selectedMother.lastVisitedDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">MMS UNIMMAP Supplementation</span>
                    <span className="font-bold text-emerald-800">
                      {selectedMother.safePregnancyPractices.takingMmsDaily ? 'Daily Active' : 'Pending'} ·{' '}
                      {selectedMother.mmsCumulativeTablets} tabs
                    </span>
                  </div>
                </div>

                {getActiveHighRiskList(selectedMother.riskFactors).length > 0 && (
                  <div className="pt-1.5 border-t border-slate-100 text-[11px]">
                    <span className="font-bold text-amber-800">High Risk: </span>
                    <span className="text-slate-800">
                      {getActiveHighRiskList(selectedMother.riskFactors).join('; ')}
                    </span>
                  </div>
                )}

                {selectedMother.currentDangerSigns.length > 0 && (
                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900">
                    <span className="font-extrabold">Current danger signs: </span>
                    {selectedMother.currentDangerSigns.join('; ')}
                  </div>
                )}
              </div>
            )}

            {/* BABY CONDITION & PNC CARDS (After Delivery) */}
            {selectedMother.deliveryOutcome && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2 text-[11px]">
                <h4 className="text-xs font-extrabold text-indigo-900">
                  Delivery &amp; Newborn Condition Cards
                </h4>
                <p className="text-slate-700">
                  Woman&apos;s Condition: <strong>{selectedMother.deliveryOutcome.womanCondition}</strong>
                  {selectedMother.deliveryOutcome.womanDangerSigns.length > 0
                    ? ` · Danger signs: ${selectedMother.deliveryOutcome.womanDangerSigns.join(', ')}`
                    : ''}
                </p>
                <p className="text-slate-700">
                  PNC visits completed:{' '}
                  <strong>
                    {selectedMother.deliveryOutcome.pncVisitsCompleted.join('; ') || 'None yet'}
                  </strong>
                  {selectedMother.deliveryOutcome.additionalPncVisits > 0
                    ? ` (+${selectedMother.deliveryOutcome.additionalPncVisits} extra)`
                    : ''}
                </p>
                {selectedMother.deliveryOutcome.babies.map((b) => {
                  const lbwInfo = evaluateNewbornStuntingAndLbw(b.birthWeightKg, b.birthLengthCm);
                  return (
                    <div
                      key={b.babyIndex}
                      className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5"
                    >
                      <p className="font-bold text-slate-900">
                        Baby {b.name || `#${b.babyIndex}`} ({b.gender || 'N/A'}) ·{' '}
                        {b.alive ? b.condition : `Deceased (${b.stillbirth ? 'Stillbirth' : 'Neonatal'})`}
                      </p>
                      {b.alive && (
                        <>
                          <p className="text-slate-600">
                            Wt: {b.birthWeightKg ?? 'Unknown'} kg · Len: {b.birthLengthCm ?? 'Unknown'} cm ·
                            Vaccines: {b.vaccinesReceived}
                          </p>
                          {b.createdPatientId && (
                            <p className="text-[#0F4C5C] font-semibold">
                              Child Directory ID: {b.createdPatientId}
                            </p>
                          )}
                          {lbwInfo.alerts.length > 0 && (
                            <p className="text-amber-800 font-bold">{lbwInfo.alerts.join(' · ')}</p>
                          )}
                          {b.dangerSigns.length > 0 && (
                            <p className="text-rose-700 font-bold">
                              Danger signs: {b.dangerSigns.join(', ')}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* PAST PREGNANCY CONDITION CARDS (Reverse Chronological) */}
            {(selectedMother.pastPregnancies || []).map((pp, idx) => (
              <div
                key={`${pp.dateEnded}-${idx}`}
                className="rounded-2xl bg-white border border-slate-200 p-3 text-[11px] space-y-1"
              >
                <span className="font-extrabold text-slate-800">
                  Past Pregnancy ({pp.outcomeType})
                </span>
                <p className="text-slate-600">
                  Date ended: {formatShortDate(pp.dateEnded)}
                  {pp.placeOfDelivery ? ` · Place: ${pp.placeOfDelivery}` : ''}
                  {typeof pp.weeksAtEnd === 'number' ? ` · ${pp.weeksAtEnd} wks` : ''}
                </p>
                {typeof pp.babiesDelivered === 'number' && (
                  <p className="text-slate-600">
                    Babies delivered: {pp.babiesDelivered} · Deceased: {pp.babiesDeceased ?? 0}
                  </p>
                )}
                <p className="text-slate-600">ANC facility visits: {pp.ancVisits}</p>
                {pp.highRiskList.length > 0 && (
                  <p className="text-amber-800 font-semibold">
                    High risk: {pp.highRiskList.join('; ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-VIEW 4: PREGNANCY REGISTRATION FORM (PDF p. 9 + Reg PDF)      */}
        {/* ================================================================= */}
        {subView === 'register' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-slate-900">
                Pregnancy Registration · Step {regStep} of 6
              </h3>
              <button
                type="button"
                onClick={() => setSubView('tasks')}
                className="text-[11px] font-bold text-slate-500"
              >
                Cancel
              </button>
            </div>

            <MaternalAudioInputCard
              mode="registration"
              language={language}
              onLanguageChange={onLanguageChange}
              onExtracted={applyExtractedToRegistration}
              zambiaDpaEdgeMode={zambiaDpaEdgeMode}
            />

            {regStep === 1 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 text-xs">
                <p className="font-bold text-[#0F4C5C]">1. Mother Identity &amp; Gestational Age</p>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Woman's full name *"
                    className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={14}
                    max={55}
                    value={regAge}
                    onChange={(e) => setRegAge(Number(e.target.value) || 20)}
                    placeholder="Age"
                    className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>

                <select
                  value={regVillage}
                  onChange={(e) => setRegVillage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                >
                  {Array.from(new Set([...VILLAGES_LIST, regVillage])).map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>

                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-700 text-[11px]">
                    How would you like to report gestational age? *
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['lmp', 'Last Menstrual Period (LMP)'],
                        ['weeks', 'Current Weeks Pregnant'],
                        ['months', 'Current Months Pregnant'],
                        ['edd', 'Expected Date of Delivery'],
                        ['unknown', 'No Information Known'],
                      ] as Array<[GestationalAgeMethod, string]>
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setRegGaMethod(key)}
                        className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold text-left ${
                          regGaMethod === key
                            ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {regGaMethod === 'lmp' && (
                  <input
                    type="date"
                    value={regLmpDate}
                    onChange={(e) => setRegLmpDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
                {regGaMethod === 'edd' && (
                  <input
                    type="date"
                    value={regEddDate}
                    onChange={(e) => setRegEddDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
                {regGaMethod === 'weeks' && (
                  <input
                    type="number"
                    min={1}
                    max={44}
                    value={regWeeks}
                    onChange={(e) => setRegWeeks(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
                {regGaMethod === 'months' && (
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={regMonths}
                    onChange={(e) => setRegMonths(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
                {regGaMethod === 'unknown' && (
                  <div className="space-y-1.5 bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-[11px]">
                    <p className="font-bold text-amber-900">Reason for registering without EDD *</p>
                    <select
                      value={regUnknownReason}
                      onChange={(e) => setRegUnknownReason(e.target.value as UnknownGaReason)}
                      className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="visibly_pregnant">
                        Visibly pregnant (does not know how long)
                      </option>
                      <option value="positive_test">
                        Positive pregnancy test (LMP unknown)
                      </option>
                      <option value="missed_periods_no_fp">
                        Missed periods &amp; not on family planning
                      </option>
                    </select>
                    <p className="text-amber-800">
                      Refer woman to Kasakula RHC to confirm EDD. A 2-weekly check-in schedule will activate automatically.
                    </p>
                  </div>
                )}

                {regGaMethod !== 'unknown' && regCalc.eddDate && (
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                    Calculated: <strong>{regCalc.weeksPregnant} weeks</strong> pregnant · EDD:{' '}
                    <strong>{formatShortDate(regCalc.eddDate)}</strong>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setRegStep(2)}
                  className="w-full py-2.5 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                >
                  Next: ANC Clinic Visits
                </button>
              </div>
            )}

            {regStep === 2 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 text-xs">
                <p className="font-bold text-[#0F4C5C]">2. Health Facility ANC Visits (Past &amp; Upcoming)</p>
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Past facility ANC visits completed (0 if none) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={12}
                    value={regPastAncCount}
                    onChange={(e) => {
                      const cnt = Math.max(0, Math.min(8, Number(e.target.value) || 0));
                      setRegPastAncCount(cnt);
                      setRegPastAncDates(Array.from({ length: cnt }, (_, i) => regPastAncDates[i] || ''));
                    }}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>
                {regPastAncCount > 0 && (
                  <div className="space-y-1.5">
                    {regPastAncDates.slice(0, regPastAncCount).map((dt, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-[11px]">
                        <span className="w-16 text-slate-500">Visit #{idx + 1}</span>
                        <input
                          type="date"
                          value={dt}
                          onChange={(e) => {
                            const next = [...regPastAncDates];
                            next[idx] = e.target.value;
                            setRegPastAncDates(next);
                          }}
                          className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <YesNoToggle
                  label="Does she have a specific upcoming ANC appointment date?"
                  value={regUpcomingKnown}
                  onChange={setRegUpcomingKnown}
                />
                {regUpcomingKnown && (
                  <input
                    type="date"
                    value={regUpcomingAncDate}
                    onChange={(e) => setRegUpcomingAncDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
                {!regUpcomingKnown && (
                  <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-xl border border-slate-200">
                    WHO recommends ANC visits at 12, 20, 26, 30, 34, 36, 38, and 40 weeks.
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRegStep(1)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegStep(3)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: Risk Factors
                  </button>
                </div>
              </div>
            )}

            {regStep === 3 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                <p className="font-bold text-[#0F4C5C]">3. Chronic Pregnancy Risk Factors</p>
                <YesNoToggle
                  label="Is this the woman's first pregnancy? *"
                  value={regRisk.isFirstPregnancy}
                  onChange={(v) => setRegRisk({ ...regRisk, isFirstPregnancy: v })}
                />
                <YesNoToggle
                  label="Has she had any prior miscarriages or stillbirths? *"
                  value={regRisk.priorMiscarriagesOrStillbirths}
                  onChange={(v) => setRegRisk({ ...regRisk, priorMiscarriagesOrStillbirths: v })}
                  dangerHighlight
                />

                {(!regRisk.isFirstPregnancy || regRisk.priorMiscarriagesOrStillbirths) && (
                  <div className="space-y-1.5 pt-1">
                    <YesNoToggle
                      label="Previous difficulties in childbirth"
                      value={regRisk.previousChildbirthDifficulties}
                      onChange={(v) => setRegRisk({ ...regRisk, previousChildbirthDifficulties: v })}
                      dangerHighlight
                    />
                    <YesNoToggle
                      label="Has delivered 4 or more children"
                      value={regRisk.deliveredFourOrMore}
                      onChange={(v) => setRegRisk({ ...regRisk, deliveredFourOrMore: v })}
                      dangerHighlight
                    />
                    <YesNoToggle
                      label="Last baby born less than 1 year ago"
                      value={regRisk.lastBabyUnderOneYear}
                      onChange={(v) => setRegRisk({ ...regRisk, lastBabyUnderOneYear: v })}
                      dangerHighlight
                    />
                  </div>
                )}

                <YesNoToggle
                  label="Heart condition"
                  value={regRisk.heartCondition}
                  onChange={(v) => setRegRisk({ ...regRisk, heartCondition: v })}
                  dangerHighlight
                />
                <YesNoToggle
                  label="Asthma"
                  value={regRisk.asthma}
                  onChange={(v) => setRegRisk({ ...regRisk, asthma: v })}
                  dangerHighlight
                />
                <YesNoToggle
                  label="High blood pressure"
                  value={regRisk.highBloodPressure}
                  onChange={(v) => setRegRisk({ ...regRisk, highBloodPressure: v })}
                  dangerHighlight
                />
                <YesNoToggle
                  label="Diabetes"
                  value={regRisk.diabetes}
                  onChange={(v) => setRegRisk({ ...regRisk, diabetes: v })}
                  dangerHighlight
                />
                <YesNoToggle
                  label="Additional high-risk factors?"
                  value={regHasOtherRisk}
                  onChange={setRegHasOtherRisk}
                />
                {regHasOtherRisk && (
                  <input
                    type="text"
                    value={regRisk.otherHighRiskText || ''}
                    onChange={(e) => setRegRisk({ ...regRisk, otherHighRiskText: e.target.value })}
                    placeholder="Describe additional risk factor..."
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRegStep(2)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegStep(4)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: 11 Danger Signs
                  </button>
                </div>
              </div>
            )}

            {regStep === 4 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                <p className="font-bold text-rose-800">
                  4. Pregnancy Danger Sign Check (Answer Each Individually)
                </p>
                {PREGNANCY_DANGER_SIGNS.map((ds) => (
                  <YesNoToggle
                    key={ds}
                    label={`${ds} *`}
                    value={Boolean(regDangerMap[ds])}
                    onChange={(v) => setRegDangerMap({ ...regDangerMap, [ds]: v })}
                    dangerHighlight
                  />
                ))}
                {regSelectedDanger.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-semibold">
                    Danger sign detected! Refer immediately to Kasakula RHC &amp; complete the 3-day follow-up task.
                  </div>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRegStep(3)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegStep(5)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: MMS &amp; Safe Practices
                  </button>
                </div>
              </div>
            )}

            {regStep === 5 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                <p className="font-bold text-[#0F4C5C]">
                  5. Multiple Micronutrient Supplementation (MMS) &amp; Safe Pregnancy
                </p>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 space-y-1.5">
                  <p className="font-bold">
                    Pre-Birth Stunting Prevention (UNIMMAP 15-Micronutrient MMS)
                  </p>
                  <p>{getTailoredPregnancyCounseling(regCalc.weeksPregnant).mmsStuntingGuidance}</p>
                  <YesNoToggle
                    label="Is the woman taking daily MMS (or Iron-Folate)?"
                    value={regMmsDaily}
                    onChange={(v) => {
                      setRegMmsDaily(v);
                      setRegIfaDaily(v);
                    }}
                  />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="font-semibold">
                      MMS 30-tab bottles to dispense today (Stock: {mmsStockCount}):
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, mmsStockCount)}
                      value={regMmsBottles}
                      onChange={(e) => setRegMmsBottles(Math.max(0, Number(e.target.value) || 0))}
                      className="w-16 rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-bold"
                    />
                  </div>
                </div>

                <YesNoToggle
                  label="Does the woman sleep under an LLIN net every night? *"
                  value={regLlin}
                  onChange={setRegLlin}
                />
                {(regCalc.weeksPregnant === null || regCalc.weeksPregnant > 12) && (
                  <>
                    <YesNoToggle
                      label="Received malaria prophylaxis (IPTp-SP) in 2nd trimester+"
                      value={regIptp}
                      onChange={setRegIptp}
                    />
                    <YesNoToggle
                      label="Received deworming medication (>12 weeks)?"
                      value={regDeworm}
                      onChange={setRegDeworm}
                    />
                  </>
                )}
                {regPastAncCount > 0 && (
                  <YesNoToggle
                    label="Received Tetanus Toxoid (TT) immunization this pregnancy?"
                    value={regTt}
                    onChange={setRegTt}
                  />
                )}
                <YesNoToggle
                  label="Tested for HIV in the last 3 months?"
                  value={regHiv}
                  onChange={setRegHiv}
                />

                <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-[11px] text-teal-950">
                  <p className="font-bold">
                    {getTailoredPregnancyCounseling(regCalc.weeksPregnant).stageLabel}
                  </p>
                  <p className="mt-0.5">
                    {getTailoredPregnancyCounseling(regCalc.weeksPregnant).primaryGuidance}
                  </p>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRegStep(4)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegStep(6)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: Summary
                  </button>
                </div>
              </div>
            )}

            {regStep === 6 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2.5 text-xs">
                <h4 className="font-extrabold text-slate-900">
                  Summary: {regName || 'Expectant Mother'} ({regAge} yrs)
                </h4>
                <p className="text-[11px] text-slate-600">
                  {regCalc.weeksPregnant !== null
                    ? `${regCalc.weeksPregnant} weeks pregnant · EDD ${formatShortDate(regCalc.eddDate)}`
                    : 'Gestational Age Unknown (EDD Referral)'}
                </p>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1">
                  <p className="font-bold text-slate-900">Referrals &amp; Services:</p>
                  {regSelectedDanger.length > 0 && (
                    <p className="text-rose-700 font-bold">
                      URGENT Clinic Referral: {regSelectedDanger.join(', ')} (Email alert will fire)
                    </p>
                  )}
                  {regGaMethod === 'unknown' && (
                    <p className="text-amber-800 font-semibold">
                      Refer to Kasakula RHC immediately for EDD confirmation.
                    </p>
                  )}
                  {regUpcomingKnown && regUpcomingAncDate && (
                    <p>Scheduled ANC Visit: {formatShortDate(regUpcomingAncDate)}</p>
                  )}
                  <p>
                    MMS UNIMMAP Dispensed: {Math.min(mmsStockCount, regMmsBottles)} bottle(s) (
                    {Math.min(mmsStockCount, regMmsBottles) * 30} tablets)
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-[11px] text-teal-950 space-y-0.5">
                  <p className="font-bold">Follow-up Tasks Activated:</p>
                  {regSelectedDanger.length > 0 && <p>• Conduct danger sign follow-up in 3 days</p>}
                  {regUpcomingKnown && regUpcomingAncDate && (
                    <p>• Health facility ANC reminder ahead of {formatShortDate(regUpcomingAncDate)}</p>
                  )}
                  <p>
                    •{' '}
                    {regGaMethod === 'unknown'
                      ? '2-weekly pregnancy home check-in until EDD confirmed'
                      : 'WHO 8-ANC Pregnancy Home Visit Schedule (12, 20, 26, 30, 34, 36, 38, 40 wks)'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRegStep(5)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={handleRegistrationSubmit}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
                  >
                    Submit Registration
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-VIEW 5 & 6: PREGNANCY HOME VISIT / STANDALONE DANGER SIGN     */}
        {/* ================================================================= */}
        {(subView === 'home_visit' || subView === 'danger_sign_check') && selectedMother && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-slate-900">
                {subView === 'danger_sign_check'
                  ? `Danger Sign Check · ${selectedMother.fullName}`
                  : `Pregnancy Home Visit · ${selectedMother.fullName}`}
              </h3>
              <button
                type="button"
                onClick={() => setSubView('profile')}
                className="text-[11px] font-bold text-slate-500"
              >
                Cancel
              </button>
            </div>

            <MaternalAudioInputCard
              mode="visit"
              language={language}
              onLanguageChange={onLanguageChange}
              onExtracted={applyExtractedToHomeVisit}
              zambiaDpaEdgeMode={zambiaDpaEdgeMode}
            />

            {hvStep === 1 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 text-xs">
                <p className="text-[11px] text-slate-600">
                  Current: {getWeeksPregnantNow(selectedMother, todayIso) ?? 'Unknown'} wks · EDD:{' '}
                  {selectedMother.eddDate ? formatShortDate(selectedMother.eddDate) : 'Unknown'}
                </p>
                <label className="font-bold text-slate-800 block">
                  Do you want to start this pregnancy visit? *
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      ['visited', 'Yes — Start Home Visit'],
                      ['miscarriage', 'No, Miscarriage (End Pregnancy)'],
                      ['abortion', 'No, Abortion (End Pregnancy)'],
                      ['refused_care', 'No, Refusing care'],
                      ['migrated_out', 'No, Migrated out of area'],
                    ] as Array<[PregnancyHomeVisitRecord['outcomeStatus'], string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setHvOutcome(val)}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-bold ${
                        hvOutcome === val
                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {(hvOutcome === 'miscarriage' || hvOutcome === 'abortion') && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-[11px]">
                    <p className="font-bold text-rose-900">
                      Date of {hvOutcome} * (Refer to health facility if not yet seen)
                    </p>
                    <input
                      type="date"
                      value={hvEventDate}
                      onChange={(e) => setHvEventDate(e.target.value)}
                      className="w-full rounded-lg border border-rose-300 bg-white px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleHomeVisitSubmit(false)}
                      className="w-full py-2 rounded-xl bg-rose-600 text-white font-bold text-xs"
                    >
                      Submit &amp; End Pregnancy Tasks
                    </button>
                  </div>
                )}

                {(hvOutcome === 'refused_care' || hvOutcome === 'migrated_out') && (
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-[11px]">
                    <YesNoToggle
                      label="Turn off all future pregnancy tasks? (No = clear this visit only)"
                      value={hvTurnTasksOff}
                      onChange={setHvTurnTasksOff}
                    />
                    <button
                      type="button"
                      onClick={() => handleHomeVisitSubmit(false)}
                      className="w-full py-2 rounded-xl bg-amber-600 text-white font-bold text-xs"
                    >
                      Confirm Status Update
                    </button>
                  </div>
                )}

                {hvOutcome === 'visited' && (
                  <div className="space-y-2 pt-1">
                    <YesNoToggle
                      label="Update or enter Gestational Age (Weeks or EDD)?"
                      value={hvUpdateGa}
                      onChange={setHvUpdateGa}
                    />
                    {hvUpdateGa && (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={hvGaUpdateType}
                          onChange={(e) => setHvGaUpdateType(e.target.value as 'weeks' | 'edd')}
                          className="rounded-xl border border-slate-200 px-2 py-1.5 text-xs bg-white"
                        >
                          <option value="weeks">Current Weeks</option>
                          <option value="edd">Expected Delivery Date</option>
                        </select>
                        {hvGaUpdateType === 'weeks' ? (
                          <input
                            type="number"
                            min={1}
                            max={44}
                            value={hvNewWeeks}
                            onChange={(e) => setHvNewWeeks(Number(e.target.value) || 12)}
                            className="rounded-xl border border-slate-200 px-2 py-1.5 text-xs"
                          />
                        ) : (
                          <input
                            type="date"
                            value={hvNewEdd}
                            onChange={(e) => setHvNewEdd(e.target.value)}
                            className="rounded-xl border border-slate-200 px-2 py-1.5 text-xs"
                          />
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setHvStep(2)}
                      className="w-full py-2.5 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                    >
                      Next: Past &amp; Upcoming ANC Visits
                    </button>
                  </div>
                )}
              </div>
            )}

            {hvStep === 2 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 text-xs">
                <p className="font-bold text-[#0F4C5C]">2. ANC Clinic Attendance &amp; Upcoming Visit</p>
                {selectedMother.nextAncClinicVisit && (
                  <YesNoToggle
                    label={`Did she complete scheduled ANC on ${formatShortDate(selectedMother.nextAncClinicVisit)}?`}
                    value={hvAttendedScheduledAnc}
                    onChange={setHvAttendedScheduledAnc}
                  />
                )}
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Additional unreported facility ANC visits since last check:
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={hvExtraAncCount}
                    onChange={(e) => {
                      const n = Math.max(0, Math.min(6, Number(e.target.value) || 0));
                      setHvExtraAncCount(n);
                      setHvExtraAncDates(Array.from({ length: n }, (_, i) => hvExtraAncDates[i] || ''));
                    }}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>
                {hvExtraAncCount > 0 &&
                  hvExtraAncDates.slice(0, hvExtraAncCount).map((d, i) => (
                    <input
                      key={i}
                      type="date"
                      value={d}
                      onChange={(e) => {
                        const copy = [...hvExtraAncDates];
                        copy[i] = e.target.value;
                        setHvExtraAncDates(copy);
                      }}
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  ))}
                <YesNoToggle
                  label="Enter a specific upcoming ANC clinic date?"
                  value={hvUpcomingKnown}
                  onChange={setHvUpcomingKnown}
                />
                {hvUpcomingKnown && (
                  <input
                    type="date"
                    value={hvUpcomingDate}
                    onChange={(e) => setHvUpcomingDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHvStep(1)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setHvStep(3)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: New Risk Factors
                  </button>
                </div>
              </div>
            )}

            {hvStep === 3 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                <p className="font-bold text-[#0F4C5C]">3. Chronic Risk Factors Review</p>
                {getActiveHighRiskList(selectedMother.riskFactors).length > 0 && (
                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    Previously reported: {getActiveHighRiskList(selectedMother.riskFactors).join('; ')}
                  </div>
                )}
                {!selectedMother.riskFactors.highBloodPressure && (
                  <YesNoToggle
                    label="New High blood pressure diagnosed?"
                    value={Boolean(hvRiskPatch.highBloodPressure)}
                    onChange={(v) => setHvRiskPatch({ ...hvRiskPatch, highBloodPressure: v })}
                    dangerHighlight
                  />
                )}
                {!selectedMother.riskFactors.diabetes && (
                  <YesNoToggle
                    label="New Diabetes diagnosed?"
                    value={Boolean(hvRiskPatch.diabetes)}
                    onChange={(v) => setHvRiskPatch({ ...hvRiskPatch, diabetes: v })}
                    dangerHighlight
                  />
                )}
                <input
                  type="text"
                  value={hvOtherRiskText}
                  onChange={(e) => setHvOtherRiskText(e.target.value)}
                  placeholder="Any newly identified high-risk factors..."
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHvStep(2)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setHvStep(4)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: Danger Signs
                  </button>
                </div>
              </div>
            )}

            {hvStep === 4 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                <p className="font-bold text-rose-800">4. 11 Pregnancy Danger Signs Check</p>
                {PREGNANCY_DANGER_SIGNS.map((ds) => (
                  <YesNoToggle
                    key={ds}
                    label={`${ds} *`}
                    value={Boolean(hvDangerMap[ds])}
                    onChange={(v) => setHvDangerMap({ ...hvDangerMap, [ds]: v })}
                    dangerHighlight
                  />
                ))}
                {subView === 'danger_sign_check' ? (
                  <button
                    type="button"
                    onClick={() => handleHomeVisitSubmit(true)}
                    className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-bold text-xs"
                  >
                    Save Danger Sign Check &amp; Alert Clinic
                  </button>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setHvStep(3)}
                      className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => setHvStep(5)}
                      className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                    >
                      Next: MMS &amp; Counselling
                    </button>
                  </div>
                )}
              </div>
            )}

            {hvStep === 5 && subView === 'home_visit' && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                <p className="font-bold text-[#0F4C5C]">5. MMS Refill &amp; Safe Pregnancy Practices</p>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] space-y-1.5">
                  <YesNoToggle
                    label="Taking UNIMMAP MMS (or Iron-Folate) daily?"
                    value={hvMmsDaily}
                    onChange={(v) => {
                      setHvMmsDaily(v);
                      setHvIfaDaily(v);
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      Refill MMS bottles today (Stock: {mmsStockCount}):
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, mmsStockCount)}
                      value={hvMmsBottles}
                      onChange={(e) => setHvMmsBottles(Math.max(0, Number(e.target.value) || 0))}
                      className="w-16 rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-bold"
                    />
                  </div>
                </div>
                <YesNoToggle
                  label="Sleeps under an LLIN every night?"
                  value={hvLlin}
                  onChange={setHvLlin}
                />
                {!selectedMother.safePregnancyPractices.dewormingReceived && (
                  <YesNoToggle
                    label="Received deworming medication (>12 wks)?"
                    value={hvDeworm}
                    onChange={setHvDeworm}
                  />
                )}
                {!selectedMother.safePregnancyPractices.ttImmunized && (
                  <YesNoToggle
                    label="Received Tetanus Toxoid (TT) immunization?"
                    value={hvTt}
                    onChange={setHvTt}
                  />
                )}
                {!selectedMother.safePregnancyPractices.hivTestedLast3Months && (
                  <YesNoToggle
                    label="Tested for HIV in last 3 months?"
                    value={hvHiv}
                    onChange={setHvHiv}
                  />
                )}
                <div className="p-2 rounded-xl bg-teal-50 border border-teal-200 text-[11px] text-teal-950">
                  <p className="font-bold">
                    {
                      getTailoredPregnancyCounseling(getWeeksPregnantNow(selectedMother, todayIso))
                        .stageLabel
                    }
                  </p>
                  <p>
                    {
                      getTailoredPregnancyCounseling(getWeeksPregnantNow(selectedMother, todayIso))
                        .primaryGuidance
                    }
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHvStep(4)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setHvStep(6)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Summary
                  </button>
                </div>
              </div>
            )}

            {hvStep === 6 && subView === 'home_visit' && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2.5 text-xs">
                <h4 className="font-extrabold">Home Visit Summary · {selectedMother.fullName}</h4>
                {hvSelectedDanger.length > 0 ? (
                  <p className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] font-bold">
                    Urgent Referral &amp; Email Notification: {hvSelectedDanger.join(', ')}. 3-day danger sign follow-up task will appear.
                  </p>
                ) : (
                  <p className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                    No current danger signs. MMS refill: {hvMmsBottles} bottle(s).
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setHvStep(5)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHomeVisitSubmit(false)}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs"
                  >
                    Submit Home Visit
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* SUB-VIEW 7: ANC REMINDER & DANGER SIGN FOLLOW-UP TASKS            */}
        {/* ================================================================= */}
        {(subView === 'anc_reminder' || subView === 'danger_followup') &&
          selectedMother &&
          activeTaskContext && (
            <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-slate-900">{activeTaskContext.title}</h3>
                <button
                  type="button"
                  onClick={() => setSubView('tasks')}
                  className="text-[11px] font-bold text-slate-500"
                >
                  Cancel
                </button>
              </div>
              <p className="text-[11px] text-slate-600">
                Patient: <strong>{selectedMother.fullName}</strong> ({selectedMother.village}) ·{' '}
                {activeTaskContext.subtitle}
              </p>
              <YesNoToggle
                label={
                  subView === 'anc_reminder'
                    ? `Did you call or visit ${selectedMother.fullName} to remind her of the ANC clinic appointment?`
                    : `Did the patient attend Kasakula RHC for clinical evaluation? (No = triggers a new 3-day follow-up & escalation)`
                }
                value={taskConfirmedBoolean}
                onChange={setTaskConfirmedBoolean}
              />
              <textarea
                rows={2}
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="Optional CHW call/visit notes..."
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
              />
              <button
                type="button"
                onClick={
                  subView === 'anc_reminder'
                    ? handleCompleteAncReminder
                    : handleCompleteDangerFollowUp
                }
                className="w-full py-2.5 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
              >
                Submit Task
              </button>
            </div>
          )}

        {/* ================================================================= */}
        {/* SUB-VIEW 8: DELIVERY WORKFLOW FORM (PDF p. 10 + Delivery.pdf)     */}
        {/* ================================================================= */}
        {subView === 'delivery' && selectedMother && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold text-slate-900">
                Delivery Workflow · {selectedMother.fullName} (Step {delStep}/5)
              </h3>
              <button
                type="button"
                onClick={() => setSubView('profile')}
                className="text-[11px] font-bold text-slate-500"
              >
                Cancel
              </button>
            </div>

            <MaternalAudioInputCard
              mode="delivery"
              language={language}
              onLanguageChange={onLanguageChange}
              onExtracted={applyExtractedToDelivery}
              zambiaDpaEdgeMode={zambiaDpaEdgeMode}
            />

            {delStep === 1 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 text-xs">
                <p className="font-bold text-[#0F4C5C]">1. Woman&apos;s Condition FIRST</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Alive and well', 'Alive and unwell', 'Deceased'] as const).map((cond) => (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => setDelWomanCond(cond)}
                      className={`py-2 px-2 rounded-xl border text-[11px] font-bold ${
                        delWomanCond === cond
                          ? cond === 'Deceased'
                            ? 'bg-slate-900 text-white border-slate-900'
                            : cond === 'Alive and unwell'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {cond}
                    </button>
                  ))}
                </div>

                {delWomanCond === 'Deceased' ? (
                  <div className="p-2.5 rounded-xl bg-slate-900 text-white space-y-2 text-[11px]">
                    <p className="font-bold text-rose-300">Death Information — Woman</p>
                    <input
                      type="date"
                      value={delWomanDeathDate}
                      onChange={(e) => setDelWomanDeathDate(e.target.value)}
                      className="w-full rounded-lg bg-white text-slate-900 px-2 py-1.5 text-xs"
                    />
                    <select
                      value={delWomanDeathPlace}
                      onChange={(e) =>
                        setDelWomanDeathPlace(e.target.value as 'Health facility' | 'Home' | 'Other')
                      }
                      className="w-full rounded-lg bg-white text-slate-900 px-2 py-1.5 text-xs"
                    >
                      <option value="Health facility">Health facility</option>
                      <option value="Home">Home</option>
                      <option value="Other">Other</option>
                    </select>
                    <YesNoToggle
                      label="Did woman deliver any babies before she died? *"
                      value={delDeliveredBeforeDeath}
                      onChange={setDelDeliveredBeforeDeath}
                    />
                    <textarea
                      rows={2}
                      value={delWomanDeathNotes}
                      onChange={(e) => setDelWomanDeathNotes(e.target.value)}
                      placeholder="Additional notes (profile locks on submit; can undo later)..."
                      className="w-full rounded-lg bg-white text-slate-900 px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setDelStep(delDeliveredBeforeDeath ? 2 : 5)}
                      className="w-full py-2 rounded-xl bg-rose-600 text-white font-bold text-xs"
                    >
                      {delDeliveredBeforeDeath ? 'Next: Delivery Outcome' : 'Go to Summary'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <p className="font-bold text-rose-800 text-[11px]">
                      Postnatal Danger Sign Check — Woman
                    </p>
                    {MATERNAL_POSTNATAL_DANGER_SIGNS.map((ds) => (
                      <YesNoToggle
                        key={ds}
                        label={`${ds} *`}
                        value={Boolean(delWomanDangerMap[ds])}
                        onChange={(v) => setDelWomanDangerMap({ ...delWomanDangerMap, [ds]: v })}
                        dangerHighlight
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => setDelStep(2)}
                      className="w-full py-2.5 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs mt-1"
                    >
                      Next: Delivery Outcome
                    </button>
                  </div>
                )}
              </div>
            )}

            {delStep === 2 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 text-xs">
                <p className="font-bold text-[#0F4C5C]">2. Delivery Outcome</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Babies delivered *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={delBabiesDelivered}
                      onChange={(e) => {
                        const d = Math.max(1, Math.min(5, Number(e.target.value) || 1));
                        const nextAlive = Math.min(delBabiesAlive, d);
                        setDelBabiesDelivered(d);
                        setDelBabiesAlive(nextAlive);
                        rebuildBabiesSlots(d, nextAlive);
                      }}
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      Babies alive (0–{delBabiesDelivered}) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={delBabiesDelivered}
                      value={delBabiesAlive}
                      onChange={(e) => {
                        const a = Math.max(0, Math.min(delBabiesDelivered, Number(e.target.value) || 0));
                        setDelBabiesAlive(a);
                        rebuildBabiesSlots(delBabiesDelivered, a);
                      }}
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Date of delivery *
                  </label>
                  <input
                    type="date"
                    value={delDate}
                    onChange={(e) => setDelDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Where did delivery take place? *
                  </label>
                  <select
                    value={delPlace}
                    onChange={(e) =>
                      setDelPlace(e.target.value as 'Health facility' | 'Home' | 'Other')
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                  >
                    <option value="Health facility">Health facility</option>
                    <option value="Home">Home</option>
                    <option value="Other">Other (e.g. taxi / road)</option>
                  </select>
                </div>

                {delPlace === 'Other' && (
                  <input
                    type="text"
                    value={delPlaceOther}
                    onChange={(e) => setDelPlaceOther(e.target.value)}
                    placeholder="Specify place of delivery *"
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  />
                )}

                {delPlace === 'Health facility' ? (
                  <select
                    value={delFacilityType}
                    onChange={(e) => setDelFacilityType(e.target.value as 'Vaginal' | 'Cesarean')}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                  >
                    <option value="Vaginal">Vaginal</option>
                    <option value="Cesarean">Caesarean</option>
                  </select>
                ) : (
                  <select
                    value={delConductedBy}
                    onChange={(e) =>
                      setDelConductedBy(
                        e.target.value as
                          | 'Skilled health care provider'
                          | 'Traditional birth attendant'
                          | 'Other'
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs bg-white"
                  >
                    <option value="Skilled health care provider">Skilled health care provider</option>
                    <option value="Traditional birth attendant">Traditional birth attendant</option>
                    <option value="Other">Other</option>
                  </select>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDelStep(1)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      rebuildBabiesSlots(delBabiesDelivered, delBabiesAlive);
                      setDelStep(3);
                    }}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: Baby Condition ({delBabiesDelivered})
                  </button>
                </div>
              </div>
            )}

            {delStep === 3 && (
              <div className="space-y-2.5 text-xs">
                {delBabiesList.map((baby, idx) => {
                  const updateBaby = (patch: Partial<DeliveredBabyOutcome>) => {
                    const copy = [...delBabiesList];
                    copy[idx] = { ...copy[idx], ...patch };
                    setDelBabiesList(copy);
                  };

                  if (!baby.alive) {
                    return (
                      <div
                        key={idx}
                        className="rounded-2xl bg-rose-50 border border-rose-300 p-3 space-y-2 text-[11px]"
                      >
                        <p className="font-extrabold text-rose-900">
                          Death Information — Baby #{idx + 1}
                        </p>
                        <input
                          type="date"
                          value={baby.dateOfDeath || delDate}
                          onChange={(e) => updateBaby({ dateOfDeath: e.target.value })}
                          className="w-full rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-xs"
                        />
                        <YesNoToggle
                          label="Was this a stillbirth?"
                          value={Boolean(baby.stillbirth)}
                          onChange={(v) => updateBaby({ stillbirth: v })}
                        />
                        <textarea
                          rows={2}
                          value={baby.deathNotes || ''}
                          onChange={(e) => updateBaby({ deathNotes: e.target.value })}
                          placeholder="Notes about baby's death..."
                          className="w-full rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                    );
                  }

                  const lbwRisk = evaluateNewbornStuntingAndLbw(
                    baby.birthWeightKg,
                    baby.birthLengthCm
                  );

                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2"
                    >
                      <p className="font-extrabold text-[#0F4C5C]">
                        Baby #{idx + 1} Condition &amp; Stunting Baseline
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['Alive and well', 'Alive and unwell'] as const).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => updateBaby({ condition: c })}
                            className={`py-1.5 rounded-xl border text-[11px] font-bold ${
                              baby.condition === c
                                ? c === 'Alive and unwell'
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={baby.name || ''}
                          onChange={(e) => updateBaby({ name: e.target.value })}
                          placeholder="Baby name *"
                          className="col-span-2 rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                        />
                        <select
                          value={baby.gender || 'Female'}
                          onChange={(e) =>
                            updateBaby({ gender: e.target.value as 'Male' | 'Female' })
                          }
                          className="rounded-xl border border-slate-200 px-2 py-2 text-xs bg-white"
                        >
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <label className="text-slate-600 font-semibold block mb-0.5">
                            Birth weight (kg)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min={0.5}
                            max={6}
                            value={baby.birthWeightKg ?? ''}
                            onChange={(e) =>
                              updateBaby({
                                birthWeightKg: e.target.value ? parseFloat(e.target.value) : null,
                              })
                            }
                            placeholder="Unknown"
                            className="w-full rounded-xl border border-slate-200 px-2 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-slate-600 font-semibold block mb-0.5">
                            Birth length (cm)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min={30}
                            max={65}
                            value={baby.birthLengthCm ?? ''}
                            onChange={(e) =>
                              updateBaby({
                                birthLengthCm: e.target.value ? parseFloat(e.target.value) : null,
                              })
                            }
                            placeholder="Unknown"
                            className="w-full rounded-xl border border-slate-200 px-2 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                      {lbwRisk.alerts.length > 0 && (
                        <div className="p-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-[11px] font-semibold">
                          {lbwRisk.alerts.join(' · ')}
                        </div>
                      )}
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 block mb-0.5">
                          Vaccines received *
                        </label>
                        <select
                          value={baby.vaccinesReceived || 'None'}
                          onChange={(e) =>
                            updateBaby({
                              vaccinesReceived: e.target
                                .value as DeliveredBabyOutcome['vaccinesReceived'],
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 px-2 py-1.5 text-xs bg-white"
                        >
                          <option value="BCG and Birth Polio">BCG and Birth Polio</option>
                          <option value="BCG only">BCG only</option>
                          <option value="Birth Polio only">Birth Polio only</option>
                          <option value="None">None (Counsel &amp; refer for immunization)</option>
                        </select>
                      </div>
                      <YesNoToggle
                        label="Exclusively breastfeeding?"
                        value={Boolean(baby.exclusivelyBreastfeeding)}
                        onChange={(v) => updateBaby({ exclusivelyBreastfeeding: v })}
                      />
                      <YesNoToggle
                        label="Initiated within 1 hour of delivery?"
                        value={Boolean(baby.initiatedWithin1Hour)}
                        onChange={(v) => updateBaby({ initiatedWithin1Hour: v })}
                      />
                      <p className="font-bold text-rose-800 text-[11px] pt-1">
                        9 Newborn Danger Signs Check
                      </p>
                      {NEWBORN_DANGER_SIGNS.map((nds) => (
                        <YesNoToggle
                          key={nds}
                          label={`${nds} *`}
                          value={baby.dangerSigns.includes(nds)}
                          onChange={(checked) => {
                            const next = checked
                              ? [...baby.dangerSigns, nds]
                              : baby.dangerSigns.filter((x) => x !== nds);
                            updateBaby({ dangerSigns: next });
                          }}
                          dangerHighlight
                        />
                      ))}
                    </div>
                  );
                })}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDelStep(2)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs bg-white"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDelStep(delWomanCond !== 'Deceased' || delBabiesAlive > 0 ? 4 : 5)
                    }
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: Postnatal Care
                  </button>
                </div>
              </div>
            )}

            {delStep === 4 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5 text-xs">
                <p className="font-bold text-[#0F4C5C]">4. Safe Postnatal Practices &amp; WHO PNC Schedule</p>
                {delWomanCond !== 'Deceased' && (
                  <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-[11px] text-teal-950 space-y-1">
                    <p className="font-bold">Maternal &amp; Newborn Stunting Prevention Counselling:</p>
                    <p>
                      • Eat extra varied Zambian meals &amp; continue daily MMS while lactating.
                      <br />• Breastmilk ONLY for first 6 months; keep baby warm via Kangaroo Mother Care.
                      <br />• Always sleep under an LLIN &amp; keep umbilical cord clean and dry.
                    </p>
                    <YesNoToggle
                      label="Counselled to continue MMS while breastfeeding?"
                      value={delLactatingMms}
                      onChange={setDelLactatingMms}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="font-semibold text-[11px] text-slate-700">
                    WHO PNC Visits Completed So Far (Filtered by delivery date):
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {getAvailablePncMilestones(delDate, todayIso).map((m) => {
                      const active = delPncVisits.includes(m);
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            setDelPncVisits(
                              active ? delPncVisits.filter((x) => x !== m) : [...delPncVisits, m]
                            )
                          }
                          className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold ${
                            active
                              ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                    Additional PNC visits completed:
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={delAdditionalPnc}
                    onChange={(e) => setDelAdditionalPnc(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDelStep(3)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={() => setDelStep(5)}
                    className="flex-1 py-2 rounded-xl bg-[#0F4C5C] text-white font-bold text-xs"
                  >
                    Next: Summary
                  </button>
                </div>
              </div>
            )}

            {delStep === 5 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2.5 text-xs">
                <h4 className="font-extrabold text-slate-900">
                  Delivery Summary · {selectedMother.fullName}
                </h4>
                <p className="text-[11px] text-slate-700">
                  Woman&apos;s Condition: <strong>{delWomanCond}</strong>
                  {delWomanSelectedDanger.length > 0 &&
                    ` (${delWomanSelectedDanger.join(', ')})`}
                </p>
                {delBabiesAlive > 0 && (
                  <p className="text-[11px] text-emerald-800 font-semibold">
                    {delBabiesAlive} live newborn profile(s) will be automatically created in AURA&apos;s child directory for stunting &amp; iCCM monitoring.
                  </p>
                )}
                {(delWomanCond !== 'Alive and well' ||
                  delWomanSelectedDanger.length > 0 ||
                  delBabiesList.some(
                    (b) => !b.alive || b.condition === 'Alive and unwell' || b.dangerSigns.length > 0
                  )) && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] font-semibold">
                    Urgent facility notification email &amp; 3-day Postnatal Danger Sign Follow-Up task(s) will activate upon submit.
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDelStep(delWomanCond === 'Deceased' && !delDeliveredBeforeDeath ? 1 : 4)}
                    className="flex-1 py-2 rounded-xl border border-slate-200 font-bold text-xs"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={handleDeliverySubmit}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
                  >
                    Submit Delivery
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
