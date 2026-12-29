import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  BarChart3,
  ClipboardList,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Package,
  ArrowRight,
  Building2,
  HeartPulse,
  Camera,
  Video,
  Baby,
  MapPin,
  Lock,
  Sparkles,
  Check,
  RefreshCw,
  Home,
  UserCheck,
  Stethoscope,
  X,
  RotateCw,
  BookOpen,
  Cpu,
  Clock,
  Search,
  History,
  Calendar,
  ChevronRight,
  Ban
} from 'lucide-react';

// --- REACT ERROR BOUNDARY TO PREVENT BLANK SCREENS ---
class AuraErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error'
    };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200 p-6 shadow-lg text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-black text-slate-900">AURA Recovery Mode</h2>
            <p className="text-xs text-slate-600">{this.state.errorMessage}</p>
            <button
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="w-full py-3 rounded-2xl bg-[#0F4C5C] text-white font-bold text-sm hover:bg-[#0B3945]"
            >
              Return to AURA Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- GMT +2 (CENTRAL AFRICA TIME) LIVE CLOCK HOOK ---
const useCatClock = () => {
  const formatCat = () => {
    try {
      const now = new Date();
      const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
      const catDate = new Date(utcMs + 2 * 3600000);
      const hh = String(catDate.getHours()).padStart(2, '0');
      const mm = String(catDate.getMinutes()).padStart(2, '0');
      return `${hh}:${mm} CAT (GMT+2)`;
    } catch {
      return '14:30 CAT (GMT+2)';
    }
  };

  const [catTime, setCatTime] = useState(formatCat);

  useEffect(() => {
    const timer = setInterval(() => {
      setCatTime(formatCat());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  return catTime;
};

// --- OFFICIAL AURA LOGO IMAGE COMPONENT ---
const AuraLogo = ({ size = 'lg' }) => {
  const [imgMissing, setImgMissing] = useState(false);

  const imgClass =
    size === 'xl'
      ? 'w-72 h-auto object-contain'
      : size === 'lg'
        ? 'w-64 h-auto object-contain'
        : size === 'md'
          ? 'w-44 h-auto object-contain'
          : 'w-20 h-auto object-contain';

  if (imgMissing) {
    return (
      <div className="flex flex-col items-center select-none text-center">
        <div className="flex items-baseline font-black tracking-tight text-3xl sm:text-4xl">
          <span className="text-[#F25C19]">A</span>
          <span className="text-[#0F294A]">URA</span>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 mt-0.5">
          Healthier Children. Stronger Communities. Brighter Futures.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center select-none">
      <img
        src="logo_01.jpg"
        alt="AURA Logo"
        onError={() => setImgMissing(true)}
        className={`${imgClass} drop-shadow-xs`}
      />
    </div>
  );
};

// --- ROTATABLE CLOTHED HUMAN BODY MAP (SVG) ---
const RotatableBodyMap = ({ selectedRegion, onSelectRegion }) => {
  const [viewSide, setViewSide] = useState('front');

  const regions =
    viewSide === 'front'
      ? [
          { id: 'Head / Face (TEN-4)', label: 'Head / Face', cx: 100, cy: 36, r: 16, highRisk: true },
          { id: 'Torso / Chest (TEN-4)', label: 'Chest / Torso', cx: 100, cy: 105, r: 24, highRisk: true },
          { id: 'Right Shoulder / Upper Arm', label: 'Right Arm', cx: 62, cy: 96, r: 13, highRisk: false },
          { id: 'Left Elbow / Forearm', label: 'Left Elbow', cx: 142, cy: 118, r: 14, highRisk: false },
          { id: 'Abdomen / Pelvis', label: 'Abdomen', cx: 100, cy: 148, r: 18, highRisk: true },
          { id: 'Right Thigh / Knee', label: 'Right Leg', cx: 84, cy: 205, r: 15, highRisk: false },
          { id: 'Left Thigh / Shin', label: 'Left Leg', cx: 116, cy: 205, r: 15, highRisk: false }
        ]
      : [
          { id: 'Back of Head / Neck (TEN-4)', label: 'Back of Head', cx: 100, cy: 36, r: 16, highRisk: true },
          { id: 'Upper Back / Scapula (TEN-4)', label: 'Upper Back', cx: 100, cy: 102, r: 24, highRisk: true },
          { id: 'Left Posterior Elbow', label: 'Left Elbow', cx: 58, cy: 118, r: 14, highRisk: false },
          { id: 'Right Posterior Arm', label: 'Right Arm', cx: 140, cy: 102, r: 13, highRisk: false },
          { id: 'Lower Back / Buttocks', label: 'Lower Back', cx: 100, cy: 150, r: 20, highRisk: true },
          { id: 'Posterior Legs / Calves', label: 'Back of Legs', cx: 100, cy: 205, r: 18, highRisk: false }
        ];

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-700">
            1. Tap Bruise Location on Body Map
          </p>
          <p className="text-[10px] text-slate-500">
            Selected: <span className="font-bold text-rose-700">{selectedRegion}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setViewSide((prev) => (prev === 'front' ? 'back' : 'front'))}
          className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 shadow-xs hover:bg-slate-100"
        >
          <RotateCw className="w-3.5 h-3.5 text-[#0F4C5C]" />
          {viewSide === 'front' ? 'Rotate to Back' : 'Rotate to Front'}
        </button>
      </div>

      <div className="flex items-center justify-center bg-white rounded-xl border border-slate-100 py-2">
        <svg viewBox="0 0 200 265" className="w-40 h-48 select-none">
          <text x="100" y="13" textAnchor="middle" fontSize="9" fontWeight="800" fill="#64748B">
            {viewSide === 'front' ? 'FRONT VIEW (CLOTHED)' : 'BACK VIEW (CLOTHED)'}
          </text>
          <circle cx="100" cy="36" r="17" fill="#FDE68A" stroke="#94A3B8" strokeWidth="1.5" />
          <rect x="93" y="52" width="14" height="12" rx="4" fill="#FDE68A" />
          <path
            d="M 70 66 L 130 66 L 152 104 L 138 112 L 126 90 L 126 142 L 74 142 L 74 90 L 62 112 L 48 104 Z"
            fill="#0EA5E9"
            stroke="#0369A1"
            strokeWidth="1.5"
          />
          <path
            d="M 74 142 L 126 142 L 122 184 L 103 184 L 100 162 L 97 184 L 78 184 Z"
            fill="#1E3A8A"
            stroke="#172554"
            strokeWidth="1.5"
          />
          <path d="M 52 108 L 44 134 L 54 137 L 62 112 Z" fill="#FDE68A" />
          <path d="M 148 108 L 156 134 L 146 137 L 138 112 Z" fill="#FDE68A" />
          <path d="M 80 184 L 78 242 L 93 242 L 95 184 Z" fill="#FDE68A" />
          <path d="M 105 184 L 107 242 L 122 242 L 120 184 Z" fill="#FDE68A" />

          {regions.map((reg) => {
            const isSelected = selectedRegion === reg.id;
            return (
              <g
                key={reg.id}
                onClick={() => onSelectRegion(reg.id)}
                className="cursor-pointer"
              >
                <circle
                  cx={reg.cx}
                  cy={reg.cy}
                  r={reg.r}
                  fill={isSelected ? 'rgba(225, 29, 72, 0.42)' : 'rgba(255, 255, 255, 0.12)'}
                  stroke={isSelected ? '#E11D48' : '#FFFFFF'}
                  strokeWidth={isSelected ? '2.5' : '1.2'}
                  strokeDasharray={isSelected ? 'none' : '3 2'}
                />
                {isSelected && (
                  <circle cx={reg.cx} cy={reg.cy} r="4.5" fill="#E11D48" />
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

// --- LIVE CAMERA / VIDEO CAPTURE MODAL OR INLINE VIEWFINDER ---
const LiveMediaCaptureCard = ({
  mode = 'photo',
  title,
  subtitle,
  guideOverlayText,
  captured,
  onCaptureComplete,
  badgeColor = 'amber'
}) => {
  const videoRef = useRef(null);
  const [streamActive, setStreamActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);

  const startCamera = async () => {
    setCameraError('');
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setStreamActive(true);
      } else {
        setCameraError('Simulated optical sensor active (browser camera unavailable).');
        setStreamActive(true);
      }
    } catch {
      setCameraError('Simulated optical sensor active (camera permission blocked).');
      setStreamActive(true);
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      setRecordingSeconds((prev) => {
        if (prev >= 3) {
          clearInterval(timer);
          setIsRecording(false);
          onCaptureComplete();
          return 3;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const handleAction = () => {
    if (mode === 'video') {
      setRecordingSeconds(0);
      setIsRecording(true);
    } else {
      onCaptureComplete();
    }
  };

  const borderTheme =
    badgeColor === 'rose'
      ? 'border-rose-300 bg-rose-50/70'
      : badgeColor === 'indigo'
        ? 'border-indigo-300 bg-indigo-50/70'
        : badgeColor === 'teal'
          ? 'border-teal-300 bg-teal-50/70'
          : 'border-amber-300 bg-amber-50/70';

  return (
    <div className={`rounded-2xl border-2 p-3 space-y-2.5 ${borderTheme}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {mode === 'video' ? (
            <Video className="w-4 h-4 text-rose-600" />
          ) : (
            <Camera className="w-4 h-4 text-amber-700" />
          )}
          <div>
            <p className="text-xs font-black text-slate-900">{title}</p>
            <p className="text-[10px] text-slate-600">{subtitle}</p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[9px] font-black uppercase tracking-wider">
          {mode === 'video' ? 'LIVE VIDEO AI' : 'LIVE CAMERA AI'}
        </span>
      </div>

      {/* Viewfinder Frame */}
      <div className="relative w-full h-36 rounded-xl bg-slate-950 overflow-hidden flex items-center justify-center border border-slate-700">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover ${streamActive && !cameraError ? 'opacity-90' : 'hidden'}`}
        />

        {cameraError && (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center p-3 text-center">
            <div className="w-20 h-12 border-2 border-dashed border-emerald-400/80 rounded-lg flex items-center justify-center mb-1.5">
              <span className="text-[9px] font-mono text-emerald-300">{guideOverlayText}</span>
            </div>
            <p className="text-[10px] text-slate-300">{cameraError}</p>
          </div>
        )}

        <div className="pointer-events-none absolute inset-2 border border-white/40 rounded-lg flex flex-col justify-between p-1.5">
          <div className="flex justify-between items-center">
            <span className="px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-mono">
              {guideOverlayText}
            </span>
            {isRecording && (
              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black animate-pulse">
                REC 00:0{recordingSeconds}s / 03s
              </span>
            )}
          </div>
          {captured && (
            <div className="self-center px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-black flex items-center gap-1 shadow">
              <CheckCircle2 className="w-3.5 h-3.5" /> AI Frame Verified
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleAction}
        disabled={isRecording}
        className={`w-full py-2.5 rounded-xl font-black text-xs text-white flex items-center justify-center gap-1.5 shadow transition ${
          captured
            ? 'bg-emerald-600 hover:bg-emerald-700'
            : mode === 'video'
              ? 'bg-rose-600 hover:bg-rose-700'
              : 'bg-slate-900 hover:bg-slate-800'
        }`}
      >
        {mode === 'video' ? (
          <>
            <Video className="w-4 h-4" />
            {isRecording
              ? `Recording Motion & Chest Wall (${recordingSeconds}/3s)...`
              : captured
                ? 'Re-Record 3s Diagnostic Video'
                : 'Capture 3-Second Diagnostic Video'}
          </>
        ) : (
          <>
            <Camera className="w-4 h-4" />
            {captured ? 'Retake High-Res Photo' : 'Snap Diagnostic Photo'}
          </>
        )}
      </button>
    </div>
  );
};

// --- INITIAL DATA: KASAMA DISTRICT, NORTHERN PROVINCE, ZAMBIA ---
const INITIAL_STOCK = [
  { sku: 'RDT', name: 'Malaria RDT', unit: 'tests', count: 14, max: 25, category: 'Diagnostic' },
  { sku: 'ACT_1x6', name: 'ACT 1x6 (5–14 kg)', unit: 'packs', count: 6, max: 12, category: 'Antimalarial' },
  { sku: 'ACT_1x12', name: 'ACT 1x12 (15–24 kg)', unit: 'packs', count: 4, max: 10, category: 'Antimalarial' },
  { sku: 'ACT_1x18', name: 'ACT 1x18 (25–34 kg)', unit: 'packs', count: 0, max: 8, category: 'Antimalarial' },
  { sku: 'ACT_1x24', name: 'ACT 1x24 (35+ kg)', unit: 'packs', count: 3, max: 8, category: 'Antimalarial' },
  { sku: 'AMOX_250', name: 'Amoxicillin DT 250mg', unit: 'strips', count: 9, max: 15, category: 'Antibiotic' },
  { sku: 'ORS_ZINC', name: 'ORS + Zinc Co-Pack', unit: 'kits', count: 11, max: 20, category: 'Diarrhoea' }
];

// Zone 3-char codes for Patient ID: AURA-YYYY-KAS-ZONE-0001
const ZONE_CODE_MAP = {
  'Zone 1 (Lukupa)': 'LUK',
  'Zone 2 (Chiba)': 'CHI',
  'Zone 3 (Milima)': 'MIL',
  'Zone 4 (Mulenga)': 'MUL'
};

// Fresh Longitudinal Visit History (CHW + Kasakula RHC records)
const INITIAL_PATIENT_RECORDS = [
  {
    patientId: 'AURA-2026-KAS-LUK-0001',
    childName: 'Grace Mwamba',
    gender: 'Female',
    age: '2 yrs (24m)',
    guardian: 'Mrs. Ruth Mwamba',
    zone: 'Zone 1 (Lukupa)',
    visits: [
      {
        visitId: 'AUR-2001',
        date: '2026-11-26',
        daysAgo: 13,
        source: 'Kasakula RHC Outpatient',
        conditions: ['Malaria'],
        classification: 'Uncomplicated Malaria (RDT +)',
        dangerSigns: [],
        treatment: 'Clinic dispensed ACT 1x6 (1 pack)',
        outcome: 'Discharged home — monitor fever'
      }
    ]
  },
  {
    patientId: 'AURA-2026-KAS-CHI-0002',
    childName: 'Thandiwe Chileshe',
    gender: 'Female',
    age: '1 yr 3 mos (15m)',
    guardian: 'Mr. Gift Chileshe',
    zone: 'Zone 2 (Chiba)',
    visits: [
      {
        visitId: 'AUR-2002',
        date: '2026-12-07',
        daysAgo: 2,
        source: 'CHW → Kasakula RHC Referral',
        conditions: ['Pneumonia', 'Malnutrition / SAM'],
        classification: 'Fast Breathing (51 bpm) & Moderate Wasting',
        dangerSigns: ['Fast Breathing (51 bpm)'],
        treatment: 'Amoxicillin DT 250mg + RUTF starter pack',
        outcome: 'Attended Kasakula RHC — 48h CHW breathing check ordered'
      }
    ]
  },
  {
    patientId: 'AURA-2026-KAS-MIL-0003',
    childName: 'Daniel Kapambwe',
    gender: 'Male',
    age: '9 mos',
    guardian: 'Mrs. Beatrice Kapambwe',
    zone: 'Zone 3 (Milima)',
    visits: [
      {
        visitId: 'AUR-2003',
        date: '2026-12-08',
        daysAgo: 1,
        source: 'CHW Community Visit',
        conditions: ['Diarrhoea'],
        classification: 'Acute Watery Diarrhoea (No Danger Signs)',
        dangerSigns: [],
        treatment: 'ORS + Zinc Co-Pack (1 kit)',
        outcome: 'Managed at community level'
      }
    ]
  },
  {
    patientId: 'AURA-2026-KAS-MUL-0004',
    childName: 'Lubuto Mutale',
    gender: 'Male',
    age: '5 yrs (60m)',
    guardian: 'Mrs. Dorcas Mutale',
    zone: 'Zone 4 (Mulenga)',
    visits: [
      {
        visitId: 'AUR-2004',
        date: '2026-12-09',
        daysAgo: 0,
        source: 'CHW Community Visit',
        conditions: ['Malaria', 'Safeguarding / Abuse Flag'],
        classification: 'Uncomplicated Malaria (RDT +) & Forearm Bruise Flagged',
        dangerSigns: [],
        treatment: 'ACT 1x12 (1 pack) + Malaria RDT (1) + MCDSS Alert',
        outcome: 'Managed at community level; MCDSS alert logged'
      }
    ]
  },
  {
    patientId: 'AURA-2026-KAS-LUK-0005',
    childName: 'Kabwe Bwalya',
    gender: 'Male',
    age: '2 yrs 6 mos (30m)',
    guardian: 'Mr. Samson Bwalya',
    zone: 'Zone 1 (Lukupa)',
    visits: [
      {
        visitId: 'AUR-2005',
        date: '2026-12-09',
        daysAgo: 0,
        source: 'CHW → Kasakula RHC Referral',
        conditions: ['Malnutrition / SAM', 'Diarrhoea'],
        classification: 'Severe Acute Malnutrition (Bilateral Pitting Oedema)',
        dangerSigns: ['Bilateral Pitting Oedema', 'SAM MUAC (110mm)'],
        treatment: 'Urgent referral to Kasakula RHC OTP + ORS/Zinc',
        outcome: 'Pending Facility Arrival'
      }
    ]
  }
];

const INITIAL_CASES = [
  {
    id: 'AUR-2001',
    patientId: 'AURA-2026-KAS-LUK-0001',
    date: '2026-12-09',
    childName: 'Grace Mwamba',
    gender: 'Female',
    age: '2 yrs (24m)',
    guardian: 'Mrs. Ruth Mwamba',
    zone: 'Zone 1 (Lukupa)',
    chwName: 'Mutale Mwansa',
    timestamp: '08:05 CAT',
    conditions: ['Malaria'],
    classification: 'Return Visit — Uncomplicated Malaria (RDT +)',
    dangerSigns: [],
    isUrgentReferral: false,
    status: 'Community Managed',
    commoditiesUsed: ['Malaria RDT (1)'],
    facilityNotes: '',
    followUpInstructions: []
  },
  {
    id: 'AUR-2005',
    patientId: 'AURA-2026-KAS-LUK-0005',
    date: '2026-12-09',
    childName: 'Kabwe Bwalya',
    gender: 'Male',
    age: '2 yrs 6 mos (30m)',
    guardian: 'Mr. Samson Bwalya',
    zone: 'Zone 1 (Lukupa)',
    chwName: 'Mutale Mwansa',
    timestamp: '08:40 CAT',
    conditions: ['Malnutrition / SAM', 'Diarrhoea'],
    classification: 'Severe Acute Malnutrition (Bilateral Pitting Oedema)',
    dangerSigns: ['Bilateral Pitting Oedema', 'SAM MUAC (110mm)'],
    isUrgentReferral: true,
    status: 'Pending Facility Arrival',
    commoditiesUsed: ['ORS + Zinc Co-Pack (1 kit)'],
    facilityNotes: '',
    followUpInstructions: []
  },
  {
    id: 'AUR-2002',
    patientId: 'AURA-2026-KAS-CHI-0002',
    date: '2026-12-07',
    childName: 'Thandiwe Chileshe',
    gender: 'Female',
    age: '1 yr 3 mos (15m)',
    guardian: 'Mr. Gift Chileshe',
    zone: 'Zone 2 (Chiba)',
    chwName: 'Mutale Mwansa',
    timestamp: '10:15 CAT',
    conditions: ['Pneumonia', 'Malnutrition / SAM'],
    classification: 'Fast Breathing (51 bpm) & Moderate Wasting',
    dangerSigns: ['Fast Breathing (51 bpm)'],
    isUrgentReferral: true,
    status: 'Attended - Follow-up Needed',
    commoditiesUsed: ['Amoxicillin DT 250mg (1 strip)'],
    facilityNotes:
      'Assessed at Kasakula RHC; continued oral Amoxicillin DT & enrolled in supplementary feeding.',
    followUpInstructions: [
      'Recount breathing rate (<40 bpm) in 48 hours',
      'Check daily appetite & MUAC progress'
    ]
  },
  {
    id: 'AUR-2003',
    patientId: 'AURA-2026-KAS-MIL-0003',
    date: '2026-12-08',
    childName: 'Daniel Kapambwe',
    gender: 'Male',
    age: '9 mos',
    guardian: 'Mrs. Beatrice Kapambwe',
    zone: 'Zone 3 (Milima)',
    chwName: 'Mutale Mwansa',
    timestamp: '12:05 CAT',
    conditions: ['Diarrhoea'],
    classification: 'Acute Watery Diarrhoea (No Danger Signs)',
    dangerSigns: [],
    isUrgentReferral: false,
    status: 'Community Managed',
    commoditiesUsed: ['ORS + Zinc Co-Pack (1 kit)'],
    facilityNotes: '',
    followUpInstructions: []
  },
  {
    id: 'AUR-2004',
    patientId: 'AURA-2026-KAS-MUL-0004',
    date: '2026-12-09',
    childName: 'Lubuto Mutale',
    gender: 'Male',
    age: '5 yrs (60m)',
    guardian: 'Mrs. Dorcas Mutale',
    zone: 'Zone 4 (Mulenga)',
    chwName: 'Mutale Mwansa',
    timestamp: '14:20 CAT',
    conditions: ['Malaria'],
    classification: 'Uncomplicated Malaria (RDT +)',
    dangerSigns: [],
    isUrgentReferral: false,
    status: 'Community Managed',
    commoditiesUsed: ['Malaria RDT (1)', 'ACT 1x12 (1 pack)'],
    facilityNotes: '',
    followUpInstructions: []
  }
];

const SAMPLE_NARRATIVES = [
  {
    id: 'grace_repeat_malaria',
    label: 'Case A: Grace (2 yrs Female — Repeat Fever & Prior Clinic Malaria Meds <3 Wks)',
    english:
      "I am visiting Ruth in Zone 1 Lukupa. Her two-year-old daughter Grace has a high fever and headache today. She was given malaria medicine at the clinic 13 days ago.",
    bemba:
      "Ndetandalila pa ng'anda ya ba Ruth mu Zone 1 Lukupa. Umwana wabo Grace uwa myaka ibili ali no musungu uukalamba no mutwe uulekalipa lelo. Bamupeele umuti wa malaria pa cipatala mu nshiku ikumi shitatu.",
    nyanja:
      "Ndachezera panyumba ya a Ruth mu Zone 1 Lukupa. Mwana wao Grace wa zaka ziwiri ali ndi malungo aakulu ndi mutu wopweteka lero. Anapatsidwa mankhwala a malungo ku chipatala masiku khumi ndi atatu apita."
  },
  {
    id: 'daniel_oedema_hair',
    label: 'Case B: Daniel (9 mos Male — Swollen Feet, Reddish Thin Hair & Diarrhoea)',
    english:
      "I am with Beatrice in Zone 3 Milima. Her nine-month-old son Daniel has diarrhoea, swollen feet, and reddish thin hair.",
    bemba:
      "Ndi na ba Beatrice mu Zone 3 Milima. Umwana wabo Daniel uwa myeshi pabula alepolomya, makasa yakwe yalifimba, kabili ali no mushishi uakashika.",
    nyanja:
      "Ndili ndi a Beatrice mu Zone 3 Milima. Mwana wao Daniel wa miyezi isanu ndi inayi akutsegula m'mimba, mapazi ake atupa, ndipo ali ndi tsitsi lofiirira lopepuka."
  },
  {
    id: 'lubuto_cough_bruise',
    label: 'Case C: Lubuto (5 yrs Male — Coughing & Bruise on Forearm)',
    english:
      "I am at Dorcas's house in Zone 4 Mulenga. Her five-year-old son Lubuto has been coughing and has a bruise on the arm.",
    bemba:
      "Ndi pa ng'anda ya ba Dorcas mu Zone 4 Mulenga. Umwana wabo Lubuto uwa myaka isanu alekolola kabili ali ne chilonda pa kuboko.",
    nyanja:
      "Ndili panyumba ya a Dorcas mu Zone 4 Mulenga. Mwana wao Lubuto wa zaka zisanu akukosomola ndipo ali ndi bala pa mkono."
  }
];

function AuraAppContent() {
  const catTime = useCatClock();

  // Authentication State ([first_name][last_name] convention)
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginUsername, setLoginUsername] = useState('mutalemwansa');
  const [loginPassword, setLoginPassword] = useState('••••••••••••');
  const [loginError, setLoginError] = useState('');
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [chwUser, setChwUser] = useState({
    username: 'mutalemwansa',
    fullName: 'Mutale Mwansa',
    zone: 'Zone 2 (Chiba)',
    facility: 'Kasakula Rural Health Centre'
  });

  // View Mode: 'split' | 'mobile' | 'facility'
  const [viewMode, setViewMode] = useState('split');

  // CHW Navigation: 'home' | 'assess' | 'referrals' | 'dashboard' | 'stock'
  const [chwScreen, setChwScreen] = useState('home');
  const [language, setLanguage] = useState('en');

  // Core Shared State (Kasama District Database + Stock)
  const [cases, setCases] = useState(INITIAL_CASES);
  const [patientRecords, setPatientRecords] = useState(INITIAL_PATIENT_RECORDS);
  const [stock, setStock] = useState(INITIAL_STOCK);
  const [welfareAlerts, setWelfareAlerts] = useState([]);

  // Patient Search & History Drill-Down State (CHW & Facility)
  const [chwSearchQuery, setChwSearchQuery] = useState('');
  const [chwVoiceSearching, setChwVoiceSearching] = useState(false);
  const [facilitySearchQuery, setFacilitySearchQuery] = useState('');
  const [selectedPatientHistory, setSelectedPatientHistory] = useState(null);

  // Interactive Chart Drill-Down Filter State
  const [chwChartFilter, setChwChartFilter] = useState(null); // { type: 'zone'|'disease'|'day', value: string }
  const [facilityChartFilter, setFacilityChartFilter] = useState(null);

  // Assessment Stepper State
  const [assessStep, setAssessStep] = useState(1); // 1: Narration, 2: AI Guided Multimodal Checks, 3: Diagnosis & Treatment
  const [isRecording, setIsRecording] = useState(false);
  const [micStatusNote, setMicStatusNote] = useState('');
  const [narrativeText, setNarrativeText] = useState(SAMPLE_NARRATIVES[0].english);
  const [parsedProfile, setParsedProfile] = useState(null);
  const speechRecognitionRef = useRef(null);
  const [rdtCaptured, setRdtCaptured] = useState(false);
  const [rdtOutcome, setRdtOutcome] = useState('Positive (Pf)');
  const [recentMalariaMed3Wks, setRecentMalariaMed3Wks] = useState(false);

  const [respCaptured, setRespCaptured] = useState(false);
  const [respBpm, setRespBpm] = useState(52);
  const [chestIndrawing, setChestIndrawing] = useState(true);

  const [muacMm, setMuacMm] = useState(118);
  const [oedemaVideoCaptured, setOedemaVideoCaptured] = useState(false);
  const [pittingOedema, setPittingOedema] = useState(false);

  const [selectedBruiseLocation, setSelectedBruiseLocation] = useState('Left Elbow / Forearm');
  const [bruiseCaptured, setBruiseCaptured] = useState(false);
  const [bruiseAgeColor, setBruiseAgeColor] = useState('Purple-Blue (1–3 days old)');
  const [bruisePatterned, setBruisePatterned] = useState(true);

  // Safeguarding Purge Toast
  const [safeguardingToast, setSafeguardingToast] = useState(null);

  // Facility Dashboard State
  const [facilityTab, setFacilityTab] = useState('referrals');
  const [attendingCase, setAttendingCase] = useState(null);
  const [facilityTreatmentInput, setFacilityTreatmentInput] = useState('');
  const [facilityFollowUpInput, setFacilityFollowUpInput] = useState('');

  // Login Handler
  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const cleanUser = loginUsername.trim().toLowerCase().replace(/\s+/g, '');
    if (!cleanUser || !loginPassword.trim()) {
      setLoginError('Enter username ([first_name][last_name]) and password.');
      return;
    }
    setLoginError('');
    const formattedName =
      cleanUser === 'mutalemwansa'
        ? 'Mutale Mwansa'
        : cleanUser.charAt(0).toUpperCase() + cleanUser.slice(1);
    setChwUser({
      username: cleanUser,
      fullName: formattedName,
      zone: 'Zone 2 (Chiba)',
      facility: 'Kasakula Rural Health Centre'
    });
    setIsAuthenticated(true);
    setChwScreen('home');
  };

  // Language switcher updates preset text across English, Bemba & Nyanja
  const handleLanguageSwitch = (lang) => {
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

  // --- REAL BROWSER SPEECH-TO-TEXT FOR CHW NARRATION ---
  const toggleNarrationRecording = () => {
    if (isRecording) {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // Ignore stop errors if already stopped
        }
      }
      setIsRecording(false);
      return;
    }

    const SpeechRecognitionCtor =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognitionCtor) {
      setMicStatusNote(
        'Live speech-to-text is not supported in this mobile/desktop browser. You can type or edit the narration directly in the box below.'
      );
      setIsRecording(false);
      return;
    }

    try {
      setMicStatusNote('');
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === 'en' ? 'en-ZM' : 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsRecording(true);
      };

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setNarrativeText(transcript.trim());
        }
      };

      recognition.onerror = (event) => {
        setIsRecording(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicStatusNote(
            'Microphone permission was blocked. Please allow microphone access in your browser/site settings.'
          );
        } else if (event.error === 'no-speech') {
          setMicStatusNote('No speech detected. Try speaking closer to the microphone.');
        } else {
          setMicStatusNote(
            `Speech recognition unavailable (${event.error}). You can type the narration directly.`
          );
        }
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      speechRecognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsRecording(false);
      setMicStatusNote(
        'Could not start speech recognition on this device. You can type the narration directly in the box.'
      );
    }
  };

  useEffect(() => {
    return () => {
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // Cleanup guard
        }
      }
    };
  }, []);

  // --- HELPER: GENERATE OR RETRIEVE PERSISTENT PATIENT ID ---
  const resolvePatientIdentity = (childName, zone) => {
    const existing = patientRecords.find(
      (p) => p.childName.toLowerCase() === childName.trim().toLowerCase()
    );
    if (existing) {
      return {
        patientId: existing.patientId,
        isReturnPatient: true,
        priorVisits: existing.visits
      };
    }
    const zoneCode = ZONE_CODE_MAP[zone] || 'KAS';
    const nextSerial = String(patientRecords.length + 1).padStart(4, '0');
    return {
      patientId: `AURA-2026-KAS-${zoneCode}-${nextSerial}`,
      isReturnPatient: false,
      priorVisits: []
    };
  };

  // --- DETERMINISTIC NLP EXTRACTION FROM CHW NARRATION (EN / BEMBA / NYANJA) ---
  const analyzeNarrative = (rawText) => {
    try {
      const text = (rawText || '').trim();
      const lower = text.toLowerCase();

      let childName = 'Grace Mwamba';
      if (lower.includes('lubuto')) childName = 'Lubuto Mutale';
      else if (lower.includes('daniel') || lower.includes('mwila')) childName = 'Daniel Kapambwe';
      else if (lower.includes('kabwe')) childName = 'Kabwe Bwalya';
      else if (lower.includes('thandiwe')) childName = 'Thandiwe Chileshe';
      else if (lower.includes('grace') || lower.includes('chanda')) childName = 'Grace Mwamba';
      else {
        const nameMatch = text.match(
          /(?:daughter|son|child|named|umwana wabo|mwana wao(?: wamkazi| wamwamuna)?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/
        );
        if (nameMatch) childName = nameMatch[1];
      }

      let gender = 'Female';
      if (
        lower.includes('son') ||
        lower.includes('boy') ||
        lower.includes('his ') ||
        lower.includes('him ') ||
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

      let caregiver = 'Ruth Mwamba';
      if (lower.includes('dorcas')) caregiver = 'Dorcas Mutale';
      else if (lower.includes('beatrice')) caregiver = 'Beatrice Kapambwe';
      else if (lower.includes('samson')) caregiver = 'Mr. Samson Bwalya';
      else if (lower.includes('gift')) caregiver = 'Mr. Gift Chileshe';
      else if (lower.includes('ruth')) caregiver = 'Ruth Mwamba';
      else {
        const cgMatch = text.match(/(?:at|ya ba|ya a|ndi a)\s+([A-Z][a-z]+)'?s?/);
        if (cgMatch) caregiver = cgMatch[1];
      }

      let ageMonths = 36;
      let ageDisplay = '3 yrs (36m)';
      if (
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
        const yrMatch = lower.match(/(\d+)[\s-]year/);
        const moMatch = lower.match(/(\d+)[\s-]month/);
        if (yrMatch) {
          const y = parseInt(yrMatch[1], 10);
          ageMonths = y * 12;
          ageDisplay = `${y} yrs (${ageMonths}m)`;
        } else if (moMatch) {
          ageMonths = parseInt(moMatch[1], 10);
          ageDisplay = `${ageMonths} mos`;
        }
      }

      let zone = 'Zone 2 (Chiba)';
      if (lower.includes('zone 1') || lower.includes('lukupa')) zone = 'Zone 1 (Lukupa)';
      else if (lower.includes('zone 3') || lower.includes('milima')) zone = 'Zone 3 (Milima)';
      else if (lower.includes('zone 4') || lower.includes('mulenga')) zone = 'Zone 4 (Mulenga)';

      const vomitingEverything =
        lower.includes('vomiting everything') ||
        lower.includes('vomits everything') ||
        lower.includes('aleluka fyonse') ||
        lower.includes('akusanza zonse');
      const fever =
        lower.includes('fever') ||
        lower.includes('hot body') ||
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
        lower.includes('ukupolomya') ||
        lower.includes('kutsegula m\'mimba');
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
        lower.includes('malaria medicine') ||
        lower.includes('malaria medication') ||
        lower.includes('treated for malaria') ||
        lower.includes('act last week') ||
        lower.includes('act two weeks') ||
        lower.includes('clinic last week') ||
        lower.includes('umuti wa malaria') ||
        lower.includes('mankhwala a malungo');

      const identity = resolvePatientIdentity(childName, zone);

      // Check database history for malaria treatment within last 21 days (3 weeks)
      const recentMalariaHistoryVisit = (identity.priorVisits || []).find(
        (v) =>
          v.daysAgo <= 21 &&
          (v.conditions?.includes('Malaria') ||
            (v.treatment || '').toLowerCase().includes('act') ||
            (v.classification || '').toLowerCase().includes('malaria'))
      );

      const initialRecentMalariaFlag = Boolean(
        recentMalariaHistoryVisit || narratedRecentAntimalarial
      );

      const needRdt = fever || headache || vomitingEverything || lower.includes('malaria');
      const needRespVideo = coughOrBreathing || vomitingEverything;
      const needNutritionCheck =
        sunkenEyes ||
        swollenFeetOrLegs ||
        reddishThinHair ||
        swollenAbdomen ||
        oldMansFaceOrMalnutrition ||
        diarrhoea;
      const needBruiseCheck = bruiseDetected;

      const ragCitations = ['MoH-iCCM-2024 §2.1 (General Danger Signs)'];
      if (needRdt) ragCitations.push('NMEC-Malaria-2024 §3.2 (mRDT & 3-Wk ACT Rule)');
      if (needRespVideo) ragCitations.push('MoH-iCCM-2024 §4.1 (ARI / Pneumonia Cutoff)');
      if (needNutritionCheck) ragCitations.push('MoH-IMAM-2023 §1.4 (MUAC & Pitting Oedema)');
      if (needBruiseCheck) ragCitations.push('MCDSS-CP-2024 §5.0 (TEN-4-FACESp Screening)');

      const profile = {
        ...identity,
        recentMalariaHistoryVisit,
        narratedRecentAntimalarial,
        childName,
        gender,
        caregiver,
        ageMonths,
        ageDisplay,
        zone,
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
          convulsions
        },
        prompts: {
          needRdt,
          needRespVideo,
          needNutritionCheck,
          needBruiseCheck
        },
        ragCitations
      };

      setParsedProfile(profile);
      setRdtCaptured(false);
      setRdtOutcome('Positive (Pf)');
      setRecentMalariaMed3Wks(initialRecentMalariaFlag);
      setRespCaptured(false);
      setRespBpm(coughOrBreathing ? 54 : 34);
      setChestIndrawing(coughOrBreathing);
      setMuacMm(oldMansFaceOrMalnutrition || reddishThinHair || swollenAbdomen ? 112 : 132);
      setOedemaVideoCaptured(false);
      setPittingOedema(swollenFeetOrLegs);
      setSelectedBruiseLocation('Left Elbow / Forearm');
      setBruiseCaptured(false);
      setBruiseAgeColor('Purple-Blue (1–3 days old)');
      setBruisePatterned(true);
      setAssessStep(2);
    } catch (err) {
      console.error('AURA NLP parse error:', err);
    }
  };

  // --- AGE-BASED ACT DOSING & SMART PACK COMBINER (NO SCALE NEEDED) ---
  const computeAgeBasedActPlan = (ageMonths) => {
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

    const getCount = (sku) => stock.find((s) => s.sku === sku)?.count ?? 0;

    if (getCount(requiredSku) > 0) {
      return {
        canFulfill: true,
        requiredLabel,
        tabletsNeeded,
        isCombined: false,
        explanation: `Standard age-band pack (${requiredLabel}) available in stock.`,
        deductions: [{ sku: requiredSku, qty: 1, label: requiredLabel.split(' (')[0] }]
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
          { sku: 'ACT_1x6', qty: 1, label: 'ACT 1x6' }
        ]
      };
    }

    if (requiredSku === 'ACT_1x12' && getCount('ACT_1x6') >= 2) {
      return {
        canFulfill: true,
        requiredLabel,
        tabletsNeeded: 12,
        isCombined: true,
        explanation: 'ACT 1x12 is at 0 stock. Combined 2× ACT 1x6 = 12 tablets.',
        deductions: [{ sku: 'ACT_1x6', qty: 2, label: 'ACT 1x6' }]
      };
    }

    return {
      canFulfill: false,
      requiredLabel,
      tabletsNeeded,
      isCombined: false,
      explanation: `Insufficient stock for ${requiredLabel} — refer to Kasakula RHC pharmacy.`,
      deductions: []
    };
  };

  // --- DETERMINISTIC CLINICAL SUMMARY & DANGER SIGN ENGINE ---
  const buildClinicalSummary = () => {
    if (!parsedProfile) return null;

    const dangerSigns = [];
    const conditionsDetected = [];

    if (parsedProfile.symptoms.vomitingEverything) dangerSigns.push('Vomiting Everything');
    if (parsedProfile.symptoms.convulsions) dangerSigns.push('Convulsions');

    const fastBreathingCutoff = parsedProfile.ageMonths < 12 ? 50 : 40;
    const hasFastBreathing = parsedProfile.prompts.needRespVideo && respBpm >= fastBreathingCutoff;
    const hasChestIndrawing = parsedProfile.prompts.needRespVideo && chestIndrawing;

    if (hasChestIndrawing) dangerSigns.push('Chest In-Drawing');
    if (hasFastBreathing) dangerSigns.push(`Fast Breathing (${respBpm} bpm)`);

    const hasSam =
      parsedProfile.prompts.needNutritionCheck && (muacMm < 115 || pittingOedema);
    const hasMam =
      parsedProfile.prompts.needNutritionCheck && !hasSam && muacMm >= 115 && muacMm < 125;

    if (pittingOedema) dangerSigns.push('Bilateral Pitting Oedema');
    if (muacMm < 115 && parsedProfile.prompts.needNutritionCheck) {
      dangerSigns.push(`SAM MUAC (${muacMm}mm)`);
    }

    const malariaPositive = parsedProfile.prompts.needRdt && rdtOutcome === 'Positive (Pf)';

    // Universal 3-Week (21-day) Antimalarial Medication Constraint
    const actContraindicatedRecent = malariaPositive && recentMalariaMed3Wks;

    if (actContraindicatedRecent) {
      dangerSigns.push('Malaria Meds Taken <3 Wks Ago');
    }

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
    const actPlan =
      malariaPositive && !actContraindicatedRecent
        ? computeAgeBasedActPlan(parsedProfile.ageMonths)
        : null;

    let classification = 'Uncomplicated Febrile / Viral Illness';
    if (malariaPositive && actContraindicatedRecent && isUrgentReferral) {
      classification = 'Malaria (RDT +) — Prior Malaria Meds <3 Wks + Danger Signs';
    } else if (malariaPositive && actContraindicatedRecent) {
      classification = 'Malaria (RDT +) — Repeat Infection <3 Wks (Refer for 2nd-Line Rx)';
    } else if (malariaPositive && isUrgentReferral) {
      classification = 'Severe Malaria / Danger Sign Referral';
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
    }

    return {
      dangerSigns,
      conditionsDetected,
      hasFastBreathing,
      hasChestIndrawing,
      hasSam,
      hasMam,
      malariaPositive,
      actContraindicatedRecent,
      abuseSuspected,
      isUrgentReferral,
      actPlan,
      classification
    };
  };

  // --- SUBMIT ASSESSMENT: AUTO-DEDUCT STOCK, ZERO-TRACE ABUSE PURGE & SYNC ---
  const handleCompleteAssessment = () => {
    const summary = buildClinicalSummary();
    if (!summary || !parsedProfile) return;

    const commoditiesUsedLabels = [];
    const updatedStock = stock.map((item) => ({ ...item }));

    if (parsedProfile.prompts.needRdt) {
      const rdtItem = updatedStock.find((s) => s.sku === 'RDT');
      if (rdtItem && rdtItem.count > 0) {
        rdtItem.count -= 1;
        commoditiesUsedLabels.push('Malaria RDT (1)');
      }
    }

    if (summary.actPlan && summary.actPlan.canFulfill) {
      summary.actPlan.deductions.forEach((d) => {
        const target = updatedStock.find((s) => s.sku === d.sku);
        if (target && target.count >= d.qty) {
          target.count -= d.qty;
          commoditiesUsedLabels.push(`${d.label} (${d.qty} pack)`);
        }
      });
      if (summary.actPlan.isCombined) {
        commoditiesUsedLabels.push(`Verified Dose: ${summary.actPlan.requiredLabel}`);
      }
    }

    if ((summary.hasFastBreathing || summary.hasChestIndrawing) && !summary.isUrgentReferral) {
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

    if (summary.abuseSuspected) {
      const anonAlert = {
        id: `MCDSS-${Math.floor(1000 + Math.random() * 9000)}`,
        timestamp: catTime,
        zone: parsedProfile.zone,
        childAge: parsedProfile.ageDisplay,
        bruiseLocation: selectedBruiseLocation,
        bruiseStage: bruiseAgeColor,
        patterned: bruisePatterned,
        status: 'Encrypted Alert Sent to Kasama MCDSS Social Welfare'
      };
      setWelfareAlerts((prev) => [anonAlert, ...prev]);

      setSafeguardingToast({
        alertId: anonAlert.id,
        message:
          'Anonymous alert sent to Kasama MCDSS Social Welfare. All abuse photos & notes permanently erased from this phone.'
      });
    }

    const visitId = `AUR-${Math.floor(1042 + Math.random() * 900)}`;
    const treatmentSummary =
      commoditiesUsedLabels.length > 0
        ? commoditiesUsedLabels.join(', ')
        : summary.actContraindicatedRecent
          ? 'ACT withheld (prior malaria meds <3 wks) — Urgent RHC referral'
          : 'Pre-referral stabilisation & urgent referral';

    const newCase = {
      id: visitId,
      patientId: parsedProfile.patientId,
      date: '2026-12-09',
      childName: parsedProfile.childName,
      gender: parsedProfile.gender || 'Female',
      age: parsedProfile.ageDisplay,
      guardian: parsedProfile.caregiver,
      zone: parsedProfile.zone,
      chwName: chwUser.fullName,
      timestamp: catTime,
      conditions: summary.conditionsDetected,
      classification: summary.classification,
      dangerSigns: summary.dangerSigns,
      isUrgentReferral: summary.isUrgentReferral,
      status: summary.isUrgentReferral ? 'Pending Facility Arrival' : 'Community Managed',
      commoditiesUsed: commoditiesUsedLabels,
      facilityNotes: '',
      followUpInstructions: []
    };

    setCases((prev) => [newCase, ...prev]);

    setPatientRecords((prev) => {
      const exists = prev.some((p) => p.patientId === parsedProfile.patientId);
      const newVisitEntry = {
        visitId,
        date: '2026-12-09',
        daysAgo: 0,
        source: summary.isUrgentReferral
          ? 'CHW → Kasakula RHC Referral'
          : 'CHW Community Visit',
        conditions: summary.conditionsDetected,
        classification: summary.classification,
        dangerSigns: summary.dangerSigns,
        treatment: treatmentSummary,
        outcome: summary.isUrgentReferral
          ? 'Referred to Kasakula RHC'
          : 'Managed at community level'
      };

      if (exists) {
        return prev.map((p) =>
          p.patientId === parsedProfile.patientId
            ? { ...p, visits: [...p.visits, newVisitEntry] }
            : p
        );
      }

      return [
        {
          patientId: parsedProfile.patientId,
          childName: parsedProfile.childName,
          gender: parsedProfile.gender || 'Female',
          age: parsedProfile.ageDisplay,
          guardian: parsedProfile.caregiver,
          zone: parsedProfile.zone,
          visits: [newVisitEntry]
        },
        ...prev
      ];
    });

    setAssessStep(1);
    setParsedProfile(null);
    setChwScreen(summary.isUrgentReferral ? 'referrals' : 'home');
  };

  // --- FACILITY CLINICIAN UPDATES REFERRED CASE & PUSHES FOLLOW-UP TO CHW ---
  const handleFacilitySubmitUpdate = (e) => {
    e.preventDefault();
    if (!attendingCase) return;

    const customOrders = facilityFollowUpInput
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const finalOrders =
      customOrders.length > 0
        ? customOrders
        : [
            'Home visit within 24 hours to check temperature & hydration',
            'Confirm completion of Kasakula RHC prescribed oral doses'
          ];

    const finalTreatment =
      facilityTreatmentInput.trim() ||
      'Stabilised at Kasakula RHC; IV fluids & first-line parenteral therapy administered.';

    setCases((prev) =>
      prev.map((c) =>
        c.id === attendingCase.id
          ? {
              ...c,
              status: 'Attended - Follow-up Needed',
              facilityNotes: finalTreatment,
              followUpInstructions: finalOrders
            }
          : c
      )
    );

    setPatientRecords((prev) =>
      prev.map((p) =>
        p.patientId === attendingCase.patientId
          ? {
              ...p,
              visits: p.visits.map((v) =>
                v.visitId === attendingCase.id
                  ? {
                      ...v,
                      treatment: `${v.treatment} | Facility: ${finalTreatment}`,
                      outcome: 'Attended at Kasakula RHC — CHW follow-up ordered'
                    }
                  : v
              )
            }
          : p
      )
    );

    setAttendingCase(null);
    setFacilityTreatmentInput('');
    setFacilityFollowUpInput('');
  };

  const handleMarkFollowUpDone = (caseId) => {
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, status: 'Follow-up Completed' } : c))
    );
  };

  // --- VOICE SEARCH SIMULATION FOR CHW ---
  const triggerChwVoiceSearch = () => {
    setChwVoiceSearching(true);
    setTimeout(() => {
      setChwVoiceSearching(false);
      setChwSearchQuery((prev) => (prev ? '' : 'Chanda'));
    }, 1100);
  };

  // Derived Analytics (Children Attended vs Conditions Detected + Daily Trend)
  const referredCases = cases.filter((c) => c.isUrgentReferral);
  const activeFollowUpsCount = referredCases.filter(
    (c) => c.status === 'Attended - Follow-up Needed' || c.status === 'Pending Facility Arrival'
  ).length;

  const childrenAttendedCount = cases.length;
  const diseaseCounts = {
    Malaria: 0,
    Pneumonia: 0,
    'Malnutrition / SAM': 0,
    Diarrhoea: 0
  };
  cases.forEach((c) => {
    (c.conditions || []).forEach((cond) => {
      if (diseaseCounts[cond] !== undefined) {
        diseaseCounts[cond] += 1;
      }
    });
  });
  const totalConditionsDetected = Object.values(diseaseCounts).reduce((a, b) => a + b, 0);

  const zonesList = ['Zone 1 (Lukupa)', 'Zone 2 (Chiba)', 'Zone 3 (Milima)', 'Zone 4 (Mulenga)'];
  const zoneBreakdown = zonesList.map((zoneName) => {
    const zoneCases = cases.filter((c) => c.zone === zoneName);
    const counts = { Malaria: 0, Pneumonia: 0, 'Malnutrition / SAM': 0, Diarrhoea: 0 };
    zoneCases.forEach((c) => {
      (c.conditions || []).forEach((cond) => {
        if (counts[cond] !== undefined) counts[cond] += 1;
      });
    });
    const totalConditions = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      zone: zoneName,
      shortZone: zoneName.split(' (')[1]?.replace(')', '') || zoneName,
      childrenCount: zoneCases.length,
      counts,
      totalConditions
    };
  });

  // Cases per Day series (last 5 days in Kasakula catchment)
  const daySeries = [
    { date: '2026-12-05', label: '05 Dec' },
    { date: '2026-12-06', label: '06 Dec' },
    { date: '2026-12-07', label: '07 Dec' },
    { date: '2026-12-08', label: '08 Dec' },
    { date: '2026-12-09', label: '09 Dec' }
  ].map((d) => {
    const dayCases = cases.filter((c) => c.date === d.date);
    return {
      ...d,
      childrenCount: dayCases.length,
      cases: dayCases
    };
  });

  const summaryPreview = assessStep === 3 ? buildClinicalSummary() : null;
  const activeDangerGlow =
    chwScreen === 'assess' && assessStep === 3 && summaryPreview?.isUrgentReferral;

  // Filtered Patient Records for Search
  const filterPatientDirectory = (query) => {
    const q = query.trim().toLowerCase();
    if (!q) return patientRecords;
    return patientRecords.filter(
      (p) =>
        p.childName.toLowerCase().includes(q) ||
        p.patientId.toLowerCase().includes(q) ||
        p.zone.toLowerCase().includes(q)
    );
  };

  // Filtered Cases for Chart Click Drill-Down
  const getDrillDownCases = (filterObj) => {
    if (!filterObj) return [];
    if (filterObj.type === 'zone') {
      return cases.filter((c) => c.zone === filterObj.value);
    }
    if (filterObj.type === 'disease') {
      return cases.filter((c) => (c.conditions || []).includes(filterObj.value));
    }
    if (filterObj.type === 'day') {
      return cases.filter((c) => c.date === filterObj.value);
    }
    if (filterObj.type === 'gender') {
      return cases.filter((c) => (c.gender || 'Female') === filterObj.value);
    }
    if (filterObj.type === 'ageGroup') {
      return cases.filter((c) => getAgeGroupBucket(c.age) === filterObj.value);
    }
    return [];
  };

  // Helper to categorize age string into standard under-5 / child age bands
  const getAgeGroupBucket = (ageStr = '') => {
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
  };

  // --- REUSABLE INTERACTIVE CHARTS COMPONENT (CHILDREN VS CONDITIONS + DAILY TREND + GENDER + AGE + CLICK DRILL-DOWN) ---
  const AnalyticsChartsBlock = ({ compact = false, activeFilter, onSelectFilter }) => {
    const pieColors = {
      Malaria: '#F59E0B',
      Pneumonia: '#E11D48',
      'Malnutrition / SAM': '#10B981',
      Diarrhoea: '#3B82F6',
      'Safeguarding / Abuse Flag': '#9333EA'
    };

    let cumulativePct = 0;
    const pieSegments = Object.entries(diseaseCounts).map(([label, val]) => {
      const pct = totalConditionsDetected > 0 ? (val / totalConditionsDetected) * 100 : 0;
      const start = cumulativePct;
      cumulativePct += pct;
      return { label, val, pct, start, end: cumulativePct, color: pieColors[label] };
    });

    const gradientStops =
      pieSegments.length > 0 && totalConditionsDetected > 0
        ? pieSegments
            .map((s) => `${s.color} ${s.start.toFixed(1)}% ${s.end.toFixed(1)}%`)
            .join(', ')
        : '#E2E8F0 0% 100%';

    const maxZoneConditions = Math.max(...zoneBreakdown.map((z) => z.totalConditions), 2);
    const maxDayCount = Math.max(...daySeries.map((d) => d.childrenCount), 2);

    // Gender Disaggregation (Boys vs Girls across conditions & safeguarding flags)
    const genderGroups = ['Male', 'Female'].map((g) => {
      const gCases = cases.filter((c) => (c.gender || 'Female') === g);
      const counts = {
        Malaria: 0,
        Pneumonia: 0,
        'Malnutrition / SAM': 0,
        Diarrhoea: 0,
        'Safeguarding / Abuse Flag': 0
      };
      gCases.forEach((c) => {
        (c.conditions || []).forEach((cond) => {
          if (counts[cond] !== undefined) counts[cond] += 1;
        });
        if (c.abuseFlagged) counts['Safeguarding / Abuse Flag'] += 1;
      });
      const totalItems = Object.values(counts).reduce((a, b) => a + b, 0);
      return {
        gender: g,
        label: g === 'Male' ? 'Boys' : 'Girls',
        childrenCount: gCases.length,
        counts,
        totalItems
      };
    });
    const maxGenderItems = Math.max(...genderGroups.map((g) => g.totalItems), 2);

    // Age Group Breakdown
    const ageBuckets = ['0–11 mos', '12–23 mos', '24–59 mos', '5+ yrs'].map((bucket) => {
      const bucketCases = cases.filter((c) => getAgeGroupBucket(c.age) === bucket);
      return {
        bucket,
        childrenCount: bucketCases.length,
        cases: bucketCases
      };
    });
    const maxAgeCount = Math.max(...ageBuckets.map((a) => a.childrenCount), 2);

    const drillDownList = getDrillDownCases(activeFilter);

    const toggleFilter = (type, value, displayLabel) => {
      if (activeFilter && activeFilter.type === type && activeFilter.value === value) {
        onSelectFilter(null);
      } else {
        onSelectFilter({ type, value, displayLabel });
      }
    };

    return (
      <div className={`space-y-3 ${compact ? '' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 space-y-0'}`}>
        {/* 1. PIE / DONUT CHART: CONDITIONS DETECTED VS CHILDREN ATTENDED */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Conditions Detected vs. Children
              </h4>
              <p className="text-[10px] text-slate-500">
                {childrenAttendedCount} children • {totalConditionsDetected} conditions (tap slice)
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-black">
              {childrenAttendedCount} Children
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <div
              className="relative w-24 h-24 rounded-full shrink-0 flex items-center justify-center shadow-inner cursor-pointer"
              style={{ background: `conic-gradient(${gradientStops})` }}
              title="Tap a condition legend item to filter cases"
            >
              <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center shadow-xs text-center">
                <span className="text-sm font-black text-slate-900 leading-none">
                  {childrenAttendedCount}
                </span>
                <span className="text-[8px] font-bold text-slate-500 uppercase leading-tight mt-0.5">
                  Children
                </span>
                <span className="text-[8px] font-extrabold text-teal-700 leading-none">
                  ({totalConditionsDetected} dx)
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-1">
              {pieSegments.map((seg) => {
                const isSelected =
                  activeFilter?.type === 'disease' && activeFilter?.value === seg.label;
                return (
                  <button
                    key={seg.label}
                    type="button"
                    onClick={() => toggleFilter('disease', seg.label, seg.label)}
                    className={`w-full flex items-center justify-between text-[11px] px-1.5 py-1 rounded-lg transition ${
                      isSelected
                        ? 'bg-slate-900 text-white font-black'
                        : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="font-black">
                      {seg.val} ({Math.round(seg.pct)}%)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. STACKED BAR / COLUMN CHART: CASES PER KASAMA ZONE */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Kasama Catchment Zones
              </h4>
              <p className="text-[10px] text-slate-500">
                Tap any zone bar to view disaggregated patients
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 items-end h-28 pt-3 pb-1 px-1 border-b border-slate-100">
            {zoneBreakdown.map((z) => {
              const isSelected = activeFilter?.type === 'zone' && activeFilter?.value === z.zone;
              return (
                <button
                  key={z.zone}
                  type="button"
                  onClick={() => toggleFilter('zone', z.zone, z.zone)}
                  className={`flex flex-col items-center h-full justify-end group rounded-xl p-1 transition ${
                    isSelected ? 'bg-indigo-50 ring-2 ring-indigo-500' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[9px] font-black text-slate-700 mb-1">
                    {z.childrenCount}c/{z.totalConditions}dx
                  </span>
                  <div className="w-7 bg-slate-100 rounded-t-md overflow-hidden flex flex-col-reverse justify-start h-16">
                    {Object.entries(z.counts).map(([cond, cnt]) => {
                      if (cnt === 0) return null;
                      const heightPct = (cnt / maxZoneConditions) * 100;
                      return (
                        <div
                          key={cond}
                          style={{
                            height: `${heightPct}%`,
                            backgroundColor: pieColors[cond]
                          }}
                          title={`${z.shortZone} — ${cond}: ${cnt}`}
                          className="w-full transition-all"
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-2 pt-1.5 text-center">
            {zoneBreakdown.map((z) => (
              <span key={z.zone} className="text-[10px] font-bold text-slate-600 truncate">
                {z.shortZone}
              </span>
            ))}
          </div>
        </div>

        {/* 3. CASES PER DAY TREND CHART (CLICKABLE) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Cases Per Day (Children)
              </h4>
              <p className="text-[10px] text-slate-500">
                Daily attendance • tap bar for daily list
              </p>
            </div>
            <Calendar className="w-3.5 h-3.5 text-[#0F4C5C]" />
          </div>

          <div className="grid grid-cols-5 gap-1.5 items-end h-28 pt-3 pb-1 px-1 border-b border-slate-100">
            {daySeries.map((day) => {
              const isSelected = activeFilter?.type === 'day' && activeFilter?.value === day.date;
              const barPct =
                day.childrenCount > 0 ? Math.max((day.childrenCount / maxDayCount) * 100, 22) : 6;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => toggleFilter('day', day.date, `Date: ${day.label} 2026`)}
                  className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition ${
                    isSelected ? 'bg-teal-50 ring-2 ring-teal-600' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[10px] font-black text-slate-700 mb-1">
                    {day.childrenCount}
                  </span>
                  <div className="w-6 bg-slate-100 rounded-t-md h-16 flex items-end overflow-hidden">
                    <div
                      style={{ height: `${barPct}%` }}
                      className={`w-full rounded-t-md transition-all ${
                        day.childrenCount > 0 ? 'bg-[#0F4C5C]' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-5 gap-1.5 pt-1.5 text-center">
            {daySeries.map((day) => (
              <span key={day.date} className="text-[9px] font-bold text-slate-600">
                {day.label}
              </span>
            ))}
          </div>
        </div>

        {/* 4. GENDER DISAGGREGATION CHART (BOYS VS GIRLS — CONDITIONS & ABUSE) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Gender Disaggregation (Boys vs. Girls)
              </h4>
              <p className="text-[10px] text-slate-500">
                Conditions &amp; abuse flags • tap column to filter
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 items-end h-28 pt-3 pb-1 px-4 border-b border-slate-100">
            {genderGroups.map((g) => {
              const isSelected = activeFilter?.type === 'gender' && activeFilter?.value === g.gender;
              return (
                <button
                  key={g.gender}
                  type="button"
                  onClick={() => toggleFilter('gender', g.gender, `${g.label} (${g.gender})`)}
                  className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition ${
                    isSelected ? 'bg-purple-50 ring-2 ring-purple-600' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[9px] font-black text-slate-700 mb-1">
                    {g.childrenCount}c / {g.totalItems} flags
                  </span>
                  <div className="w-8 bg-slate-100 rounded-t-md overflow-hidden flex flex-col-reverse justify-start h-16">
                    {Object.entries(g.counts).map(([cond, cnt]) => {
                      if (cnt === 0) return null;
                      const heightPct = (cnt / maxGenderItems) * 100;
                      return (
                        <div
                          key={cond}
                          style={{
                            height: `${heightPct}%`,
                            backgroundColor: pieColors[cond] || '#64748B'
                          }}
                          title={`${g.label} — ${cond}: ${cnt}`}
                          className="w-full transition-all"
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-4 pt-1.5 text-center px-4">
            {genderGroups.map((g) => (
              <span key={g.gender} className="text-[10px] font-bold text-slate-700">
                {g.label} ({g.childrenCount})
              </span>
            ))}
          </div>
        </div>

        {/* 5. AGE GROUP BREAKDOWN CHART */}
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Age Group Breakdown
              </h4>
              <p className="text-[10px] text-slate-500">
                Children by age bracket • tap bar for details
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 items-end h-28 pt-3 pb-1 px-1 border-b border-slate-100">
            {ageBuckets.map((ageItem) => {
              const isSelected =
                activeFilter?.type === 'ageGroup' && activeFilter?.value === ageItem.bucket;
              const barPct =
                ageItem.childrenCount > 0
                  ? Math.max((ageItem.childrenCount / maxAgeCount) * 100, 22)
                  : 6;
              return (
                <button
                  key={ageItem.bucket}
                  type="button"
                  onClick={() =>
                    toggleFilter('ageGroup', ageItem.bucket, `Age Group: ${ageItem.bucket}`)
                  }
                  className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition ${
                    isSelected ? 'bg-indigo-50 ring-2 ring-indigo-600' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-[10px] font-black text-slate-700 mb-1">
                    {ageItem.childrenCount}
                  </span>
                  <div className="w-6 bg-slate-100 rounded-t-md h-16 flex items-end overflow-hidden">
                    <div
                      style={{ height: `${barPct}%` }}
                      className={`w-full rounded-t-md transition-all ${
                        ageItem.childrenCount > 0 ? 'bg-indigo-600' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-2 pt-1.5 text-center">
            {ageBuckets.map((ageItem) => (
              <span key={ageItem.bucket} className="text-[9px] font-bold text-slate-600 truncate">
                {ageItem.bucket}
              </span>
            ))}
          </div>
        </div>

        {/* INTERACTIVE DRILL-DOWN DISAGGREGATION DRAWER */}
        {activeFilter && (
          <div className="col-span-full bg-slate-900 text-white rounded-2xl p-3.5 space-y-2 shadow-md">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[9px] font-black uppercase tracking-wider text-teal-300">
                  Disaggregated Drill-Down
                </span>
                <h5 className="text-xs font-black">
                  {activeFilter.displayLabel} ({drillDownList.length}{' '}
                  {drillDownList.length === 1 ? 'child' : 'children'})
                </h5>
              </div>
              <button
                type="button"
                onClick={() => onSelectFilter(null)}
                className="p-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {drillDownList.length === 0 ? (
              <p className="text-[11px] text-slate-400">No children recorded for this slice.</p>
            ) : (
              <div className="space-y-1.5">
                {drillDownList.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-800/90 border border-slate-700 rounded-xl p-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-black text-white">
                        {item.childName}{' '}
                        <span className="text-[10px] font-normal text-slate-300">
                          • {item.gender || 'Child'} • {item.age}
                        </span>
                      </p>
                      <p className="text-[10px] font-mono text-teal-300">{item.patientId}</p>
                      <p className="text-[10px] text-slate-300 mt-0.5">
                        {item.zone} • {(item.conditions || []).join(' + ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const fullRec = patientRecords.find(
                          (p) => p.patientId === item.patientId
                        );
                        if (fullRec) setSelectedPatientHistory(fullRec);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-[10px] font-black shrink-0 hover:bg-teal-500"
                    >
                      History
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col font-sans">
      {/* TOP WORKSPACE SWITCHER BAR */}
      <header className="bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-2.5">
          <AuraLogo size="sm" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900 tracking-tight text-sm sm:text-base">
                AURA
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                Kasama District • Northern Province
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              Kasakula Rural Health Centre • World Vision Zambia &amp; MoH
            </p>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setViewMode('split')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'split'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Split-Screen Live Loop
          </button>
          <button
            onClick={() => setViewMode('mobile')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'mobile'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            CHW Mobile App
          </button>
          <button
            onClick={() => setViewMode('facility')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'facility'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kasakula RHC &amp; DHO
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* =====================================================================
            LEFT PANE: CHW MOBILE APP
        ===================================================================== */}
        {(viewMode === 'split' || viewMode === 'mobile') && (
          <section
            className={`${
              viewMode === 'split' ? 'lg:col-span-5' : 'lg:col-span-6 lg:col-start-4'
            } flex justify-center`}
          >
            <div
              className={`w-full max-w-[400px] min-h-[730px] bg-white rounded-[2.6rem] border-[7px] transition-all duration-500 flex flex-col justify-between overflow-hidden relative ${
                activeDangerGlow
                  ? 'border-rose-600 shadow-[0_0_45px_rgba(225,29,72,0.55)]'
                  : 'border-slate-900 shadow-2xl'
              }`}
            >
              {/* Phone Status Notch Bar */}
              <div className="bg-slate-900 text-white px-5 pt-2 pb-2 flex items-center justify-between text-[11px] font-medium">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-teal-400" />
                  {catTime}
                </span>
                <div className="w-20 h-4 bg-black rounded-full" />
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  3G Sync
                </span>
              </div>

              {/* ===============================================================
                  AUTHENTICATION GATE: CLEAN LOGIN SCREEN
              =============================================================== */}
              {!isAuthenticated ? (
                <div className="flex-1 flex flex-col justify-between px-6 py-8 bg-white">
                  <div className="pt-4 flex flex-col items-center">
                    <AuraLogo size="lg" />
                  </div>

                  <form onSubmit={handleLoginSubmit} className="space-y-4 my-auto">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Username
                      </label>
                      <input
                        type="text"
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        placeholder="firstnamelastname"
                        autoCapitalize="none"
                        className="w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C] bg-slate-50"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-4 py-3 rounded-2xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C] bg-slate-50"
                      />
                    </div>

                    {loginError && (
                      <p className="text-xs font-bold text-rose-600 text-center">{loginError}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3.5 rounded-2xl bg-[#0F4C5C] text-white font-extrabold text-sm shadow-lg hover:bg-[#0B3945] transition active:scale-[0.99]"
                    >
                      Sign In
                    </button>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setResetSent(false);
                          setShowForgotModal(true);
                        }}
                        className="text-xs font-bold text-[#F25C19] hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  </form>

                  <div className="h-4" />

                  {showForgotModal && (
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-5 z-40">
                      <div className="bg-white rounded-3xl p-5 w-full max-w-xs shadow-2xl space-y-3 border border-slate-200">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-black text-slate-900">Reset Password</h3>
                          <button
                            type="button"
                            onClick={() => setShowForgotModal(false)}
                            className="p-1 text-slate-400 hover:text-slate-700"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {!resetSent ? (
                          <>
                            <p className="text-xs text-slate-600">
                              Send a PIN reset SMS to your registered Kasakula RHC supervisor line for{' '}
                              <span className="font-bold text-slate-900">
                                {loginUsername || 'mutalemwansa'}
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
                  <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {chwScreen !== 'home' ? (
                        <button
                          onClick={() => {
                            setChwScreen('home');
                            setAssessStep(1);
                          }}
                          className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
                          aria-label="Back to Home"
                        >
                          <Home className="w-4 h-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-[#F25C19]" />
                          <span>
                            {chwUser.fullName} • {chwUser.facility}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          handleLanguageSwitch(
                            language === 'en'
                              ? 'bemba'
                              : language === 'bemba'
                                ? 'nyanja'
                                : 'en'
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200 transition"
                        title="Switch language: English / Icibemba / Cinyanja"
                      >
                        {language === 'en'
                          ? 'EN'
                          : language === 'bemba'
                            ? 'BEMBA'
                            : 'NYANJA'}
                      </button>

                      <button
                        onClick={() => setChwScreen('stock')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-100 transition"
                        title="View Stock Levels"
                      >
                        <Package className="w-3.5 h-3.5" />
                        Stock
                      </button>

                      <button
                        onClick={() => setIsAuthenticated(false)}
                        className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-800"
                        title="Lock / Sign Out"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Safeguarding Zero-Trace Banner */}
                  {safeguardingToast && (
                    <div className="mx-3 mt-2.5 p-2.5 rounded-2xl bg-purple-950 text-white text-xs shadow-lg border border-purple-700 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <p className="font-bold text-purple-200 text-[11px]">
                          MCDSS Alert #{safeguardingToast.alertId} Sent
                        </p>
                        <p className="text-[10px] text-purple-100 mt-0.5 leading-snug">
                          {safeguardingToast.message}
                        </p>
                      </div>
                      <button
                        onClick={() => setSafeguardingToast(null)}
                        className="text-purple-300 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* ===============================================================
                      SCREEN 1: 3-BUTTON CHW HOMESCREEN
                  =============================================================== */}
                  {chwScreen === 'home' && (
                    <div className="flex-1 flex flex-col justify-between px-5 pt-4 pb-10 bg-gradient-to-b from-white via-slate-50/40 to-slate-100/80">
                      <div className="flex-1 flex flex-col items-center justify-center">
                        <AuraLogo size="xl" />
                      </div>

                      <div className="pt-2">
                        <div className="grid grid-cols-3 gap-3 items-center">
                          <button
                            onClick={() => setChwScreen('referrals')}
                            className="relative flex flex-col items-center justify-center py-5 px-2 rounded-3xl bg-gradient-to-b from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/30 hover:brightness-105 active:scale-95 transition"
                          >
                            {activeFollowUpsCount > 0 && (
                              <span className="absolute -top-2 -right-1.5 w-6 h-6 rounded-full bg-rose-600 border-2 border-white text-white text-[11px] font-black flex items-center justify-center shadow">
                                {activeFollowUpsCount}
                              </span>
                            )}
                            <ClipboardList className="w-7 h-7 mb-1.5" />
                            <span className="text-xs font-extrabold tracking-wide">Referrals</span>
                          </button>

                          <button
                            onClick={() => {
                              setAssessStep(1);
                              setChwScreen('assess');
                            }}
                            className="flex flex-col items-center justify-center py-6 px-2 rounded-[2rem] bg-gradient-to-b from-emerald-500 to-teal-700 text-white shadow-xl shadow-teal-600/35 ring-4 ring-emerald-100 hover:brightness-105 active:scale-95 transition"
                          >
                            <Mic className="w-8 h-8 mb-1.5" />
                            <span className="text-xs font-black tracking-wide">Assess</span>
                          </button>

                          <button
                            onClick={() => setChwScreen('dashboard')}
                            className="flex flex-col items-center justify-center py-5 px-2 rounded-3xl bg-gradient-to-b from-blue-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/30 hover:brightness-105 active:scale-95 transition"
                          >
                            <BarChart3 className="w-7 h-7 mb-1.5" />
                            <span className="text-xs font-extrabold tracking-wide">Cases</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ===============================================================
                      SCREEN 2: GUIDED SPEECH & MULTIMODAL ASSESSMENT
                  =============================================================== */}
                  {chwScreen === 'assess' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 bg-slate-50">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span className={assessStep >= 1 ? 'text-teal-700' : ''}>1. Speak</span>
                        <span>→</span>
                        <span className={assessStep >= 2 ? 'text-teal-700' : ''}>2. AI Scan</span>
                        <span>→</span>
                        <span className={assessStep >= 3 ? 'text-teal-700' : ''}>3. Action</span>
                      </div>

                      {/* STEP 1: CLEAN VOICE NARRATION */}
                      {assessStep === 1 && (
                        <div className="space-y-4 pt-2">
                          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs text-center space-y-3">
                            <button
                              type="button"
                              onClick={toggleNarrationRecording}
                              className={`mx-auto w-20 h-20 rounded-full flex items-center justify-center text-white shadow-lg transition ${
                                isRecording
                                  ? 'bg-rose-600 animate-pulse ring-8 ring-rose-100'
                                  : 'bg-gradient-to-br from-emerald-500 to-teal-700 hover:scale-105'
                              }`}
                            >
                              {isRecording ? (
                                <MicOff className="w-9 h-9" />
                              ) : (
                                <Mic className="w-9 h-9" />
                              )}
                            </button>
                            <div>
                              <h3 className="text-sm font-black text-slate-900 leading-snug px-2">
                                {isRecording
                                  ? `Listening (${
                                      language === 'bemba'
                                        ? 'Icibemba'
                                        : language === 'nyanja'
                                          ? 'Cinyanja'
                                          : 'English'
                                    })...`
                                  : 'Please give details of the child and his/her signs and symptoms'}
                              </h3>
                              {micStatusNote && (
                                <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">
                                  {micStatusNote}
                                </p>
                              )}
                            </div>

                            <textarea
                              rows={5}
                              value={narrativeText}
                              onChange={(e) => setNarrativeText(e.target.value)}
                              className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-2xl p-3 focus:outline-none focus:ring-2 focus:ring-teal-500"
                              placeholder="Speak or type the child's name, age, zone, and signs/symptoms..."
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => analyzeNarrative(narrativeText)}
                            className="w-full py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-sm shadow-lg hover:bg-slate-800 flex items-center justify-center gap-2 transition"
                          >
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                            Analyse and Diagnose
                          </button>
                        </div>
                      )}

                      {/* STEP 2: MULTIMODAL AI CHECKS (BODY MAP, CAMERA & VIDEO TRIGGERS) */}
                      {assessStep === 2 && parsedProfile && (
                        <div className="space-y-3">
                          <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs space-y-1.5">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-xs font-extrabold text-slate-900">
                                  {parsedProfile.childName} • {parsedProfile.gender} • {parsedProfile.ageDisplay}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {parsedProfile.zone} • Caregiver: {parsedProfile.caregiver}
                                </p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  parsedProfile.isReturnPatient
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-teal-50 text-teal-800'
                                }`}
                              >
                                {parsedProfile.isReturnPatient ? 'Return Patient' : 'New Patient'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                              <span className="text-[10px] font-mono font-bold text-slate-700">
                                ID: {parsedProfile.patientId}
                              </span>
                              <div className="flex items-center gap-1">
                                {['Female', 'Male'].map((g) => (
                                  <button
                                    key={g}
                                    type="button"
                                    onClick={() =>
                                      setParsedProfile((prev) => ({ ...prev, gender: g }))
                                    }
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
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

                          {/* 1. BRUISE DETECTED -> ROTATABLE BODY MAP + LIVE CAMERA */}
                          {parsedProfile.prompts.needBruiseCheck && (
                            <div className="bg-white rounded-2xl p-3 border-2 border-purple-200 space-y-2.5 shadow-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-purple-950 flex items-center gap-1.5">
                                  <ShieldAlert className="w-4 h-4 text-purple-600" />
                                  Bruise Body Map &amp; Photo Check
                                </span>
                                <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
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
                                onCaptureComplete={() => setBruiseCaptured(true)}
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
                                    className={`text-[11px] font-bold rounded-xl p-2 border ${
                                      bruisePatterned
                                        ? 'bg-purple-600 text-white border-purple-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    {bruisePatterned ? 'Patterned Mark: YES' : 'Non-Patterned'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* 2. FEVER / HEADACHE / MALARIA SYMPTOMS -> LIVE RDT CAMERA + 3-WEEK MEDICATION CHECK */}
                          {parsedProfile.prompts.needRdt && (
                            <div className="bg-white rounded-2xl p-3 border border-amber-200 space-y-2.5 shadow-xs">
                              <LiveMediaCaptureCard
                                mode="photo"
                                title="Malaria RDT Strip Camera"
                                subtitle="Detects faint Pf/Pan test lines to prevent false negatives"
                                guideOverlayText="C [  ] T — ALIGN RDT WINDOW"
                                captured={rdtCaptured}
                                onCaptureComplete={() => setRdtCaptured(true)}
                                badgeColor="amber"
                              />
                              <div className="flex gap-2">
                                {['Positive (Pf)', 'Negative'].map((res) => (
                                  <button
                                    key={res}
                                    type="button"
                                    onClick={() => setRdtOutcome(res)}
                                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition ${
                                      rdtOutcome === res
                                        ? res.includes('Positive')
                                          ? 'bg-rose-600 text-white border-rose-600'
                                          : 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                    }`}
                                  >
                                    {res}
                                  </button>
                                ))}
                              </div>

                              {/* MANDATORY 3-WEEK ANTIMALARIAL MEDICATION SCREENING WHEN RDT IS POSITIVE */}
                              {rdtOutcome === 'Positive (Pf)' && (
                                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                                  <p className="text-[11px] font-black text-amber-950 leading-snug">
                                    Ask Caregiver: Did {parsedProfile.childName} take ANY malaria medicine in the past 3 weeks (clinic, pharmacy, or home)?
                                  </p>
                                  {parsedProfile.recentMalariaHistoryVisit && (
                                    <p className="text-[10px] font-bold text-rose-700">
                                      Database Flag: Treated {parsedProfile.recentMalariaHistoryVisit.daysAgo} day(s) ago ({parsedProfile.recentMalariaHistoryVisit.visitId}).
                                    </p>
                                  )}
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setRecentMalariaMed3Wks(true)}
                                      className={`py-1.5 rounded-xl text-xs font-black border transition ${
                                        recentMalariaMed3Wks
                                          ? 'bg-rose-600 text-white border-rose-600'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      Yes (&lt;3 Wks) → Refer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRecentMalariaMed3Wks(false)}
                                      className={`py-1.5 rounded-xl text-xs font-black border transition ${
                                        !recentMalariaMed3Wks
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      No (Safe for ACT)
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* 3. DIFFICULTY BREATHING / COUGH -> LIVE VIDEO CAMERA FOR PNEUMONIA */}
                          {parsedProfile.prompts.needRespVideo && (
                            <div className="bg-white rounded-2xl p-3 border border-rose-200 space-y-2.5 shadow-xs">
                              <LiveMediaCaptureCard
                                mode="video"
                                title="Chest Wall & Breathing Video AI"
                                subtitle="Counts breaths/min & detects subcostal chest in-drawing"
                                guideOverlayText="POINT AT BARE CHEST (3 SEC)"
                                captured={respCaptured}
                                onCaptureComplete={() => setRespCaptured(true)}
                                badgeColor="rose"
                              />
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">
                                    AI Breath Count
                                  </span>
                                  <input
                                    type="number"
                                    value={respBpm}
                                    onChange={(e) => setRespBpm(Number(e.target.value))}
                                    className="w-full font-black text-slate-900 bg-transparent focus:outline-none"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setChestIndrawing(!chestIndrawing)}
                                  className={`p-2 rounded-xl border text-left transition ${
                                    chestIndrawing
                                      ? 'bg-rose-600 text-white border-rose-600 font-bold'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  <span className="text-[10px] opacity-80 block">
                                    Chest In-Drawing
                                  </span>
                                  <span className="text-xs font-extrabold">
                                    {chestIndrawing ? 'DETECTED' : 'None'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* 4. SUNKEN EYES / OLD MAN'S FACE / SWOLLEN FEET / HAIR / ABDOMEN -> MUAC + FEET OEDEMA VIDEO */}
                          {parsedProfile.prompts.needNutritionCheck && (
                            <div className="bg-white rounded-2xl p-3 border border-indigo-200 space-y-2.5 shadow-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                                  <Baby className="w-4 h-4 text-indigo-600" />
                                  MUAC Tape &amp; Feet Pitting Oedema Video
                                </span>
                                <span
                                  className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                                    muacMm < 115
                                      ? 'bg-rose-100 text-rose-700'
                                      : muacMm < 125
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {muacMm} mm ({muacMm < 115 ? 'RED' : muacMm < 125 ? 'YELLOW' : 'GREEN'})
                                </span>
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px] font-bold text-slate-500">
                                  <span>Measure Mid-Upper Arm (MUAC Tape):</span>
                                  <span>{muacMm} mm</span>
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
                                title="Feet Pitting Oedema Video Check"
                                subtitle="Press thumb on dorsum of both feet for 3s & record rebound"
                                guideOverlayText="PRESS TOP OF FEET (3 SEC)"
                                captured={oedemaVideoCaptured}
                                onCaptureComplete={() => setOedemaVideoCaptured(true)}
                                badgeColor="indigo"
                              />

                              <button
                                type="button"
                                onClick={() => setPittingOedema(!pittingOedema)}
                                className={`w-full py-2 rounded-xl text-xs font-bold border transition ${
                                  pittingOedema
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                {pittingOedema
                                  ? 'Bilateral Pitting Oedema: PRESENT (Grade ++)'
                                  : 'Bilateral Pitting Oedema: Absent'}
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setAssessStep(3)}
                            className="w-full py-3 rounded-2xl bg-teal-700 text-white font-extrabold text-sm shadow-md hover:bg-teal-800 flex items-center justify-center gap-2 transition"
                          >
                            View Clinical Decision
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* STEP 3: DETERMINISTIC AI + ZAMBIA MOH RAG CLINICAL DECISION */}
                      {assessStep === 3 && summaryPreview && parsedProfile && (
                        <div className="space-y-3">
                          {summaryPreview.isUrgentReferral ? (
                            <div className="p-3.5 rounded-2xl bg-rose-600 text-white shadow-lg space-y-1.5">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="w-5 h-5 shrink-0 animate-bounce" />
                                <span className="text-xs font-black uppercase tracking-wider">
                                  Urgent Referral — Kasakula RHC
                                </span>
                              </div>
                              <p className="text-sm font-extrabold">
                                {summaryPreview.classification}
                              </p>
                              <div className="flex flex-wrap gap-1 pt-1">
                                {summaryPreview.dangerSigns.map((ds) => (
                                  <span
                                    key={ds}
                                    className="px-2 py-0.5 rounded-md bg-rose-800 text-[10px] font-bold"
                                  >
                                    {ds}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="p-3.5 rounded-2xl bg-emerald-600 text-white shadow-md space-y-1">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-5 h-5 shrink-0" />
                                <span className="text-xs font-black uppercase tracking-wider">
                                  Treat at Community Level
                                </span>
                              </div>
                              <p className="text-sm font-extrabold">
                                {summaryPreview.classification}
                              </p>
                            </div>
                          )}

                          {/* 3-Week Malaria Medication Restriction Alert */}
                          {summaryPreview.actContraindicatedRecent && (
                            <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 space-y-1">
                              <div className="flex items-center gap-1.5 text-xs font-black text-rose-800">
                                <Ban className="w-4 h-4 text-rose-600 shrink-0" />
                                Do NOT Dispense ACT (Treated &lt;3 Weeks Ago)
                              </div>
                              <p className="text-[11px] leading-snug text-rose-900">
                                Child took malaria medication within the past 21 days. Per Zambia MoH iCCM guidelines, refer urgently to Kasakula RHC for second-line antimalarial management.
                              </p>
                            </div>
                          )}

                          {/* Deterministic AI + Zambia MoH RAG Audit Card */}
                          <div className="bg-slate-900 text-white rounded-2xl p-3 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black uppercase tracking-wider text-teal-300 flex items-center gap-1">
                                <Cpu className="w-3.5 h-3.5" /> Deterministic Rule Engine
                              </span>
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-300 flex items-center gap-1">
                                <BookOpen className="w-3 h-3" /> Zambia MoH RAG
                              </span>
                            </div>
                            <p className="text-[10px] font-mono text-teal-200">
                              Patient ID: {parsedProfile.patientId}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {parsedProfile.ragCitations.map((cite) => (
                                <span
                                  key={cite}
                                  className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-200 font-medium"
                                >
                                  {cite}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Age-Based ACT Dosing & Smart Pack Combiner */}
                          {summaryPreview.actPlan && (
                            <div className="bg-white rounded-2xl p-3 border border-amber-300 space-y-1.5 shadow-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-extrabold text-slate-900">
                                  Age-Based ACT Dosing ({parsedProfile.ageDisplay})
                                </span>
                                {summaryPreview.actPlan.isCombined && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black">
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
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {summaryPreview.actPlan.deductions.map((d) => (
                                  <span
                                    key={d.sku}
                                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[10px] font-bold"
                                  >
                                    -{d.qty} × {d.label}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Zero-Trace Child Protection Notice */}
                          {summaryPreview.abuseSuspected && (
                            <div className="p-3 rounded-2xl bg-purple-50 border border-purple-300 text-purple-950 space-y-1">
                              <div className="flex items-center gap-1.5 text-xs font-extrabold text-purple-900">
                                <Lock className="w-3.5 h-3.5 text-purple-700" />
                                Safeguarding Relay ({selectedBruiseLocation} • {bruiseAgeColor})
                              </div>
                              <p className="text-[11px] leading-snug text-purple-800">
                                Anonymous report will go to Kasama MCDSS Social Welfare and erase all abuse evidence from this phone on save.
                              </p>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={handleCompleteAssessment}
                            className="w-full py-3.5 rounded-2xl bg-slate-900 text-white font-extrabold text-sm shadow-lg hover:bg-slate-800 flex items-center justify-center gap-2 transition"
                          >
                            <Check className="w-4 h-4 text-emerald-400" />
                            Save, Sync &amp; Update Stock
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ===============================================================
                      SCREEN 3: LOW-TEXT SCANNABLE REFERRALS & FACILITY FOLLOW-UPS
                  =============================================================== */}
                  {chwScreen === 'referrals' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-black text-slate-900">Referrals &amp; Follow-Ups</h3>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {referredCases.length} Active
                        </span>
                      </div>

                      {referredCases.map((item) => {
                        const isAttended = item.status === 'Attended - Follow-up Needed';
                        const isCompleted = item.status === 'Follow-up Completed';

                        return (
                          <div
                            key={item.id}
                            className={`rounded-2xl p-3.5 border shadow-xs space-y-2.5 ${
                              isAttended
                                ? 'bg-emerald-50/70 border-emerald-300'
                                : isCompleted
                                  ? 'bg-white border-slate-200 opacity-75'
                                  : 'bg-amber-50/60 border-amber-300'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-black text-slate-900">
                                    {item.childName}
                                  </span>
                                  <span className="text-[11px] text-slate-500">• {item.age}</span>
                                </div>
                                <p className="text-[10px] font-mono text-slate-500">
                                  {item.patientId}
                                </p>
                                <p className="text-[11px] text-slate-600">{item.zone}</p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                                  isAttended
                                    ? 'bg-emerald-600 text-white'
                                    : isCompleted
                                      ? 'bg-slate-200 text-slate-700'
                                      : 'bg-rose-600 text-white'
                                }`}
                              >
                                {isAttended
                                  ? 'Follow-Up Ready'
                                  : isCompleted
                                    ? 'Done'
                                    : 'At Kasakula RHC'}
                              </span>
                            </div>

                            {item.dangerSigns.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {item.dangerSigns.map((ds) => (
                                  <span
                                    key={ds}
                                    className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-bold"
                                  >
                                    {ds}
                                  </span>
                                ))}
                              </div>
                            )}

                            {item.followUpInstructions.length > 0 && (
                              <div className="bg-white rounded-xl p-2.5 border border-emerald-200 space-y-1.5">
                                <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
                                  Kasakula RHC Orders:
                                </p>
                                <ul className="space-y-1">
                                  {item.followUpInstructions.map((step, i) => (
                                    <li
                                      key={i}
                                      className="text-xs font-semibold text-slate-800 flex items-start gap-1.5"
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                                      <span>{step}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {isAttended && (
                              <button
                                onClick={() => handleMarkFollowUpDone(item.id)}
                                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 transition flex items-center justify-center gap-1.5 shadow-xs"
                              >
                                <UserCheck className="w-4 h-4" />
                                Mark Home Visit Done
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* ===============================================================
                      SCREEN 4: CHW CASES DASHBOARD (VOICE SEARCH + INTERACTIVE CHARTS)
                  =============================================================== */}
                  {chwScreen === 'dashboard' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-black text-slate-900">Kasama Zone Cases</h3>
                          <p className="text-[11px] text-slate-500">
                            {childrenAttendedCount} children • {totalConditionsDetected} conditions
                          </p>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Synced
                        </span>
                      </div>

                      {/* VOICE-DEFAULT & TEXT PATIENT SEARCH */}
                      <div className="bg-white rounded-2xl p-2.5 border border-slate-200 shadow-xs space-y-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={triggerChwVoiceSearch}
                            className={`p-2 rounded-xl text-white shrink-0 transition ${
                              chwVoiceSearching
                                ? 'bg-rose-600 animate-pulse'
                                : 'bg-[#0F4C5C] hover:bg-[#0B3945]'
                            }`}
                            title="Voice Search Patient by Name or ID"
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
                              className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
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
                                  className="w-full text-left p-2 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/80 border border-indigo-200 flex items-center justify-between transition"
                                >
                                  <div>
                                    <p className="text-xs font-black text-slate-900">
                                      {rec.childName}{' '}
                                      <span className="text-[10px] font-normal text-slate-600">
                                        ({rec.age})
                                      </span>
                                    </p>
                                    <p className="text-[10px] font-mono text-indigo-800">
                                      {rec.patientId}
                                    </p>
                                  </div>
                                  <span className="text-[10px] font-black text-indigo-700 flex items-center gap-0.5">
                                    {rec.visits.length} visits <ChevronRight className="w-3.5 h-3.5" />
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>

                      <AnalyticsChartsBlock
                        compact={true}
                        activeFilter={chwChartFilter}
                        onSelectFilter={setChwChartFilter}
                      />

                      <div className="space-y-2 pt-1">
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                          Recent Visits (Tap to View History)
                        </p>
                        {cases.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              const rec = patientRecords.find((p) => p.patientId === c.patientId);
                              if (rec) setSelectedPatientHistory(rec);
                            }}
                            className="w-full text-left bg-white rounded-2xl p-3 border border-slate-200 flex items-center justify-between hover:border-indigo-300 transition"
                          >
                            <div>
                              <p className="text-xs font-extrabold text-slate-900">
                                {c.childName}{' '}
                                <span className="text-[10px] font-normal text-slate-500">
                                  ({c.gender || 'Child'} • {c.age})
                                </span>
                              </p>
                              <p className="text-[10px] font-mono text-slate-500">{c.patientId}</p>
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                {(c.conditions || []).join(' + ')} • {c.zone}
                              </p>
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                c.isUrgentReferral
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {c.isUrgentReferral ? 'Referred' : 'Treated'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ===============================================================
                      SCREEN 5: COMMODITY STOCK LEVELS (BAR CHART + NUMBERS)
                  =============================================================== */}
                  {chwScreen === 'stock' && (
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-black text-slate-900">Commodity Stock</h3>
                          <p className="text-[11px] text-slate-500">
                            Auto-deducted &amp; pack-split adjusted
                          </p>
                        </div>
                        <button
                          onClick={() => setStock(INITIAL_STOCK)}
                          className="text-[11px] font-bold text-teal-700 flex items-center gap-1 hover:underline"
                        >
                          <RefreshCw className="w-3 h-3" /> Restock
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {stock.map((item) => {
                          const pct = Math.min(100, Math.round((item.count / item.max) * 100));
                          const isLow = item.count <= 2;
                          return (
                            <div
                              key={item.sku}
                              className="bg-white rounded-2xl p-3 border border-slate-200 space-y-2 shadow-xs"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="text-xs font-extrabold text-slate-900">
                                    {item.name}
                                  </p>
                                  <span className="text-[10px] font-semibold text-slate-400">
                                    {item.category}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span
                                    className={`text-sm font-black ${
                                      item.count === 0
                                        ? 'text-rose-600'
                                        : isLow
                                          ? 'text-amber-600'
                                          : 'text-emerald-700'
                                    }`}
                                  >
                                    {item.count}
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-400">
                                    {' '}
                                    / {item.max} {item.unit}
                                  </span>
                                </div>
                              </div>

                              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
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
                    </div>
                  )}
                </>
              )}

              {/* Bottom Home Indicator */}
              <div className="bg-white py-2 flex justify-center">
                <div className="w-28 h-1 bg-slate-300 rounded-full" />
              </div>
            </div>
          </section>
        )}

        {/* =====================================================================
            RIGHT PANE: KASAKULA RURAL HEALTH CENTRE & DHO DASHBOARD
        ===================================================================== */}
        {(viewMode === 'split' || viewMode === 'facility') && (
          <section
            className={`${
              viewMode === 'split' ? 'lg:col-span-7' : 'lg:col-span-12'
            } space-y-4`}
          >
            {/* Facility Header Card */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-black text-slate-900">
                        Kasakula Rural Health Centre
                      </h2>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Live DHIS2 / HMIS Bridge
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Kasama District Health Office • Northern Province • {catTime}
                    </p>
                  </div>
                </div>

                {/* Facility Tabs */}
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setFacilityTab('referrals')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                      facilityTab === 'referrals'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
                    Referrals ({referredCases.length})
                  </button>
                  <button
                    onClick={() => setFacilityTab('analytics')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                      facilityTab === 'analytics'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                    Charts &amp; Directory
                  </button>
                  <button
                    onClick={() => setFacilityTab('safeguarding')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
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

              {/* KPI Strip Distinguishing Children Attended vs Conditions Detected */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] font-bold text-slate-500">Children Attended</span>
                  <p className="text-xl font-black text-slate-900 mt-0.5">
                    {childrenAttendedCount}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-teal-50 border border-teal-200">
                  <span className="text-[11px] font-bold text-teal-800">Conditions Detected</span>
                  <p className="text-xl font-black text-teal-900 mt-0.5">
                    {totalConditionsDetected}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                  <span className="text-[11px] font-bold text-rose-700">Incoming Referrals</span>
                  <p className="text-xl font-black text-rose-700 mt-0.5">
                    {referredCases.filter((c) => c.status === 'Pending Facility Arrival').length}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[11px] font-bold text-emerald-700">CHW Follow-Ups</span>
                  <p className="text-xl font-black text-emerald-700 mt-0.5">
                    {referredCases.filter((c) => c.status === 'Attended - Follow-up Needed').length}
                  </p>
                </div>
              </div>
            </div>

            {/* TAB 1: INCOMING REFERRALS & CLINICIAN DISCHARGE LOOP */}
            {facilityTab === 'referrals' && (
              <div className="space-y-3">
                {referredCases.map((refCase) => (
                  <div
                    key={refCase.id}
                    className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {refCase.id}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                            {refCase.patientId}
                          </span>
                          <h3 className="text-sm sm:text-base font-black text-slate-900">
                            {refCase.childName} ({refCase.gender || 'Child'} • {refCase.age})
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {refCase.zone} • CHW {refCase.chwName} • {refCase.timestamp}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const rec = patientRecords.find(
                              (p) => p.patientId === refCase.patientId
                            );
                            if (rec) setSelectedPatientHistory(rec);
                          }}
                          className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                        >
                          <History className="w-3 h-3" /> History
                        </button>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                            refCase.status === 'Pending Facility Arrival'
                              ? 'bg-rose-600 text-white animate-pulse'
                              : refCase.status === 'Attended - Follow-up Needed'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {refCase.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-extrabold text-slate-800 mr-1">
                        {refCase.classification}:
                      </span>
                      {refCase.dangerSigns.map((sign) => (
                        <span
                          key={sign}
                          className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold"
                        >
                          {sign}
                        </span>
                      ))}
                    </div>

                    {refCase.facilityNotes && (
                      <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 text-xs space-y-1.5">
                        <p className="text-slate-700">
                          <span className="font-extrabold text-slate-900">
                            Kasakula RHC Treatment:
                          </span>{' '}
                          {refCase.facilityNotes}
                        </p>
                        {refCase.followUpInstructions.length > 0 && (
                          <p className="text-emerald-800 font-semibold">
                            <span className="font-extrabold">CHW Follow-Up Orders:</span>{' '}
                            {refCase.followUpInstructions.join(' • ')}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        onClick={() => {
                          setAttendingCase(refCase);
                          setFacilityTreatmentInput(refCase.facilityNotes || '');
                          setFacilityFollowUpInput(refCase.followUpInstructions.join('\n'));
                        }}
                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold hover:bg-indigo-700 transition flex items-center gap-1.5 shadow-xs"
                      >
                        <Stethoscope className="w-4 h-4" />
                        {refCase.status === 'Pending Facility Arrival'
                          ? 'Attend & Send Follow-Up to CHW'
                          : 'Update Treatment & Follow-Up'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 2: FACILITY INTERACTIVE CHARTS & PATIENT SEARCH DIRECTORY */}
            {facilityTab === 'analytics' && (
              <div className="space-y-4">
                <AnalyticsChartsBlock
                  compact={false}
                  activeFilter={facilityChartFilter}
                  onSelectFilter={setFacilityChartFilter}
                />

                {/* FACILITY PATIENT DIRECTORY SEARCH */}
                <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                        Kasakula Catchment Patient Directory &amp; Visit History
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Search by child name or persistent Patient ID (AURA-YYYY-KAS-ZONE-0001)
                      </p>
                    </div>
                    <div className="relative w-full sm:w-72">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={facilitySearchQuery}
                        onChange={(e) => setFacilitySearchQuery(e.target.value)}
                        placeholder="Search name or AURA-2026-..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                          <th className="py-2 pr-2">Patient ID</th>
                          <th className="py-2 px-2">Child &amp; Age</th>
                          <th className="py-2 px-2">Zone</th>
                          <th className="py-2 px-2">Visits</th>
                          <th className="py-2 pl-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filterPatientDirectory(facilitySearchQuery).map((rec) => (
                          <tr key={rec.patientId} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-2 font-mono text-[11px] font-bold text-indigo-700">
                              {rec.patientId}
                            </td>
                            <td className="py-2.5 px-2 font-extrabold text-slate-900">
                              {rec.childName}{' '}
                              <span className="font-normal text-slate-500">
                                ({rec.gender || 'Child'} • {rec.age})
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-slate-600">{rec.zone}</td>
                            <td className="py-2.5 px-2 font-bold text-slate-800">
                              {rec.visits.length}
                            </td>
                            <td className="py-2.5 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedPatientHistory(rec)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-extrabold text-[11px] hover:bg-indigo-100"
                              >
                                View History
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CONFIDENTIAL MCDSS SOCIAL WELFARE VAULT */}
            {facilityTab === 'safeguarding' && (
              <div className="bg-purple-950 text-white rounded-3xl p-5 border border-purple-800 shadow-lg space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-purple-300">
                      Restricted Access • MCDSS Social Welfare Only
                    </span>
                    <h3 className="text-base font-black">
                      Anonymous Child Protection Alerts (Kasama)
                    </h3>
                  </div>
                  <Lock className="w-5 h-5 text-purple-300" />
                </div>

                {welfareAlerts.length === 0 ? (
                  <p className="text-xs text-purple-200 bg-purple-900/50 p-4 rounded-2xl border border-purple-800">
                    No active alerts. Run a bruise assessment on the CHW app to test anonymous MCDSS dispatch and automatic device purge.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {welfareAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="p-3.5 rounded-2xl bg-purple-900/80 border border-purple-700 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-black text-purple-200">
                          <span>Alert #{alert.id}</span>
                          <span>{alert.timestamp}</span>
                        </div>
                        <p>
                          <strong>Zone:</strong> {alert.zone} • <strong>Child Age:</strong>{' '}
                          {alert.childAge}
                        </p>
                        <p>
                          <strong>Location &amp; Bruise Stage:</strong> {alert.bruiseLocation} —{' '}
                          {alert.bruiseStage}{' '}
                          {alert.patterned ? '(Patterned Mark Flagged)' : ''}
                        </p>
                        <p className="text-[11px] text-emerald-300 font-semibold pt-1">
                          ✓ {alert.status} (Purged from CHW device)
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

      {/* =====================================================================
          MODAL: PATIENT LONGITUDINAL VISIT HISTORY (CHW + FACILITY RECORDS)
      ===================================================================== */}
      {selectedPatientHistory && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-mono font-black px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {selectedPatientHistory.patientId}
                </span>
                <h3 className="text-base font-black text-slate-900 mt-1">
                  {selectedPatientHistory.childName} ({selectedPatientHistory.gender || 'Child'} • {selectedPatientHistory.age})
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedPatientHistory.zone} • Caregiver: {selectedPatientHistory.guardian}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatientHistory(null)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Complete Longitudinal Care Timeline ({selectedPatientHistory.visits.length} Visits)
              </p>
              {selectedPatientHistory.visits.map((v, idx) => (
                <div
                  key={`${v.visitId}-${idx}`}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-900">
                      {v.date} • {v.visitId}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                      {v.source}
                    </span>
                  </div>
                  <p className="font-extrabold text-teal-800">{v.classification}</p>
                  {v.dangerSigns && v.dangerSigns.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {v.dangerSigns.map((ds) => (
                        <span
                          key={ds}
                          className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold"
                        >
                          {ds}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-slate-700">
                    <span className="font-bold text-slate-900">Treatment:</span> {v.treatment}
                  </p>
                  <p className="text-slate-600">
                    <span className="font-bold text-slate-900">Outcome:</span> {v.outcome}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSelectedPatientHistory(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
            >
              Close History
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: CLINICIAN ATTENDS REFERRED CASE & SENDS FOLLOW-UP ORDERS
      ===================================================================== */}
      {attendingCase && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleFacilitySubmitUpdate}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
                  Kasakula RHC Clinical Update
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  {attendingCase.childName} ({attendingCase.gender || 'Child'} • {attendingCase.age})
                </h3>
                <p className="text-xs text-slate-500">
                  {attendingCase.patientId} • {attendingCase.classification}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttendingCase(null)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                1. Treatment Provided at Kasakula RHC
              </label>
              <textarea
                rows={2}
                value={facilityTreatmentInput}
                onChange={(e) => setFacilityTreatmentInput(e.target.value)}
                placeholder="e.g., IV Artesunate 3 doses + IV Dextrose; transitioned to oral AL."
                className="w-full text-xs border border-slate-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-800 mb-1">
                2. Short Bullet Orders for CHW Home Follow-Up (One per line)
              </label>
              <textarea
                rows={3}
                value={facilityFollowUpInput}
                onChange={(e) => setFacilityFollowUpInput(e.target.value)}
                placeholder={`Check temperature & hydration within 24h\nConfirm full oral AL course completion`}
                className="w-full text-xs border border-slate-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAttendingCase(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold hover:bg-indigo-700 shadow-md"
              >
                Save &amp; Push to CHW Phone
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuraErrorBoundary>
      <AuraAppContent />
    </AuraErrorBoundary>
  );
}