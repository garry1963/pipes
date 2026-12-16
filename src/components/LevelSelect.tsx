import React, { useState } from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { DIFFICULTY_TIERS, LEVELS } from '../data/levels';
import { DifficultyTier, PlayerProgress } from '../types/game';

interface LevelSelectProps {
  progress: PlayerProgress;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
}

export const LevelSelect: React.FC<LevelSelectProps> = ({
  progress,
  onSelectLevel,
  onBack,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<'All' | DifficultyTier>(
    'All'
  );

  const completedCount = progress.completedLevels.length;
  const completionPct = Math.round((completedCount / LEVELS.length) * 100);

  const visibleTiers =
    selectedFilter === 'All'
      ? DIFFICULTY_TIERS
      : DIFFICULTY_TIERS.filter((t) => t.tier === selectedFilter);

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="w-full bg-white border-b border-slate-200/80 px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButton();
              onBack();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
              Level Selection
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-mono-nums">
              {completedCount} of {LEVELS.length} completed · {completionPct}% · All difficulties open
            </p>
          </div>
        </div>

        {/* Difficulty Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full">
          {(['All', ...DIFFICULTY_TIERS.map((t) => t.tier)] as const).map(
            (filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => {
                  soundEngine.playButton();
                  setSelectedFilter(filter);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  selectedFilter === filter
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {filter}
              </button>
            )
          )}
        </div>
      </header>

      {/* Overall Progress Bar */}
      <div className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between gap-6">
          <div className="flex-1">
            <div className="flex items-center justify-between text-sm font-semibold text-slate-700 mb-2">
              <span>Campaign Progress</span>
              <span className="font-mono-nums text-sky-700">
                {completedCount} / {LEVELS.length} Levels
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-600 rounded-full transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          <div className="hidden sm:block text-right shrink-0 pl-4 border-l border-slate-200">
            <div className="text-xs text-slate-500 font-medium">Available</div>
            <div className="font-mono-nums text-lg font-bold text-slate-900">
              All 40 Levels
            </div>
          </div>
        </div>
      </div>

      {/* Difficulty Sections */}
      <main className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 flex flex-col gap-8">
        {visibleTiers.map((tierInfo) => {
          const tierLevels = LEVELS.filter(
            (lvl) => lvl.difficulty === tierInfo.tier
          );
          const tierSolved = tierLevels.filter((lvl) =>
            progress.completedLevels.includes(lvl.id)
          ).length;

          return (
            <section key={tierInfo.tier}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
                <div className="flex items-baseline gap-3">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                    {tierInfo.tier}
                  </h2>
                  <span className="text-sm text-slate-500 font-medium">
                    {tierInfo.gridLabel} · {tierInfo.rangeLabel} ·{' '}
                    {tierInfo.description}
                  </span>
                </div>
                <span className="text-sm font-semibold text-slate-600 font-mono-nums">
                  {tierSolved}/{tierLevels.length} solved
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {tierLevels.map((lvl) => {
                  const isCompleted = progress.completedLevels.includes(lvl.id);
                  const stats = progress.levelStats[lvl.id];
                  const bestMoves = stats?.bestMoves ?? null;
                  const isCurrent = lvl.id === progress.currentLevel;

                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playButton();
                        onSelectLevel(lvl.id);
                      }}
                      className={`relative flex flex-col justify-between p-4 rounded-2xl border text-left transition-all min-h-[108px] active:scale-[0.98] cursor-pointer ${
                        isCompleted
                          ? 'bg-white border-emerald-200 hover:border-emerald-300 hover:shadow-xs'
                          : isCurrent
                          ? 'bg-white border-sky-300 ring-1 ring-sky-200 hover:border-sky-400 hover:shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                      }`}
                      aria-label={`Level ${lvl.id}, ${lvl.title}, ${
                        isCompleted ? 'completed' : 'playable'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-display text-2xl font-bold font-mono-nums text-slate-900">
                          {lvl.id}
                        </span>

                        {isCompleted && (
                          <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                        )}
                      </div>

                      <div className="mt-2">
                        <div className="text-xs font-medium truncate text-slate-600">
                          {lvl.title}
                        </div>
                        <div className="text-xs font-mono-nums mt-0.5 text-slate-500">
                          {bestMoves !== null
                            ? `Best ${bestMoves}`
                            : `Par ${lvl.parMoves}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
};
