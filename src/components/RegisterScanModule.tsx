import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ChwUser,
  RegisterDiseaseCounts,
  RegisterScanRecord,
  RegisterStockBalanceItem,
  RegisterTotalsBlock,
  RegisterType,
  ScannedRegisterPage,
} from '../types/aura';
import {
  computeRegisterDiscrepancies,
  createEmptyTotalsBlock,
  DISEASE_AREAS,
  exportRegisterScanExcel,
  generateSampleRegisterPageImage,
  METRIC_FIELDS,
  normalizeScannedStockBalances,
  normalizeTotalsBlock,
  sumDiseaseCountsAcrossAreas,
} from '../utils/registerScanEngine';

interface CapturedPageDraft {
  id: string;
  pageNumber: number;
  dataUrl: string;
  mimeType: string;
  sourceLabel: string;
}

interface RegisterScanModuleProps {
  chwUser: ChwUser;
  registerScans: RegisterScanRecord[];
  onSaveRegisterScan: (record: RegisterScanRecord) => void;
}

function resizeImageFileToDataUrl(file: File, maxWidth = 1600): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Empty image data.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          dataUrl: canvas.toDataURL('image/jpeg', 0.86),
          mimeType: 'image/jpeg',
        });
      };
      img.onerror = () => resolve({ dataUrl: rawUrl, mimeType: file.type || 'image/jpeg' });
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function RegisterScanModule({
  chwUser,
  registerScans,
  onSaveRegisterScan,
}: RegisterScanModuleProps) {
  const [registerType, setRegisterType] = useState<RegisterType>('Passive Register');
  const [monthKey, setMonthKey] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [pages, setPages] = useState<CapturedPageDraft[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');

  // Extracted / editable reconciliation state
  const [hasAuditResult, setHasAuditResult] = useState(false);
  const [rowsCounted, setRowsCounted] = useState(0);
  const [pageFeedback, setPageFeedback] = useState<ScannedRegisterPage[]>([]);
  const [auraTotals, setAuraTotals] = useState<RegisterTotalsBlock>(() => createEmptyTotalsBlock());
  const [chwWrittenTotals, setChwWrittenTotals] = useState<RegisterTotalsBlock>(() =>
    createEmptyTotalsBlock()
  );
  const [stockBalances, setStockBalances] = useState<RegisterStockBalanceItem[]>(() =>
    normalizeScannedStockBalances()
  );
  const [selectedDiseaseTab, setSelectedDiseaseTab] =
    useState<keyof RegisterTotalsBlock>('malaria');
  const [chwCorrectionNote, setChwCorrectionNote] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState('');
  const [previewPageUrl, setPreviewPageUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startHdCamera = async () => {
    setCameraError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API unavailable here. Upload register photos or load a sample page.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError('Camera access denied or unavailable. Upload a page photo or use a sample page.');
      stopCamera();
    }
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;
    if (pages.length >= 10) {
      setCameraError('Maximum 10 pages per monthly register batch.');
      return;
    }
    const video = videoRef.current;
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 960;
    const scale = vw > 1600 ? 1600 / vw : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vw * scale));
    canvas.height = Math.max(1, Math.round(vh * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setPages((prev) => [
      ...prev,
      {
        id: `PG-${Date.now()}-${prev.length + 1}`,
        pageNumber: prev.length + 1,
        dataUrl,
        mimeType: 'image/jpeg',
        sourceLabel: `HD Camera Page ${prev.length + 1}`,
      },
    ]);
    setSubmittedNotice('');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setScanError('');
    setSubmittedNotice('');

    const remaining = Math.max(0, 10 - pages.length);
    const slice = files.slice(0, remaining);
    const added: CapturedPageDraft[] = [];

    for (let i = 0; i < slice.length; i += 1) {
      try {
        const resized = await resizeImageFileToDataUrl(slice[i]);
        added.push({
          id: `PG-${Date.now()}-${pages.length + i + 1}`,
          pageNumber: pages.length + i + 1,
          dataUrl: resized.dataUrl,
          mimeType: resized.mimeType,
          sourceLabel: slice[i].name.slice(0, 26),
        });
      } catch {
        // Ignore unreadable image
      }
    }

    if (added.length > 0) {
      setPages((prev) =>
        [...prev, ...added].map((p, idx) => ({ ...p, pageNumber: idx + 1 }))
      );
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAddSamplePage = (variant: 'tallied' | 'discrepancy') => {
    if (pages.length >= 10) return;
    const dataUrl = generateSampleRegisterPageImage(variant);
    if (!dataUrl) return;
    setSubmittedNotice('');
    setScanError('');
    setPages((prev) => [
      ...prev,
      {
        id: `SAMPLE-${Date.now()}-${prev.length + 1}`,
        pageNumber: prev.length + 1,
        dataUrl,
        mimeType: 'image/png',
        sourceLabel:
          variant === 'tallied' ? 'Sample Passive (Tallied)' : 'Sample Passive (Mismatch)',
      },
    ]);
  };

  const handleRemovePage = (id: string) => {
    setPages((prev) =>
      prev.filter((p) => p.id !== id).map((p, idx) => ({ ...p, pageNumber: idx + 1 }))
    );
  };

  const handleScanAndReconcile = async () => {
    if (pages.length === 0) {
      setScanError('Capture or upload at least 1 register page before scanning.');
      return;
    }
    stopCamera();
    setScanning(true);
    setScanError('');
    setSubmittedNotice('');

    try {
      const response = await fetch('/api/aura/scan-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          registerType,
          monthKey,
          pages: pages.map((p) => ({
            pageNumber: p.pageNumber,
            imageBase64: p.dataUrl,
            mimeType: p.mimeType,
          })),
        }),
      });
      const rawText = await response.text();
      const payload = rawText.trim()
        ? (JSON.parse(rawText) as { data?: any; error?: string })
        : {};

      if (!response.ok || !payload.data) {
        setScanError(
          payload.error ||
            'Cloud register scanner is offline or busy. You can enter or adjust counts manually below.'
        );
        setHasAuditResult(true);
        return;
      }

      const d = payload.data;
      setRowsCounted(Number(d.rowsCounted) || 0);
      setPageFeedback(Array.isArray(d.pages) ? d.pages : []);
      setAuraTotals(normalizeTotalsBlock(d.auraTotals));
      setChwWrittenTotals(normalizeTotalsBlock(d.chwWrittenTotals));
      setStockBalances(normalizeScannedStockBalances(d.stockBalances));
      setHasAuditResult(true);
    } catch {
      setScanError(
        'Unable to reach AURA vision service. Switched to offline manual reconciliation below.'
      );
      setHasAuditResult(true);
    } finally {
      setScanning(false);
    }
  };

  const discrepancies = useMemo(
    () => computeRegisterDiscrepancies(auraTotals, chwWrittenTotals),
    [auraTotals, chwWrittenTotals]
  );

  const tallyStatus: RegisterScanRecord['tallyStatus'] =
    discrepancies.length === 0 ? 'Tallied' : 'Discrepancy Flagged';

  const overallAura = useMemo(() => sumDiseaseCountsAcrossAreas(auraTotals), [auraTotals]);
  const overallWritten = useMemo(
    () => sumDiseaseCountsAcrossAreas(chwWrittenTotals),
    [chwWrittenTotals]
  );

  const updateCountCell = (
    target: 'aura' | 'written',
    areaKey: keyof RegisterTotalsBlock,
    metricKey: keyof RegisterDiseaseCounts,
    rawValue: string
  ) => {
    const clean = Math.max(0, Math.min(10000, Math.floor(Number(rawValue) || 0)));
    const updater = (prev: RegisterTotalsBlock): RegisterTotalsBlock => ({
      ...prev,
      [areaKey]: {
        ...prev[areaKey],
        [metricKey]: clean,
      },
    });
    if (target === 'aura') setAuraTotals(updater);
    else setChwWrittenTotals(updater);
  };

  const updateStockBalance = (sku: string, rawValue: string) => {
    const clean = Math.max(0, Math.min(10000, Math.floor(Number(rawValue) || 0)));
    setStockBalances((prev) =>
      prev.map((item) => (item.sku === sku ? { ...item, closingBalance: clean } : item))
    );
  };

  const buildCurrentScanRecord = (): RegisterScanRecord => ({
    id: `REG-${monthKey.replace('-', '')}-${Math.floor(1000 + Math.random() * 9000)}`,
    monthKey,
    registerType,
    chwName: chwUser.fullName,
    outreachPost: chwUser.outreachPost,
    facility: chwUser.facility,
    scannedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    pageCount: Math.max(1, pages.length),
    rowsCounted,
    auraTotals,
    chwWrittenTotals,
    stockBalances,
    discrepancies,
    tallyStatus,
    facilityVerificationStatus: 'Pending Verification',
    chwCorrectionNote: chwCorrectionNote.trim() || undefined,
  });

  const handleSubmitToFacility = () => {
    const record = buildCurrentScanRecord();
    onSaveRegisterScan(record);
    setSubmittedNotice(
      record.tallyStatus === 'Tallied'
        ? `Submitted ${record.id} (${record.registerType} · Tallied) to Kasakula RHC for Facility Verification & DHIS2 capture.`
        : `Submitted ${record.id} with ${record.discrepancies.length} flagged discrepancy item(s) to Kasakula RHC for verification.`
    );
    setPages([]);
    setPageFeedback([]);
    setHasAuditResult(false);
    setChwCorrectionNote('');
  };

  const handleExportCurrentExcel = () => {
    const record = buildCurrentScanRecord();
    exportRegisterScanExcel(record);
  };

  const postScans = useMemo(
    () =>
      registerScans.filter(
        (s) => s.outreachPost === chwUser.outreachPost || s.chwName === chwUser.fullName
      ),
    [registerScans, chwUser.outreachPost, chwUser.fullName]
  );

  return (
    <div className="px-4 py-3.5 space-y-3.5">
      {/* Module Header */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-2.5">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <ClipboardCheck className="w-4 h-4 text-[#0F4C5C]" />
            Paper Register Scanner (DHIS2 Pre-Entry)
          </h3>
          <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
            Photograph Passive or Active CHW register pages. AURA counts patient rows across the 4 IMCI areas, reads closing stock, and checks against your written totals.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setRegisterType('Passive Register')}
            className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
              registerType === 'Passive Register'
                ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Passive Register
          </button>
          <button
            type="button"
            onClick={() => setRegisterType('Active Register')}
            className={`min-h-[40px] px-2.5 py-2 rounded-xl border text-xs font-bold transition-colors ${
              registerType === 'Active Register'
                ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Active Register
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label className="text-[11px] font-bold text-slate-600">
            Reporting Month
          </label>
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 tabular-nums"
          />
        </div>

        <p className="text-[10px] text-slate-500 leading-snug">
          De-identified OCR · Reads counts, U5 splits, referrals, travel flags &amp; stock balances only. Patient names &amp; page photos are not stored in Cloud DB.
        </p>
      </div>

      {submittedNotice && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 font-semibold flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span className="leading-snug">{submittedNotice}</span>
        </div>
      )}

      {/* HD Camera & Page Queue */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-900">
            Register Pages Queue ({pages.length}/10)
          </span>
          {pages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setPages([]);
                setPageFeedback([]);
                setHasAuditResult(false);
              }}
              className="text-[11px] font-bold text-rose-700 hover:text-rose-800"
            >
              Clear All
            </button>
          )}
        </div>

        {cameraActive && (
          <div className="rounded-2xl overflow-hidden border border-slate-300 bg-slate-950 space-y-2 p-2">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full max-h-[260px] object-contain rounded-xl bg-black"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={captureFromCamera}
                className="min-h-[42px] py-2 px-3 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Capture Page {pages.length + 1}
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[42px] py-2 px-3 rounded-xl bg-slate-800 text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <X className="w-4 h-4" />
                Close Camera
              </button>
            </div>
          </div>
        )}

        {cameraError && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2">
            {cameraError}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void (cameraActive ? captureFromCamera() : startHdCamera())}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center justify-center gap-1.5"
          >
            <Camera className="w-4 h-4 shrink-0" />
            {cameraActive ? 'Snap Page' : 'Open HD Camera'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5"
          >
            <Upload className="w-4 h-4 shrink-0" />
            Upload Page(s)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
        </div>

        {/* Sample Book Page Evaluators */}
        <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 text-[10px]">
          <span className="text-slate-500 font-semibold">Test without book:</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleAddSamplePage('tallied')}
              className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold hover:bg-emerald-100"
            >
              + Sample Tallied
            </button>
            <button
              type="button"
              onClick={() => handleAddSamplePage('discrepancy')}
              className="px-2 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 font-bold hover:bg-amber-100"
            >
              + Sample Mismatch
            </button>
          </div>
        </div>

        {pages.length > 0 && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {pages.map((pg) => (
              <div
                key={pg.id}
                className="relative rounded-xl border border-slate-200 bg-slate-50 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setPreviewPageUrl(pg.dataUrl)}
                  className="block w-full text-left"
                >
                  <img
                    src={pg.dataUrl}
                    alt={`Register Page ${pg.pageNumber}`}
                    className="w-full h-24 object-cover"
                  />
                  <div className="px-1.5 py-1 text-[10px] font-bold text-slate-700 truncate">
                    Page {pg.pageNumber}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemovePage(pg.id)}
                  aria-label={`Remove page ${pg.pageNumber}`}
                  className="absolute top-1 right-1 w-6 h-6 rounded-lg bg-slate-900/75 text-white flex items-center justify-center hover:bg-rose-600"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => void handleScanAndReconcile()}
            disabled={scanning || pages.length === 0}
            className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-teal-700 text-white text-xs font-extrabold hover:bg-teal-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {scanning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Reading Rows &amp; Reconciling Totals...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4" />
                Scan Pages &amp; Reconcile Totals
              </>
            )}
          </button>

          {!hasAuditResult && (
            <button
              type="button"
              onClick={() => {
                setScanError('');
                setHasAuditResult(true);
              }}
              className="text-[11px] font-bold text-slate-600 hover:text-slate-900 py-1 text-center"
            >
              Or enter register counts manually (Offline Mode)
            </button>
          )}
        </div>

        {scanError && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-semibold">
            {scanError}
          </div>
        )}
      </div>

      {/* Reconciliation Results & Editable Audit Table */}
      {hasAuditResult && (
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-3">
          {/* Tally Verdict */}
          {tallyStatus === 'Tallied' ? (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
              <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Tallied — All IMCI Counts Match Written Totals</span>
              </div>
              <p className="text-[11px] text-emerald-800 leading-snug">
                {rowsCounted} patient rows counted · {overallAura.testsTotal} total tests ·{' '}
                {overallAura.positivesTotal} positives · {overallAura.treatmentsTotal} treatments. Ready for DHIS2 sheet &amp; Facility verification.
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5">
              <div className="flex items-center gap-2 text-amber-950 font-extrabold text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Discrepancy Flagged ({discrepancies.length}{' '}
                  {discrepancies.length === 1 ? 'mismatch' : 'mismatches'} found)
                </span>
              </div>
              <p className="text-[11px] text-amber-900 leading-snug">
                AURA row counts differ from the CHW written totals at the bottom of the page. Double-check the rows below and correct either value if needed:
              </p>
              <div className="space-y-1 pt-0.5">
                {discrepancies.map((d, idx) => (
                  <div
                    key={`${d.diseaseArea}-${d.metricKey}-${idx}`}
                    className="flex items-center justify-between gap-2 text-[11px] bg-white/80 border border-amber-200 rounded-lg px-2.5 py-1.5"
                  >
                    <span className="font-bold text-slate-800 truncate">
                      {d.diseaseArea} · {d.metricLabel}
                    </span>
                    <span className="font-mono font-bold text-rose-800 whitespace-nowrap tabular-nums">
                      AURA {d.auraCount} vs Written {d.chwWrittenCount} (Δ{' '}
                      {d.difference > 0 ? `+${d.difference}` : d.difference})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Page Scan Notes */}
          {pageFeedback.length > 0 && (
            <div className="space-y-1 text-[10px] text-slate-600">
              {pageFeedback.map((pf) => (
                <div
                  key={pf.pageNumber}
                  className="flex items-start justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                >
                  <span className="font-bold text-slate-800 shrink-0">
                    Page {pf.pageNumber} · {pf.rowsCounted} rows · {pf.pageQuality}
                  </span>
                  <span className="text-right text-slate-600">{pf.confidenceNote}</span>
                </div>
              ))}
            </div>
          )}

          {/* Grand Totals Summary Strip */}
          <div className="grid grid-cols-4 gap-1.5 text-center bg-slate-50 border border-slate-200 rounded-xl p-2 text-[10px]">
            <div>
              <span className="text-slate-500 block">Tests</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {overallAura.testsTotal} / {overallWritten.testsTotal}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Positives</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {overallAura.positivesTotal} / {overallWritten.positivesTotal}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Treated</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {overallAura.treatmentsTotal} / {overallWritten.treatmentsTotal}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Ref / Trav</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {overallAura.referralsTotal} / {overallAura.travelledCases}
              </span>
            </div>
          </div>

          {/* Interactive IMCI Disease Area Tabs */}
          <div className="grid grid-cols-4 gap-1">
            {DISEASE_AREAS.map((area) => {
              const areaHasDiff = discrepancies.some((d) => d.diseaseArea === area.label);
              const shortName =
                area.key === 'ari'
                  ? 'ARI'
                  : area.key === 'malnutrition'
                    ? 'Malnutr.'
                    : area.label;
              return (
                <button
                  key={area.key}
                  type="button"
                  onClick={() => setSelectedDiseaseTab(area.key)}
                  className={`py-1.5 px-1 rounded-lg border text-[10px] font-bold transition-colors truncate ${
                    selectedDiseaseTab === area.key
                      ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                      : areaHasDiff
                        ? 'bg-amber-50 text-amber-900 border-amber-300'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {shortName}
                  {areaHasDiff ? ' !' : ''}
                </button>
              );
            })}
          </div>

          {/* Disease Comparison Matrix (Editable) */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-[11px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-1.5 px-2 text-left font-bold">Indicator</th>
                  <th className="py-1.5 px-1.5 text-center font-bold">AURA</th>
                  <th className="py-1.5 px-1.5 text-center font-bold">Written</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {METRIC_FIELDS.map((m) => {
                  const aVal = auraTotals[selectedDiseaseTab][m.key];
                  const wVal = chwWrittenTotals[selectedDiseaseTab][m.key];
                  const mismatch = aVal !== wVal;
                  return (
                    <tr key={m.key} className={mismatch ? 'bg-amber-50/70' : ''}>
                      <td className="py-1.5 px-2 font-semibold text-slate-800">{m.label}</td>
                      <td className="py-1 px-1 text-center">
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={aVal}
                          onChange={(e) =>
                            updateCountCell('aura', selectedDiseaseTab, m.key, e.target.value)
                          }
                          aria-label={`AURA ${m.label}`}
                          className="w-14 text-center font-bold text-slate-900 bg-white border border-slate-300 rounded-lg py-1 tabular-nums"
                        />
                      </td>
                      <td className="py-1 px-1 text-center">
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={wVal}
                          onChange={(e) =>
                            updateCountCell('written', selectedDiseaseTab, m.key, e.target.value)
                          }
                          aria-label={`Written ${m.label}`}
                          className={`w-14 text-center font-bold rounded-lg py-1 tabular-nums border ${
                            mismatch
                              ? 'bg-amber-100 text-amber-950 border-amber-400'
                              : 'bg-white text-slate-900 border-slate-300'
                          }`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Closing Stock Balances from Register */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
              <Package className="w-3.5 h-3.5 text-emerald-700" />
              <span>Closing Stock Balances Read from Register</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {stockBalances.map((item) => (
                <div
                  key={item.sku}
                  className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-slate-800 block truncate">{item.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {item.sku} · {item.unit}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={item.closingBalance}
                    onChange={(e) => updateStockBalance(item.sku, e.target.value)}
                    aria-label={`${item.name} closing balance`}
                    className="w-16 text-center font-bold text-slate-900 bg-white border border-slate-300 rounded-lg py-1 tabular-nums shrink-0"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Optional CHW Audit Note */}
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-1">
              Recount / Verification Note (Optional)
            </label>
            <input
              type="text"
              value={chwCorrectionNote}
              onChange={(e) => setChwCorrectionNote(e.target.value)}
              placeholder="e.g., Recounted row 4; corrected CHW total from 3 to 4"
              className="w-full text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2"
            />
          </div>

          {/* Submit & DHIS2 Export Actions */}
          <div className="grid grid-cols-1 gap-2 pt-1">
            <button
              type="button"
              onClick={handleSubmitToFacility}
              className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-[#0F4C5C] text-white text-xs font-extrabold hover:bg-[#0B3945] transition-colors flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              {tallyStatus === 'Tallied'
                ? 'Submit Tallied Summary for Facility Verification'
                : 'Submit Flagged Register for Facility Check'}
            </button>

            <button
              type="button"
              onClick={handleExportCurrentExcel}
              className="min-h-[42px] w-full py-2 px-4 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-bold hover:bg-emerald-100 transition-colors flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              {tallyStatus === 'Tallied'
                ? 'Download DHIS2-Ready Sheet (.xlsx)'
                : 'Download Draft Audit Sheet (.xlsx)'}
            </button>
          </div>
        </div>
      )}

      {/* Submitted Register Scans History */}
      <div className="bg-white rounded-2xl p-3.5 border border-slate-200 space-y-2.5">
        <h4 className="text-xs font-extrabold text-slate-900">
          Submitted Paper Registers ({postScans.length})
        </h4>
        {postScans.length === 0 ? (
          <p className="text-[11px] text-slate-500">
            No scanned paper registers submitted for {chwUser.outreachPost} yet.
          </p>
        ) : (
          <div className="space-y-2">
            {postScans.map((scan) => {
              const totals = sumDiseaseCountsAcrossAreas(scan.auraTotals);
              return (
                <div
                  key={scan.id}
                  className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 truncate">
                        {scan.registerType} · {scan.monthKey}
                      </p>
                      <p className="text-[10px] text-slate-600 tabular-nums">
                        {scan.pageCount} pg · {scan.rowsCounted} rows · {totals.testsTotal} tests ·{' '}
                        {totals.positivesTotal} pos · {totals.treatmentsTotal} rx
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => exportRegisterScanExcel(scan)}
                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-emerald-800 hover:bg-emerald-50 shrink-0"
                    >
                      .xlsx
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold pt-0.5 border-t border-slate-200/70">
                    <span
                      className={
                        scan.tallyStatus === 'Tallied' ? 'text-emerald-700' : 'text-amber-800'
                      }
                    >
                      {scan.tallyStatus === 'Tallied'
                        ? 'Tally: Matched'
                        : `Tally: ${scan.discrepancies.length} mismatch`}
                    </span>
                    <span
                      className={
                        scan.facilityVerificationStatus === 'Verified · Ready for DHIS2'
                          ? 'text-teal-800'
                          : scan.facilityVerificationStatus === 'Flagged for Recount'
                            ? 'text-rose-700'
                            : 'text-slate-600'
                      }
                    >
                      Facility: {scan.facilityVerificationStatus}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Simple Page Lightbox Preview */}
      {previewPageUrl && (
        <div
          className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewPageUrl(null)}
        >
          <div
            className="bg-white rounded-2xl p-2 max-w-2xl w-full max-h-[85vh] overflow-auto space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewPageUrl(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={previewPageUrl} alt="Register page preview" className="w-full rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
}
