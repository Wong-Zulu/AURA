import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  LifeBuoy,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import {
  AURA_HELP_TOPICS,
  HELP_CATEGORIES,
  HELP_CATEGORY_LABELS,
  HELP_UI_STRINGS,
  HelpCategory,
} from '../data/auraHelpData';
import { LanguageCode } from '../types/aura';

interface AuraHelpGuideProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onOpenIccmRefresher: () => void;
}

export function AuraHelpGuide({
  language,
  onLanguageChange,
  onOpenIccmRefresher,
}: AuraHelpGuideProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<HelpCategory>('All');
  const [expandedId, setExpandedId] = useState<string | null>('login-modules');

  const ui = HELP_UI_STRINGS[language];
  const categoryLabels = HELP_CATEGORY_LABELS[language];

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AURA_HELP_TOPICS.filter((topic) => {
      if (activeCategory !== 'All' && topic.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      const localized = topic.translations[language];
      const english = topic.translations.en;
      const haystack = [
        topic.category,
        ...topic.keywords,
        localized.title,
        localized.summary,
        ...localized.steps,
        localized.tip,
        localized.ifStuck || '',
        english.title,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeCategory, language, query]);

  return (
    <div className="p-4 space-y-4 bg-slate-50 min-h-full">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F4C5C] flex items-center justify-center shrink-0">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold text-slate-900 leading-tight">
              {ui.headerTitle}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5 leading-snug">
              {ui.headerSubtitle}
            </p>
          </div>
        </div>

        {/* Language Switcher */}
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

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.searchPlaceholder}
            aria-label={ui.searchPlaceholder}
            className="w-full min-h-[40px] pl-9 pr-9 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={ui.clearSearch}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-1.5">
          {HELP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                activeCategory === cat
                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {categoryLabels[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Topic Count */}
      <div className="flex items-center justify-between px-1">
        <p className="text-[11px] font-semibold text-slate-500">
          {ui.topicCountLabel(filteredTopics.length)}
        </p>
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('All');
            }}
            className="text-[11px] font-bold text-[#0F4C5C] hover:underline"
          >
            {ui.clearSearch}
          </button>
        )}
      </div>

      {/* Accordion Topic Cards */}
      {filteredTopics.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center space-y-2">
          <p className="text-xs text-slate-600 leading-relaxed">{ui.noResults}</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveCategory('All');
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-800 hover:bg-slate-200"
          >
            {ui.clearSearch}
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTopics.map((topic) => {
            const content = topic.translations[language];
            const isOpen = expandedId === topic.id || filteredTopics.length === 1;
            return (
              <section
                key={topic.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId((prev) => (prev === topic.id ? null : topic.id))}
                  aria-expanded={isOpen}
                  className="w-full p-3.5 text-left flex items-start justify-between gap-2.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[10px] font-semibold text-teal-800">
                      {categoryLabels[topic.category]}
                    </p>
                    <h4 className="text-xs font-extrabold text-slate-900 leading-snug">
                      {content.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      {content.summary}
                    </p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-4 pt-2 border-t border-slate-100 space-y-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-[#0F4C5C]">
                        {ui.stepsHeading}
                      </p>
                      <ol className="space-y-1.5">
                        {content.steps.map((step, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs text-slate-800 leading-relaxed"
                          >
                            <span className="w-5 h-5 rounded-full bg-teal-50 text-[#0F4C5C] text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="rounded-xl bg-teal-50/70 border border-teal-200 px-3 py-2 text-[11px] text-teal-950 leading-snug">
                      <span className="font-bold">{ui.tipHeading}: </span>
                      {content.tip}
                    </div>

                    {content.ifStuck && (
                      <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-3 py-2 text-[11px] text-amber-950 leading-snug flex items-start gap-2">
                        <Wrench className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          <span className="font-bold">{ui.ifStuckHeading}: </span>
                          {content.ifStuck}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Download Branded English CHW Training Manual */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
        <div className="space-y-0.5">
          <p className="text-xs font-extrabold text-slate-900">{ui.manualTitle}</p>
          <p className="text-[11px] text-slate-600 leading-snug">{ui.manualSubtitle}</p>
        </div>
        <a
          href="/docs/12_AURA_CHW_User_Training_Manual.docx"
          download="AURA_CHW_User_Training_Manual.docx"
          className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0B3945] transition-colors flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          {ui.manualButton}
        </a>
      </div>

      {/* Pointer to Clinical iCCM Refresher Guide */}
      <div className="bg-slate-100 rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-3">
        <p className="text-[11px] text-slate-700 leading-snug">
          {ui.openRefresherHint}
        </p>
        <button
          type="button"
          onClick={onOpenIccmRefresher}
          className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-[11px] font-bold text-slate-900 hover:bg-slate-50 flex items-center gap-1.5"
        >
          <BookOpen className="w-3.5 h-3.5 text-indigo-700" />
          {ui.openRefresherButton}
        </button>
      </div>
    </div>
  );
}
