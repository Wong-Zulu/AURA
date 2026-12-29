import * as XLSX from 'xlsx';
import { INITIAL_STOCK } from '../data/kasamaData';
import type {
  ImciDiseaseArea,
  RegisterDiseaseCounts,
  RegisterScanRecord,
  RegisterStockBalanceItem,
  RegisterTallyDiscrepancy,
  RegisterTotalsBlock,
} from '../types/aura';

export const DISEASE_AREAS: Array<{
  key: keyof RegisterTotalsBlock;
  label: ImciDiseaseArea;
  dhis2Prefix: string;
}> = [
  { key: 'malaria', label: 'Malaria', dhis2Prefix: 'ZMB_ICCM_MAL' },
  { key: 'ari', label: 'ARI / Respiratory', dhis2Prefix: 'ZMB_ICCM_ARI' },
  { key: 'diarrhoea', label: 'Diarrhoea', dhis2Prefix: 'ZMB_ICCM_DIA' },
  { key: 'malnutrition', label: 'Malnutrition', dhis2Prefix: 'ZMB_ICCM_NUT' },
];

export const METRIC_FIELDS: Array<{
  key: keyof RegisterDiseaseCounts;
  label: string;
}> = [
  { key: 'testsTotal', label: 'Total Tests / Screened' },
  { key: 'testsU5', label: 'Under-5 Tests / Screened' },
  { key: 'positivesTotal', label: 'Total Positives / Diagnosed' },
  { key: 'positivesU5', label: 'Under-5 Positives / Diagnosed' },
  { key: 'treatmentsTotal', label: 'Total Treatments Given' },
  { key: 'treatmentsU5', label: 'Under-5 Treatments Given' },
  { key: 'referralsTotal', label: 'Referrals to Health Facility' },
  { key: 'travelledCases', label: 'Travelled Cases' },
];

export function createEmptyDiseaseCounts(): RegisterDiseaseCounts {
  return {
    testsTotal: 0,
    testsU5: 0,
    positivesTotal: 0,
    positivesU5: 0,
    treatmentsTotal: 0,
    treatmentsU5: 0,
    referralsTotal: 0,
    travelledCases: 0,
  };
}

export function createEmptyTotalsBlock(): RegisterTotalsBlock {
  return {
    malaria: createEmptyDiseaseCounts(),
    ari: createEmptyDiseaseCounts(),
    diarrhoea: createEmptyDiseaseCounts(),
    malnutrition: createEmptyDiseaseCounts(),
  };
}

function safeInt(v: unknown): number {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(10000, n) : 0;
}

export function normalizeDiseaseCounts(
  raw?: Partial<RegisterDiseaseCounts> | null
): RegisterDiseaseCounts {
  return {
    testsTotal: safeInt(raw?.testsTotal),
    testsU5: safeInt(raw?.testsU5),
    positivesTotal: safeInt(raw?.positivesTotal),
    positivesU5: safeInt(raw?.positivesU5),
    treatmentsTotal: safeInt(raw?.treatmentsTotal),
    treatmentsU5: safeInt(raw?.treatmentsU5),
    referralsTotal: safeInt(raw?.referralsTotal),
    travelledCases: safeInt(raw?.travelledCases),
  };
}

export function normalizeTotalsBlock(
  raw?: Partial<Record<keyof RegisterTotalsBlock, Partial<RegisterDiseaseCounts>>> | null
): RegisterTotalsBlock {
  return {
    malaria: normalizeDiseaseCounts(raw?.malaria),
    ari: normalizeDiseaseCounts(raw?.ari),
    diarrhoea: normalizeDiseaseCounts(raw?.diarrhoea),
    malnutrition: normalizeDiseaseCounts(raw?.malnutrition),
  };
}

export function sumTotalsBlocks(blocks: RegisterTotalsBlock[]): RegisterTotalsBlock {
  const acc = createEmptyTotalsBlock();
  for (const block of blocks) {
    for (const area of DISEASE_AREAS) {
      for (const metric of METRIC_FIELDS) {
        acc[area.key][metric.key] += safeInt(block?.[area.key]?.[metric.key]);
      }
    }
  }
  return acc;
}

export function sumDiseaseCountsAcrossAreas(
  block: RegisterTotalsBlock
): RegisterDiseaseCounts {
  const out = createEmptyDiseaseCounts();
  for (const area of DISEASE_AREAS) {
    for (const metric of METRIC_FIELDS) {
      out[metric.key] += safeInt(block[area.key][metric.key]);
    }
  }
  return out;
}

export function normalizeScannedStockBalances(
  rawBalances?: Array<{ sku?: string; name?: string; unit?: string; closingBalance?: number }>
): RegisterStockBalanceItem[] {
  const bySku = new Map<string, number>();
  for (const item of rawBalances || []) {
    if (!item?.sku) continue;
    bySku.set(String(item.sku).trim().toUpperCase(), safeInt(item.closingBalance));
  }

  return INITIAL_STOCK.map((canonical) => {
    const direct = bySku.get(canonical.sku.toUpperCase());
    return {
      sku: canonical.sku,
      name: canonical.name,
      unit: canonical.unit,
      closingBalance: direct ?? 0,
    };
  });
}

export function computeRegisterDiscrepancies(
  auraTotals: RegisterTotalsBlock,
  chwWrittenTotals: RegisterTotalsBlock
): RegisterTallyDiscrepancy[] {
  const diffs: RegisterTallyDiscrepancy[] = [];
  for (const area of DISEASE_AREAS) {
    for (const metric of METRIC_FIELDS) {
      const auraCount = safeInt(auraTotals[area.key][metric.key]);
      const chwWrittenCount = safeInt(chwWrittenTotals[area.key][metric.key]);
      if (auraCount !== chwWrittenCount) {
        diffs.push({
          diseaseArea: area.label,
          metricKey: metric.key,
          metricLabel: metric.label,
          auraCount,
          chwWrittenCount,
          difference: auraCount - chwWrittenCount,
        });
      }
    }
  }
  return diffs;
}

export function buildRegisterDhis2DataValueSet(scan: RegisterScanRecord) {
  const period = (scan.monthKey || new Date().toISOString().slice(0, 7)).replace('-', '');
  const dataValues: Array<{ dataElement: string; label: string; value: number }> = [];

  for (const area of DISEASE_AREAS) {
    const counts = scan.auraTotals[area.key];
    for (const metric of METRIC_FIELDS) {
      dataValues.push({
        dataElement: `${area.dhis2Prefix}_${metric.key.toUpperCase()}`,
        label: `${area.label} — ${metric.label}`,
        value: counts[metric.key],
      });
    }
  }

  for (const stock of scan.stockBalances) {
    dataValues.push({
      dataElement: `ZMB_ICCM_STOCK_${stock.sku.toUpperCase()}`,
      label: `Closing Stock — ${stock.name} (${stock.unit})`,
      value: stock.closingBalance,
    });
  }

  return {
    dataSet: 'ZMB_MOH_CHW_REGISTER_MONTHLY_V1',
    period,
    orgUnit: scan.outreachPost,
    registerType: scan.registerType,
    tallyStatus: scan.tallyStatus,
    facilityVerificationStatus: scan.facilityVerificationStatus,
    dataValues: dataValues.map(({ dataElement, value }) => ({ dataElement, value })),
    labelledValues: dataValues,
  };
}

export function exportRegisterScanExcel(scan: RegisterScanRecord): string {
  const wb = XLSX.utils.book_new();
  const overallAura = sumDiseaseCountsAcrossAreas(scan.auraTotals);
  const overallChw = sumDiseaseCountsAcrossAreas(scan.chwWrittenTotals);

  const summaryRows = [
    ['Republic of Zambia — Ministry of Health CHW Register Scan (DHIS2-Ready)'],
    ['Register Type', scan.registerType],
    ['Reporting Month', scan.monthKey],
    ['CHW Name', scan.chwName],
    ['Outreach Post', scan.outreachPost],
    ['Health Facility', scan.facility],
    ['Pages Scanned', scan.pageCount],
    ['Rows Counted', scan.rowsCounted],
    ['Tally Status', scan.tallyStatus],
    ['Facility Verification', scan.facilityVerificationStatus],
    [],
    ['Overall Totals Across IMCI Areas', 'AURA Count', 'CHW Written Total', 'Difference'],
    ...METRIC_FIELDS.map((m) => [
      m.label,
      overallAura[m.key],
      overallChw[m.key],
      overallAura[m.key] - overallChw[m.key],
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'DHIS2_Summary');

  const breakdownRows: Array<Array<string | number>> = [
    ['IMCI Disease Area', 'Indicator', 'AURA Row Count', 'CHW Written Total', 'Difference', 'Status'],
  ];
  for (const area of DISEASE_AREAS) {
    for (const metric of METRIC_FIELDS) {
      const a = scan.auraTotals[area.key][metric.key];
      const w = scan.chwWrittenTotals[area.key][metric.key];
      breakdownRows.push([
        area.label,
        metric.label,
        a,
        w,
        a - w,
        a === w ? 'Tallied' : 'Mismatch',
      ]);
    }
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(breakdownRows), 'IMCI_Breakdown');

  const stockRows: Array<Array<string | number>> = [
    ['SKU', 'Commodity', 'Unit', 'Closing Balance (Register)'],
    ...scan.stockBalances.map((s) => [s.sku, s.name, s.unit, s.closingBalance]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(stockRows), 'Closing_Stock');

  const safePost = scan.outreachPost.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
  const filename = `AURA_Register_DHIS2_${scan.monthKey}_${safePost}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

/**
 * Generates a realistic Zambia MoH CHW Passive Register page PNG on an HTML5 canvas
 * so evaluators can test multi-page Gemini Vision OCR + Tally Reconciliation directly.
 */
export function generateSampleRegisterPageImage(
  variant: 'tallied' | 'discrepancy'
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 1520;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Paper background
  ctx.fillStyle = '#FDFCF7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('MINISTRY OF HEALTH ZAMBIA — CHW PASSIVE iCCM & MALARIA REGISTER', 48, 56);
  ctx.font = '18px sans-serif';
  ctx.fillText(
    'District: Kasama   Facility: Kasakula RHC   Post: Chilengwa Lesa   Month: 2026-12   Page: 1',
    48,
    90
  );

  // Table Grid Header
  const startX = 48;
  const startY = 120;
  const colWidths = [70, 95, 70, 175, 130, 125, 125, 130, 115, 145];
  const headers = [
    'Row',
    'Date',
    'Age',
    'Disease Area',
    'Test Done',
    'Result',
    'Treated',
    'Referred',
    'Travelled',
    'Regimen / Notes',
  ];

  const drawRow = (y: number, h: number, cells: string[], bg = '#FFFFFF', bold = false) => {
    let x = startX;
    ctx.font = bold ? 'bold 15px sans-serif' : '15px sans-serif';
    cells.forEach((cell, idx) => {
      const w = colWidths[idx];
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#0F172A';
      ctx.fillText(cell, x + 8, y + h / 2 + 5, w - 14);
      x += w;
    });
  };

  drawRow(startY, 44, headers, '#E2E8F0', true);

  const sampleRows: string[][] = [
    ['01', '02/12', '3y', 'Malaria', 'mRDT', 'Positive', 'Yes (ACT)', 'No', 'No', 'ACT 1x12'],
    ['02', '03/12', '2y', 'Malaria', 'mRDT', 'Positive', 'Yes (ACT)', 'No', 'Yes (Ndola)', 'Travelled case'],
    ['03', '04/12', '8y', 'Malaria', 'mRDT', 'Positive', 'Yes (ACT)', 'No', 'No', 'ACT 1x18'],
    ['04', '05/12', '4y', 'Malaria', 'mRDT', 'Negative', 'No', 'No', 'No', 'Fever negative'],
    ['05', '06/12', '10m', 'Malaria', 'mRDT', 'Positive', 'No (RAS)', 'Yes', 'No', 'Severe malaria ref'],
    ['06', '07/12', '9m', 'ARI / Resp', 'Resp Count', 'Fast (56bpm)', 'Yes (Amox)', 'No', 'No', 'Amox 250mg'],
    ['07', '09/12', '18m', 'ARI / Resp', 'Resp Count', 'Chest Indraw', 'No', 'Yes', 'No', 'Referred RHC'],
    ['08', '10/12', '2y', 'Diarrhoea', 'Assessed', 'Dehydration', 'Yes (ORS+Zn)', 'No', 'No', 'ORS + Zinc'],
    ['09', '11/12', '7y', 'Diarrhoea', 'Assessed', 'Watery', 'Yes (ORS+Zn)', 'No', 'No', 'ORS + Zinc'],
    ['10', '12/12', '16m', 'Malnutrition', 'MUAC 112mm', 'SAM (+)', 'No', 'Yes', 'Yes (Chinsali)', 'Referred OTP'],
  ];

  let curY = startY + 44;
  sampleRows.forEach((r, idx) => {
    drawRow(curY, 44, r, idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
    curY += 44;
  });

  // Handwritten Bottom-of-Page CHW Summary Totals Box
  curY += 36;
  ctx.fillStyle = '#0F4C5C';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('END-OF-MONTH CHW WRITTEN SUMMARY TOTALS (COUNTED BY CHW)', startX, curY);

  curY += 18;
  const sumCols = [190, 115, 115, 120, 120, 125, 125, 115, 155];
  const sumHeaders = [
    'IMCI Area',
    'Tests Tot',
    'Tests U5',
    'Pos Tot',
    'Pos U5',
    'Treat Tot',
    'Treat U5',
    'Referrals',
    'Travelled',
  ];

  const drawSumRow = (y: number, cells: string[], bg = '#FFFBEB', bold = false) => {
    let x = startX;
    ctx.font = bold ? 'bold 15px sans-serif' : '17px sans-serif';
    cells.forEach((cell, idx) => {
      const w = sumCols[idx];
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, 44);
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(x, y, w, 44);
      ctx.fillStyle = bold ? '#0F172A' : '#1E3A8A';
      ctx.fillText(cell, x + 8, y + 27, w - 14);
      x += w;
    });
  };

  drawSumRow(curY, sumHeaders, '#E2E8F0', true);
  curY += 44;

  // Notice: in 'discrepancy' variant, Malaria Pos Tot is miswritten as 3 instead of 4, and Diarrhoea Treat Tot is 1 instead of 2!
  const malariaWritten =
    variant === 'discrepancy'
      ? ['Malaria', '5', '4', '3', '3', '3', '2', '1', '1']
      : ['Malaria', '5', '4', '4', '3', '3', '2', '1', '1'];
  const ariWritten = ['ARI / Respiratory', '2', '2', '2', '2', '1', '1', '1', '0'];
  const diaWritten =
    variant === 'discrepancy'
      ? ['Diarrhoea', '2', '1', '2', '1', '1', '1', '0', '0']
      : ['Diarrhoea', '2', '1', '2', '1', '2', '1', '0', '0'];
  const nutWritten = ['Malnutrition', '1', '1', '1', '1', '0', '0', '1', '1'];

  [malariaWritten, ariWritten, diaWritten, nutWritten].forEach((row) => {
    drawSumRow(curY, row);
    curY += 44;
  });

  // Closing Stock Balances Table
  curY += 36;
  ctx.fillStyle = '#0F4C5C';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('END-OF-MONTH CLOSING STOCK BALANCES ON HAND', startX, curY);
  curY += 18;

  const stockItems = [
    ['RDT (Malaria Tests)', '18 tests'],
    ['ACT_1x6 (Coartem 6s)', '10 packs'],
    ['ACT_1x12 (Coartem 12s)', '8 packs'],
    ['ACT_1x18 (Coartem 18s)', '6 packs'],
    ['ACT_1x24 (Coartem 24s)', '5 packs'],
    ['RAS_100 (Rectal Artesunate)', '4 supp'],
    ['AMOX_250 (Amoxicillin)', '22 tabs'],
    ['ORS_ZINC (ORS + Zinc)', '14 kits'],
    ['MMS_UNIMMAP (Maternal MMS)', '12 bottles'],
  ];

  let sx = startX;
  let sy = curY;
  stockItems.forEach((item, idx) => {
    if (idx > 0 && idx % 3 === 0) {
      sx = startX;
      sy += 56;
    }
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(sx, sy, 380, 48);
    ctx.strokeStyle = '#64748B';
    ctx.strokeRect(sx, sy, 380, 48);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(item[0], sx + 12, sy + 28);
    ctx.fillStyle = '#1E3A8A';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(item[1], sx + 265, sy + 28);
    sx += 398;
  });

  return canvas.toDataURL('image/png');
}
