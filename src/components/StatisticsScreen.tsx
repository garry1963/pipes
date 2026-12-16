import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { DIFFICULTY_TIERS, LEVELS } from '../data/levels';
import { PlayerProgress } from '../types/game';

interface StatisticsScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
}

function formatPlaytime(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const StatisticsScreen: React.FC<StatisticsScreenProps> = ({
  progress,
  onBack,
}) => {
  const completedCount = progress.completedLevels.length;
  const completionPct = Math.round((completedCount / LEVELS.length) * 100);

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900 flex flex-col">
      <header className="w-full bg-white border-b border-slate-200/80 px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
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
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
              Player Statistics
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Saved locally on this device
            </p>
          </div>
        </div>
      </header>

      <main className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 flex flex-col gap-6">
        {/* Overview Metric Row */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Levels Completed
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-slate-900 font-mono-nums">
              {completedCount} / {LEVELS.length}
            </div>
            <div className="text-xs text-emerald-700 font-semibold mt-1 font-mono-nums">
              {completionPct}% complete
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Challenge Streaks
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-sky-700 font-mono-nums">
              {progress.dailyStreak}d · {progress.weeklyStreak}w
            </div>
            <div className="text-xs text-slate-500 mt-1 font-mono-nums">
              Best {progress.bestDailyStreak}d · {progress.bestWeeklyStreak}w
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Total Moves Made
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-slate-900 font-mono-nums">
              {progress.totalMoves.toLocaleString()}
            </div>
            <div className="text-xs text-slate-500 mt-1">Pipe rotations</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Total Playtime
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-slate-900 font-mono-nums">
              {formatPlaytime(progress.totalPlaytime)}
            </div>
            <div className="text-xs text-slate-500 mt-1">Active puzzle time</div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 col-span-2 lg:col-span-1">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Hints Used
            </div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-slate-900 font-mono-nums">
              {progress.totalHintsUsed}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {progress.totalPuzzlesCompleted} total clears
            </div>
          </div>
        </div>

        {/* Tier Breakdown */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
            Difficulty Breakdown
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            {DIFFICULTY_TIERS.map((tier) => {
              const tierLevels = LEVELS.filter((l) => l.difficulty === tier.tier);
              const solved = tierLevels.filter((l) =>
                progress.completedLevels.includes(l.id)
              ).length;
              const bests = tierLevels
                .map((l) => progress.levelStats[l.id]?.bestMoves)
                .filter((b): b is number => typeof b === 'number');
              const avgBest =
                bests.length > 0
                  ? Math.round(bests.reduce((a, b) => a + b, 0) / bests.length)
                  : null;

              return (
                <div
                  key={tier.tier}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200/60"
                >
                  <div className="font-semibold text-slate-900 text-sm">
                    {tier.tier}
                  </div>
                  <div className="text-xs text-slate-500 mb-2">
                    {tier.gridLabel} · {tier.rangeLabel}
                  </div>
                  <div className="font-mono-nums text-lg font-bold text-slate-900">
                    {solved} / {tierLevels.length}
                  </div>
                  <div className="text-xs text-slate-500 font-mono-nums mt-1">
                    {avgBest !== null ? `Avg best: ${avgBest}` : 'No clears yet'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Per-Level Best Move Records */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
            Best Move Records (Levels 1–40)
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2.5">
            {LEVELS.map((lvl) => {
              const stat = progress.levelStats[lvl.id];
              const isCompleted = progress.completedLevels.includes(lvl.id);

              return (
                <div
                  key={lvl.id}
                  className={`p-3 rounded-xl border text-sm ${
                    isCompleted
                      ? 'bg-emerald-50/50 border-emerald-200'
                      : 'bg-slate-50/70 border-slate-200/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800 font-mono-nums">
                      Lv {lvl.id}
                    </span>
                    {isCompleted && (
                      <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                    )}
                  </div>
                  <div className="text-xs text-slate-500 font-mono-nums mt-1">
                    {stat?.bestMoves !== null && stat?.bestMoves !== undefined
                      ? `Best: ${stat.bestMoves}`
                      : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
