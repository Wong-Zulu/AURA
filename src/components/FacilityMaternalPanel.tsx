import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  HeartPulse,
  History,
  Lock,
  Search,
  X,
} from 'lucide-react';
import {
  MaternalProfile,
  PatientRecord,
  StockItem,
} from '../types/aura';
import {
  evaluateNewbornStuntingAndLbw,
  formatShortDate,
  getActiveHighRiskList,
  getActiveMaternalTasks,
  getWeeksPregnantNow,
} from '../utils/maternalEngine';

interface FacilityMaternalPanelProps {
  maternalProfiles: MaternalProfile[];
  patientRecords: PatientRecord[];
  stock: StockItem[];
  onSelectChildPatient: (patient: PatientRecord) => void;
}

type FilterMode = 'all' | 'urgent' | 'mms_gap' | 'delivered';

export const FacilityMaternalPanel: React.FC<FacilityMaternalPanelProps> = ({
  maternalProfiles,
  patientRecords,
  stock,
  onSelectChildPatient,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [inspectedMother, setInspectedMother] = useState<MaternalProfile | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const mmsStockItem = stock.find((s) => s.sku === 'MMS_UNIMMAP');

  const activeTasks = useMemo(
    () => getActiveMaternalTasks(maternalProfiles, todayIso),
    [maternalProfiles, todayIso]
  );

  const stats = useMemo(() => {
    const activePregnancies = maternalProfiles.filter(
      (m) => m.status === 'Active Pregnancy'
    );
    const unknownGaCount = activePregnancies.filter(
      (m) => m.gestationalAgeMethod === 'unknown' || (!m.eddDate && !m.lmpDate)
    ).length;

    const urgentProfiles = maternalProfiles.filter((m) => {
      if (m.status === 'Deceased') return true;
      if (m.currentDangerSigns.length > 0 || Boolean(m.dangerSignPendingFollowUpSince)) {
        return true;
      }
      if ((m.pncMotherDangerSigns?.length || 0) > 0 || Boolean(m.pncMotherDangerSignSince)) {
        return true;
      }
      if ((m.pncBabyDangerSignsPending?.length || 0) > 0) {
        return true;
      }
      if (
        m.deliveryOutcome &&
        (m.deliveryOutcome.womanDangerSigns.length > 0 ||
          m.deliveryOutcome.womanCondition === 'Alive and unwell' ||
          m.deliveryOutcome.babies.some(
            (b) =>
              b.alive &&
              (b.condition === 'Alive and unwell' || b.dangerSigns.length > 0)
          ))
      ) {
        return true;
      }
      const wks = getWeeksPregnantNow(m, todayIso);
      return m.status === 'Active Pregnancy' && wks !== null && wks >= 42;
    });

    const mmsTakingCount = activePregnancies.filter(
      (m) => m.safePregnancyPractices.takingMmsDaily
    ).length;
    const mmsCoveragePct =
      activePregnancies.length > 0
        ? Math.round((mmsTakingCount / activePregnancies.length) * 100)
        : 0;
    const totalMmsTablets = maternalProfiles.reduce(
      (sum, m) => sum + (m.mmsCumulativeTablets || 0),
      0
    );

    const deliveries = maternalProfiles.filter((m) => Boolean(m.deliveryOutcome));
    const allLiveBabies = deliveries.flatMap((m) =>
      (m.deliveryOutcome?.babies || [])
        .filter((b) => b.alive)
        .map((baby) => ({
          mother: m,
          delivery: m.deliveryOutcome!,
          baby,
          stuntingEval: evaluateNewbornStuntingAndLbw(
            baby.birthWeightKg,
            baby.birthLengthCm
          ),
        }))
    );
    const lbwOrStuntingWatchCount = allLiveBabies.filter(
      (entry) => entry.stuntingEval.lowBirthWeight || entry.stuntingEval.birthStuntingRisk
    ).length;

    return {
      activePregnancies,
      unknownGaCount,
      urgentProfiles,
      mmsTakingCount,
      mmsCoveragePct,
      totalMmsTablets,
      deliveries,
      allLiveBabies,
      lbwOrStuntingWatchCount,
    };
  }, [maternalProfiles, todayIso]);

  const filteredMothers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const urgentIds = new Set(stats.urgentProfiles.map((m) => m.id));

    return maternalProfiles.filter((m) => {
      if (filterMode === 'urgent' && !urgentIds.has(m.id)) return false;
      if (
        filterMode === 'mms_gap' &&
        (m.status !== 'Active Pregnancy' || m.safePregnancyPractices.takingMmsDaily)
      ) {
        return false;
      }
      if (filterMode === 'delivered' && !m.deliveryOutcome) return false;

      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.village.toLowerCase().includes(q) ||
        m.chwName.toLowerCase().includes(q) ||
        m.outreachPost.toLowerCase().includes(q)
      );
    });
  }, [filterMode, maternalProfiles, searchQuery, stats.urgentProfiles]);

  return (
    <div className="space-y-4">
      {/* Maternal & Pre-Birth Stunting KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setFilterMode('all')}
          className={`text-left p-3.5 rounded-2xl border transition-colors ${
            filterMode === 'all'
              ? 'bg-teal-50 border-teal-300'
              : 'bg-white border-slate-200 hover:border-teal-200'
          }`}
        >
          <span className="text-[11px] font-semibold text-teal-800 block">
            Active Pregnancies
          </span>
          <p className="text-xl font-extrabold text-teal-950 mt-0.5 tabular-nums">
            {stats.activePregnancies.length}
          </p>
          <span className="text-[10px] text-teal-700">
            {stats.unknownGaCount > 0
              ? `${stats.unknownGaCount} pending clinic EDD`
              : 'All GA confirmed (WHO 8-ANC)'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode(filterMode === 'urgent' ? 'all' : 'urgent')}
          className={`text-left p-3.5 rounded-2xl border transition-colors ${
            filterMode === 'urgent'
              ? 'bg-rose-100 border-rose-400'
              : 'bg-rose-50/70 border-rose-200 hover:border-rose-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-rose-800 block">
            Danger Signs &amp; Escalations
          </span>
          <p className="text-xl font-extrabold text-rose-800 mt-0.5 tabular-nums">
            {stats.urgentProfiles.length}
          </p>
          <span className="text-[10px] text-rose-700">
            {activeTasks.filter((t) => t.isUrgent).length} urgent CHW tasks active
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode(filterMode === 'mms_gap' ? 'all' : 'mms_gap')}
          className={`text-left p-3.5 rounded-2xl border transition-colors ${
            filterMode === 'mms_gap'
              ? 'bg-amber-100 border-amber-400'
              : 'bg-amber-50/70 border-amber-200 hover:border-amber-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-amber-900 block">
            MMS (UNIMMAP) Coverage
          </span>
          <p className="text-xl font-extrabold text-amber-900 mt-0.5 tabular-nums">
            {stats.mmsCoveragePct}%
          </p>
          <span className="text-[10px] text-amber-800 tabular-nums">
            {stats.totalMmsTablets} tabs dispensed · {mmsStockItem?.count ?? 0} btl left
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode(filterMode === 'delivered' ? 'all' : 'delivered')}
          className={`text-left p-3.5 rounded-2xl border transition-colors ${
            filterMode === 'delivered'
              ? 'bg-emerald-100 border-emerald-400'
              : 'bg-emerald-50/70 border-emerald-200 hover:border-emerald-300'
          }`}
        >
          <span className="text-[11px] font-semibold text-emerald-900 block">
            Deliveries &amp; Live Babies
          </span>
          <p className="text-xl font-extrabold text-emerald-900 mt-0.5 tabular-nums">
            {stats.deliveries.length} · {stats.allLiveBabies.length} babies
          </p>
          <span className="text-[10px] text-emerald-800">
            {stats.lbwOrStuntingWatchCount > 0
              ? `${stats.lbwOrStuntingWatchCount} LBW/Stunting (<48cm) watch`
              : 'All births normal weight & length'}
          </span>
        </button>
      </div>

      {/* Urgent Maternal & Perinatal Escalations */}
      {stats.urgentProfiles.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Urgent Maternal &amp; Newborn Notifications ({stats.urgentProfiles.length})
            </h3>
            <span className="text-[10px] font-semibold text-rose-700">
              Auto-emailed to Kasakula RHC &amp; DHO (wonganii@wong-zulu.guru)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {stats.urgentProfiles.map((m) => {
              const wks = getWeeksPregnantNow(m, todayIso);
              const alertReasons: string[] = [];
              if (m.status === 'Deceased') alertReasons.push('Maternal Death Reported');
              if (m.currentDangerSigns.length > 0) {
                alertReasons.push(`Pregnancy Danger Signs: ${m.currentDangerSigns.join(', ')}`);
              }
              if (m.status === 'Active Pregnancy' && wks !== null && wks >= 42) {
                alertReasons.push(`Post-term >=42 weeks (${wks}w) — Delivery Check Due`);
              }
              if (m.deliveryOutcome?.womanCondition === 'Alive and unwell') {
                alertReasons.push('Mother Alive & Unwell Postnatally');
              }
              if ((m.deliveryOutcome?.womanDangerSigns.length || 0) > 0) {
                alertReasons.push(
                  `Mother PNC Signs: ${m.deliveryOutcome?.womanDangerSigns.join(', ')}`
                );
              }
              const babyIssues = (m.deliveryOutcome?.babies || []).filter(
                (b) => b.alive && (b.condition === 'Alive and unwell' || b.dangerSigns.length > 0)
              );
              if (babyIssues.length > 0) {
                alertReasons.push(
                  `Newborn Alert: ${babyIssues
                    .map(
                      (b) =>
                        `${b.name || `Baby #${b.babyIndex}`} (${b.dangerSigns.join(', ') || b.condition})`
                    )
                    .join('; ')}`
                );
              }

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setInspectedMother(m)}
                  className="text-left bg-white rounded-2xl p-3 border border-rose-200 hover:border-rose-400 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      {m.fullName} ({m.ageYears} yrs)
                    </span>
                    <span className="text-[10px] font-mono text-rose-700">{m.id}</span>
                  </div>
                  <p className="text-[10px] text-slate-600">
                    {m.village} · CHW {m.chwName} ({m.outreachPost})
                  </p>
                  <p className="text-[11px] font-semibold text-rose-800 leading-snug">
                    {alertReasons.join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Desktop-View Condition Cards */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <HeartPulse className="w-4 h-4 text-[#0F4C5C]" />
              Maternal &amp; Pre-Birth Stunting Condition Cards ({filteredMothers.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              WHO 8-Visit ANC Schedule · Multiple Micronutrient Supplementation (MMS UNIMMAP) · Pregnancy &amp; Delivery Workflows
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search mother, village, CHW..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>

        {filteredMothers.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
            No maternal records match the current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredMothers.map((m) => {
              const wks = getWeeksPregnantNow(m, todayIso);
              const risks = getActiveHighRiskList(m.riskFactors);
              return (
                <div
                  key={m.id}
                  onClick={() => setInspectedMother(m)}
                  className="cursor-pointer rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-[#0F4C5C] transition-all p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {m.fullName} · {m.ageYears} yrs
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {m.village} · {m.outreachPost} · CHW {m.chwName}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                        m.status === 'Deceased'
                          ? 'bg-slate-900 text-white'
                          : m.currentDangerSigns.length > 0
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : m.status === 'Delivered'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : m.status === 'Miscarriage' || m.status === 'Abortion'
                                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                : 'bg-teal-100 text-teal-900 border border-teal-200'
                      }`}
                    >
                      {m.status === 'Deceased'
                        ? 'Deceased'
                        : m.status === 'Delivered'
                          ? 'Delivered (PNC)'
                          : m.status === 'Miscarriage' || m.status === 'Abortion'
                            ? m.status
                            : wks !== null
                              ? `${wks}w Pregnant`
                              : 'GA Unknown'}
                    </span>
                  </div>

                  {m.status === 'Deceased' && m.deliveryOutcome?.womanDeathDate && (
                    <div className="p-2 rounded-xl bg-slate-900 text-white text-[11px] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span>
                        Deceased {formatShortDate(m.deliveryOutcome.womanDeathDate)} (
                        {m.deliveryOutcome.womanDeathPlace || 'Recorded'})
                      </span>
                    </div>
                  )}

                  {m.status === 'Active Pregnancy' && (
                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-white p-2.5 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-[10px] text-slate-500 block">
                          EDD / Weeks Pregnant
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {m.gestationalAgeMethod === 'unknown' || !m.eddDate
                            ? 'Unknown (Refer)'
                            : `${formatShortDate(m.eddDate)} (${wks ?? '?'}w)`}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">
                          Completed ANC Visits
                        </span>
                        <span className="font-bold text-[#0F4C5C] tabular-nums">
                          {m.completedAncClinicVisits} of 8
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">
                          MMS (UNIMMAP)
                        </span>
                        <span
                          className={`font-bold ${
                            m.safePregnancyPractices.takingMmsDaily
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {m.safePregnancyPractices.takingMmsDaily
                            ? 'Daily Active'
                            : 'Not Initiated'}{' '}
                          ({m.safePregnancyPractices.mmsBottlesDispensed} btl)
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">
                          Next ANC / Tasks
                        </span>
                        <span className="font-semibold text-slate-800 tabular-nums">
                          {m.tasksEnabled
                            ? m.nextAncClinicVisit
                              ? formatShortDate(m.nextAncClinicVisit)
                              : 'Auto-scheduled'
                            : `Tasks Off (${m.changeInCare})`}
                        </span>
                      </div>
                    </div>
                  )}

                  {m.deliveryOutcome && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5 text-[11px] space-y-1">
                      <div className="flex items-center justify-between font-bold text-emerald-950">
                        <span>
                          {m.deliveryOutcome.deliveryDate
                            ? `Delivered ${formatShortDate(m.deliveryOutcome.deliveryDate)} · ${m.deliveryOutcome.placeOfDelivery || 'Recorded'}`
                            : `Outcome recorded ${formatShortDate(m.deliveryOutcome.recordedAt)}`}
                        </span>
                        <span>
                          {m.deliveryOutcome.babiesAlive}/{m.deliveryOutcome.babiesDelivered} alive
                        </span>
                      </div>
                      <p className="text-[10px] text-emerald-900">
                        Mother: {m.deliveryOutcome.womanCondition} · PNC:{' '}
                        {m.deliveryOutcome.pncVisitsCompleted.join('; ') || 'None yet'} · Lactating MMS:{' '}
                        {m.deliveryOutcome.lactatingMmsContinued ? 'Yes' : 'No'}
                      </p>
                    </div>
                  )}

                  {(risks.length > 0 || m.currentDangerSigns.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      {m.currentDangerSigns.length > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-bold border border-rose-200">
                          Danger: {m.currentDangerSigns.join(', ')}
                        </span>
                      )}
                      {risks.length > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-semibold border border-amber-200">
                          High Risk: {risks.join(', ')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live-Born Infants Auto-Enrolled into Under-5 Stunting Directory */}
      <div className="bg-white rounded-3xl p-4 border border-slate-200 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Baby className="w-4 h-4 text-emerald-700" />
            Live-Born Infants Linked to Under-5 Stunting Directory ({stats.allLiveBabies.length})
          </h3>
          <p className="text-[11px] text-slate-500">
            Delivery workflow automatically enrols surviving newborns into AURA Under-5 tracking for early stunting prevention (Birth Weight &lt;2.5 kg / Birth Length &lt;48 cm).
          </p>
        </div>

        {stats.allLiveBabies.length === 0 ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
            No deliveries recorded yet. Complete a Delivery form on the CHW app to see newborn stunting metrics and auto-created child profiles here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {stats.allLiveBabies.map(({ mother, delivery, baby, stuntingEval }) => {
              const linkedChild = baby.createdPatientId
                ? patientRecords.find((p) => p.patientId === baby.createdPatientId)
                : undefined;

              return (
                <div
                  key={`${mother.id}-baby-${baby.babyIndex}`}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {baby.name || `Baby #${baby.babyIndex}`} · {baby.gender || 'Sex N/A'}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Mother: {mother.fullName} · Born{' '}
                        {formatShortDate(delivery.deliveryDate || delivery.recordedAt)} (
                        {delivery.placeOfDelivery || 'Recorded'})
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                        baby.condition === 'Alive and unwell' || baby.dangerSigns.length > 0
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {baby.condition || 'Alive'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                    <span
                      className={`px-2 py-0.5 rounded-lg border font-semibold ${
                        stuntingEval.lowBirthWeight
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      Wt:{' '}
                      {baby.birthWeightKg !== null && baby.birthWeightKg !== undefined
                        ? `${baby.birthWeightKg} kg`
                        : 'Unknown'}
                      {stuntingEval.lowBirthWeight ? ' (LBW)' : ''}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-lg border font-semibold ${
                        stuntingEval.birthStuntingRisk
                          ? 'bg-rose-100 text-rose-900 border-rose-300'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      Len:{' '}
                      {baby.birthLengthCm !== null && baby.birthLengthCm !== undefined
                        ? `${baby.birthLengthCm} cm`
                        : 'Unknown'}
                      {stuntingEval.birthStuntingRisk ? ' (Stunting Watch)' : ''}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700">
                      Vaccines: {baby.vaccinesReceived || 'None'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[10px] text-slate-600">
                    <span>
                      EBF: {baby.exclusivelyBreastfeeding ? 'Yes' : 'No'} · 1h Init:{' '}
                      {baby.initiatedWithin1Hour ? 'Yes' : 'No'}
                    </span>
                    {linkedChild && (
                      <button
                        type="button"
                        onClick={() => onSelectChildPatient(linkedChild)}
                        className="font-bold text-[#0F4C5C] hover:underline flex items-center gap-1"
                      >
                        <History className="w-3 h-3" />
                        Open {linkedChild.patientId}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mother Full Condition Card & Timeline Modal */}
      {inspectedMother && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-5 shadow-2xl border border-slate-200 max-h-[88vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-mono text-slate-500">
                  {inspectedMother.id} · {inspectedMother.outreachPost}
                </span>
                <h3 className="text-base font-extrabold text-slate-900">
                  {inspectedMother.fullName} ({inspectedMother.ageYears} yrs ·{' '}
                  {inspectedMother.village})
                </h3>
                <p className="text-xs text-slate-500">
                  Registered {formatShortDate(inspectedMother.registeredDate)} by CHW{' '}
                  {inspectedMother.chwName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedMother(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectedMother.status === 'Deceased' && inspectedMother.deliveryOutcome && (
              <div className="p-3 rounded-2xl bg-slate-900 text-white text-xs space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-rose-300">
                  <Lock className="w-4 h-4" /> Death Condition Card
                </p>
                <p>
                  Date:{' '}
                  {formatShortDate(
                    inspectedMother.deliveryOutcome.womanDeathDate ||
                      inspectedMother.deliveryOutcome.recordedAt
                  )}{' '}
                  · Place: {inspectedMother.deliveryOutcome.womanDeathPlace || 'Recorded'}
                </p>
                {inspectedMother.deliveryOutcome.womanDeathNotes && (
                  <p>{inspectedMother.deliveryOutcome.womanDeathNotes}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <div>
                <span className="text-[10px] text-slate-500 block">Status</span>
                <span className="font-bold text-slate-900">{inspectedMother.status}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Gestational Age / EDD</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {inspectedMother.gestationalAgeMethod === 'unknown' || !inspectedMother.eddDate
                    ? 'Unknown GA'
                    : `${getWeeksPregnantNow(inspectedMother, todayIso) ?? '?'}w · ${formatShortDate(inspectedMother.eddDate)}`}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">ANC Clinic Visits</span>
                <span className="font-bold text-[#0F4C5C] tabular-nums">
                  {inspectedMother.completedAncClinicVisits} of 8
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">MMS UNIMMAP</span>
                <span className="font-bold text-emerald-700">
                  {inspectedMother.safePregnancyPractices.mmsBottlesDispensed} btl (
                  {inspectedMother.mmsCumulativeTablets} tabs)
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Safe Practices</span>
                <span className="font-semibold text-slate-800">
                  LLIN: {inspectedMother.safePregnancyPractices.usesLlin ? 'Yes' : 'No'} · Deworm:{' '}
                  {inspectedMother.safePregnancyPractices.dewormingReceived ? 'Yes' : 'No'} · TT:{' '}
                  {inspectedMother.safePregnancyPractices.ttImmunized ? 'Yes' : 'No'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Tasks / Care</span>
                <span className="font-semibold text-slate-800">
                  {inspectedMother.tasksEnabled
                    ? 'Tasks On'
                    : `Off (${inspectedMother.changeInCare})`}
                </span>
              </div>
            </div>

            {/* Visit Timeline */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#0F4C5C]" />
                Home Visits &amp; Danger Sign Timeline ({inspectedMother.visits.length})
              </p>
              {inspectedMother.visits.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  No follow-up home visits submitted since registration.
                </p>
              ) : (
                <div className="space-y-2">
                  {[...inspectedMother.visits].reverse().map((v) => (
                    <div
                      key={v.id}
                      className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span>
                          {v.visitType === 'danger_sign_followup'
                            ? 'Danger Sign 3-Day Follow-up'
                            : v.visitType === 'danger_sign_check'
                              ? 'Danger Sign Check'
                              : v.visitType === 'anc_reminder'
                                ? 'ANC Facility Reminder'
                                : v.visitType === 'registration'
                                  ? 'Pregnancy Registration'
                                  : 'Pregnancy Home Visit'}{' '}
                          ({v.visitDate})
                        </span>
                        <span className="text-[10px] text-slate-500">CHW {v.chwName}</span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Outcome: {v.outcomeStatus} · ANC Recorded: {v.pastAncVisitsRecorded} · MMS Supplied:{' '}
                        {v.mmsSuppliedQty ?? 0} btl
                      </p>
                      {v.dangerSigns.length > 0 && (
                        <p className="text-[11px] font-semibold text-rose-700">
                          Danger signs: {v.dangerSigns.join(', ')}
                        </p>
                      )}
                      {v.notes && <p className="text-[11px] text-slate-500">{v.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Delivery Outcome Summary */}
            {inspectedMother.deliveryOutcome && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                <div className="flex items-center justify-between font-bold text-emerald-950">
                  <span className="flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                    Delivery Record (
                    {formatShortDate(
                      inspectedMother.deliveryOutcome.deliveryDate ||
                        inspectedMother.deliveryOutcome.recordedAt
                    )}
                    )
                  </span>
                  <span>{inspectedMother.deliveryOutcome.placeOfDelivery || 'Recorded'}</span>
                </div>
                <p className="text-[11px] text-emerald-900">
                  Mother: {inspectedMother.deliveryOutcome.womanCondition} ·{' '}
                  {inspectedMother.deliveryOutcome.facilityDeliveryType
                    ? `Mode: ${inspectedMother.deliveryOutcome.facilityDeliveryType}`
                    : `Attendant: ${inspectedMother.deliveryOutcome.conductedBy || 'Recorded'}`}{' '}
                  · PNC Completed:{' '}
                  {inspectedMother.deliveryOutcome.pncVisitsCompleted.join(', ') || 'None'}
                </p>
                {inspectedMother.deliveryOutcome.babies.map((b) => (
                  <div
                    key={b.babyIndex}
                    className="p-2 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {b.name || `Baby #${b.babyIndex}`} ({b.gender || 'Sex N/A'}) —{' '}
                        {b.alive ? b.condition || 'Alive' : b.stillbirth ? 'Stillbirth' : 'Deceased'}
                      </p>
                      {b.alive && (
                        <p className="text-slate-600">
                          Wt: {b.birthWeightKg ?? '?'} kg · Len: {b.birthLengthCm ?? '?'} cm ·{' '}
                          {b.vaccinesReceived || 'None'}
                        </p>
                      )}
                    </div>
                    {b.createdPatientId && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
