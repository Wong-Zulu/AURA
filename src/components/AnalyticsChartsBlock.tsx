import { useState } from 'react';
import { ArrowLeft, Calendar, X } from 'lucide-react';
import {
  CHW_ACCOUNTS,
  OUTREACH_POST_VILLAGES,
  VILLAGES_LIST,
} from '../data/kasamaData';
import { CaseItem, ChartFilter, PatientRecord } from '../types/aura';
import { getAgeGroupBucket, normalizeVillageName } from '../utils/clinicalEngine';

function buildDynamicDaySeriesDates(cases: CaseItem[]): Array<{ date: string; label: string }> {
  const todayIso = new Date().toISOString().slice(0, 10);
  let maxDateIso = todayIso;
  for (const c of cases) {
    if (c.date && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && c.date > maxDateIso) {
      maxDateIso = c.date;
    }
  }
  const endDate = new Date(`${maxDateIso}T12:00:00Z`);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const result: Array<{ date: string; label: string }> = [];
  for (let offset = 9; offset >= 0; offset -= 1) {
    const d = new Date(endDate.getTime() - offset * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const dayNum = d.getUTCDate();
    const monthName = months[d.getUTCMonth()] || '';
    result.push({ date: iso, label: `${dayNum} ${monthName}` });
  }
  return result;
}

interface AnalyticsChartsBlockProps {
  compact?: boolean;
  outreachPostName?: string;
  cases: CaseItem[];
  patientRecords: PatientRecord[];
  activeFilter: ChartFilter | null;
  onSelectFilter: (filter: ChartFilter | null) => void;
  onSelectPatientHistory: (patient: PatientRecord) => void;
}

export function AnalyticsChartsBlock({
  compact = false,
  outreachPostName,
  cases,
  patientRecords,
  activeFilter,
  onSelectFilter,
  onSelectPatientHistory,
}: AnalyticsChartsBlockProps) {
  const [drilledOutreachPost, setDrilledOutreachPost] = useState<string | null>(null);
  const pieColors: Record<string, string> = {
    Malaria: '#F59E0B',
    Pneumonia: '#E11D48',
    'Malnutrition / SAM': '#10B981',
    Diarrhoea: '#3B82F6',
    'Safeguarding / Abuse Flag': '#9333EA',
  };

  const childrenAttendedCount = cases.length;
  const diseaseCounts: Record<string, number> = {
    Malaria: 0,
    Pneumonia: 0,
    'Malnutrition / SAM': 0,
    Diarrhoea: 0,
  };

  cases.forEach((c) => {
    (c.conditions || []).forEach((cond) => {
      if (diseaseCounts[cond] !== undefined) {
        diseaseCounts[cond] += 1;
      }
    });
  });

  const totalConditionsDetected = Object.values(diseaseCounts).reduce((a, b) => a + b, 0);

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

  const getVillagesForPost = (postName?: string | null): string[] => {
    if (!postName) {
      const observedAll = cases.map((c) => normalizeVillageName(c.village));
      return Array.from(new Set([...VILLAGES_LIST, ...observedAll]));
    }
    const base = OUTREACH_POST_VILLAGES[postName] || [];
    const observed = cases
      .filter((c) => c.outreachPost === postName)
      .map((c) => normalizeVillageName(c.village));
    const combined = Array.from(new Set([...base, ...observed]));
    return combined.length > 0 ? combined : VILLAGES_LIST;
  };

  const activeVillageList = compact
    ? getVillagesForPost(outreachPostName)
    : getVillagesForPost(drilledOutreachPost);

  const villageBreakdown = activeVillageList.map((villageName) => {
    const scopeCases =
      !compact && drilledOutreachPost
        ? cases.filter((c) => c.outreachPost === drilledOutreachPost)
        : cases;
    const villageCases = scopeCases.filter(
      (c) => normalizeVillageName(c.village) === villageName
    );
    const counts: Record<string, number> = {
      Malaria: 0,
      Pneumonia: 0,
      'Malnutrition / SAM': 0,
      Diarrhoea: 0,
    };
    villageCases.forEach((c) => {
      (c.conditions || []).forEach((cond) => {
        if (counts[cond] !== undefined) counts[cond] += 1;
      });
    });
    const totalConditions = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      village: villageName,
      shortVillage: villageName.replace(' Village', ''),
      childrenCount: villageCases.length,
      counts,
      totalConditions,
    };
  });

  const outreachPostBreakdown = CHW_ACCOUNTS.map((acc) => {
    const postCases = cases.filter((c) => c.outreachPost === acc.outreachPost);
    const counts: Record<string, number> = {
      Malaria: 0,
      Pneumonia: 0,
      'Malnutrition / SAM': 0,
      Diarrhoea: 0,
    };
    postCases.forEach((c) => {
      (c.conditions || []).forEach((cond) => {
        if (counts[cond] !== undefined) counts[cond] += 1;
      });
    });
    const totalConditions = Object.values(counts).reduce((a, b) => a + b, 0);
    return {
      outreachPost: acc.outreachPost,
      shortName: acc.outreachPost.replace(' Outreach Post', ''),
      chwName: acc.fullName,
      childrenCount: postCases.length,
      counts,
      totalConditions,
    };
  });

  const dynamicDayDates = buildDynamicDaySeriesDates(cases);
  const daySeries = dynamicDayDates.map((d) => {
    const dayCases = cases.filter((c) => c.date === d.date);
    return {
      ...d,
      childrenCount: dayCases.length,
      cases: dayCases,
    };
  });

  const maxVillageConditions = Math.max(...villageBreakdown.map((v) => v.totalConditions), 2);
  const maxOutreachPostConditions = Math.max(
    ...outreachPostBreakdown.map((o) => o.totalConditions),
    2
  );
  const maxDayCount = Math.max(...daySeries.map((d) => d.childrenCount), 2);

  const genderGroups = (['Male', 'Female'] as const).map((g) => {
    const gCases = cases.filter((c) => (c.gender || 'Female') === g);
    const counts: Record<string, number> = {
      Malaria: 0,
      Pneumonia: 0,
      'Malnutrition / SAM': 0,
      Diarrhoea: 0,
      'Safeguarding / Abuse Flag': 0,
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
      totalItems,
    };
  });
  const maxGenderItems = Math.max(...genderGroups.map((g) => g.totalItems), 2);

  const ageBuckets = ['0–11 mos', '12–23 mos', '24–59 mos', '5+ yrs'].map((bucket) => {
    const bucketCases = cases.filter((c) => getAgeGroupBucket(c.age) === bucket);
    return {
      bucket,
      childrenCount: bucketCases.length,
      cases: bucketCases,
    };
  });
  const maxAgeCount = Math.max(...ageBuckets.map((a) => a.childrenCount), 2);

  const getDrillDownCases = (filterObj: ChartFilter | null): CaseItem[] => {
    if (!filterObj) return [];
    if (filterObj.type === 'outreachPost') {
      return cases.filter((c) => c.outreachPost === filterObj.value);
    }
    if (filterObj.type === 'village') {
      return cases.filter((c) => {
        if (normalizeVillageName(c.village) !== filterObj.value) return false;
        if (filterObj.parentOutreachPost) {
          return c.outreachPost === filterObj.parentOutreachPost;
        }
        return true;
      });
    }
    if (filterObj.type === 'disease')
      return cases.filter((c) => (c.conditions || []).includes(filterObj.value));
    if (filterObj.type === 'day') return cases.filter((c) => c.date === filterObj.value);
    if (filterObj.type === 'gender')
      return cases.filter((c) => (c.gender || 'Female') === filterObj.value);
    if (filterObj.type === 'ageGroup')
      return cases.filter((c) => getAgeGroupBucket(c.age) === filterObj.value);
    return [];
  };

  const drillDownList = getDrillDownCases(activeFilter);

  const toggleFilter = (
    type: ChartFilter['type'],
    value: string,
    displayLabel: string,
    parentOutreachPost?: string
  ) => {
    if (
      activeFilter &&
      activeFilter.type === type &&
      activeFilter.value === value &&
      activeFilter.parentOutreachPost === parentOutreachPost
    ) {
      onSelectFilter(null);
    } else {
      onSelectFilter({ type, value, displayLabel, parentOutreachPost });
    }
  };

  return (
    <div
      className={
        compact
          ? 'space-y-3'
          : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
      }
    >
      {/* 1. Conditions Detected vs. Children */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold text-slate-900">
              Conditions Detected vs. Children
            </h4>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {childrenAttendedCount} children · {totalConditionsDetected} diagnoses
            </p>
          </div>
          <span className="text-xs font-bold text-teal-800 tabular-nums whitespace-nowrap">
            {childrenAttendedCount} total
          </span>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            className="relative w-24 h-24 rounded-full shrink-0 flex items-center justify-center"
            style={{ background: `conic-gradient(${gradientStops})` }}
            title="Tap a condition legend item to filter cases"
          >
            <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center text-center shadow-xs">
              <span className="text-sm font-bold text-slate-900 leading-none tabular-nums">
                {childrenAttendedCount}
              </span>
              <span className="text-[9px] font-medium text-slate-500 leading-tight mt-0.5">
                Children
              </span>
              <span className="text-[9px] font-semibold text-teal-700 leading-none tabular-nums">
                {totalConditionsDetected} dx
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-1 min-w-0">
            {pieSegments.map((seg) => {
              const isSelected =
                activeFilter?.type === 'disease' && activeFilter?.value === seg.label;
              return (
                <button
                  key={seg.label}
                  type="button"
                  onClick={() => toggleFilter('disease', seg.label, seg.label)}
                  className={`w-full flex items-center justify-between text-[11px] px-2 py-1 rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-slate-900 text-white font-semibold'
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
                  <span className="font-semibold tabular-nums shrink-0 ml-1">
                    {seg.val} ({Math.round(seg.pct)}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Kasakula RHC Outreach Posts (Facility) OR Cases per Village (CHW) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        {!compact && !drilledOutreachPost ? (
          <>
            <div>
              <h4 className="text-xs font-bold text-slate-900">
                Kasakula RHC Outreach Posts
              </h4>
              <p className="text-[11px] text-slate-500">
                Tap an outreach post to drill down into its villages
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 items-end h-28 pt-3 pb-1 px-1 border-b border-slate-100">
              {outreachPostBreakdown.map((op) => {
                const isSelected =
                  activeFilter?.type === 'outreachPost' &&
                  activeFilter?.value === op.outreachPost;
                return (
                  <button
                    key={op.outreachPost}
                    type="button"
                    onClick={() => {
                      setDrilledOutreachPost(op.outreachPost);
                      onSelectFilter({
                        type: 'outreachPost',
                        value: op.outreachPost,
                        displayLabel: op.outreachPost,
                      });
                    }}
                    className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition-colors ${
                      isSelected ? 'bg-indigo-50 ring-2 ring-indigo-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-slate-700 mb-1 tabular-nums">
                      {op.childrenCount}c/{op.totalConditions}dx
                    </span>
                    <div className="w-8 bg-slate-100 rounded-t-md overflow-hidden flex flex-col-reverse justify-start h-16">
                      {Object.entries(op.counts).map(([cond, cnt]) => {
                        if (cnt === 0) return null;
                        const heightPct = (cnt / maxOutreachPostConditions) * 100;
                        return (
                          <div
                            key={cond}
                            style={{
                              height: `${heightPct}%`,
                              backgroundColor: pieColors[cond],
                            }}
                            title={`${op.shortName} — ${cond}: ${cnt}`}
                            className="w-full"
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              {outreachPostBreakdown.map((op) => (
                <span
                  key={op.outreachPost}
                  className="text-[10px] font-medium text-slate-600 truncate"
                  title={op.outreachPost}
                >
                  {op.shortName}
                </span>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-slate-900 truncate">
                  {compact
                    ? 'Cases per Village'
                    : `${drilledOutreachPost?.replace(' Outreach Post', '')} · Villages`}
                </h4>
                <p className="text-[11px] text-slate-500 truncate">
                  {compact
                    ? `Villages in ${outreachPostName || 'Outreach Post'}`
                    : 'Tap any village column to filter cases'}
                </p>
              </div>
              {!compact && drilledOutreachPost && (
                <button
                  type="button"
                  onClick={() => {
                    setDrilledOutreachPost(null);
                    if (
                      activeFilter?.type === 'outreachPost' ||
                      activeFilter?.type === 'village'
                    ) {
                      onSelectFilter(null);
                    }
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1 shrink-0 transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" />
                  All Posts
                </button>
              )}
            </div>

            <div
              className={`grid gap-2 items-end h-28 pt-3 pb-1 px-1 border-b border-slate-100 ${
                villageBreakdown.length <= 2
                  ? 'grid-cols-2'
                  : villageBreakdown.length === 3
                    ? 'grid-cols-3'
                    : villageBreakdown.length === 5
                      ? 'grid-cols-5'
                      : 'grid-cols-4'
              }`}
            >
              {villageBreakdown.map((v) => {
                const isSelected =
                  activeFilter?.type === 'village' &&
                  activeFilter?.value === v.village &&
                  (!drilledOutreachPost ||
                    activeFilter?.parentOutreachPost === drilledOutreachPost);
                return (
                  <button
                    key={v.village}
                    type="button"
                    onClick={() =>
                      toggleFilter(
                        'village',
                        v.village,
                        drilledOutreachPost
                          ? `${v.village} (${drilledOutreachPost})`
                          : v.village,
                        drilledOutreachPost || undefined
                      )
                    }
                    className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition-colors ${
                      isSelected ? 'bg-indigo-50 ring-2 ring-indigo-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-slate-700 mb-1 tabular-nums">
                      {v.childrenCount}c/{v.totalConditions}dx
                    </span>
                    <div className="w-7 bg-slate-100 rounded-t-md overflow-hidden flex flex-col-reverse justify-start h-16">
                      {Object.entries(v.counts).map(([cond, cnt]) => {
                        if (cnt === 0) return null;
                        const heightPct = (cnt / maxVillageConditions) * 100;
                        return (
                          <div
                            key={cond}
                            style={{
                              height: `${heightPct}%`,
                              backgroundColor: pieColors[cond],
                            }}
                            title={`${v.shortVillage} — ${cond}: ${cnt}`}
                            className="w-full"
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
            <div
              className={`grid gap-2 pt-1 text-center ${
                villageBreakdown.length <= 2
                  ? 'grid-cols-2'
                  : villageBreakdown.length === 3
                    ? 'grid-cols-3'
                    : villageBreakdown.length === 5
                      ? 'grid-cols-5'
                      : 'grid-cols-4'
              }`}
            >
              {villageBreakdown.map((v) => (
                <span key={v.village} className="text-[10px] font-medium text-slate-600 truncate">
                  {v.shortVillage}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 3. Cases Per Day (Trend Line Graph) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        <div className="flex items-start justify-between">
          <div>
            <h4 className="text-xs font-bold text-slate-900">Cases Per Day (Children)</h4>
            <p className="text-[11px] text-slate-500">Tap any day point for daily case list</p>
          </div>
          <Calendar className="w-3.5 h-3.5 text-[#0F4C5C] shrink-0" />
        </div>

        {(() => {
          const svgWidth = 380;
          const svgHeight = 132;
          const baselineY = 98;
          const topY = 24;
          const plotHeight = baselineY - topY;
          const colWidth = svgWidth / Math.max(daySeries.length, 1);
          const points = daySeries.map((day, idx) => {
            const x = (idx + 0.5) * colWidth;
            const y = baselineY - (day.childrenCount / maxDayCount) * plotHeight;
            return { ...day, idx, x, y };
          });
          const linePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
          const areaPoints =
            points.length > 0
              ? `${points[0].x.toFixed(1)},${baselineY} ${linePoints} ${points[points.length - 1].x.toFixed(1)},${baselineY}`
              : '';

          return (
            <div className="pt-1">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-32 overflow-visible"
                role="img"
                aria-label="Cases per day trend line graph"
              >
                <defs>
                  <linearGradient id="auraDailyTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0F4C5C" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#0F4C5C" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Subtle horizontal reference gridlines */}
                <line
                  x1="8"
                  x2={svgWidth - 8}
                  y1={topY}
                  y2={topY}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <line
                  x1="8"
                  x2={svgWidth - 8}
                  y1={(topY + baselineY) / 2}
                  y2={(topY + baselineY) / 2}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <line
                  x1="8"
                  x2={svgWidth - 8}
                  y1={baselineY}
                  y2={baselineY}
                  stroke="#CBD5E1"
                  strokeWidth="1"
                />

                {/* Shaded area under trend line */}
                {areaPoints && <polygon points={areaPoints} fill="url(#auraDailyTrendFill)" />}

                {/* Active day vertical guide */}
                {points.map((pt) => {
                  const isSelected =
                    activeFilter?.type === 'day' && activeFilter?.value === pt.date;
                  if (!isSelected) return null;
                  return (
                    <line
                      key={`guide-${pt.date}`}
                      x1={pt.x}
                      x2={pt.x}
                      y1={12}
                      y2={baselineY}
                      stroke="#0D9488"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                  );
                })}

                {/* Trend polyline */}
                {linePoints && (
                  <polyline
                    fill="none"
                    stroke="#0F4C5C"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={linePoints}
                  />
                )}

                {/* Interactive day columns (dot, value, X-axis label, and click target) */}
                {points.map((pt) => {
                  const isSelected =
                    activeFilter?.type === 'day' && activeFilter?.value === pt.date;
                  const handleDayActivate = () =>
                    toggleFilter('day', pt.date, `Date: ${pt.label} 2026`);
                  return (
                    <g
                      key={pt.date}
                      role="button"
                      tabIndex={0}
                      aria-label={`View ${pt.childrenCount} ${
                        pt.childrenCount === 1 ? 'case' : 'cases'
                      } on ${pt.label} 2026`}
                      aria-pressed={isSelected}
                      onClick={handleDayActivate}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleDayActivate();
                        }
                      }}
                      className="cursor-pointer focus:outline-none group"
                    >
                      <title>
                        {`${pt.label}: ${pt.childrenCount} ${
                          pt.childrenCount === 1 ? 'child' : 'children'
                        } — click to view cases`}
                      </title>
                      <rect
                        x={pt.idx * colWidth + 2}
                        y={2}
                        width={colWidth - 4}
                        height={svgHeight - 4}
                        rx="8"
                        fill={isSelected ? '#0D9488' : '#0F172A'}
                        fillOpacity={isSelected ? 0.09 : 0}
                        stroke={isSelected ? '#0D9488' : 'transparent'}
                        strokeWidth={isSelected ? 1.25 : 0}
                        strokeOpacity={isSelected ? 0.45 : 0}
                        className="transition-all group-hover:fill-opacity-[0.05]"
                      />
                      {isSelected && (
                        <circle cx={pt.x} cy={pt.y} r="9" fill="#0D9488" fillOpacity="0.18" />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? 5.5 : 4.2}
                        fill={
                          isSelected
                            ? '#0D9488'
                            : pt.childrenCount > 0
                              ? '#0F4C5C'
                              : '#CBD5E1'
                        }
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill={isSelected ? '#0F766E' : '#334155'}
                      >
                        {pt.childrenCount}
                      </text>
                      <text
                        x={pt.x}
                        y={119}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight={isSelected ? '700' : '500'}
                        fill={isSelected ? '#0F766E' : '#475569'}
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          );
        })()}
      </div>

      {/* 4. Gender Disaggregation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        <div>
          <h4 className="text-xs font-bold text-slate-900">
            Gender Disaggregation (Boys vs. Girls)
          </h4>
          <p className="text-[11px] text-slate-500">Conditions &amp; safeguarding flags</p>
        </div>

        <div className="grid grid-cols-2 gap-4 items-end h-28 pt-3 pb-1 px-4 border-b border-slate-100">
          {genderGroups.map((g) => {
            const isSelected = activeFilter?.type === 'gender' && activeFilter?.value === g.gender;
            return (
              <button
                key={g.gender}
                type="button"
                onClick={() => toggleFilter('gender', g.gender, `${g.label} (${g.gender})`)}
                className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition-colors ${
                  isSelected ? 'bg-purple-50 ring-2 ring-purple-600' : 'hover:bg-slate-50'
                }`}
              >
                <span className="text-[10px] font-semibold text-slate-700 mb-1 tabular-nums">
                  {g.childrenCount}c / {g.totalItems}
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
                          backgroundColor: pieColors[cond] || '#64748B',
                        }}
                        title={`${g.label} — ${cond}: ${cnt}`}
                        className="w-full"
                      />
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-4 pt-1 text-center px-4">
          {genderGroups.map((g) => (
            <span key={g.gender} className="text-[11px] font-medium text-slate-700 tabular-nums">
              {g.label} ({g.childrenCount})
            </span>
          ))}
        </div>
      </div>

      {/* 5. Age Group Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        <div>
          <h4 className="text-xs font-bold text-slate-900">Age Group Breakdown</h4>
          <p className="text-[11px] text-slate-500">Children by paediatric age band</p>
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
                className={`flex flex-col items-center h-full justify-end rounded-xl p-1 transition-colors ${
                  isSelected ? 'bg-indigo-50 ring-2 ring-indigo-600' : 'hover:bg-slate-50'
                }`}
              >
                <span className="text-[10px] font-semibold text-slate-700 mb-1 tabular-nums">
                  {ageItem.childrenCount}
                </span>
                <div className="w-6 bg-slate-100 rounded-t-md h-16 flex items-end overflow-hidden">
                  <div
                    style={{ height: `${barPct}%` }}
                    className={`w-full rounded-t-md ${
                      ageItem.childrenCount > 0 ? 'bg-indigo-600' : 'bg-slate-200'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-4 gap-2 pt-1 text-center">
          {ageBuckets.map((ageItem) => (
            <span key={ageItem.bucket} className="text-[10px] font-medium text-slate-600 truncate">
              {ageItem.bucket}
            </span>
          ))}
        </div>
      </div>

      {/* Interactive Drill-Down Drawer */}
      {activeFilter && (
        <div className="col-span-full bg-slate-900 text-white rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-teal-300">
                Disaggregated Drill-Down
              </span>
              <h5 className="text-sm font-bold">
                {activeFilter.displayLabel} · {drillDownList.length}{' '}
                {drillDownList.length === 1 ? 'child' : 'children'}
              </h5>
            </div>
            <button
              type="button"
              onClick={() => onSelectFilter(null)}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition-colors"
              aria-label="Close drill-down"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {activeFilter.type === 'outreachPost' && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-300">
                Villages in {activeFilter.value} (Tap a village to filter):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {getVillagesForPost(activeFilter.value).map((vName) => {
                  const vCases = drillDownList.filter(
                    (c) => normalizeVillageName(c.village) === vName
                  );
                  return (
                    <button
                      key={vName}
                      type="button"
                      onClick={() =>
                        onSelectFilter({
                          type: 'village',
                          value: vName,
                          displayLabel: `${vName} (${activeFilter.value})`,
                          parentOutreachPost: activeFilter.value,
                        })
                      }
                      className="text-left p-2.5 rounded-xl bg-slate-800 border border-slate-700 hover:border-teal-400 transition-colors"
                    >
                      <p className="text-xs font-bold text-white truncate">{vName}</p>
                      <p className="text-[11px] text-teal-300 tabular-nums mt-0.5">
                        {vCases.length} {vCases.length === 1 ? 'case' : 'cases'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {drillDownList.length === 0 ? (
            <p className="text-xs text-slate-400">No children recorded for this filter.</p>
          ) : (
            <div className="space-y-2">
              {drillDownList.map((item) => (
                <div
                  key={item.id}
                  className="bg-slate-800/90 border border-slate-700 rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {item.childName}{' '}
                      <span className="font-normal text-slate-300">
                        · {item.gender} · {item.age}
                      </span>
                    </p>
                    <p className="text-[11px] font-mono text-teal-300">{item.patientId}</p>
                    <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                      {item.village} · {(item.conditions || []).join(' + ')}
                      {item.malariaTravelStatus
                        ? ` · ${item.malariaTravelStatus}${
                            item.malariaTravelDestination ? ` (${item.malariaTravelDestination})` : ''
                          }`
                        : ''}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      CHW {item.chwName} ({item.outreachPost})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const fullRec = patientRecords.find(
                        (p) => p.patientId === item.patientId
                      );
                      if (fullRec) onSelectPatientHistory(fullRec);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold shrink-0 hover:bg-teal-500 transition-colors"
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
}
