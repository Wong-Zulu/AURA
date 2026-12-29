import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Mail,
  Printer,
  ScanLine,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { CHW_ACCOUNTS } from '../data/kasamaData';
import {
  CaseItem,
  MaternalProfile,
  RegisterScanRecord,
  StockItem,
  WaterPoint,
  WelfareAlert,
} from '../types/aura';
import { buildDhis2DataValueSet, getIsoWeekKey } from '../utils/clinicalEngine';
import {
  buildRegisterDhis2DataValueSet,
  DISEASE_AREAS,
  exportRegisterScanExcel,
  sumDiseaseCountsAcrossAreas,
} from '../utils/registerScanEngine';
import {
  computeMonthlyFacilityDigest,
  downloadMonthlyReportDocx,
  ZAMBIA_COAT_OF_ARMS_PATH,
} from '../utils/monthlyReportExport';
import {
  buildDhis2ExcelAttachment,
  buildReferredCasesExcelAttachment,
  computeReferralReportSummary,
  downloadExcelAttachment,
  exportWeeklyReportExcelFiles,
} from '../utils/weeklyReportExport';

interface Dhis2RegisterPanelProps {
  cases: CaseItem[];
  maternalProfiles?: MaternalProfile[];
  stock?: StockItem[];
  waterPoints?: WaterPoint[];
  welfareAlerts?: WelfareAlert[];
  registerScans?: RegisterScanRecord[];
  onUpdateRegisterScanVerification?: (
    scanId: string,
    status: RegisterScanRecord['facilityVerificationStatus'],
    verifiedBy: string
  ) => void;
  onUpdateCaseVerification: (
    caseId: string,
    status: NonNullable<CaseItem['dhis2SyncStatus']>,
    verifiedBy: string
  ) => void;
  onVerifyAllFiltered: (caseIds: string[], verifiedBy: string) => void;
  isGmailConnected: boolean;
  lastWeeklyReportSentWeek?: string;
  weeklyReportSending?: boolean;
  onSendWeeklyReportEmail: (scope: { outreachPost: string; monthKey: string }) => void;
  lastMonthlyReportSentMonth?: string;
  monthlyReportSending?: boolean;
  onSendMonthlyReportEmail?: (scope: { outreachPost: string; monthKey: string }) => void;
}

export function Dhis2RegisterPanel({
  cases,
  maternalProfiles = [],
  stock = [],
  waterPoints = [],
  welfareAlerts = [],
  registerScans = [],
  onUpdateRegisterScanVerification,
  onUpdateCaseVerification,
  onVerifyAllFiltered,
  isGmailConnected,
  lastWeeklyReportSentWeek,
  weeklyReportSending = false,
  onSendWeeklyReportEmail,
  lastMonthlyReportSentMonth,
  monthlyReportSending = false,
  onSendMonthlyReportEmail,
}: Dhis2RegisterPanelProps) {
  const availableMonths = useMemo(() => {
    const months = new Set<string>(['2026-12', new Date().toISOString().slice(0, 7)]);
    cases.forEach((c) => {
      if (c.date && c.date.length >= 7) {
        months.add(c.date.slice(0, 7));
      }
    });
    return Array.from(months).sort().reverse();
  }, [cases]);

  const [selectedPost, setSelectedPost] = useState<string>('Chilengwa Lesa Outreach Post');
  const [selectedMonth, setSelectedMonth] = useState<string>(availableMonths[0] || '2026-12');
  const [verifierName, setVerifierName] = useState<string>('Sr. In-Charge · Kasakula RHC');
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [dhis2ApiFeedback, setDhis2ApiFeedback] = useState<string>('');
  const [submittingDhis2, setSubmittingDhis2] = useState(false);
  const [excelExportNote, setExcelExportNote] = useState<string>('');
  const [monthlyExportNote, setMonthlyExportNote] = useState<string>('');
  const [downloadingMonthlyDocx, setDownloadingMonthlyDocx] = useState(false);
  const [showMonthlyPreview, setShowMonthlyPreview] = useState(false);
  const [expandedScanId, setExpandedScanId] = useState<string | null>(null);

  const filteredRegisterScans = useMemo(() => {
    return registerScans.filter((s) => {
      const matchesPost =
        selectedPost === 'All Outreach Posts' || s.outreachPost === selectedPost;
      const matchesMonth = selectedMonth === 'ALL' || s.monthKey === selectedMonth;
      return matchesPost && matchesMonth;
    });
  }, [registerScans, selectedPost, selectedMonth]);

  const currentWeekKey = useMemo(() => getIsoWeekKey(), []);
  const activeMonthKey =
    selectedMonth === 'ALL' ? new Date().toISOString().slice(0, 7) : selectedMonth;
  const referralSummary = useMemo(() => computeReferralReportSummary(cases), [cases]);
  const monthlyDigest = useMemo(
    () =>
      computeMonthlyFacilityDigest({
        cases,
        maternalProfiles,
        stock,
        waterPoints,
        welfareAlerts,
        monthKey: selectedMonth === 'ALL' ? 'ALL' : activeMonthKey,
        outreachPost: 'All Outreach Posts',
      }),
    [cases, maternalProfiles, stock, waterPoints, welfareAlerts, selectedMonth, activeMonthKey]
  );

  const filteredCases = useMemo(() => {
    return cases
      .filter((c) => {
        const matchesPost =
          selectedPost === 'All Outreach Posts' || c.outreachPost === selectedPost;
        const matchesMonth =
          selectedMonth === 'ALL' || (c.date && c.date.startsWith(selectedMonth));
        return matchesPost && matchesMonth;
      })
      .sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)));
  }, [cases, selectedPost, selectedMonth]);

  const verifiedCount = filteredCases.filter(
    (c) => c.dhis2SyncStatus === 'Verified · Ready for DHIS2'
  ).length;
  const flaggedCount = filteredCases.filter(
    (c) => c.dhis2SyncStatus === 'Flagged for Review'
  ).length;
  const pendingCount = filteredCases.length - verifiedCount - flaggedCount;

  const dhis2Payload = useMemo(
    () =>
      buildDhis2DataValueSet({
        cases: filteredCases,
        outreachPost: selectedPost,
        monthKey: selectedMonth === 'ALL' ? new Date().toISOString().slice(0, 7) : selectedMonth,
      }),
    [filteredCases, selectedPost, selectedMonth]
  );

  const assignedChw =
    CHW_ACCOUNTS.find((a) => a.outreachPost === selectedPost)?.fullName ||
    'All Kasakula RHC CHWs';

  const handlePrintRegister = () => {
    window.print();
  };

  const handleDownloadCsv = () => {
    const headers = [
      'Register Date',
      'Case ID',
      'Patient ID',
      'Child Name',
      'Sex',
      'Age',
      'Village',
      'Outreach Post',
      'CHW',
      'Conditions',
      'Malaria Travel Status',
      'Travel District',
      'Commodities Dispensed',
      'Outcome / Status',
      'DHIS2 Verification',
    ];
    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredCases.map((c) =>
      [
        c.date,
        c.id,
        c.patientId,
        c.childName,
        c.gender,
        c.age,
        c.village,
        c.outreachPost,
        c.chwName,
        (c.conditions || []).join('; '),
        c.malariaTravelStatus || 'N/A',
        c.malariaTravelDestination || '',
        (c.commoditiesUsed || []).join('; ') || 'Supportive / Referral',
        c.status,
        c.dhis2SyncStatus || 'Pending Verification',
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DHIS2_${selectedPost.replace(/\s+/g, '_')}_${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(dhis2Payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DHIS2_dataValueSet_${dhis2Payload.orgUnit}_${dhis2Payload.period}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBothWeeklyExcel = () => {
    const { dhis2File, referralFile } = exportWeeklyReportExcelFiles({
      cases: filteredCases.length > 0 ? cases : cases,
      outreachPost: 'All Outreach Posts',
      monthKey: selectedMonth === 'ALL' ? new Date().toISOString().slice(0, 7) : selectedMonth,
    });
    setExcelExportNote(`Exported ${dhis2File.filename} and ${referralFile.filename}.`);
  };

  const handleExportDhis2ExcelOnly = () => {
    const dhis2File = buildDhis2ExcelAttachment({
      cases: filteredCases,
      outreachPost: selectedPost,
      monthKey: selectedMonth === 'ALL' ? new Date().toISOString().slice(0, 7) : selectedMonth,
      weekKey: currentWeekKey,
    });
    downloadExcelAttachment(dhis2File);
    setExcelExportNote(`Exported ${dhis2File.filename}.`);
  };

  const handleExportReferralExcelOnly = () => {
    const referralFile = buildReferredCasesExcelAttachment({
      cases,
      weekKey: currentWeekKey,
    });
    downloadExcelAttachment(referralFile);
    setExcelExportNote(`Exported ${referralFile.filename}.`);
  };

  const handleDownloadMonthlyReport = async () => {
    setDownloadingMonthlyDocx(true);
    setMonthlyExportNote('');
    try {
      const { filename } = await downloadMonthlyReportDocx({
        cases,
        maternalProfiles,
        stock,
        waterPoints,
        welfareAlerts,
        monthKey: selectedMonth === 'ALL' ? 'ALL' : activeMonthKey,
        outreachPost: 'All Outreach Posts',
      });
      setMonthlyExportNote(`Downloaded 2-page District Meeting brief: ${filename}`);
    } catch {
      setMonthlyExportNote('Failed to generate 2-page Word report.');
    } finally {
      setDownloadingMonthlyDocx(false);
    }
  };

  const handleStageDhis2Submit = async () => {
    setSubmittingDhis2(true);
    setDhis2ApiFeedback('');
    try {
      const res = await fetch('/api/dhis2/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dhis2Payload),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setDhis2ApiFeedback(json.error || 'DHIS2 staging check returned an error.');
      } else {
        setDhis2ApiFeedback(json.message || 'DHIS2 payload staged.');
      }
    } catch {
      setDhis2ApiFeedback('Network error contacting /api/dhis2/submit.');
    } finally {
      setSubmittingDhis2(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Automated Weekly Facility Report Package (2 Excel Files) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3.5 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Automated Weekly Facility Report ({currentWeekKey}) — 2 Excel Files
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Generates (1) DHIS2 Register Workbook and (2) Referred Cases Status Workbook (Reached Facility · Attended · CHW Follow-Up) · Auto-emails weekly to <strong>wonganii@wong-zulu.guru</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportBothWeeklyExcel}
              className="px-3 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-colors flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export Both Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() =>
                onSendWeeklyReportEmail({
                  outreachPost: 'All Outreach Posts',
                  monthKey:
                    selectedMonth === 'ALL'
                      ? new Date().toISOString().slice(0, 7)
                      : selectedMonth,
                })
              }
              disabled={weeklyReportSending}
              className="px-3 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <Mail className="w-3.5 h-3.5" />
              {weeklyReportSending ? 'Sending Weekly Email...' : 'Email Report Now'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-semibold text-slate-500 block">
              Urgent Referrals
            </span>
            <span className="text-base font-extrabold text-slate-900 tabular-nums">
              {referralSummary.totalReferred}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] font-semibold text-emerald-800 block">
              Reached Facility
            </span>
            <span className="text-base font-extrabold text-emerald-800 tabular-nums">
              {referralSummary.reachedFacility}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200">
            <span className="text-[10px] font-semibold text-rose-800 block">
              Not Reached (&ge;2d)
            </span>
            <span className="text-base font-extrabold text-rose-800 tabular-nums">
              {referralSummary.notReachedFacility} ({referralSummary.overdue2PlusDays} overdue)
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200">
            <span className="text-[10px] font-semibold text-indigo-800 block">
              Attended at RHC
            </span>
            <span className="text-base font-extrabold text-indigo-800 tabular-nums">
              {referralSummary.attendedAtFacility}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-teal-50 border border-teal-200">
            <span className="text-[10px] font-semibold text-teal-900 block">
              CHW Followed Up
            </span>
            <span className="text-base font-extrabold text-teal-900 tabular-nums">
              {referralSummary.followedUpByChw}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportDhis2ExcelOnly}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-semibold hover:bg-slate-100"
            >
              1. DHIS2 Sheet (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportReferralExcelOnly}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-semibold hover:bg-slate-100"
            >
              2. Referred Cases Sheet (.xlsx)
            </button>
          </div>
          <span className="text-slate-600 font-medium">
            {lastWeeklyReportSentWeek === currentWeekKey
              ? `Weekly report auto-sent for ${currentWeekKey} to wonganii@wong-zulu.guru`
              : isGmailConnected
                ? `Auto-dispatch ready for ${currentWeekKey}`
                : 'Sign in with Google above to auto-email weekly package'}
          </span>
        </div>

        {excelExportNote && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900">
            {excelExportNote}
          </div>
        )}
      </div>

      {/* Monthly District Health Meeting Narrative Report (2-Page Word Brief) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3.5 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <img
              src={ZAMBIA_COAT_OF_ARMS_PATH}
              alt="Republic of Zambia Coat of Arms"
              className="w-10 h-11 object-contain rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F4C5C]" />
                <h3 className="text-sm font-bold text-slate-900">
                  Monthly District Meeting Report ({monthlyDigest.monthLabel}) — 2-Page Brief
                </h3>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                Concise 2-page facility narrative covering paediatric iCCM, maternal ANC/MMS, WASH, stock &amp; anonymised safeguarding · Auto-emails monthly to <strong>wonganii@wong-zulu.guru</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadMonthlyReport()}
              disabled={downloadingMonthlyDocx}
              className="px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingMonthlyDocx ? 'Preparing (.docx)...' : 'Download 2-Page Report (.docx)'}
            </button>
            {onSendMonthlyReportEmail && (
              <button
                type="button"
                onClick={() =>
                  onSendMonthlyReportEmail({
                    outreachPost: 'All Outreach Posts',
                    monthKey: activeMonthKey,
                  })
                }
                disabled={monthlyReportSending}
                className="px-3 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center gap-1.5 disabled:opacity-60"
              >
                <Mail className="w-3.5 h-3.5" />
                {monthlyReportSending ? 'Sending Monthly Brief...' : 'Email Monthly Report Now'}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-semibold text-slate-500 block">
              Paediatric Encounters
            </span>
            <span className="text-base font-extrabold text-slate-900 tabular-nums">
              {monthlyDigest.totalCases}{' '}
              <span className="text-[11px] font-semibold text-slate-500">
                ({monthlyDigest.urgentReferrals} ref.)
              </span>
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-teal-50 border border-teal-200">
            <span className="text-[10px] font-semibold text-teal-900 block">
              Active ANC / High-Risk
            </span>
            <span className="text-base font-extrabold text-teal-900 tabular-nums">
              {monthlyDigest.activePregnancies}{' '}
              <span className="text-[11px] font-semibold text-teal-700">
                ({monthlyDigest.highRiskPregnancies} risk)
              </span>
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200">
            <span className="text-[10px] font-semibold text-indigo-900 block">
              Birth Certs / School
            </span>
            <span className="text-base font-extrabold text-indigo-900 tabular-nums">
              {monthlyDigest.birthCertCoveragePct}%{' '}
              <span className="text-[11px] font-semibold text-indigo-700">
                ({monthlyDigest.schoolNotAttending} out-of-school)
              </span>
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-semibold text-amber-900 block">
              Stock &amp; WASH Alerts
            </span>
            <span className="text-base font-extrabold text-amber-900 tabular-nums">
              {monthlyDigest.outOfStockItems.length + monthlyDigest.waterPointsImpaired}{' '}
              <span className="text-[11px] font-semibold text-amber-800">
                ({monthlyDigest.outOfStockItems.length} stock · {monthlyDigest.waterPointsImpaired} WASH)
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-0.5">
          <button
            type="button"
            onClick={() => setShowMonthlyPreview((prev) => !prev)}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-semibold hover:bg-slate-100 flex items-center gap-1"
          >
            {showMonthlyPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showMonthlyPreview ? 'Hide Executive Brief' : 'Preview Executive Narrative'}
          </button>
          <span className="text-slate-600 font-medium">
            {lastMonthlyReportSentMonth === activeMonthKey
              ? `Monthly report auto-sent for ${activeMonthKey} to wonganii@wong-zulu.guru`
              : isGmailConnected
                ? `Auto-dispatch ready for ${activeMonthKey}`
                : 'Sign in with Google above to auto-email monthly brief'}
          </span>
        </div>

        {showMonthlyPreview && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-[11px] text-slate-700 leading-relaxed">
            <p>
              <strong className="text-slate-900">
                Executive Summary as of {monthlyDigest.asOfDateLabel}:
              </strong>{' '}
              {monthlyDigest.executiveNarrative}
            </p>
            <p>
              <strong className="text-slate-900">Paediatric &amp; Tele-Consults:</strong>{' '}
              {monthlyDigest.paediatricNarrative}
            </p>
            <p>
              <strong className="text-slate-900">Maternal ANC &amp; MMS:</strong>{' '}
              {monthlyDigest.maternalNarrative}
            </p>
            <p>
              <strong className="text-slate-900">WASH, Stock &amp; Child Rights:</strong>{' '}
              {monthlyDigest.washStockNarrative} {monthlyDigest.safeguardingNarrative}
            </p>
            <div className="pt-1 border-t border-slate-200">
              <strong className="text-slate-900 block mb-1">District Meeting Actions:</strong>
              <ul className="list-disc pl-4 space-y-0.5">
                {monthlyDigest.priorityActions.map((act, idx) => (
                  <li key={idx}>{act}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {monthlyExportNote && (
          <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-[11px] font-semibold text-teal-900">
            {monthlyExportNote}
          </div>
        )}
      </div>

      {/* Controls & MoH DHIS2 Readiness Header (hidden when printing) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3.5 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0F4C5C]" />
              <h3 className="text-sm font-bold text-slate-900">
                DHIS2 Monthly Verification &amp; Outreach Post Register Printout
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Eliminates paper-book double counting · Facility verifies digital cases prior to MoH DHIS2 monthly submission (due by the <strong>4th of each month</strong>)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintRegister}
              className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-1.5"
              title="Print tabular register to paper or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-teal-300" />
              Print / Save as PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setShowJsonPreview((prev) => !prev)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors flex items-center gap-1.5"
            >
              <Code2 className="w-3.5 h-3.5 text-indigo-700" />
              {showJsonPreview ? 'Hide DHIS2 API' : 'DHIS2 API Payload'}
            </button>
          </div>
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Level 5 Outreach Post
            </label>
            <select
              value={selectedPost}
              onChange={(e) => setSelectedPost(e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2"
            >
              {CHW_ACCOUNTS.map((acc) => (
                <option key={acc.outreachPost} value={acc.outreachPost}>
                  {acc.outreachPost} ({acc.fullName})
                </option>
              ))}
              <option value="All Outreach Posts">All Kasakula RHC Outreach Posts</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Reporting Month (Due 4th of Next Month)
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 tabular-nums"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              <option value="ALL">All Recorded Months</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Verifying Facility Officer
            </label>
            <input
              type="text"
              value={verifierName}
              onChange={(e) => setVerifierName(e.target.value)}
              className="w-full text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2"
            />
          </div>
        </div>

        {/* Verification Status Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <div className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-semibold text-slate-500 block">
              Monthly Raw Cases
            </span>
            <span className="text-base font-extrabold text-slate-900 tabular-nums">
              {filteredCases.length}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="text-[10px] font-semibold text-emerald-800 block">
              Verified for DHIS2
            </span>
            <span className="text-base font-extrabold text-emerald-800 tabular-nums">
              {verifiedCount}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="text-[10px] font-semibold text-amber-800 block">
              Pending Verification
            </span>
            <span className="text-base font-extrabold text-amber-800 tabular-nums">
              {pendingCount}
            </span>
          </div>
          <div className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200">
            <span className="text-[10px] font-semibold text-rose-800 block">
              Flagged for Review
            </span>
            <span className="text-base font-extrabold text-rose-800 tabular-nums">
              {flaggedCount}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-[11px] text-slate-600">
            MoH Gateway Status:{' '}
            <strong className="text-amber-800">{dhis2Payload.status}</strong>
          </p>
          <div className="flex items-center gap-2">
            {filteredCases.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onVerifyAllFiltered(
                    filteredCases.map((c) => c.id),
                    verifierName
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-colors flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verify All ({filteredCases.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleStageDhis2Submit}
              disabled={submittingDhis2}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {submittingDhis2 ? 'Checking MoH Link...' : 'Sync / Test DHIS2 Link'}
            </button>
          </div>
        </div>

        {dhis2ApiFeedback && (
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-medium text-indigo-950">
            {dhis2ApiFeedback}
          </div>
        )}

        {showJsonPreview && (
          <div className="p-3 rounded-2xl bg-slate-900 text-slate-100 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-teal-300">
                DHIS2 Monthly Aggregate Summary ({dhis2Payload.orgUnit} · Period{' '}
                {dhis2Payload.period})
              </span>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-[10px] font-bold hover:bg-teal-500 flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                Download JSON
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
              {dhis2Payload.dataValues.map((dv) => (
                <div
                  key={dv.dataElement}
                  className="flex items-center justify-between bg-slate-800 rounded-lg px-2.5 py-1.5"
                >
                  <span className="text-slate-300 truncate pr-2">{dv.label}</span>
                  <span className="font-mono font-bold text-teal-300 tabular-nums">
                    {dv.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Scanned CHW Paper Registers (Passive & Active Register Reconciliation) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-[#0F4C5C]" />
              <h3 className="text-sm font-bold text-slate-900">
                Scanned CHW Paper Registers ({filteredRegisterScans.length})
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              Page-by-page Passive &amp; Active book scans reconciled by AURA · Verify tallied IMCI summaries before DHIS2 Data Capture entry
            </p>
          </div>
        </div>

        {filteredRegisterScans.length === 0 ? (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            No paper register scans submitted yet for {selectedPost} ({selectedMonth}). CHWs can scan Passive or Active register pages under <strong>Modules → Scan Paper Register</strong>.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRegisterScans.map((scan) => {
              const overall = sumDiseaseCountsAcrossAreas(scan.auraTotals);
              const isExpanded = expandedScanId === scan.id;
              const isVerified = scan.facilityVerificationStatus === 'Verified · Ready for DHIS2';
              const isFlagged = scan.facilityVerificationStatus === 'Flagged for Recount';

              const handleDownloadScanJson = () => {
                const payload = buildRegisterDhis2DataValueSet(scan);
                const blob = new Blob([JSON.stringify(payload, null, 2)], {
                  type: 'application/json',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `DHIS2_Register_${scan.monthKey}_${scan.id}.json`;
                a.click();
                URL.revokeObjectURL(url);
              };

              return (
                <div
                  key={scan.id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900">
                          {scan.registerType} · {scan.monthKey}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">{scan.id}</span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        {scan.chwName} · {scan.outreachPost} · {scan.pageCount} pg · {scan.rowsCounted} rows
                      </p>
                      <p className="text-[11px] font-semibold text-slate-700 tabular-nums">
                        Tests: {overall.testsTotal} (U5: {overall.testsU5}) · Pos: {overall.positivesTotal} · Treated: {overall.treatmentsTotal} · Ref: {overall.referralsTotal} · Trav: {overall.travelledCases}
                      </p>
                      <p className="text-[10px] font-bold">
                        <span
                          className={
                            scan.tallyStatus === 'Tallied' ? 'text-emerald-700' : 'text-amber-800'
                          }
                        >
                          {scan.tallyStatus === 'Tallied'
                            ? 'Tally Check: All IMCI Totals Match'
                            : `Tally Check: ${scan.discrepancies.length} Mismatch(es) Flagged`}
                        </span>
                        {' · '}
                        <span
                          className={
                            isVerified
                              ? 'text-teal-800'
                              : isFlagged
                                ? 'text-rose-700'
                                : 'text-slate-600'
                          }
                        >
                          Facility: {scan.facilityVerificationStatus}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedScanId(isExpanded ? null : scan.id)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-[11px] font-bold hover:bg-slate-100"
                      >
                        {isExpanded ? 'Hide Breakdown' : 'Inspect Breakdown'}
                      </button>
                      <button
                        type="button"
                        onClick={() => exportRegisterScanExcel(scan)}
                        className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100 flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        DHIS2 .xlsx
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadScanJson}
                        className="px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 text-[11px] font-bold hover:bg-indigo-100"
                      >
                        JSON
                      </button>
                      {onUpdateRegisterScanVerification && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateRegisterScanVerification(
                                scan.id,
                                isVerified ? 'Pending Verification' : 'Verified · Ready for DHIS2',
                                verifierName
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                              isVerified
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-slate-800 border-slate-300 hover:bg-emerald-50'
                            }`}
                          >
                            {isVerified ? '✓ Verified for DHIS2' : 'Verify for DHIS2'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateRegisterScanVerification(
                                scan.id,
                                'Flagged for Recount',
                                verifierName
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                              isFlagged
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                            }`}
                          >
                            Flag Recount
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2.5 border-t border-slate-200 space-y-2.5 text-[11px]">
                      {scan.discrepancies.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                          <span className="font-bold text-amber-950 block">
                            Mismatches Between AURA Row Count &amp; CHW Written Totals:
                          </span>
                          {scan.discrepancies.map((d, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-amber-900"
                            >
                              <span>
                                {d.diseaseArea} — {d.metricLabel}
                              </span>
                              <span className="font-mono font-bold tabular-nums">
                                AURA {d.auraCount} vs Written {d.chwWrittenCount}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[11px] bg-white rounded-xl overflow-hidden border border-slate-200">
                          <thead className="bg-slate-100 text-slate-700">
                            <tr>
                              <th className="py-1.5 px-2">IMCI Area</th>
                              <th className="py-1.5 px-2 text-center">Tests (U5)</th>
                              <th className="py-1.5 px-2 text-center">Positives (U5)</th>
                              <th className="py-1.5 px-2 text-center">Treated (U5)</th>
                              <th className="py-1.5 px-2 text-center">Referrals</th>
                              <th className="py-1.5 px-2 text-center">Travelled</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {DISEASE_AREAS.map((area) => {
                              const c = scan.auraTotals[area.key];
                              return (
                                <tr key={area.key}>
                                  <td className="py-1.5 px-2 font-bold text-slate-900">
                                    {area.label}
                                  </td>
                                  <td className="py-1.5 px-2 text-center tabular-nums">
                                    {c.testsTotal} ({c.testsU5})
                                  </td>
                                  <td className="py-1.5 px-2 text-center tabular-nums">
                                    {c.positivesTotal} ({c.positivesU5})
                                  </td>
                                  <td className="py-1.5 px-2 text-center tabular-nums">
                                    {c.treatmentsTotal} ({c.treatmentsU5})
                                  </td>
                                  <td className="py-1.5 px-2 text-center tabular-nums">
                                    {c.referralsTotal}
                                  </td>
                                  <td className="py-1.5 px-2 text-center tabular-nums">
                                    {c.travelledCases}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                        {scan.stockBalances.map((sb) => (
                          <div
                            key={sb.sku}
                            className="p-2 rounded-xl bg-white border border-slate-200 text-[10px]"
                          >
                            <span className="text-slate-500 block truncate">{sb.sku}</span>
                            <span className="font-bold text-slate-900 tabular-nums">
                              {sb.closingBalance} {sb.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* PRINTABLE TABULAR REGISTER (Renders on screen AND formats cleanly for A4 PDF/Paper print) */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3 dhis2-print-sheet">
        <div className="border-b border-slate-200 pb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <img
              src={ZAMBIA_COAT_OF_ARMS_PATH}
              alt="Republic of Zambia Coat of Arms"
              className="w-9 h-10 object-contain shrink-0"
            />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F4C5C]">
                Republic of Zambia · Ministry of Health · Kasama District Health Office · Digital iCCM &amp; Malaria Register (DHIS2 Format)
              </p>
              <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">
                {selectedPost} — Monthly Raw Data Printout ({selectedMonth})
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Facility: Kasakula Rural Health Centre · CHW: {assignedChw} · OrgUnit UID:{' '}
                <span className="font-mono">{dhis2Payload.orgUnit}</span>
              </p>
            </div>
          </div>
          <div className="text-right text-[10px] text-slate-600 tabular-nums">
            <p className="font-bold text-slate-800">
              Verified: {verifiedCount} / {filteredCases.length} records
            </p>
            <p>Target DHIS2 Cutoff: 4th of Following Month</p>
            <p>Verified By: {verifierName}</p>
          </div>
        </div>

        {/* DHIS2 Tally Strip inside Printout */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center bg-slate-50 rounded-xl p-2 border border-slate-200 text-[10px]">
          {dhis2Payload.dataValues.slice(0, 6).map((dv) => (
            <div key={dv.dataElement} className="px-1">
              <span className="text-slate-500 block truncate">{dv.label}</span>
              <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                {dv.value}
              </span>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px] dhis2-print-table">
            <thead>
              <tr className="border-b-2 border-slate-300 text-[10px] font-bold text-slate-700 bg-slate-50">
                <th className="py-2 px-1.5">Date</th>
                <th className="py-2 px-1.5">Patient ID</th>
                <th className="py-2 px-1.5">Child (Sex / Age)</th>
                <th className="py-2 px-1.5">Village / Post</th>
                <th className="py-2 px-1.5">Conditions &amp; Classification</th>
                <th className="py-2 px-1.5">Malaria Travel</th>
                <th className="py-2 px-1.5">Commodities / Rx</th>
                <th className="py-2 px-1.5">CHW</th>
                <th className="py-2 px-1.5 text-right">DHIS2 Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredCases.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-500">
                    No cases recorded for {selectedPost} in period {selectedMonth}.
                  </td>
                </tr>
              ) : (
                filteredCases.map((c) => {
                  const status = c.dhis2SyncStatus || 'Pending Verification';
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 align-top">
                      <td className="py-2 px-1.5 font-mono text-[10px] whitespace-nowrap tabular-nums">
                        {c.date}
                      </td>
                      <td className="py-2 px-1.5 font-mono text-[10px] text-indigo-800 whitespace-nowrap">
                        {c.patientId}
                      </td>
                      <td className="py-2 px-1.5">
                        <span className="font-bold text-slate-900">{c.childName}</span>
                        <span className="block text-[10px] text-slate-600">
                          {c.gender} · {c.age}
                        </span>
                      </td>
                      <td className="py-2 px-1.5">
                        <span className="font-semibold text-slate-800">{c.village}</span>
                        <span className="block text-[10px] text-slate-500">
                          {c.outreachPost.replace(' Outreach Post', '')}
                        </span>
                      </td>
                      <td className="py-2 px-1.5">
                        <span className="font-semibold text-slate-900">
                          {(c.conditions || []).join(' + ')}
                        </span>
                        <span className="block text-[10px] text-slate-600">
                          {c.classification}
                        </span>
                      </td>
                      <td className="py-2 px-1.5 text-[10px]">
                        {c.malariaTravelStatus ? (
                          <span className="font-semibold text-amber-800">
                            {c.malariaTravelStatus}
                            {c.malariaTravelDestination ? ` (${c.malariaTravelDestination})` : ''}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2 px-1.5 text-[10px] text-slate-700">
                        {(c.commoditiesUsed || []).join(', ') || 'Pre-referral / Advice'}
                      </td>
                      <td className="py-2 px-1.5 text-[10px] text-slate-700 whitespace-nowrap">
                        {c.chwName}
                      </td>
                      <td className="py-2 px-1.5 text-right whitespace-nowrap">
                        <div className="print:hidden inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCaseVerification(
                                c.id,
                                status === 'Verified · Ready for DHIS2'
                                  ? 'Pending Verification'
                                  : 'Verified · Ready for DHIS2',
                                verifierName
                              )
                            }
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                              status === 'Verified · Ready for DHIS2'
                                ? 'bg-emerald-700 text-white border-emerald-700'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                            }`}
                          >
                            {status === 'Verified · Ready for DHIS2' ? '✓ Verified' : 'Verify'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCaseVerification(c.id, 'Flagged for Review', verifierName)
                            }
                            title="Flag record for CHW data check"
                            className={`p-1 rounded border ${
                              status === 'Flagged for Review'
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-white text-slate-500 border-slate-200 hover:text-rose-700'
                            }`}
                          >
                            <AlertCircle className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="hidden print:inline text-[9px] font-bold">
                          {status === 'Verified · Ready for DHIS2'
                            ? 'VERIFIED'
                            : status === 'Flagged for Review'
                              ? 'FLAGGED'
                              : 'PENDING'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-[10px] text-slate-600">
          <span>Prepared by CHW: _______________________</span>
          <span>Verified by Kasakula RHC In-Charge: _______________________</span>
          <span>DHIS2 Entry Date (≤4th): ____ / ____ / 2026</span>
        </div>
      </div>
    </div>
  );
}
