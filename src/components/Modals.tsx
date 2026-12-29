import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Stethoscope,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  BirthCertificateStatus,
  CaseItem,
  FollowUpAudioOrder,
  FollowUpValidationFlag,
  PatientRecord,
  SchoolGoingStatus,
  TeleConsultDecision,
} from '../types/aura';
import {
  buildSuggestedFollowUpForCase,
  getDaysElapsedSinceIsoDate,
  isSchoolGoingAge,
} from '../utils/clinicalEngine';

export const DELAYED_ARRIVAL_REASONS = [
  'No transport / transport cost',
  'Patient started feeling better',
  'Did not think condition warranted facility care',
  'Condition worsened, preventing travel',
  'Long distance / difficult road or weather',
  'Caregiver unavailable / family commitments',
  'Visited traditional healer / pharmacy first',
  'Other (specify)',
] as const;

interface PatientHistoryModalProps {
  patient: PatientRecord | null;
  onClose: () => void;
  onUpdateChildRights?: (
    patientId: string,
    patch: {
      birthCertificateStatus: BirthCertificateStatus;
      birthCertificateNumber?: string;
      schoolGoingStatus: SchoolGoingStatus;
      schoolAbsenceReason?: string;
    }
  ) => void;
}

const BIRTH_CERT_OPTIONS: BirthCertificateStatus[] = [
  'Registered (Certificate Issued)',
  'Birth Notification Only',
  'Not Registered',
  'Unknown',
];

const SCHOOL_ABSENCE_REASONS = [
  'Kept Home / Caregiver Neglect',
  'Uniform / Supplies Barrier',
  'Chronic Illness / Disability',
  'Distance / No School Nearby',
  'Other Reason',
];

export function PatientHistoryModal({
  patient,
  onClose,
  onUpdateChildRights,
}: PatientHistoryModalProps) {
  const [editingRights, setEditingRights] = useState(false);
  const [certStatus, setCertStatus] = useState<BirthCertificateStatus>('Unknown');
  const [certNumber, setCertNumber] = useState('');
  const [schoolStatus, setSchoolStatus] = useState<SchoolGoingStatus>('Unknown');
  const [absenceReason, setAbsenceReason] = useState('');

  useEffect(() => {
    if (!patient) return;
    const schoolAge = isSchoolGoingAge(undefined, patient.age);
    setEditingRights(false);
    setCertStatus(patient.birthCertificateStatus || 'Unknown');
    setCertNumber(patient.birthCertificateNumber || '');
    setSchoolStatus(
      patient.schoolGoingStatus || (schoolAge ? 'Unknown' : 'Too Young / Pre-School')
    );
    setAbsenceReason(patient.schoolAbsenceReason || '');
  }, [patient]);

  if (!patient) return null;

  const isSchoolAgeChild = isSchoolGoingAge(undefined, patient.age);
  const effectiveCertStatus = patient.birthCertificateStatus || 'Unknown';
  const effectiveSchoolStatus =
    patient.schoolGoingStatus || (isSchoolAgeChild ? 'Unknown' : 'Too Young / Pre-School');

  const handleSaveRights = () => {
    if (!onUpdateChildRights) return;
    onUpdateChildRights(patient.patientId, {
      birthCertificateStatus: certStatus,
      birthCertificateNumber:
        certStatus === 'Registered (Certificate Issued)' ||
        certStatus === 'Birth Notification Only'
          ? certNumber.trim() || undefined
          : undefined,
      schoolGoingStatus: schoolStatus,
      schoolAbsenceReason:
        schoolStatus === 'Not Attending School'
          ? absenceReason.trim() || 'Kept Home / Caregiver Neglect'
          : undefined,
    });
    setEditingRights(false);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[88vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono font-semibold text-indigo-700">
              {patient.patientId}
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              {patient.childName} ({patient.gender} · {patient.age})
            </h3>
            <p className="text-xs text-slate-500">
              {patient.village} · Caregiver: {patient.guardian}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
            aria-label="Close history modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Child Rights: Birth Certificate & School Attendance */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-slate-700">
              Child Rights &amp; Civil Registration
            </span>
            {onUpdateChildRights && (
              <button
                type="button"
                onClick={() => setEditingRights((prev) => !prev)}
                className="text-[11px] font-bold text-[#0F4C5C] hover:underline"
              >
                {editingRights ? 'Cancel' : 'Update'}
              </button>
            )}
          </div>

          {!editingRights ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Birth Certificate:</span>
                <span
                  className={`font-bold ${
                    effectiveCertStatus === 'Registered (Certificate Issued)'
                      ? 'text-emerald-700'
                      : effectiveCertStatus === 'Not Registered'
                        ? 'text-amber-700'
                        : 'text-slate-800'
                  }`}
                >
                  {effectiveCertStatus}
                  {patient.birthCertificateNumber ? ` (${patient.birthCertificateNumber})` : ''}
                </span>
              </div>

              {isSchoolAgeChild ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">School Attendance (Free Gov.):</span>
                  <span
                    className={`font-bold ${
                      effectiveSchoolStatus === 'Not Attending School'
                        ? 'text-rose-700'
                        : effectiveSchoolStatus === 'Attending School'
                          ? 'text-emerald-700'
                          : 'text-slate-800'
                    }`}
                  >
                    {effectiveSchoolStatus}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">School Status:</span>
                  <span className="font-semibold text-slate-600">{effectiveSchoolStatus}</span>
                </div>
              )}

              {effectiveSchoolStatus === 'Not Attending School' && isSchoolAgeChild && (
                <p className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-2 leading-snug">
                  Possible educational neglect (Zambia Free Education Law)
                  {patient.schoolAbsenceReason ? ` · Reason: ${patient.schoolAbsenceReason}` : ''}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5 pt-1 border-t border-slate-200">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Birth Registration Status
                </label>
                <select
                  value={certStatus}
                  onChange={(e) => setCertStatus(e.target.value as BirthCertificateStatus)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                >
                  {BIRTH_CERT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {(certStatus === 'Registered (Certificate Issued)' ||
                certStatus === 'Birth Notification Only') && (
                <input
                  type="text"
                  value={certNumber}
                  onChange={(e) => setCertNumber(e.target.value)}
                  placeholder="Certificate / Notification Ref # (optional)"
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-800"
                />
              )}

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  School Attendance {isSchoolAgeChild ? '(School-Age 6+ yrs)' : '(Optional / Pre-School)'}
                </label>
                <select
                  value={schoolStatus}
                  onChange={(e) => setSchoolStatus(e.target.value as SchoolGoingStatus)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                >
                  <option value="Attending School">Attending School</option>
                  <option value="Not Attending School">Not Attending School</option>
                  <option value="Too Young / Pre-School">Too Young / Pre-School</option>
                  <option value="Unknown">Unknown</option>
                </select>
              </div>

              {schoolStatus === 'Not Attending School' && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-rose-800">
                    Reason Out of School (Triggers Confidential Safeguarding Check if Age 6+)
                  </label>
                  <select
                    value={absenceReason}
                    onChange={(e) => setAbsenceReason(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-rose-200 text-xs font-semibold text-slate-800"
                  >
                    <option value="">Select reason...</option>
                    {SCHOOL_ABSENCE_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveRights}
                className="w-full py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945]"
              >
                Save Registration &amp; School Record
              </button>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <p className="text-xs font-bold text-slate-600">
            Longitudinal Care Timeline ({patient.visits.length}{' '}
            {patient.visits.length === 1 ? 'visit' : 'visits'})
          </p>
          {patient.visits.map((v, idx) => (
            <div
              key={`${v.visitId}-${idx}`}
              className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 tabular-nums">
                  {v.date} · {v.visitId}
                </span>
                <span className="text-[11px] font-medium text-slate-600">{v.source}</span>
              </div>
              <p className="text-[11px] text-slate-600">
                {v.village || patient.village}
                {v.chwName ? ` · Attended by CHW ${v.chwName}` : ''}
                {v.outreachPost ? ` (${v.outreachPost})` : ''}
              </p>
              <p className="font-bold text-teal-800">{v.classification}</p>
              {v.dangerSigns && v.dangerSigns.length > 0 && (
                <p className="text-[11px] font-semibold text-rose-700">
                  Danger signs: {v.dangerSigns.join(' · ')}
                </p>
              )}
              <p className="text-slate-700">
                <span className="font-semibold text-slate-900">Treatment:</span> {v.treatment}
              </p>
              <p className="text-slate-600">
                <span className="font-semibold text-slate-900">Outcome:</span> {v.outcome}
              </p>
              {v.malariaTravelStatus && (
                <p
                  className={`text-[11px] font-semibold ${
                    v.malariaTravelStatus === 'Travelled Case'
                      ? 'text-amber-800'
                      : 'text-slate-700'
                  }`}
                >
                  Malaria Surveillance: {v.malariaTravelStatus}
                  {v.malariaTravelDestination ? ` (${v.malariaTravelDestination})` : ''}
                </p>
              )}
              {v.delayedArrivalReason && (
                <p className="text-[11px] font-semibold text-amber-800">
                  Delayed Facility Arrival
                  {typeof v.arrivalDaysElapsed === 'number' ? ` (${v.arrivalDaysElapsed}d)` : ''}:{' '}
                  {v.delayedArrivalReason}
                  {v.delayedArrivalOtherNote ? ` — ${v.delayedArrivalOtherNote}` : ''}
                </p>
              )}
              {v.caregiverConsent && (
                <p className="text-[10px] font-semibold text-emerald-700 pt-0.5">
                  Digital &amp; AI Triage Consent: Confirmed
                  {v.consentTimestamp ? ` (${v.consentTimestamp})` : ''}
                </p>
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors"
        >
          Close History
        </button>
      </div>
    </div>
  );
}

interface AttendReferralModalProps {
  attendingCase: CaseItem | null;
  treatmentInput: string;
  followUpInput: string;
  audioOrder: FollowUpAudioOrder | null;
  validationWarning: FollowUpValidationFlag | null;
  isValidating: boolean;
  delayedArrivalReason: string;
  delayedArrivalOtherNote: string;
  delayedArrivalError: string;
  onChangeTreatment: (val: string) => void;
  onChangeFollowUp: (val: string) => void;
  onChangeAudioOrder: (audio: FollowUpAudioOrder | null) => void;
  onChangeDelayedArrivalReason: (val: string) => void;
  onChangeDelayedArrivalOtherNote: (val: string) => void;
  onUseSuggestedFollowUp: (suggested: string) => void;
  onConfirmSaveAnyway: () => void;
  onClearValidationWarning: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function AttendReferralModal({
  attendingCase,
  treatmentInput,
  followUpInput,
  audioOrder,
  validationWarning,
  isValidating,
  delayedArrivalReason,
  delayedArrivalOtherNote,
  delayedArrivalError,
  onChangeTreatment,
  onChangeFollowUp,
  onChangeAudioOrder,
  onChangeDelayedArrivalReason,
  onChangeDelayedArrivalOtherNote,
  onUseSuggestedFollowUp,
  onConfirmSaveAnyway,
  onClearValidationWarning,
  onSubmit,
  onClose,
}: AttendReferralModalProps) {
  const [audioLanguage, setAudioLanguage] = useState<string>('Icibemba');
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [audioError, setAudioError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  const stopRecordingTracks = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    if (!attendingCase) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      stopRecordingTracks();
      setIsRecordingAudio(false);
      setRecordingSec(0);
      setAudioError('');
    } else if (attendingCase.followUpAudioOrder?.languageLabel) {
      setAudioLanguage(attendingCase.followUpAudioOrder.languageLabel);
    }
  }, [attendingCase]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      stopRecordingTracks();
    };
  }, []);

  if (!attendingCase) return null;

  const daysElapsedSinceReferral = getDaysElapsedSinceIsoDate(attendingCase.date);
  const isOverdueArrival =
    attendingCase.isUrgentReferral &&
    ((attendingCase.status === 'Pending Facility Arrival' && daysElapsedSinceReferral >= 2) ||
      Boolean(attendingCase.delayedArrivalReason));
  const displayDelayDays = attendingCase.arrivalDaysElapsed ?? daysElapsedSinceReferral;

  const handleStartAudioRecording = async () => {
    setAudioError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setAudioError('Audio recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];
      const supportedType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      startedAtRef.current = Date.now();
      setRecordingSec(0);
      setIsRecordingAudio(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || supportedType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        stopRecordingTracks();
        setIsRecordingAudio(false);

        if (blob.size === 0) {
          setAudioError('No audio captured. Please speak near the microphone and try again.');
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) {
            setAudioError('Unable to process recorded audio.');
            return;
          }
          onChangeAudioOrder({
            dataUrl,
            mimeType,
            languageLabel: audioLanguage,
            durationSec: elapsedSec,
            recordedAt: new Date().toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
            }),
          });
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      timerRef.current = window.setInterval(() => {
        setRecordingSec((prev) => prev + 1);
      }, 1000);
    } catch {
      stopRecordingTracks();
      setIsRecordingAudio(false);
      setAudioError('Microphone access was denied or unavailable. Check browser permissions to record audio.');
    }
  };

  const handleStopAudioRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingTracks();
      setIsRecordingAudio(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="text-xs font-semibold text-indigo-700">
              Kasakula RHC Clinical Update
            </span>
            <h3 className="text-lg font-bold text-slate-900 mt-0.5">
              {attendingCase.childName} ({attendingCase.gender} · {attendingCase.age})
            </h3>
            <p className="text-xs text-slate-500 font-mono">
              {attendingCase.patientId} · {attendingCase.classification}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {attendingCase.village} · CHW {attendingCase.chwName} ({attendingCase.outreachPost})
            </p>
            {attendingCase.malariaTravelStatus && (
              <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                Malaria Surveillance: {attendingCase.malariaTravelStatus}
                {attendingCase.malariaTravelDestination
                  ? ` (${attendingCase.malariaTravelDestination})`
                  : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isOverdueArrival && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <label
                  htmlFor="delayed-arrival-reason-select"
                  className="block text-xs font-bold text-amber-950"
                >
                  Reason for Delayed Arrival (Overdue {displayDelayDays}{' '}
                  {displayDelayDays === 1 ? 'day' : 'days'})
                </label>
                <p className="text-[11px] text-amber-900/90 mt-0.5 leading-snug">
                  This referral took 2 or more days to reach Kasakula RHC. Record the reason for Kasama District Health Office reporting.
                </p>
              </div>
            </div>

            <select
              id="delayed-arrival-reason-select"
              value={delayedArrivalReason}
              onChange={(e) => onChangeDelayedArrivalReason(e.target.value)}
              className={`w-full text-xs font-medium bg-white border rounded-xl px-2.5 py-2 text-slate-800 focus:outline-none focus:ring-2 ${
                delayedArrivalError && !delayedArrivalReason
                  ? 'border-rose-400 focus:ring-rose-500'
                  : 'border-amber-300 focus:ring-amber-500'
              }`}
            >
              <option value="">Select reason patient arrived late...</option>
              {DELAYED_ARRIVAL_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>

            {delayedArrivalReason === 'Other (specify)' && (
              <div>
                <label
                  htmlFor="delayed-arrival-other-input"
                  className="block text-[11px] font-semibold text-amber-950 mb-1"
                >
                  Specify Other Reason
                </label>
                <input
                  id="delayed-arrival-other-input"
                  type="text"
                  maxLength={240}
                  value={delayedArrivalOtherNote}
                  onChange={(e) => onChangeDelayedArrivalOtherNote(e.target.value)}
                  placeholder="Enter why the patient took long to reach the facility..."
                  className={`w-full text-xs bg-white border rounded-xl px-2.5 py-2 text-slate-800 focus:outline-none focus:ring-2 ${
                    delayedArrivalError && !delayedArrivalOtherNote.trim()
                      ? 'border-rose-400 focus:ring-rose-500'
                      : 'border-amber-300 focus:ring-amber-500'
                  }`}
                />
              </div>
            )}

            {delayedArrivalError && (
              <p className="text-[11px] font-semibold text-rose-700">
                {delayedArrivalError}
              </p>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            1. Treatment Provided at Kasakula RHC
          </label>
          <textarea
            rows={2}
            value={treatmentInput}
            onChange={(e) => onChangeTreatment(e.target.value)}
            placeholder="e.g., IV Artesunate 3 doses + IV Dextrose; transitioned to oral AL."
            className="w-full text-xs border border-slate-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-slate-800">
              2. Written Follow-Up Orders for CHW (One per line)
            </label>
            <button
              type="button"
              onClick={() => {
                const suggested = buildSuggestedFollowUpForCase({
                  conditions: attendingCase.conditions,
                  classification: attendingCase.classification,
                  dangerSigns: attendingCase.dangerSigns,
                });
                onUseSuggestedFollowUp(suggested);
              }}
              className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 shrink-0"
            >
              <Sparkles className="w-3 h-3" />
              Fill Recommended
            </button>
          </div>
          <textarea
            rows={3}
            value={followUpInput}
            onChange={(e) => {
              onChangeFollowUp(e.target.value);
              if (validationWarning) onClearValidationWarning();
            }}
            placeholder={`Check fever, convulsions & oral AL completion within 24h\n(Or leave blank if sending a spoken Bemba/Nyanja voice order below)`}
            className={`w-full text-xs border rounded-xl p-2.5 focus:outline-none focus:ring-2 ${
              validationWarning
                ? 'border-amber-400 bg-amber-50/40 focus:ring-amber-500'
                : 'border-slate-300 focus:ring-indigo-500'
            }`}
          />
          <p className="text-[10px] text-slate-500">
            AURA checks written orders before saving to verify they match{' '}
            <strong className="text-slate-700">{attendingCase.classification}</strong> and use clear, CHW-friendly wording.
          </p>
        </div>

        {/* Clinical Validation Flag & Confirmation Prompt */}
        {validationWarning && (
          <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="text-xs font-extrabold text-amber-950">
                    Follow-Up Order Flagged — Confirm Before Saving
                  </p>
                  <div className="flex items-center gap-1">
                    {!validationWarning.isAppropriate && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                        Condition Mismatch
                      </span>
                    )}
                    {!validationWarning.isClearForChw && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] font-bold">
                        CHW Clarity Check
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-amber-900 leading-relaxed">
                  {validationWarning.flagReason}
                </p>
                <p className="text-xs font-bold text-amber-950 pt-0.5">
                  Is this really what you want to enter for the CHW?
                </p>
              </div>
            </div>

            {validationWarning.suggestedRewrite && (
              <div className="bg-white rounded-xl p-2.5 border border-amber-200 space-y-1.5">
                <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wide flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Suggested Diagnosis-Appropriate CHW Order
                </p>
                <p className="text-[11px] text-slate-700 whitespace-pre-line leading-snug">
                  {validationWarning.suggestedRewrite}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onUseSuggestedFollowUp(validationWarning.suggestedRewrite || '')
                  }
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 transition-colors"
                >
                  Use Suggested Order
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={onClearValidationWarning}
                className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 transition-colors"
              >
                Edit Order
              </button>
              <button
                type="button"
                onClick={onConfirmSaveAnyway}
                className="px-3.5 py-1.5 rounded-xl bg-amber-700 text-white text-xs font-bold hover:bg-amber-800 transition-colors"
              >
                Yes, Save Anyway
              </button>
            </div>
          </div>
        )}

        {/* Section 3: Vernacular Voice Follow-Up Order */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-[#0F4C5C]" />
              <span className="text-xs font-bold text-slate-900">
                3. Vernacular Audio Follow-Up Order (Optional)
              </span>
            </div>
            <select
              value={audioLanguage}
              onChange={(e) => {
                const nextLang = e.target.value;
                setAudioLanguage(nextLang);
                if (audioOrder) {
                  onChangeAudioOrder({ ...audioOrder, languageLabel: nextLang });
                }
              }}
              aria-label="Audio order language"
              className="text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-800"
            >
              <option value="Icibemba">Icibemba</option>
              <option value="Cinyanja">Cinyanja</option>
              <option value="English">English</option>
              <option value="Icibemba & English">Icibemba &amp; English</option>
            </select>
          </div>

          <p className="text-[11px] text-slate-600 leading-snug">
            Speak follow-up instructions in Bemba or Nyanja so the CHW can listen and follow easily (vernacular audio is delivered directly without automated text checking).
          </p>

          {audioError && (
            <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1.5">
              {audioError}
            </p>
          )}

          {!audioOrder ? (
            <div className="flex items-center gap-2">
              {!isRecordingAudio ? (
                <button
                  type="button"
                  onClick={handleStartAudioRecording}
                  className="px-3.5 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center gap-1.5"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Record Voice Order ({audioLanguage})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopAudioRecording}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors flex items-center gap-1.5 animate-pulse"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop Recording · {formatTimer(recordingSec)}
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-teal-200 p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-teal-900 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-teal-700" />
                  Recorded Voice Order · {audioOrder.languageLabel} ({audioOrder.durationSec}s)
                </span>
                <button
                  type="button"
                  onClick={() => onChangeAudioOrder(null)}
                  className="text-rose-700 hover:text-rose-900 font-bold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
              <audio controls src={audioOrder.dataUrl} className="w-full h-9" />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isValidating || isRecordingAudio}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors flex items-center gap-1.5 disabled:opacity-60"
          >
            {isValidating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Checking Order...
              </>
            ) : (
              'Save & Push to CHW Phone'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

interface TeleConsultReviewModalProps {
  consultCase: CaseItem | null;
  onClose: () => void;
  onSubmitReview: (payload: {
    caseId: string;
    decision: TeleConsultDecision;
    revisedClassification: string;
    clinicianReply: string;
    audioOrder: FollowUpAudioOrder | null;
  }) => void;
}

export function TeleConsultReviewModal({
  consultCase,
  onClose,
  onSubmitReview,
}: TeleConsultReviewModalProps) {
  const [decision, setDecision] = useState<TeleConsultDecision>('Confirm AURA Analysis');
  const [revisedClassification, setRevisedClassification] = useState('');
  const [clinicianReply, setClinicianReply] = useState('');
  const [audioOrder, setAudioOrder] = useState<FollowUpAudioOrder | null>(null);
  const [audioLanguage, setAudioLanguage] = useState('Icibemba');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [audioError, setAudioError] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!consultCase) return;
    const tc = consultCase.teleConsult;
    setDecision(tc?.clinicianDecision || 'Confirm AURA Analysis');
    setRevisedClassification(tc?.revisedClassification || consultCase.classification);
    setClinicianReply(tc?.clinicianReply || '');
    setAudioOrder(consultCase.followUpAudioOrder || null);
    setAudioError('');
  }, [consultCase]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!consultCase || !consultCase.teleConsult) return null;
  const tc = consultCase.teleConsult;

  const handleDecisionPick = (nextDecision: TeleConsultDecision) => {
    setDecision(nextDecision);
    if (nextDecision === 'Confirm AURA Analysis') {
      setRevisedClassification(consultCase.classification);
      if (!clinicianReply.trim()) {
        setClinicianReply(
          'AURA analysis confirmed. Proceed with standard iCCM dosing/referral plan and re-check in 24h.'
        );
      }
    } else if (nextDecision === 'Override / Downgrade') {
      setRevisedClassification(
        consultCase.classification.toLowerCase().includes('pneumonia')
          ? 'Upper Respiratory Cough (No Fast Breathing — Clinician Verified)'
          : `Clinician Override: Non-Severe / Community Observation (${consultCase.childName})`
      );
      if (!clinicianReply.trim()) {
        setClinicianReply(
          'Count respiratory rate again over 60s while calm. If normal and no chest indrawing, withhold antibiotics, give fluids, and review in 48h.'
        );
      }
    } else {
      setRevisedClassification(
        `Urgent Referral Escalated by Clinician (${consultCase.classification})`
      );
      if (!clinicianReply.trim()) {
        setClinicianReply(
          'Please refer child immediately to Kasakula RHC for clinician examination and supportive care.'
        );
      }
    }
  };

  const handleStartAudio = async () => {
    setAudioError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setAudioError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        if (timerRef.current) window.clearInterval(timerRef.current);
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl.length > 680000) {
            setAudioError('Voice note too large (>680KB). Please record under 45 seconds.');
            return;
          }
          setAudioOrder({
            dataUrl,
            mimeType: blob.type || 'audio/webm',
            languageLabel: audioLanguage,
            durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
            recordedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            recordedBy: 'Kasakula RHC Clinician',
          });
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setRecordingSec(0);
      setIsRecording(true);
      recorder.start();
      timerRef.current = window.setInterval(() => {
        setRecordingSec((prev) => {
          if (prev + 1 >= 45) {
            mediaRecorderRef.current?.stop();
            setIsRecording(false);
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setAudioError('Microphone access denied. Type written advice instead.');
    }
  };

  const handleStopAudio = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitReview({
            caseId: consultCase.id,
            decision,
            revisedClassification: revisedClassification.trim() || consultCase.classification,
            clinicianReply:
              clinicianReply.trim() ||
              `${decision}: ${revisedClassification.trim() || consultCase.classification}`,
            audioOrder,
          });
        }}
        className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 my-6"
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <span className="text-[11px] font-bold text-[#0F4C5C] flex items-center gap-1">
              <Stethoscope className="w-3.5 h-3.5" />
              Clinician Sense-Check · Tele-Consult
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              {consultCase.childName} ({consultCase.gender} · {consultCase.age})
            </h3>
            <p className="text-[11px] text-slate-500">
              {consultCase.village} · CHW {consultCase.chwName} ({consultCase.outreachPost})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
            aria-label="Close tele-consult modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              AURA Analysis
            </p>
            <p className="font-bold text-slate-900">{consultCase.classification}</p>
            <p className="text-[11px] text-slate-600 leading-snug">
              {tc.auraMetricsSummary}
            </p>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
              CHW Clinical Doubt
            </p>
            <p className="font-bold text-amber-950">{tc.doubtArea}</p>
            <p className="text-[11px] text-amber-900 leading-snug">
              {tc.chwQuestion || 'Requested sense-check before treatment/referral.'}
            </p>
          </div>
        </div>

        {tc.chwAudioQuery?.dataUrl && (
          <div className="rounded-2xl bg-teal-50 border border-teal-200 p-2.5 space-y-1">
            <span className="text-[11px] font-bold text-teal-900 flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-teal-700" />
              CHW Voice Question ({tc.chwAudioQuery.languageLabel} · {tc.chwAudioQuery.durationSec}s)
            </span>
            <audio controls src={tc.chwAudioQuery.dataUrl} className="w-full h-8" />
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-800">
            1. Clinician Sense-Check Decision
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                'Confirm AURA Analysis',
                'Override / Downgrade',
                'Escalate to Urgent Referral',
              ] as const
            ).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleDecisionPick(opt)}
                className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border text-center transition-colors ${
                  decision === opt
                    ? opt === 'Escalate to Urgent Referral'
                      ? 'bg-rose-700 text-white border-rose-700'
                      : opt === 'Override / Downgrade'
                        ? 'bg-amber-700 text-white border-amber-700'
                        : 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            2. Final Clinician Classification
          </label>
          <input
            type="text"
            value={revisedClassification}
            onChange={(e) => setRevisedClassification(e.target.value)}
            className="w-full text-xs border border-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-800 mb-1">
            3. Advice &amp; Next Steps for CHW
          </label>
          <textarea
            rows={3}
            value={clinicianReply}
            onChange={(e) => setClinicianReply(e.target.value)}
            placeholder="e.g., Re-count breathing while child is calm. If <40 bpm and no indrawing, manage at home with fluids."
            className="w-full text-xs border border-slate-300 rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
          />
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-[#0F4C5C]" />
              4. Optional Vernacular Voice Reply
            </span>
            <select
              value={audioLanguage}
              onChange={(e) => setAudioLanguage(e.target.value)}
              className="text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2 py-1"
            >
              <option value="Icibemba">Icibemba</option>
              <option value="Cinyanja">Cinyanja</option>
              <option value="English">English</option>
            </select>
          </div>
          {audioError && <p className="text-[11px] font-semibold text-rose-700">{audioError}</p>}
          {!audioOrder ? (
            !isRecording ? (
              <button
                type="button"
                onClick={handleStartAudio}
                className="px-3 py-1.5 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Mic className="w-3.5 h-3.5" />
                Record Reply ({audioLanguage})
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopAudio}
                className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 animate-pulse"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop Recording · {recordingSec}s
              </button>
            )
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-teal-900">
                  Voice Reply Ready ({audioOrder.languageLabel} · {audioOrder.durationSec}s)
                </span>
                <button
                  type="button"
                  onClick={() => setAudioOrder(null)}
                  className="text-rose-700 font-bold"
                >
                  Remove
                </button>
              </div>
              <audio controls src={audioOrder.dataUrl} className="w-full h-8" />
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isRecording}
            className="px-5 py-2.5 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors disabled:opacity-60"
          >
            Send Sense-Check Reply to CHW
          </button>
        </div>
      </form>
    </div>
  );
}


