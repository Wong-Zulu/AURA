import { useState } from 'react';
import { RotateCw } from 'lucide-react';

interface RotatableBodyMapProps {
  selectedRegion: string;
  onSelectRegion: (regionId: string) => void;
}

const FRONT_CHILD_IMAGE = '/src/assets/images/african_child_body_front_1796837896286.jpg';
const BACK_CHILD_IMAGE = '/src/assets/images/african_child_body_back_1796837896552.jpg';

export function RotatableBodyMap({
  selectedRegion,
  onSelectRegion,
}: RotatableBodyMapProps) {
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');

  const regions =
    viewSide === 'front'
      ? [
          { id: 'Head / Face (TEN-4)', label: 'Head / Face', cx: 100, cy: 38, r: 19, highRisk: true },
          { id: 'Torso / Chest (TEN-4)', label: 'Chest / Torso', cx: 100, cy: 92, r: 22, highRisk: true },
          { id: 'Right Shoulder / Upper Arm', label: 'Right Arm', cx: 66, cy: 96, r: 14, highRisk: false },
          { id: 'Left Elbow / Forearm', label: 'Left Elbow', cx: 136, cy: 122, r: 15, highRisk: false },
          { id: 'Abdomen / Pelvis', label: 'Abdomen', cx: 100, cy: 144, r: 19, highRisk: true },
          { id: 'Right Thigh / Knee', label: 'Right Leg', cx: 83, cy: 196, r: 16, highRisk: false },
          { id: 'Left Thigh / Shin', label: 'Left Leg', cx: 117, cy: 196, r: 16, highRisk: false },
        ]
      : [
          { id: 'Back of Head / Neck (TEN-4)', label: 'Back of Head', cx: 100, cy: 38, r: 19, highRisk: true },
          { id: 'Upper Back / Scapula (TEN-4)', label: 'Upper Back', cx: 100, cy: 92, r: 22, highRisk: true },
          { id: 'Left Posterior Elbow', label: 'Left Elbow', cx: 64, cy: 122, r: 15, highRisk: false },
          { id: 'Right Posterior Arm', label: 'Right Arm', cx: 134, cy: 100, r: 14, highRisk: false },
          { id: 'Lower Back / Buttocks', label: 'Lower Back', cx: 100, cy: 146, r: 20, highRisk: true },
          { id: 'Posterior Legs / Calves', label: 'Back of Legs', cx: 100, cy: 198, r: 22, highRisk: false },
        ];

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-800">
            1. Tap Bruise Location on Body Map
          </p>
          <p className="text-[11px] text-slate-500">
            Selected: <span className="font-semibold text-rose-700">{selectedRegion}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setViewSide((prev) => (prev === 'front' ? 'back' : 'front'))}
          className="px-3 py-1.5 min-h-[36px] rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100 transition-colors shrink-0"
        >
          <RotateCw className="w-3.5 h-3.5 text-[#0F4C5C]" />
          {viewSide === 'front' ? 'Back View' : 'Front View'}
        </button>
      </div>

      <div className="flex flex-col items-center justify-center bg-white rounded-xl border border-slate-200 py-2 px-3">
        <span className="text-[10px] font-bold tracking-wide text-slate-500 uppercase mb-1">
          {viewSide === 'front' ? 'Front View · Tap Anatomical Zone' : 'Back View · Tap Anatomical Zone'}
        </span>

        <div className="relative w-48 aspect-[3/4] select-none">
          <img
            src={viewSide === 'front' ? FRONT_CHILD_IMAGE : BACK_CHILD_IMAGE}
            alt={
              viewSide === 'front'
                ? 'Paediatric African child clinical body map front view'
                : 'Paediatric African child clinical body map back view'
            }
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain rounded-lg pointer-events-none"
          />

          <svg
            viewBox="0 0 200 267"
            className="absolute inset-0 w-full h-full"
            role="img"
            aria-label="Interactive bruise location hotspots"
          >
            {regions.map((reg) => {
              const isSelected = selectedRegion === reg.id;
              return (
                <g
                  key={reg.id}
                  onClick={() => onSelectRegion(reg.id)}
                  className="cursor-pointer"
                >
                  <title>{reg.id}</title>
                  <circle
                    cx={reg.cx}
                    cy={reg.cy}
                    r={reg.r}
                    fill={
                      isSelected
                        ? 'rgba(225, 29, 72, 0.36)'
                        : reg.highRisk
                          ? 'rgba(126, 34, 206, 0.08)'
                          : 'rgba(15, 76, 92, 0.06)'
                    }
                    stroke={isSelected ? '#E11D48' : reg.highRisk ? '#9333EA' : '#0F4C5C'}
                    strokeOpacity={isSelected ? 1 : 0.45}
                    strokeWidth={isSelected ? '2.5' : '1.25'}
                    strokeDasharray={isSelected ? 'none' : '3 2'}
                  />
                  {isSelected && (
                    <circle
                      cx={reg.cx}
                      cy={reg.cy}
                      r="5"
                      fill="#E11D48"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
