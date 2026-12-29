import React, { useCallback, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  Wrench,
  XCircle,
} from 'lucide-react';
import { KASAKULA_RHC_COORDS, VILLAGE_COORDS } from '../data/kasamaData';
import { CaseItem, PatientRecord, WaterPoint, WaterPointStatus } from '../types/aura';
import {
  countWeeklyDiarrhoeaInVillage,
  findNearestWaterPoints,
  formatDistanceLabel,
  getVillageCoordinates,
  normalizeVillageName,
} from '../utils/clinicalEngine';

interface WaterPointsMapPanelProps {
  waterPoints: WaterPoint[];
  cases: CaseItem[];
  patientRecords: PatientRecord[];
  onUpdateWaterPointStatus: (id: string, status: WaterPointStatus) => void;
  onAddWaterPoint: (wp: WaterPoint) => void;
  onSyncFromMWater: (points: WaterPoint[]) => void;
}

const STATUS_STYLE: Record<
  WaterPointStatus,
  {
    pinBg: string;
    pinBorder: string;
    badgeBg: string;
    text: string;
    dot: string;
  }
> = {
  Functional: {
    pinBg: '#059669',
    pinBorder: '#064E3B',
    badgeBg: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    text: 'text-emerald-700',
    dot: 'bg-emerald-600',
  },
  Damaged: {
    pinBg: '#D97706',
    pinBorder: '#78350F',
    badgeBg: 'bg-amber-50 border-amber-300 text-amber-900',
    text: 'text-amber-700',
    dot: 'bg-amber-500',
  },
  Contaminated: {
    pinBg: '#E11D48',
    pinBorder: '#881337',
    badgeBg: 'bg-rose-50 border-rose-300 text-rose-900',
    text: 'text-rose-700',
    dot: 'bg-rose-600',
  },
  Disused: {
    pinBg: '#64748B',
    pinBorder: '#334155',
    badgeBg: 'bg-slate-100 border-slate-300 text-slate-700',
    text: 'text-slate-600',
    dot: 'bg-slate-500',
  },
};

function WaterPointMarker({
  wp,
  isSelected,
  weeklyDiarrhoeaCount,
  onSelect,
  onClose,
  onStatusChange,
}: {
  wp: WaterPoint;
  isSelected: boolean;
  weeklyDiarrhoeaCount: number;
  onSelect: () => void;
  onClose: () => void;
  onStatusChange: (status: WaterPointStatus) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const palette = STATUS_STYLE[wp.status];

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: wp.lat, lng: wp.lng }}
        onClick={onSelect}
        title={`${wp.name} (${wp.status})`}
        zIndex={isSelected ? 1000 : wp.status === 'Contaminated' ? 500 : 100}
      >
        <Pin
          background={palette.pinBg}
          borderColor={palette.pinBorder}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onClose}>
          <div className="text-slate-900 space-y-1.5 p-0.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-slate-900 leading-snug">{wp.name}</p>
              <span
                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${palette.badgeBg}`}
              >
                {wp.status}
              </span>
            </div>
            <p className="text-[10px] font-mono text-slate-500">{wp.mWaterId}</p>
            <p className="text-[11px] text-slate-700">
              {wp.sourceType} · Nearest: <strong>{wp.nearestVillage}</strong>
            </p>
            <p className="text-[11px] text-slate-600">
              Shared by: {wp.sharedByPosts.join(', ')}
            </p>
            <p className="text-[11px] text-slate-600">
              7-day diarrhoea in {wp.nearestVillage}:{' '}
              <strong className={weeklyDiarrhoeaCount >= 5 ? 'text-rose-700' : 'text-slate-900'}>
                {weeklyDiarrhoeaCount} {weeklyDiarrhoeaCount === 1 ? 'case' : 'cases'}
              </strong>
            </p>
            <p className="text-[10px] text-slate-500 leading-snug">{wp.notes}</p>
            <div className="pt-1 border-t border-slate-200 flex flex-wrap gap-1">
              {(['Functional', 'Damaged', 'Contaminated', 'Disused'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusChange(st)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                    wp.status === st
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function WaterPointsMapPanel({
  waterPoints,
  cases,
  patientRecords,
  onUpdateWaterPointStatus,
  onAddWaterPoint,
  onSyncFromMWater,
}: WaterPointsMapPanelProps) {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [statusFilter, setStatusFilter] = useState<'ALL' | WaterPointStatus>('ALL');
  const [selectedWpId, setSelectedWpId] = useState<string | null>(
    waterPoints[1]?.id || waterPoints[0]?.id || null
  );

  // Proximity lookup target: Village or Patient Household GPS
  const [lookupMode, setLookupMode] = useState<'village' | 'patient' | 'custom'>('village');
  const [selectedVillage, setSelectedVillage] = useState('Lukupa Village');
  const [selectedPatientId, setSelectedPatientId] = useState(
    patientRecords[0]?.patientId || ''
  );
  const [customLat, setCustomLat] = useState('-10.2055');
  const [customLng, setCustomLng] = useState('31.1730');

  // mWater Sync Status
  const [syncingMWater, setSyncingMWater] = useState(false);
  const [mWaterSyncNote, setMWaterSyncNote] = useState(
    'Catchment water-point framework active (awaiting Ministry / mWater API credentials for live pull).'
  );
  const [showAddWpForm, setShowAddWpForm] = useState(false);
  const [newWpName, setNewWpName] = useState('');
  const [newWpVillage, setNewWpVillage] = useState('Lukupa Village');
  const [newWpStatus, setNewWpStatus] = useState<WaterPointStatus>('Functional');
  const [newWpLat, setNewWpLat] = useState('-10.2080');
  const [newWpLng, setNewWpLng] = useState('31.1780');

  const todayIso = new Date().toISOString().slice(0, 10);

  const visibleWaterPoints = waterPoints.filter(
    (wp) => statusFilter === 'ALL' || wp.status === statusFilter
  );

  // Determine target reference coordinate for proximity analysis
  const selectedPatient =
    patientRecords.find((p) => p.patientId === selectedPatientId) || patientRecords[0];

  const lookupOrigin = (() => {
    if (lookupMode === 'patient' && selectedPatient) {
      const vc = getVillageCoordinates(selectedPatient.village);
      return {
        label: `${selectedPatient.childName} (${selectedPatient.village} household)`,
        village: normalizeVillageName(selectedPatient.village),
        lat: vc.lat,
        lng: vc.lng,
      };
    }
    if (lookupMode === 'custom') {
      const latNum = Number(customLat);
      const lngNum = Number(customLng);
      if (Number.isFinite(latNum) && Number.isFinite(lngNum)) {
        return {
          label: `Household GPS (${latNum.toFixed(4)}, ${lngNum.toFixed(4)})`,
          village: selectedVillage,
          lat: latNum,
          lng: lngNum,
        };
      }
    }
    const vc = getVillageCoordinates(selectedVillage);
    return {
      label: selectedVillage,
      village: selectedVillage,
      lat: vc.lat,
      lng: vc.lng,
    };
  })();

  const rankedWaterPoints = findNearestWaterPoints(
    { lat: lookupOrigin.lat, lng: lookupOrigin.lng },
    waterPoints
  );
  const nearestAny = rankedWaterPoints[0] || null;
  const nearestFunctional =
    rankedWaterPoints.find((wp) => wp.status === 'Functional') || null;

  const handleSyncMWater = useCallback(async () => {
    setSyncingMWater(true);
    try {
      const res = await fetch('/api/mwater/water-points');
      const json = (await res.json()) as {
        configured?: boolean;
        message?: string;
        error?: string;
        waterPoints?: WaterPoint[];
      };
      if (!res.ok) {
        setMWaterSyncNote(json.error || 'Failed to check mWater endpoint.');
        return;
      }
      if (json.configured && Array.isArray(json.waterPoints) && json.waterPoints.length > 0) {
        onSyncFromMWater(json.waterPoints);
        setMWaterSyncNote(
          `Synced ${json.waterPoints.length} live geo-referenced water points from mWater.`
        );
      } else {
        setMWaterSyncNote(
          json.message ||
            'mWater endpoint ready. Add MWATER_API_URL & MWATER_API_TOKEN to pull live Ministry water points.'
        );
      }
    } catch {
      setMWaterSyncNote('Network error checking mWater integration endpoint.');
    } finally {
      setSyncingMWater(false);
    }
  }, [onSyncFromMWater]);

  const handleCreateWaterPoint = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(newWpLat);
    const lng = Number(newWpLng);
    if (!newWpName.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const villageCoord = VILLAGE_COORDS.find((v) => v.village === newWpVillage);
    const created: WaterPoint = {
      id: `WP-${Math.floor(100 + Math.random() * 900)}`,
      mWaterId: `mW-ZM-KAS-${Math.floor(10500 + Math.random() * 400)}`,
      name: newWpName.trim(),
      sourceType: 'Borehole (India Mark II)',
      lat,
      lng,
      status: newWpStatus,
      nearestVillage: newWpVillage,
      sharedByPosts: villageCoord?.outreachPosts || ['Kasakula RHC Catchment'],
      lastInspected: todayIso,
      ecoliRisk:
        newWpStatus === 'Contaminated'
          ? 'High (Contaminated)'
          : newWpStatus === 'Functional'
            ? 'Low / Safe'
            : 'Dry / Non-Flowing',
      notes: 'Logged on Kasakula RHC Water Points register.',
      sourceSystem: 'manual-chw',
    };
    onAddWaterPoint(created);
    setSelectedWpId(created.id);
    setNewWpName('');
    setShowAddWpForm(false);
  };

  const functionalCount = waterPoints.filter((w) => w.status === 'Functional').length;
  const damagedCount = waterPoints.filter((w) => w.status === 'Damaged').length;
  const contaminatedCount = waterPoints.filter((w) => w.status === 'Contaminated').length;
  const disusedCount = waterPoints.filter((w) => w.status === 'Disused').length;

  return (
    <div className="space-y-4">
      {/* Header & mWater Integration Bar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 text-[#0F4C5C] flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Kasakula Catchment Water Points Map (mWater Framework)
              </h3>
              <p className="text-[11px] text-slate-500 leading-snug">
                Facility-wide WASH layer shared across Outreach Posts · Correlates water point status with 7-day diarrhoea clusters &amp; household proximity
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAddWpForm((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              {showAddWpForm ? 'Close Form' : '+ Add Water Point'}
            </button>
            <button
              type="button"
              onClick={handleSyncMWater}
              disabled={syncingMWater}
              className="px-3 py-1.5 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingMWater ? 'animate-spin' : ''}`} />
              Sync mWater
            </button>
          </div>
        </div>

        <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 flex items-center justify-between gap-2">
          <span>{mWaterSyncNote}</span>
          <span className="font-mono text-[10px] font-semibold text-teal-800 shrink-0">
            GET /api/mwater/water-points
          </span>
        </div>

        {/* Status Filter Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {(
            [
              { id: 'ALL', label: `All (${waterPoints.length})`, dot: 'bg-slate-800' },
              { id: 'Functional', label: `Functional (${functionalCount})`, dot: 'bg-emerald-600' },
              { id: 'Damaged', label: `Damaged (${damagedCount})`, dot: 'bg-amber-500' },
              { id: 'Contaminated', label: `Contaminated (${contaminatedCount})`, dot: 'bg-rose-600' },
              { id: 'Disused', label: `Disused (${disusedCount})`, dot: 'bg-slate-500' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                statusFilter === f.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${f.dot}`} />
              <span className="truncate">{f.label}</span>
            </button>
          ))}
        </div>

        {showAddWpForm && (
          <form
            onSubmit={handleCreateWaterPoint}
            className="p-3 rounded-2xl bg-slate-50 border border-teal-200 grid grid-cols-1 sm:grid-cols-5 gap-2 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Water Point Name
              </label>
              <input
                type="text"
                value={newWpName}
                onChange={(e) => setNewWpName(e.target.value)}
                placeholder="e.g. Chiba East Borehole"
                required
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Nearest Village
              </label>
              <select
                value={newWpVillage}
                onChange={(e) => setNewWpVillage(e.target.value)}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-2 py-1.5 font-medium"
              >
                {VILLAGE_COORDS.map((v) => (
                  <option key={v.village} value={v.village}>
                    {v.village}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Status
              </label>
              <select
                value={newWpStatus}
                onChange={(e) => setNewWpStatus(e.target.value as WaterPointStatus)}
                className="w-full text-xs bg-white border border-slate-200 rounded-xl px-2 py-1.5 font-medium"
              >
                <option value="Functional">Functional</option>
                <option value="Damaged">Damaged</option>
                <option value="Contaminated">Contaminated</option>
                <option value="Disused">Disused</option>
              </select>
            </div>
            <button
              type="submit"
              className="py-1.5 px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
            >
              Save Pin
            </button>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Latitude
              </label>
              <input
                type="text"
                value={newWpLat}
                onChange={(e) => setNewWpLat(e.target.value)}
                className="w-full text-xs font-mono bg-white border border-slate-200 rounded-xl px-2 py-1"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Longitude
              </label>
              <input
                type="text"
                value={newWpLng}
                onChange={(e) => setNewWpLng(e.target.value)}
                className="w-full text-xs font-mono bg-white border border-slate-200 rounded-xl px-2 py-1"
              />
            </div>
          </form>
        )}

        {/* Interactive Catchment Map (Google Maps JS API + Advanced Markers) */}
        <div className="rounded-2xl overflow-hidden border border-slate-200 h-[380px] w-full bg-slate-100 relative">
          {mapsApiKey ? (
            <APIProvider
              apiKey={mapsApiKey}
              libraries={['marker']}
              language="en"
              region="ZM"
            >
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={{ lat: -10.2145, lng: 31.186 }}
                defaultZoom={12}
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {/* Kasakula RHC Hub */}
                <AdvancedMarker
                  position={{
                    lat: KASAKULA_RHC_COORDS.lat,
                    lng: KASAKULA_RHC_COORDS.lng,
                  }}
                  title={KASAKULA_RHC_COORDS.name}
                  zIndex={800}
                >
                  <Pin
                    background="#4338CA"
                    borderColor="#312E81"
                    glyphColor="#FFFFFF"
                    glyphText="RHC"
                    scale={1.1}
                  />
                </AdvancedMarker>

                {/* Active Proximity Lookup Pin (Village or Patient Household) */}
                <AdvancedMarker
                  position={{ lat: lookupOrigin.lat, lng: lookupOrigin.lng }}
                  title={`Lookup: ${lookupOrigin.label}`}
                  zIndex={700}
                >
                  <Pin
                    background="#0F4C5C"
                    borderColor="#082F49"
                    glyphColor="#FFFFFF"
                    glyphText="HH"
                    scale={0.95}
                  />
                </AdvancedMarker>

                {/* Catchment Water Points */}
                {visibleWaterPoints.map((wp) => {
                  const weeklyCount = countWeeklyDiarrhoeaInVillage(
                    cases,
                    wp.nearestVillage,
                    todayIso
                  ).count;
                  return (
                    <WaterPointMarker
                      key={wp.id}
                      wp={wp}
                      isSelected={selectedWpId === wp.id}
                      weeklyDiarrhoeaCount={weeklyCount}
                      onSelect={() => setSelectedWpId(wp.id)}
                      onClose={() => setSelectedWpId(null)}
                      onStatusChange={(nextStatus) =>
                        onUpdateWaterPointStatus(wp.id, nextStatus)
                      }
                    />
                  );
                })}
              </GoogleMap>
            </APIProvider>
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center space-y-2 bg-slate-50">
              <MapPin className="w-6 h-6 text-[#0F4C5C]" />
              <p className="text-xs font-bold text-slate-800">
                Google Maps Catchment View awaiting VITE_GOOGLE_MAPS_API_KEY
              </p>
              <p className="text-[11px] text-slate-500 max-w-md">
                Water point geo-coordinates and household proximity calculations remain active below.
              </p>
            </div>
          )}
        </div>

        {/* Map Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 pt-0.5">
          <span className="flex items-center gap-1 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-700" /> Kasakula RHC
          </span>
          <span className="flex items-center gap-1 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0F4C5C]" /> Selected Village / Household
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Functional
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Damaged
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600" /> Contaminated
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Disused
          </span>
        </div>
      </div>

      {/* Village / Patient Household Proximity Checker */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Navigation className="w-4 h-4 text-[#0F4C5C]" />
            <div>
              <h4 className="text-xs font-bold text-slate-900">
                Nearest Water Point Proximity Check (Village or Patient Household)
              </h4>
              <p className="text-[11px] text-slate-500">
                Verify whether a village or patient household has a safe functional source nearby
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {(
              [
                { id: 'village', label: 'By Village' },
                { id: 'patient', label: 'By Patient' },
                { id: 'custom', label: 'Household GPS' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLookupMode(m.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  lookupMode === m.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {lookupMode === 'village' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
            <select
              value={selectedVillage}
              onChange={(e) => setSelectedVillage(e.target.value)}
              className="text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
            >
              {VILLAGE_COORDS.map((v) => (
                <option key={v.village} value={v.village}>
                  {v.village} ({v.lat.toFixed(4)}, {v.lng.toFixed(4)})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-600 tabular-nums">
              7-day diarrhoea cases in {selectedVillage}:{' '}
              <strong className="text-slate-900">
                {countWeeklyDiarrhoeaInVillage(cases, selectedVillage, todayIso).count}
              </strong>
            </p>
          </div>
        )}

        {lookupMode === 'patient' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
            >
              {patientRecords.map((p) => (
                <option key={p.patientId} value={p.patientId}>
                  {p.childName} ({p.patientId}) — {p.village}
                </option>
              ))}
            </select>
            {selectedPatient && (
              <p className="text-[11px] text-slate-600">
                Household catchment: <strong>{selectedPatient.village}</strong> ·{' '}
                {selectedPatient.outreachPost || 'Chilengwa Lesa Outreach Post'}
              </p>
            )}
          </div>
        )}

        {lookupMode === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Household Latitude
              </label>
              <input
                type="text"
                value={customLat}
                onChange={(e) => setCustomLat(e.target.value)}
                className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Household Longitude
              </label>
              <input
                type="text"
                value={customLng}
                onChange={(e) => setCustomLng(e.target.value)}
                className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
              />
            </div>
          </div>
        )}

        {/* Nearest Water Point Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {nearestAny && (
            <div
              className={`p-3 rounded-2xl border space-y-1 ${
                nearestAny.status === 'Functional'
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-rose-50/80 border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1">
                  <LocateFixed className="w-3 h-3" /> Closest Water Point
                </span>
                <span className="text-xs font-extrabold tabular-nums text-slate-900">
                  {formatDistanceLabel(nearestAny.distanceKm)}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900">{nearestAny.name}</p>
              <p className={`text-[11px] font-bold ${STATUS_STYLE[nearestAny.status].text}`}>
                Status: {nearestAny.status} · {nearestAny.ecoliRisk}
              </p>
              {nearestAny.status !== 'Functional' && (
                <p className="text-[10px] font-semibold text-rose-800 leading-snug">
                  Warning: Closest water point to {lookupOrigin.label} is{' '}
                  {nearestAny.status.toLowerCase()} — check household water safety during diarrhoea triage.
                </p>
              )}
            </div>
          )}

          {nearestFunctional && (
            <div className="p-3 rounded-2xl border bg-teal-50/60 border-teal-200 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wide text-teal-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Nearest Safe Functional Source
                </span>
                <span className="text-xs font-extrabold tabular-nums text-teal-950">
                  {formatDistanceLabel(nearestFunctional.distanceKm)}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900">{nearestFunctional.name}</p>
              <p className="text-[11px] text-slate-700">
                {nearestFunctional.sourceType} · {nearestFunctional.nearestVillage}
              </p>
              <p className="text-[10px] text-teal-900">
                Shared by: {nearestFunctional.sharedByPosts.join(', ')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Catchment Water Point Directory Table */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900">
            Kasakula RHC Shared Water Points Register ({visibleWaterPoints.length})
          </h4>
          <span className="text-[10px] text-slate-500">Tap a row to focus pin on map</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                <th className="py-2 pr-2">Water Point &amp; mWater ID</th>
                <th className="py-2 px-2">Village &amp; Shared Posts</th>
                <th className="py-2 px-2">GPS Coords</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 pl-2 text-right">Distance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankedWaterPoints
                .filter((wp) => statusFilter === 'ALL' || wp.status === statusFilter)
                .map((wp) => {
                  const palette = STATUS_STYLE[wp.status];
                  const isSelected = selectedWpId === wp.id;
                  return (
                    <tr
                      key={wp.id}
                      onClick={() => setSelectedWpId(wp.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 pr-2">
                        <p className="font-bold text-slate-900">{wp.name}</p>
                        <p className="text-[10px] font-mono text-slate-500">
                          {wp.mWaterId} · {wp.sourceType}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-slate-700">
                        <p className="font-semibold">{wp.nearestVillage}</p>
                        <p className="text-[10px] text-slate-500">
                          {wp.sharedByPosts.join(' · ')}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[10px] text-slate-600 tabular-nums">
                        {wp.lat.toFixed(4)}, {wp.lng.toFixed(4)}
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold ${palette.badgeBg}`}
                        >
                          {wp.status === 'Functional' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : wp.status === 'Damaged' ? (
                            <Wrench className="w-3 h-3" />
                          ) : wp.status === 'Contaminated' ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {wp.status}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right font-bold text-slate-800 tabular-nums">
                        {formatDistanceLabel(wp.distanceKm)}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
