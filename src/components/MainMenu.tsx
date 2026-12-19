import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Droplets,
  Flame,
  Grid3X3,
  Play,
  RotateCw,
  Settings,
  Wand2,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  getDailyChallengeLevel,
  getIsoWeekKey,
  getLocalDateKey,
  getWeeklyChallengeLevel,
} from '../data/levels';
import { evaluateBoard } from '../engine/pipeLogic';
import {
  getEffectiveDailyStreak,
  getEffectiveWeeklyStreak,
} from '../storage/persistence';
import { GameSettings, PipeType, PlayerProgress } from '../types/game';
import { PipeSvg } from './PipeSvg';

interface MainMenuProps {
  progress: PlayerProgress;
  settings: GameSettings;
  onPlayGame: () => void;
  onContinueGame: () => void;
  onPlayDaily: () => void;
  onPlayWeekly: () => void;
  onOpenTankTransfer: () => void;
  onOpenLevelSelect: () => void;
  onOpenPuzzleBank: () => void;
  onOpenStatistics: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
}

const SHOWCASE_TYPES: PipeType[] = [
  'end',
  'tee',
  'elbow',
  'elbow',
  'tee',
  'straight',
  'end',
  'end',
  'end',
];

const SHOWCASE_SOLUTION = [1, 1, 2, 1, 2, 0, 0, 0, 0];

export const MainMenu: React.FC<MainMenuProps> = ({
  progress,
  settings,
  onPlayGame,
  onContinueGame,
  onPlayDaily,
  onPlayWeekly,
  onOpenTankTransfer,
  onOpenLevelSelect,
  onOpenPuzzleBank,
  onOpenStatistics,
  onOpenSettings,
  onOpenHowToPlay,
}) => {
  const [demoRotations, setDemoRotations] = useState<number[]>([
    1, 0, 2, 1, 2, 1, 0, 0, 0,
  ]);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(true);

  useEffect(() => {
    if (!settings.animationsEnabled || !isAutoPlaying) return;

    const sequence = [
      [1, 0, 2, 1, 2, 1, 0, 0, 0],
      [1, 1, 2, 1, 2, 1, 0, 0, 0],
      [1, 1, 2, 1, 2, 2, 0, 0, 0],
      [1, 1, 2, 1, 2, 2, 0, 0, 0],
      [1, 1, 3, 1, 2, 2, 0, 0, 0],
      [1, 1, 4, 1, 2, 2, 0, 0, 0],
      [1, 1, 5, 1, 2, 2, 0, 0, 0],
      [1, 1, 6, 1, 2, 2, 0, 0, 0],
    ];

    let step = 0;
    const id = window.setInterval(() => {
      step = (step + 1) % sequence.length;
      setDemoRotations(sequence[step]);
    }, 1350);

    return () => window.clearInterval(id);
  }, [settings.animationsEnabled, isAutoPlaying]);

  const demoEval = useMemo(
    () => evaluateBoard(SHOWCASE_TYPES, demoRotations, 3, 3, 4),
    [demoRotations]
  );

  const handleDemoTap = (idx: number) => {
    soundEngine.unlock();
    soundEngine.playRotate();
    setIsAutoPlaying(false);
    setDemoRotations((prev) => {
      const next = [...prev];
      next[idx] = next[idx] + 1;
      return next;
    });
  };

  const todayKey = getLocalDateKey();
  const weekKey = getIsoWeekKey();
  const dailyPuzzle = useMemo(() => getDailyChallengeLevel(todayKey), [todayKey]);
  const weeklyPuzzle = useMemo(() => getWeeklyChallengeLevel(weekKey), [weekKey]);

  const dailySolvedToday = progress.lastDailyCompletedDate === todayKey;
  const weeklySolvedThisWeek = progress.lastWeeklyCompletedWeek === weekKey;
  const dailyStreak = getEffectiveDailyStreak(progress, todayKey);
  const weeklyStreak = getEffectiveWeeklyStreak(progress, weekKey);
  const dailyBest = progress.dailyBestMoves[todayKey] ?? null;
  const weeklyBest = progress.weeklyBestMoves[weekKey] ?? null;

  const hasSavedProgress =
    progress.completedLevels.length > 0 || progress.currentLevel > 1;
  const completionPct = Math.round((progress.completedLevels.length / 40) * 100);

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900 flex items-center justify-center p-5 sm:p-8 lg:p-10">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Column: Title, Win Streaks & Navigation */}
        <div className="lg:col-span-6 flex flex-col justify-center">
          <div className="mb-6">
            <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-slate-900 leading-none mb-3">
              Pipes
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-md leading-relaxed">
              Rotate pipe sections into place to form one continuous, connected
              water network across 40 progressive puzzles.
            </p>
            <p className="mt-2.5 text-sm text-slate-500 font-medium font-mono-nums">
              {progress.completedLevels.length} / 40 puzzles solved ·{' '}
              {completionPct}% complete · {progress.savedPuzzles.length} in bank
            </p>
          </div>

          {/* Daily & Weekly Win Streaks Summary Strip */}
          <div className="grid grid-cols-2 gap-3 max-w-md mb-5">
            <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500">
                  Daily Win Streak
                </div>
                <div className="font-display text-xl font-bold text-slate-900 font-mono-nums leading-tight">
                  {dailyStreak} {dailyStreak === 1 ? 'day' : 'days'}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500">
                  Weekly Win Streak
                </div>
                <div className="font-display text-xl font-bold text-slate-900 font-mono-nums leading-tight">
                  {weeklyStreak} {weeklyStreak === 1 ? 'week' : 'weeks'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 max-w-md">
            {/* Primary Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playButton();
                  onContinueGame();
                }}
                className="flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 active:scale-[0.98] text-white font-semibold text-base shadow-sm transition-all cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {hasSavedProgress
                    ? `Continue (Lv ${progress.currentLevel})`
                    : 'Play Game'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playButton();
                  onPlayGame();
                }}
                className="flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 border border-slate-200 font-semibold text-base transition-all cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="w-5 h-5 text-sky-600" />
                <span>{hasSavedProgress ? 'Play Level 1' : 'Quick Start'}</span>
              </button>
            </div>

            {/* Tank Transfer Challenge Entry */}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playButton();
                onOpenTankTransfer();
              }}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-teal-50/80 hover:bg-teal-50 active:scale-[0.98] border border-teal-200/90 text-slate-900 transition-all cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5" />
                </span>
                <span className="text-left min-w-0">
                  <span className="block font-display font-bold text-sm sm:text-base text-slate-900 leading-tight truncate">
                    Tank Transfer
                  </span>
                  <span className="block text-xs text-teal-800/80 truncate">
                    Connect Tank 1 to Tank 2 before it drains
                  </span>
                </span>
              </span>
              <span className="text-xs font-mono-nums font-semibold text-teal-700 whitespace-nowrap shrink-0">
                {progress.tankTransferWins > 0
                  ? `${progress.tankTransferWins} wins${
                      progress.tankTransferBestWaterPct !== null
                        ? ` · Best ${progress.tankTransferBestWaterPct}%`
                        : ''
                    }`
                  : 'Play'}
              </span>
            </button>

            {/* Secondary Grid */}
            <div className="grid grid-cols-2 gap-3 mt-0.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playButton();
                  onOpenLevelSelect();
                }}
                className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-800 font-semibold text-sm sm:text-base transition-all cursor-pointer"
              >
                <Grid3X3 className="w-5 h-5 text-sky-600 shrink-0" />
                <span className="truncate">Level Selection</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playButton();
                  onOpenPuzzleBank();
                }}
                className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-800 font-semibold text-sm sm:text-base transition-all cursor-pointer"
              >
                <Wand2 className="w-5 h-5 text-indigo-600 shrink-0" />
                <span className="truncate">Generator & Bank</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playButton();
                  onOpenStatistics();
                }}
                className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-800 font-semibold text-sm sm:text-base transition-all cursor-pointer"
              >
                <BarChart3 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="truncate">Statistics</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playButton();
                  onOpenHowToPlay();
                }}
                className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-800 font-semibold text-sm sm:text-base transition-all cursor-pointer"
              >
                <BookOpen className="w-5 h-5 text-amber-600 shrink-0" />
                <span className="truncate">How to Play</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playButton();
                  onOpenSettings();
                }}
                className="col-span-2 flex items-center justify-center gap-3 px-4 py-3 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-700 font-semibold text-sm sm:text-base transition-all cursor-pointer"
              >
                <Settings className="w-5 h-5 text-slate-600 shrink-0" />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Showcase + Daily & Weekly Challenges */}
        <div className="lg:col-span-6 flex flex-col items-center gap-4">
          {/* Interactive Pipe Showcase */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 w-full max-w-[440px]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500">
                {demoEval.isSolved
                  ? 'Connected Network'
                  : 'Tap any tile to test rotation'}
              </span>
              {!isAutoPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    setDemoRotations(SHOWCASE_SOLUTION);
                    setIsAutoPlaying(true);
                  }}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700 cursor-pointer"
                >
                  Resume Demo
                </button>
              )}
            </div>

            <div className="aspect-square w-full max-w-[270px] mx-auto grid grid-cols-3 grid-rows-3 gap-2">
              {SHOWCASE_TYPES.map((type, idx) => {
                const isConnected = demoEval.connected[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleDemoTap(idx)}
                    className={`rounded-2xl transition-colors cursor-pointer ${
                      demoEval.isSolved
                        ? 'bg-emerald-50/75'
                        : isConnected
                        ? 'bg-sky-50/65 hover:bg-sky-50'
                        : 'bg-slate-100/80 hover:bg-slate-100'
                    }`}
                    aria-label={`Demo pipe ${idx + 1}`}
                  >
                    <PipeSvg
                      type={type}
                      rotationSteps={demoRotations[idx]}
                      isConnected={isConnected}
                      isSolved={demoEval.isSolved}
                      showFlowAnimation={demoEval.isSolved}
                      flowDistance={demoEval.distances[idx]}
                      flowFromDir={demoEval.flowFromDir[idx]}
                      isSource={idx === 4}
                      animationsEnabled={settings.animationsEnabled}
                      unmatchedPorts={demoEval.unmatchedPorts[idx]}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily & Weekly Challenges */}
          <div className="w-full max-w-[440px] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playButton();
                onPlayDaily();
              }}
              className={`text-left p-4 rounded-2xl border transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2.5 ${
                dailySolvedToday
                  ? 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-300'
                  : 'bg-white border-slate-200/90 hover:border-sky-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-sky-600 shrink-0" />
                  <span className="font-display font-bold text-sm text-slate-900">
                    Daily Challenge
                  </span>
                </div>
                {dailySolvedToday && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
              </div>

              <div className="text-xs text-slate-600 font-medium">
                {dailyPuzzle.difficulty} · {dailyPuzzle.width}×{dailyPuzzle.height}
                {dailyBest !== null ? ` · Best ${dailyBest}` : ''}
              </div>

              <div className="text-xs font-semibold text-sky-700">
                {dailySolvedToday ? 'Completed today · Replay' : 'Play Today’s Puzzle'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playButton();
                onPlayWeekly();
              }}
              className={`text-left p-4 rounded-2xl border transition-all active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2.5 ${
                weeklySolvedThisWeek
                  ? 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-300'
                  : 'bg-white border-slate-200/90 hover:border-indigo-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="font-display font-bold text-sm text-slate-900">
                    Weekly Challenge
                  </span>
                </div>
                {weeklySolvedThisWeek && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
              </div>

              <div className="text-xs text-slate-600 font-medium">
                {weeklyPuzzle.difficulty} · {weeklyPuzzle.width}×{weeklyPuzzle.height}
                {weeklyBest !== null ? ` · Best ${weeklyBest}` : ''}
              </div>

              <div className="text-xs font-semibold text-indigo-700">
                {weeklySolvedThisWeek ? 'Solved this week · Replay' : 'Play Weekly Puzzle'}
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
