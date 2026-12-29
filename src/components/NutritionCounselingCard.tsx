import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MapPin,
  PlayCircle,
  RefreshCw,
  Utensils,
  Video,
} from 'lucide-react';
import { NutritionRecommendationPlan } from '../types/aura';

interface NutritionCounselingCardProps {
  plan: NutritionRecommendationPlan | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onUseOfflineFallback: () => void;
}

export const NutritionCounselingCard: React.FC<NutritionCounselingCardProps> = ({
  plan,
  loading,
  error,
  onRetry,
  onUseOfflineFallback,
}) => {
  const [expandedRecipeIdx, setExpandedRecipeIdx] = useState<number | null>(0);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);

  return (
    <div className="bg-white rounded-2xl p-3.5 border border-emerald-200 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
            <Utensils className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-900">
              Caregiver Nutrition &amp; Recipe Guide
            </h4>
            <p className="text-[11px] text-slate-600 leading-snug">
              Tailored by malnutrition type, child age, village &amp; current season
            </p>
          </div>
        </div>
        {plan && (
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
              plan.sourceEngine === 'gemini'
                ? 'bg-teal-50 text-teal-800 border border-teal-200'
                : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            {plan.sourceEngine === 'gemini' ? 'Gemini + Search' : 'Offline MoH'}
          </span>
        )}
      </div>

      {loading && (
        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900 font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-700 shrink-0" />
          <span>
            Finding seasonal Kasama foods, recipes &amp; YouTube feeding guides...
          </span>
        </div>
      )}

      {!loading && error && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5">
          <p className="text-[11px] font-semibold text-amber-950 leading-snug">
            {error}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRetry}
              className="py-2 px-2.5 rounded-xl bg-white border border-amber-300 text-amber-950 text-[11px] font-bold hover:bg-amber-100 transition-colors flex items-center justify-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry AI Guide
            </button>
            <button
              type="button"
              onClick={onUseOfflineFallback}
              className="py-2 px-2.5 rounded-xl bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-800 transition-colors flex items-center justify-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Offline MoH Guide
            </button>
          </div>
        </div>
      )}

      {!loading && plan && (
        <div className="space-y-3">
          {/* Context Metadata Strip */}
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <p className="text-[11px] font-bold text-slate-900">
              {plan.malnutritionType}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-600">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-teal-700" />
                {plan.village} · {plan.ageDisplay}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-emerald-700" />
                {plan.seasonLabel}
              </span>
            </div>
          </div>

          {/* Clinical Safety Banner */}
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-[11px] font-semibold text-amber-950 leading-snug">
              {plan.safetyNote}
            </p>
          </div>

          {/* Seasonal Local Foods */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
              Seasonal Local Foods to Recommend
            </p>
            <div className="space-y-1.5">
              {plan.localFoods.map((food, idx) => (
                <div
                  key={`${food.name}-${idx}`}
                  className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-0.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {food.name}
                    </span>
                    {food.localName && (
                      <span className="text-[10px] font-bold text-emerald-800 shrink-0">
                        {food.localName}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-700 leading-snug">
                    {food.nutrients}
                  </p>
                  <p className="text-[10px] text-emerald-800 font-medium">
                    {food.availabilityNote}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Step-by-Step Caregiver Recipes */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wide">
              How to Prepare (Caregiver Recipes)
            </p>
            <div className="space-y-2">
              {plan.recipes.map((recipe, idx) => {
                const isOpen = expandedRecipeIdx === idx;
                return (
                  <div
                    key={`${recipe.title}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedRecipeIdx(isOpen ? null : idx)}
                      className="w-full p-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 leading-snug">
                          {recipe.title}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Prep: {recipe.prepTime}
                        </p>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-2.5 pb-3 pt-1 border-t border-slate-100 space-y-2">
                        <p className="text-[10px] font-semibold text-teal-800 bg-teal-50 px-2 py-1 rounded-lg">
                          {recipe.ageAdaptation}
                        </p>
                        <div>
                          <p className="text-[10px] font-bold text-slate-700 uppercase">
                            Ingredients
                          </p>
                          <ul className="mt-1 space-y-0.5 text-[11px] text-slate-700 list-disc pl-4">
                            {recipe.ingredients.map((ing, i) => (
                              <li key={i}>{ing}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-700 uppercase">
                            Preparation Steps
                          </p>
                          <ol className="mt-1 space-y-1 text-[11px] text-slate-800 list-decimal pl-4">
                            {recipe.steps.map((step, i) => (
                              <li key={i} className="leading-snug">
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grounded YouTube Video Demonstrations */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 text-rose-600" />
              Video Guides for Caregiver
            </p>

            {plan.youtubeVideos.length > 0 ? (
              <div className="space-y-2">
                {plan.youtubeVideos.map((vid, idx) => {
                  const isPlaying = Boolean(vid.videoId && activeVideoId === vid.videoId);
                  return (
                    <div
                      key={`${vid.url}-${idx}`}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 leading-snug">
                            {vid.title}
                          </p>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            {vid.channelOrSource}
                          </p>
                        </div>
                        <a
                          href={vid.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-[#0F4C5C] hover:underline flex items-center gap-1 shrink-0"
                        >
                          YouTube
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      {vid.videoId && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveVideoId(isPlaying ? null : vid.videoId)
                            }
                            className="w-full py-1.5 px-2.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5"
                          >
                            <PlayCircle className="w-3.5 h-3.5 text-rose-400" />
                            {isPlaying ? 'Hide Video Player' : 'Play Video for Caregiver'}
                          </button>

                          {isPlaying && (
                            <div className="aspect-video w-full rounded-lg overflow-hidden bg-black border border-slate-300">
                              <iframe
                                src={`https://www.youtube-nocookie.com/embed/${vid.videoId}?rel=0`}
                                title={vid.title}
                                className="w-full h-full"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-snug">
                No YouTube videos loaded (offline mode or restricted connectivity). Show the caregiver the local foods and step-by-step preparation instructions above.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
