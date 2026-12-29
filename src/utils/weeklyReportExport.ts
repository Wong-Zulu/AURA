import * as XLSX from 'xlsx';
import { CaseItem, EmailAttachment, PendingEmailAlert } from '../types/aura';
import {
  buildDhis2DataValueSet,
  getDaysElapsedSinceIsoDate,
  getIsoWeekKey,
} from './clinicalEngine';

export const EXCEL_XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface ReferralReportSummary {
  totalReferred: number;
  reachedFacility: number;
  notReachedFacility: number;
  overdue2PlusDays: number;
  attendedAtFacility: number;
  followedUpByChw: number;
  awaitingChwFollowUp: number;
  delayedArrivalsCount: number;
  delayedArrivalReasons: Array<{ reason: string; count: number }>;
}

export function computeReferralReportSummary(
  cases: CaseItem[],
  referenceIso: string = new Date().toISOString().slice(0, 10)
): ReferralReportSummary {
  const referred = cases.filter((c) => c.isUrgentReferral);
  let reachedFacility = 0;
  let notReachedFacility = 0;
  let overdue2PlusDays = 0;
  let attendedAtFacility = 0;
  let followedUpByChw = 0;
  let awaitingChwFollowUp = 0;
  let delayedArrivalsCount = 0;
  const reasonCounts: Record<string, number> = {};

  for (const c of referred) {
    const reached = c.status !== 'Pending Facility Arrival';
    if (reached) {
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
    } else if (c.status === 'Attended - Follow-up Needed') {
      awaitingChwFollowUp += 1;
    }

    if (c.delayedArrivalReason && c.delayedArrivalReason.trim()) {
      delayedArrivalsCount += 1;
      const key = c.delayedArrivalReason.trim();
      reasonCounts[key] = (reasonCounts[key] || 0) + 1;
    }
  }

  const delayedArrivalReasons = Object.entries(reasonCounts)
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  return {
    totalReferred: referred.length,
    reachedFacility,
    notReachedFacility,
    overdue2PlusDays,
    attendedAtFacility,
    followedUpByChw,
    awaitingChwFollowUp,
    delayedArrivalsCount,
    delayedArrivalReasons,
  };
}

function autoFitColumns(rows: Array<Record<string, unknown>>): Array<{ wch: number }> {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = String(row[key] ?? '');
      if (val.length > maxLen) maxLen = val.length;
    }
    return { wch: Math.min(48, Math.max(12, maxLen + 2)) };
  });
}

export function buildDhis2ExcelAttachment(params: {
  cases: CaseItem[];
  outreachPost?: string;
  monthKey?: string;
  weekKey?: string;
}): EmailAttachment {
  const outreachPost = params.outreachPost || 'All Outreach Posts';
  const monthKey = params.monthKey || new Date().toISOString().slice(0, 7);
  const weekKey = params.weekKey || getIsoWeekKey();
  const payload = buildDhis2DataValueSet({
    cases: params.cases,
    outreachPost,
    monthKey,
  });

  const indicatorRows = payload.dataValues.map((dv) => ({
    'OrgUnit UID': payload.orgUnit,
    'Facility / Post': payload.orgUnitName,
    Period: payload.period,
    'Weekly Report Key': weekKey,
    'DHIS2 Data Element': dv.dataElement,
    'Indicator Label': dv.label,
    Count: dv.value,
  }));

  const registerRows = params.cases.map((c) => ({
    'Register Date': c.date,
    'Case ID': c.id,
    'Patient ID': c.patientId,
    'Child Name': c.childName,
    Sex: c.gender,
    Age: c.age,
    Caregiver: c.guardian,
    Village: c.village,
    'Outreach Post': c.outreachPost,
    CHW: c.chwName,
    Conditions: (c.conditions || []).join('; '),
    Classification: c.classification,
    'Danger Signs': (c.dangerSigns || []).join('; ') || 'None',
    'Urgent Referral': c.isUrgentReferral ? 'Yes' : 'No',
    'Malaria Travel Status': c.malariaTravelStatus || 'N/A',
    'Travel District': c.malariaTravelDestination || '',
    'Commodities Dispensed': (c.commoditiesUsed || []).join('; ') || 'Supportive / Referral',
    'Case Status': c.status,
    'DHIS2 Verification': c.dhis2SyncStatus || 'Pending Verification',
    'Verified By': c.dhis2VerifiedBy || '',
    'Verified At': c.dhis2VerifiedAt || '',
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(indicatorRows);
  wsSummary['!cols'] = autoFitColumns(indicatorRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'DHIS2 Summary Indicators');

  const wsRegister = XLSX.utils.json_to_sheet(
    registerRows.length > 0
      ? registerRows
      : [{ Notice: 'No cases recorded for selected scope.' }]
  );
  wsRegister['!cols'] = autoFitColumns(registerRows);
  XLSX.utils.book_append_sheet(wb, wsRegister, 'DHIS2 Case Register');

  const contentBase64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;
  const safeScope = outreachPost.replace(/[^a-zA-Z0-9]+/g, '_');

  return {
    filename: `AURA_DHIS2_Register_${safeScope}_${weekKey}.xlsx`,
    mimeType: EXCEL_XLSX_MIME,
    contentBase64,
  };
}

export function buildReferredCasesExcelAttachment(params: {
  cases: CaseItem[];
  weekKey?: string;
  referenceIso?: string;
}): EmailAttachment {
  const referenceIso = params.referenceIso || new Date().toISOString().slice(0, 10);
  const weekKey = params.weekKey || getIsoWeekKey();
  const referredCases = params.cases
    .filter((c) => c.isUrgentReferral)
    .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));
  const summary = computeReferralReportSummary(params.cases, referenceIso);

  const summaryRows = [
    { Metric: 'Reporting Week', Value: weekKey },
    { Metric: 'Generated Date', Value: referenceIso },
    { Metric: 'Facility', Value: 'Kasakula Rural Health Centre (Kasama DHO)' },
    { Metric: 'Total Urgent Referred Cases', Value: summary.totalReferred },
    { Metric: 'Reached Health Facility (Yes)', Value: summary.reachedFacility },
    { Metric: 'Not Yet Reached Facility (No)', Value: summary.notReachedFacility },
    { Metric: 'Overdue >= 2 Days Without Reaching Facility', Value: summary.overdue2PlusDays },
    { Metric: 'Attended to at Health Facility (Yes)', Value: summary.attendedAtFacility },
    { Metric: 'Delayed Arrivals Recorded (Reason Logged)', Value: summary.delayedArrivalsCount },
    ...summary.delayedArrivalReasons.map((item) => ({
      Metric: `Delayed Arrival Barrier: ${item.reason}`,
      Value: item.count,
    })),
    { Metric: 'Followed Up by CHW (Completed)', Value: summary.followedUpByChw },
    { Metric: 'Awaiting CHW Home Follow-Up', Value: summary.awaitingChwFollowUp },
  ];

  const detailRows = referredCases.map((c) => {
    const daysElapsed = getDaysElapsedSinceIsoDate(c.date, referenceIso);
    const reachedFacility = c.status !== 'Pending Facility Arrival';
    const isOverdue = !reachedFacility && daysElapsed >= 2;
    const attendedFacility =
      c.status === 'Attended - Follow-up Needed' || c.status === 'Follow-up Completed';
    const followedUpByChw = c.status === 'Follow-up Completed';

    return {
      'Case ID': c.id,
      'Patient ID': c.patientId,
      'Date Referred': c.date,
      'Time Logged': c.timestamp,
      'Days Since Referral': daysElapsed,
      'Child Name': c.childName,
      Sex: c.gender,
      Age: c.age,
      Caregiver: c.guardian,
      Village: c.village,
      'Outreach Post': c.outreachPost,
      'Referring CHW': c.chwName,
      Conditions: (c.conditions || []).join('; '),
      Classification: c.classification,
      'Danger Signs': (c.dangerSigns || []).join('; ') || 'None',
      'Reached Facility?': reachedFacility
        ? 'Yes'
        : isOverdue
          ? `No (OVERDUE ${daysElapsed} days >= 2d)`
          : 'No (In transit < 2 days)',
      'Arrival Delay (Days)':
        typeof c.arrivalDaysElapsed === 'number'
          ? c.arrivalDaysElapsed
          : isOverdue
            ? daysElapsed
            : '',
      'Delayed Arrival Reason': c.delayedArrivalReason || (isOverdue ? 'Pending arrival' : ''),
      'Delayed Arrival Details': c.delayedArrivalOtherNote || '',
      'Attended at Health Facility?': attendedFacility ? 'Yes' : 'No (Pending Arrival)',
      'Followed Up by CHW?': followedUpByChw
        ? 'Yes (Completed)'
        : attendedFacility
          ? 'Pending CHW Home Visit'
          : 'Awaiting Facility Attendance',
      'Overall Referral Status': c.status,
      'Facility Treatment Notes': c.facilityNotes || 'Pending facility review',
      'CHW Follow-Up Orders': (c.followUpInstructions || []).join(' | ') || 'None yet',
      'Vernacular Voice Order': c.followUpAudioOrder
        ? `${c.followUpAudioOrder.languageLabel} (${c.followUpAudioOrder.durationSec}s)`
        : 'No',
    };
  });

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = autoFitColumns(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Referral Status Summary');

  const wsDetails = XLSX.utils.json_to_sheet(
    detailRows.length > 0
      ? detailRows
      : [{ Notice: 'No urgent referred cases recorded.' }]
  );
  wsDetails['!cols'] = autoFitColumns(detailRows);
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Referred Cases Tracker');

  const contentBase64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;

  return {
    filename: `AURA_Referred_Cases_Tracker_${weekKey}.xlsx`,
    mimeType: EXCEL_XLSX_MIME,
    contentBase64,
  };
}

export function downloadExcelAttachment(attachment: EmailAttachment): void {
  const binary = atob(attachment.contentBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: attachment.mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = attachment.filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportWeeklyReportExcelFiles(params: {
  cases: CaseItem[];
  outreachPost?: string;
  monthKey?: string;
}): { dhis2File: EmailAttachment; referralFile: EmailAttachment } {
  const weekKey = getIsoWeekKey();
  const dhis2File = buildDhis2ExcelAttachment({
    cases: params.cases,
    outreachPost: params.outreachPost,
    monthKey: params.monthKey,
    weekKey,
  });
  const referralFile = buildReferredCasesExcelAttachment({
    cases: params.cases,
    weekKey,
  });
  downloadExcelAttachment(dhis2File);
  window.setTimeout(() => {
    downloadExcelAttachment(referralFile);
  }, 180);
  return { dhis2File, referralFile };
}

export function createWeeklyReportEmailPayload(params: {
  cases: CaseItem[];
  outreachPost?: string;
  monthKey?: string;
  weekKey?: string;
}): PendingEmailAlert {
  const todayIso = new Date().toISOString().slice(0, 10);
  const weekKey = params.weekKey || getIsoWeekKey();
  const dhis2File = buildDhis2ExcelAttachment({
    cases: params.cases,
    outreachPost: params.outreachPost || 'All Outreach Posts',
    monthKey: params.monthKey || todayIso.slice(0, 7),
    weekKey,
  });
  const referralFile = buildReferredCasesExcelAttachment({
    cases: params.cases,
    weekKey,
    referenceIso: todayIso,
  });
  const summary = computeReferralReportSummary(params.cases, todayIso);

  return {
    id: `WEEKLY-RPT-${weekKey}-${Math.floor(1000 + Math.random() * 9000)}`,
    alertType: 'weekly_facility_report',
    recipient: 'wonganii@wong-zulu.guru',
    subject: `AURA Weekly Facility & DHIS2 Report (${weekKey}) — Kasakula RHC`,
    village: 'Kasakula RHC Catchment',
    summaryText: `Weekly DHIS2 & Referred Cases Excel package (${weekKey})`,
    bodyText: [
      `AURA AUTOMATED WEEKLY REPORT — ${weekKey}`,
      '========================================================================',
      `Generated Date: ${todayIso}`,
      'Facility: Kasakula Rural Health Centre (Kasama District Health Office)',
      '',
      'ATTACHED EXCEL (.XLSX) FILES:',
      `1. ${dhis2File.filename} — DHIS2 Summary Indicators & Monthly Raw Case Register`,
      `2. ${referralFile.filename} — Referred Cases Status Tracker (Reached Facility / Attended / CHW Follow-Up)`,
      '',
      'WEEKLY REFERRAL TRACKING SNAPSHOT:',
      `- Total Urgent Referrals Logged: ${summary.totalReferred}`,
      `- Reached Health Facility: ${summary.reachedFacility}`,
      `- Not Yet Reached Facility: ${summary.notReachedFacility} (${summary.overdue2PlusDays} overdue >= 2 days)`,
      `- Attended to at Health Facility: ${summary.attendedAtFacility}`,
      `- Delayed Arrivals Recorded (Reason Logged): ${summary.delayedArrivalsCount}`,
      ...(summary.delayedArrivalReasons.length > 0
        ? [
            '  Reasons Reported for Delayed Facility Arrival:',
            ...summary.delayedArrivalReasons.map((r) => `  • ${r.reason}: ${r.count}`),
          ]
        : []),
      `- Followed Up by CHW (Completed): ${summary.followedUpByChw}`,
      `- Awaiting CHW Home Follow-Up: ${summary.awaitingChwFollowUp}`,
      '',
      'Please review overdue >=2 day referrals for immediate CHW household tracing and DHO support.',
    ].join('\n'),
    attachments: [dhis2File, referralFile],
    status: 'pending_confirmation',
  };
}
