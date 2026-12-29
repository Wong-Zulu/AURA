import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
} from 'lucide-react';
import { ICCM_TRAINING_CHAPTERS, TRAINING_UI_STRINGS } from '../data/iccmTrainingData';
import { LanguageCode } from '../types/aura';

interface ChwTrainingModuleProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  completedChapterIds: string[];
  onToggleChapterReviewed: (chapterId: string, reviewed: boolean) => void;
}

export function ChwTrainingModule({
  language,
  onLanguageChange,
  completedChapterIds,
  onToggleChapterReviewed,
}: ChwTrainingModuleProps) {
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  const ui = TRAINING_UI_STRINGS[language];

  const selectedIndex = useMemo(
    () => ICCM_TRAINING_CHAPTERS.findIndex((c) => c.id === selectedChapterId),
    [selectedChapterId]
  );

  const activeChapter =
    selectedIndex >= 0 ? ICCM_TRAINING_CHAPTERS[selectedIndex] : null;

  const progressPct = Math.round(
    (completedChapterIds.length / ICCM_TRAINING_CHAPTERS.length) * 100
  );

  const LanguageSwitcher = (
    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
      {(
        [
          { code: 'en', label: 'English' },
          { code: 'bemba', label: 'Icibemba' },
          { code: 'nyanja', label: 'Cinyanja' },
        ] as const
      ).map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => onLanguageChange(item.code)}
          className={`min-h-[36px] px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
            language === item.code
              ? 'bg-[#0F4C5C] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );

  // CHAPTER READER VIEW
  if (activeChapter) {
    const content = activeChapter.translations[language];
    const isReviewed = completedChapterIds.includes(activeChapter.id);
    const hasPrev = selectedIndex > 0;
    const hasNext = selectedIndex < ICCM_TRAINING_CHAPTERS.length - 1;

    return (
      <div className="p-4 space-y-4 bg-slate-50 min-h-full">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedChapterId(null)}
            className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {ui.backToContents}
          </button>
          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
            {activeChapter.number} / 0{ICCM_TRAINING_CHAPTERS.length} · {content.readTime}
          </span>
        </div>

        {LanguageSwitcher}

        {/* Chapter Body */}
        <article className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-slate-500">
              {activeChapter.category}
            </p>
            <h3 className="text-base font-extrabold text-slate-900 leading-snug">
              {activeChapter.number}. {content.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">{content.subtitle}</p>
          </div>

          <ul className="space-y-2.5 pt-2 border-t border-slate-100">
            {content.keyPoints.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-xs text-slate-800 leading-relaxed"
              >
                <span className="w-5 h-5 rounded-full bg-teal-50 text-[#0F4C5C] text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {idx + 1}
                </span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>

          {content.quickTable && content.quickTable.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-[11px] font-bold text-[#0F4C5C]">
                {content.quickTableTitle || ui.quickReferenceLabel}
              </p>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70">
                {content.quickTable.map((row, rIdx) => (
                  <div key={rIdx} className="px-3 py-2 space-y-0.5">
                    <p className="text-[11px] font-bold text-slate-900">{row.label}</p>
                    <p className="text-[11px] text-slate-700 leading-snug">{row.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 space-y-1.5">
            <p className="text-[11px] font-bold text-rose-800">{content.redFlagsTitle}</p>
            <ul className="space-y-1.5">
              {content.redFlags.map((flag, fIdx) => (
                <li
                  key={fIdx}
                  className="text-xs text-rose-950 bg-rose-50/70 border border-rose-200 rounded-xl px-3 py-2 leading-snug"
                >
                  {flag}
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-1">
            <p className="text-[11px] font-bold text-teal-900">{ui.counselingTitle}</p>
            <p className="text-xs text-slate-700 leading-relaxed bg-teal-50/60 border border-teal-200 rounded-xl px-3 py-2.5">
              {content.counselingTip}
            </p>
          </div>
        </article>

        {/* Short Self-Check */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-[#0F4C5C]" />
            {ui.selfCheckTitle}
          </p>

          <div className="space-y-4">
            {content.selfCheck.map((item, qIdx) => {
              const ansKey = `${activeChapter.id}-${qIdx}`;
              const chosen = selectedAnswers[ansKey];
              const answered = typeof chosen === 'number';
              const isCorrect = answered && chosen === item.correctIndex;

              return (
                <div key={qIdx} className="space-y-2 pt-2 border-t border-slate-100 first:border-t-0 first:pt-0">
                  <p className="text-xs font-semibold text-slate-900 leading-snug">
                    {qIdx + 1}. {item.question}
                  </p>
                  <div className="space-y-1.5">
                    {item.options.map((opt, oIdx) => {
                      const picked = chosen === oIdx;
                      const showRight = answered && oIdx === item.correctIndex;
                      const showWrong = picked && !isCorrect;
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() =>
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [ansKey]: oIdx,
                            }))
                          }
                          className={`w-full min-h-[42px] text-left px-3 py-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                            showRight
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                              : showWrong
                                ? 'bg-rose-50 border-rose-300 text-rose-900'
                                : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <p
                      className={`text-[11px] leading-snug font-medium px-2.5 py-2 rounded-xl ${
                        isCorrect
                          ? 'bg-emerald-50 text-emerald-900'
                          : 'bg-amber-50 text-amber-950'
                      }`}
                    >
                      {item.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Chapter Action Footer */}
        <div className="space-y-2 pb-2">
          <button
            type="button"
            onClick={() => onToggleChapterReviewed(activeChapter.id, !isReviewed)}
            className={`w-full min-h-[46px] rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 border transition-colors ${
              isReviewed
                ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                : 'bg-[#0F4C5C] text-white border-[#0F4C5C] hover:bg-[#0B3945]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {isReviewed ? ui.alreadyReviewed : ui.markReviewed}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => {
                if (!hasPrev) return;
                setSelectedChapterId(ICCM_TRAINING_CHAPTERS[selectedIndex - 1].id);
              }}
              className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {ui.prevChapter}
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => {
                if (!hasNext) return;
                if (!isReviewed) {
                  onToggleChapterReviewed(activeChapter.id, true);
                }
                setSelectedChapterId(ICCM_TRAINING_CHAPTERS[selectedIndex + 1].id);
              }}
              className="min-h-[42px] px-3 rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40 flex items-center justify-center gap-1"
            >
              {ui.nextChapter}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // TABLE OF CONTENTS VIEW (Clean, uncrowded)
  return (
    <div className="p-4 space-y-3.5 bg-slate-50 min-h-full">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#0F4C5C] shrink-0" />
          <h3 className="text-sm font-extrabold text-slate-900">{ui.headerTitle}</h3>
        </div>
        <p className="text-[11px] text-slate-600 leading-snug">{ui.headerSubtitle}</p>
      </div>

      {LanguageSwitcher}

      {/* Simple Progress Indicator */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-800 tabular-nums">
          <span>
            {ui.progressLabel(completedChapterIds.length, ICCM_TRAINING_CHAPTERS.length)}
          </span>
          <span className="text-[#0F4C5C]">{progressPct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-[#0F4C5C] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <p className="text-[11px] text-slate-500">{ui.tocHint}</p>
      </div>

      {/* Table of Contents List */}
      <div className="divide-y divide-slate-200 bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {ICCM_TRAINING_CHAPTERS.map((chapter) => {
          const content = chapter.translations[language];
          const reviewed = completedChapterIds.includes(chapter.id);

          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => setSelectedChapterId(chapter.id)}
              className="w-full min-h-[64px] text-left px-3.5 py-3 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                  <span className="font-mono font-bold text-[#0F4C5C] tabular-nums">
                    {chapter.number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{chapter.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{content.readTime}</span>
                  {reviewed && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-bold">{ui.reviewedLabel}</span>
                    </>
                  )}
                </div>
                <p className="text-xs font-bold text-slate-900 leading-snug">
                  {content.title}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{content.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {reviewed && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-[10px] text-slate-500 text-center pb-2 leading-snug">
        {ui.sourceNote}
      </p>
    </div>
  );
}
