import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Droplets,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { DIFFICULTY_TIERS } from '../data/levels';
import { hasSameConnectivity } from '../engine/pipeLogic';
import {
  evaluateTankPath,
  generateTankPuzzle,
  TankPuzzleDefinition,
} from '../engine/tankPuzzle';
import { DifficultyTier, GameSettings, MoveRecord } from '../types/game';
import { PipeSvg } from './PipeSvg';

interface TankTransferScreenProps {
  settings: GameSettings;
  wins: number;
  bestWaterPct: number | null;
  onToggleSound: () => void;
  onMoveRecorded: () => void;
  onHintUsed: () => void;
  onWin: (waterSavedPct: number) => void;
  onBackToMenu: () => void;
}

type TankOutcome = 'playing' | 'won' | 'lost';

export const TankTransferScreen: React.FC<TankTransferScreenProps> = ({
  settings,
  wins,
  bestWaterPct,
  onToggleSound,
  onMoveRecorded,
  onHintUsed,
  onWin,
  onBackToMenu,
}) => {
  const [difficulty, setDifficulty] = useState<DifficultyTier>('Easy');
  const [puzzle, setPuzzle] = useState<TankPuzzleDefinition>(() =>
    generateTankPuzzle('Easy', Math.floor(Date.now() % 1000000))
  );
  const [rotations, setRotations] = useState<number[]>(() => [
    ...puzzle.startingOrientations,
  ]);
  const [history, setHistory] = useState<MoveRecord[]>([]);
  const [moves, setMoves] = useState<number>(0);
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const [waterLeftPct, setWaterLeftPct] = useState<number>(100);
  const [tank1DisplayPct, setTank1DisplayPct] = useState<number>(100);
  const [tank2DisplayPct, setTank2DisplayPct] = useState<number>(0);
  const [outcome, setOutcome] = useState<TankOutcome>('playing');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showCelebration, setShowCelebration] = useState<boolean>(false);
  const [savedWaterAtWin, setSavedWaterAtWin] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const prevConnectedCountRef = useRef<number>(0);
  const reportedWinRef = useRef<boolean>(false);
  const lastTickRef = useRef<number>(Date.now());
  const boardContainerRef = useRef<HTMLDivElement | null>(null);
  const [boardSizePx, setBoardSizePx] = useState<number>(380);

  // Measure available board square so Tank 1, Grid, and Tank 2 always fit together without scrolling
  useEffect(() => {
    const el = boardContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      // Reserve space for both tanks + spouts + horizontal gaps
      const isNarrow = rect.width < 640;
      const sideReserve = isNarrow ? 156 : 244;
      const availW = Math.max(180, rect.width - sideReserve);
      const availH = Math.max(180, rect.height - 8);
      setBoardSizePx(Math.floor(Math.min(availW, availH, 520)));
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const resetToPuzzle = (nextPuzzle: TankPuzzleDefinition) => {
    setPuzzle(nextPuzzle);
    setRotations([...nextPuzzle.startingOrientations]);
    setHistory([]);
    setMoves(0);
    setHintIndex(null);
    setWaterLeftPct(100);
    setTank1DisplayPct(100);
    setTank2DisplayPct(0);
    setOutcome('playing');
    setIsPaused(false);
    setShowCelebration(false);
    setSavedWaterAtWin(0);
    setElapsedSeconds(0);
    reportedWinRef.current = false;
    lastTickRef.current = Date.now();

    const initEval = evaluateTankPath(
      nextPuzzle.pipeTypes,
      nextPuzzle.startingOrientations,
      nextPuzzle.width,
      nextPuzzle.height,
      nextPuzzle.entryRow,
      nextPuzzle.exitRow
    );
    prevConnectedCountRef.current = initEval.connectedCount;
  };

  const handleNewPuzzle = (tierOverride?: DifficultyTier) => {
    soundEngine.playButton();
    const tier = tierOverride ?? difficulty;
    if (tierOverride) setDifficulty(tierOverride);
    const seed =
      Math.floor(Date.now() % 1000000) + Math.floor(Math.random() * 997 + 13);
    resetToPuzzle(generateTankPuzzle(tier, seed));
  };

  const handleRetrySame = () => {
    soundEngine.playButton();
    resetToPuzzle(puzzle);
  };

  const evaluation = useMemo(
    () =>
      evaluateTankPath(
        puzzle.pipeTypes,
        rotations,
        puzzle.width,
        puzzle.height,
        puzzle.entryRow,
        puzzle.exitRow
      ),
    [puzzle, rotations]
  );

  // Smooth Tank 1 draining loop while playing & not paused
  useEffect(() => {
    if (outcome !== 'playing' || isPaused) return;
    lastTickRef.current = Date.now();

    const interval = window.setInterval(() => {
      const now = Date.now();
      const dtSec = Math.min(0.25, (now - lastTickRef.current) / 1000);
      lastTickRef.current = now;

      const drainPerSec = 100 / puzzle.drainSeconds;
      setElapsedSeconds((e) => e + dtSec);
      setWaterLeftPct((prev) => {
        const next = Math.max(0, prev - drainPerSec * dtSec);
        setTank1DisplayPct(next);
        if (next <= 0) {
          setOutcome('lost');
        }
        return next;
      });
    }, 60);

    return () => window.clearInterval(interval);
  }, [outcome, isPaused, puzzle.drainSeconds]);

  // Detect connection chimes & win condition
  useEffect(() => {
    if (outcome !== 'playing') return;

    if (evaluation.isConnectedToTank2 && !reportedWinRef.current) {
      reportedWinRef.current = true;
      const savedPct = Math.max(1, Math.round(waterLeftPct));
      setSavedWaterAtWin(savedPct);
      setOutcome('won');
      setHintIndex(null);
      soundEngine.playComplete();
      onWin(savedPct);
      return;
    }

    if (
      !evaluation.isConnectedToTank2 &&
      evaluation.connectedCount > prevConnectedCountRef.current
    ) {
      soundEngine.playConnect();
    }
    prevConnectedCountRef.current = evaluation.connectedCount;
  }, [
    evaluation.isConnectedToTank2,
    evaluation.connectedCount,
    outcome,
    waterLeftPct,
    onWin,
  ]);

  // Trigger flowing water celebration & transfer Tank 1 water into Tank 2 after final rotation
  useEffect(() => {
    if (outcome !== 'won') {
      setShowCelebration(false);
      return;
    }

    const startDelay = settings.animationsEnabled ? 180 : 0;
    const t1 = window.setTimeout(() => {
      setShowCelebration(true);
      // Animate water transferring smoothly from Tank 1 into Tank 2
      setTank1DisplayPct(0);
      setTank2DisplayPct(savedWaterAtWin);
    }, startDelay);

    return () => window.clearTimeout(t1);
  }, [outcome, savedWaterAtWin, settings.animationsEnabled]);

  // Clear hint once player rotates hinted cell into its solution orientation
  useEffect(() => {
    if (hintIndex !== null) {
      if (
        hasSameConnectivity(
          puzzle.pipeTypes[hintIndex],
          rotations[hintIndex],
          puzzle.solutionOrientations[hintIndex]
        )
      ) {
        setHintIndex(null);
      }
    }
  }, [hintIndex, rotations, puzzle]);

  const handleTileTap = (idx: number) => {
    if (outcome !== 'playing' || isPaused) return;
    soundEngine.unlock();
    soundEngine.playRotate();

    const prevSteps = rotations[idx];
    const nextSteps = prevSteps + 1;

    setRotations((prev) => {
      const next = [...prev];
      next[idx] = nextSteps;
      return next;
    });
    setHistory((prev) => [...prev, { index: idx, prevSteps, nextSteps }]);
    setMoves((m) => m + 1);
    onMoveRecorded();
  };

  const handleUndo = () => {
    if (history.length === 0 || outcome !== 'playing' || isPaused) return;
    soundEngine.playUndo();
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setRotations((prev) => {
      const next = [...prev];
      next[last.index] = last.prevSteps;
      return next;
    });
    setMoves((m) => Math.max(0, m - 1));
  };

  const handleHint = () => {
    if (outcome !== 'playing' || isPaused) return;

    // Prioritize a misaligned pipe along the Tank 1 -> Tank 2 solution route
    const candidates = puzzle.solutionPath.filter(
      (idx) =>
        !hasSameConnectivity(
          puzzle.pipeTypes[idx],
          rotations[idx],
          puzzle.solutionOrientations[idx]
        )
    );
    if (candidates.length === 0) return;

    const connectedCandidate = candidates.find((idx) => evaluation.connected[idx]);
    setHintIndex(connectedCandidate ?? candidates[0]);
    soundEngine.playHint();
    onHintUsed();
  };

  const secondsLeft = Math.ceil((waterLeftPct / 100) * puzzle.drainSeconds);
  const isLowWater = outcome === 'playing' && waterLeftPct <= 25;
  const entryTopPct = ((puzzle.entryRow + 0.5) / puzzle.height) * 100;
  const exitTopPct = ((puzzle.exitRow + 0.5) / puzzle.height) * 100;
  const entryIsOpenToTank1 = evaluation.connected[puzzle.entryRow * puzzle.width];
  const winningFlowActive = outcome === 'won' && showCelebration;

  const tankWidthClass = 'w-[62px] sm:w-[92px]';

  const renderWaterTank = (
    label: string,
    sublabel: string,
    fillPct: number,
    variant: 'source' | 'dest',
    spoutSide: 'right' | 'left'
  ) => {
    const clamped = Math.max(0, Math.min(100, fillPct));
    const isWarning = variant === 'source' && outcome === 'playing' && clamped <= 25;
    const isEmptyLost = variant === 'source' && outcome === 'lost';
    const isFilledWin = variant === 'dest' && outcome === 'won';

    const waterColorClass = isFilledWin
      ? 'bg-gradient-to-t from-teal-600 via-teal-500 to-cyan-400'
      : isWarning
      ? 'bg-gradient-to-t from-amber-600 via-amber-500 to-amber-400'
      : 'bg-gradient-to-t from-sky-600 via-sky-500 to-sky-400';

    const spoutTopPct = spoutSide === 'right' ? entryTopPct : exitTopPct;
    const spoutHasWater =
      spoutSide === 'right'
        ? clamped > 0.5 || winningFlowActive
        : winningFlowActive || evaluation.isConnectedToTank2;

    return (
      <div
        className={`relative shrink-0 flex flex-col items-center ${tankWidthClass}`}
        style={{ height: boardSizePx }}
      >
        {/* Top label above tank */}
        <div className="absolute -top-7 left-0 right-0 text-center leading-tight">
          <div className="text-[11px] sm:text-xs font-bold text-slate-800 whitespace-nowrap">
            {label}
          </div>
          <div
            className={`text-[10px] sm:text-[11px] font-mono-nums font-semibold whitespace-nowrap ${
              isWarning || isEmptyLost
                ? 'text-amber-700'
                : isFilledWin
                ? 'text-teal-700'
                : 'text-slate-500'
            }`}
          >
            {sublabel}
          </div>
        </div>

        {/* Glass Tank Body */}
        <div
          className={`relative w-full h-full rounded-2xl border-[3px] bg-white/90 overflow-hidden shadow-xs transition-colors duration-300 ${
            isEmptyLost
              ? 'border-rose-300'
              : isWarning
              ? 'border-amber-400'
              : isFilledWin
              ? 'border-teal-400'
              : 'border-slate-300'
          }`}
        >
          {/* Water Fill */}
          <div
            className={`absolute bottom-0 left-0 right-0 ${waterColorClass}`}
            style={{
              height: `${clamped}%`,
              transition:
                outcome === 'won' && settings.animationsEnabled
                  ? 'height 1100ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : outcome === 'playing'
                  ? 'height 80ms linear'
                  : 'none',
            }}
          >
            {/* Subtle animated surface crest when water is present */}
            {clamped > 2 && clamped < 99.5 && (
              <div className="absolute -top-[5px] left-0 w-[200%] h-[8px] flex animate-tank-wave opacity-80">
                <svg
                  viewBox="0 0 120 12"
                  preserveAspectRatio="none"
                  className="w-1/2 h-full"
                >
                  <path
                    d="M0 6 Q15 0 30 6 T60 6 T90 6 T120 6 L120 12 L0 12 Z"
                    fill={
                      isFilledWin
                        ? '#22D3EE'
                        : isWarning
                        ? '#FCD34D'
                        : '#7DD3FC'
                    }
                  />
                </svg>
                <svg
                  viewBox="0 0 120 12"
                  preserveAspectRatio="none"
                  className="w-1/2 h-full"
                >
                  <path
                    d="M0 6 Q15 0 30 6 T60 6 T90 6 T120 6 L120 12 L0 12 Z"
                    fill={
                      isFilledWin
                        ? '#22D3EE'
                        : isWarning
                        ? '#FCD34D'
                        : '#7DD3FC'
                    }
                  />
                </svg>
              </div>
            )}
          </div>

          {/* Subtle graduation ticks */}
          <div className="absolute inset-0 pointer-events-none flex flex-col justify-evenly px-1.5">
            {[75, 50, 25].map((mark) => (
              <div key={mark} className="w-2.5 h-px bg-slate-400/45" />
            ))}
          </div>

          {/* Centered Percentage Readout inside Tank */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span
              className={`font-mono-nums text-xs sm:text-sm font-bold px-1.5 py-0.5 rounded-md ${
                clamped >= 48
                  ? 'text-white bg-slate-900/20'
                  : 'text-slate-700 bg-white/75'
              }`}
            >
              {Math.round(clamped)}%
            </span>
          </div>
        </div>

        {/* Spout connector pipe aligned precisely with entryRow / exitRow */}
        <div
          className="absolute pointer-events-none py-2 sm:py-3 inset-y-0"
          style={{
            [spoutSide]: '-22px',
            width: '24px',
          }}
        >
          <div className="relative w-full h-full">
            <div
              className="absolute left-0 right-0 -translate-y-1/2"
              style={{ top: `${spoutTopPct}%` }}
            >
              <div
                className={`h-[18px] sm:h-[22px] w-full border-y-[3px] flex items-center overflow-hidden transition-colors duration-300 ${
                  winningFlowActive
                    ? 'bg-teal-500 border-emerald-700'
                    : spoutHasWater
                    ? 'bg-sky-500 border-sky-700'
                    : 'bg-slate-200 border-slate-400'
                }`}
              >
                {winningFlowActive && settings.animationsEnabled && (
                  <div className="w-full h-1.5 flex items-center justify-around">
                    <span className="w-2 h-1 rounded-full bg-white/90 animate-pulse" />
                    <span className="w-2 h-1 rounded-full bg-white/90 animate-pulse" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-dvh w-full flex flex-col bg-[#F4F6F9] text-slate-900 overflow-hidden select-none">
      {/* Header Bar */}
      <header className="w-full bg-white border-b border-slate-200/80 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButton();
              onBackToMenu();
            }}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Back to Main Menu"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <Droplets className="w-5 h-5 text-sky-600 shrink-0" />
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 whitespace-nowrap truncate">
              Tank Transfer
            </h1>
          </div>
        </div>

        {/* Difficulty Selector */}
        <div className="hidden md:flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0">
          {DIFFICULTY_TIERS.map((t) => (
            <button
              key={t.tier}
              type="button"
              onClick={() => handleNewPuzzle(t.tier)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                difficulty === t.tier
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.tier}
            </button>
          ))}
        </div>

        {/* Metrics & Quick Controls */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="text-right hidden sm:block">
            <div className="text-[11px] text-slate-500 font-medium leading-tight">
              Moves
            </div>
            <div className="font-mono-nums text-base font-bold text-slate-900 leading-tight">
              {moves}
            </div>
          </div>

          <div className="text-right hidden lg:block">
            <div className="text-[11px] text-slate-500 font-medium leading-tight">
              Wins
            </div>
            <div className="font-mono-nums text-base font-bold text-teal-700 leading-tight">
              {wins}
              {bestWaterPct !== null ? ` · Best ${bestWaterPct}%` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playButton();
              onToggleSound();
            }}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            aria-label={settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-400" />
            )}
          </button>

          <button
            type="button"
            onClick={handleRetrySame}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
            aria-label="Restart puzzle"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Refill</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 w-full flex flex-col items-center px-3 sm:px-6 pt-2 pb-1 gap-2 overflow-hidden">
        {/* Compact Status / Result Banner (fixed height prevents layout jumps) */}
        <div className="shrink-0 w-full max-w-2xl h-[54px] flex items-center justify-center">
          {outcome === 'won' && showCelebration ? (
            <div className="w-full h-full bg-white border border-teal-200 rounded-2xl px-3.5 sm:px-5 shadow-xs flex items-center justify-between gap-3 animate-completion-in">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
                    Connected! {savedWaterAtWin}% Water Saved
                  </h2>
                  <p className="text-xs text-slate-600 font-mono-nums truncate">
                    {moves} moves · {Math.round(elapsedSeconds)}s · Par{' '}
                    {puzzle.parMoves}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRetrySame}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  Replay
                </button>
                <button
                  type="button"
                  onClick={() => handleNewPuzzle()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>New Puzzle</span>
                </button>
              </div>
            </div>
          ) : outcome === 'lost' ? (
            <div className="w-full h-full bg-white border border-rose-200 rounded-2xl px-3.5 sm:px-5 shadow-xs flex items-center justify-between gap-3 animate-completion-in">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
                    Tank 1 Drained Empty
                  </h2>
                  <p className="text-xs text-slate-600 truncate">
                    Connect Tank 1 to Tank 2 before the water runs out.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRetrySame}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => handleNewPuzzle()}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  New
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[540px] flex flex-col justify-center gap-1.5">
              <div className="flex items-center justify-between text-xs font-medium">
                <span
                  className={
                    isLowWater
                      ? 'text-amber-700 font-semibold'
                      : isPaused
                      ? 'text-slate-700 font-semibold'
                      : 'text-slate-600'
                  }
                >
                  {isPaused
                    ? 'Paused — draining stopped'
                    : isLowWater
                    ? 'Tank 1 running low — connect to Tank 2!'
                    : 'Connect Tank 1 to Tank 2 before Tank 1 drains'}
                </span>
                <span className="font-mono-nums text-slate-600">
                  {secondsLeft}s left
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-colors duration-300 ${
                    isLowWater ? 'bg-amber-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${waterLeftPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Two Tanks + Central Grid Stage */}
        <div
          ref={boardContainerRef}
          className="flex-1 min-h-0 w-full flex items-center justify-center pt-5 overflow-hidden"
        >
          <div className="flex items-center justify-center gap-5 sm:gap-6">
            {/* Tank 1 (Full Source Tank, Slowly Draining) */}
            {renderWaterTank(
              'Tank 1',
              outcome === 'won'
                ? 'Transferred'
                : outcome === 'lost'
                ? 'Empty'
                : `${secondsLeft}s`,
              tank1DisplayPct,
              'source',
              'right'
            )}

            {/* Central Puzzle Board */}
            <div
              className={`relative bg-white p-2 sm:p-3 rounded-2xl shadow-sm border transition-colors duration-200 ${
                winningFlowActive
                  ? 'border-teal-300'
                  : outcome === 'lost'
                  ? 'border-rose-200'
                  : 'border-slate-200/90'
              } ${
                winningFlowActive && settings.animationsEnabled
                  ? 'animate-pipe-complete'
                  : ''
              }`}
              style={{
                width: boardSizePx,
                height: boardSizePx,
              }}
            >
              {/* Tank 1 Entry Collar */}
              <div
                className="absolute inset-y-0 -left-1.5 w-2 py-2 sm:py-3 pointer-events-none"
                aria-hidden="true"
              >
                <div className="relative w-full h-full">
                  <div
                    className={`absolute left-0 right-0 h-6 sm:h-7 -translate-y-1/2 rounded-l-sm ${
                      winningFlowActive
                        ? 'bg-teal-600'
                        : entryIsOpenToTank1
                        ? 'bg-sky-600'
                        : 'bg-slate-400'
                    }`}
                    style={{ top: `${entryTopPct}%` }}
                  />
                </div>
              </div>

              {/* Tank 2 Exit Collar */}
              <div
                className="absolute inset-y-0 -right-1.5 w-2 py-2 sm:py-3 pointer-events-none"
                aria-hidden="true"
              >
                <div className="relative w-full h-full">
                  <div
                    className={`absolute left-0 right-0 h-6 sm:h-7 -translate-y-1/2 rounded-r-sm ${
                      winningFlowActive
                        ? 'bg-teal-600'
                        : evaluation.isConnectedToTank2
                        ? 'bg-sky-600'
                        : 'bg-slate-400'
                    }`}
                    style={{ top: `${exitTopPct}%` }}
                  />
                </div>
              </div>

              <div
                className="w-full h-full grid gap-1 sm:gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${puzzle.width}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${puzzle.height}, minmax(0, 1fr))`,
                }}
              >
                {puzzle.pipeTypes.map((type, idx) => {
                  const isConnected = evaluation.connected[idx];
                  const isOnWinPath =
                    outcome === 'won' && evaluation.onWinningPath[idx];
                  const isHinted = hintIndex === idx;

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleTileTap(idx)}
                      disabled={outcome !== 'playing' || isPaused}
                      className={`relative w-full h-full rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                        isOnWinPath
                          ? 'bg-teal-50/85 cursor-default'
                          : outcome !== 'playing'
                          ? 'bg-slate-100/75 cursor-default opacity-85'
                          : isHinted
                          ? 'bg-amber-50 ring-2 ring-amber-400 cursor-pointer'
                          : isConnected
                          ? 'bg-sky-50/65 hover:bg-sky-50 active:scale-[0.97] cursor-pointer'
                          : 'bg-slate-100/75 hover:bg-slate-100 active:scale-[0.97] cursor-pointer'
                      }`}
                      aria-label={`Pipe cell ${idx + 1}, ${type}`}
                    >
                      {isHinted && (
                        <div className="absolute inset-0">
                          <PipeSvg
                            type={type}
                            rotationSteps={puzzle.solutionOrientations[idx]}
                            isConnected={false}
                            isSolved={false}
                            animationsEnabled={false}
                            isGhostHint={true}
                          />
                        </div>
                      )}

                      <PipeSvg
                        type={type}
                        rotationSteps={rotations[idx] ?? 0}
                        isConnected={isConnected && outcome !== 'lost'}
                        isSolved={isOnWinPath}
                        showFlowAnimation={isOnWinPath && showCelebration}
                        flowDistance={evaluation.distances[idx]}
                        flowFromDir={evaluation.flowFromDir[idx]}
                        animationsEnabled={settings.animationsEnabled}
                        unmatchedPorts={
                          isOnWinPath || outcome === 'lost'
                            ? undefined
                            : evaluation.unmatchedPorts[idx]
                        }
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tank 2 (Empty Destination Tank, Fills on Connection) */}
            {renderWaterTank(
              'Tank 2',
              outcome === 'won' ? 'Filled' : 'Empty',
              tank2DisplayPct,
              'dest',
              'left'
            )}
          </div>
        </div>
      </main>

      {/* Bottom Control Bar */}
      <footer className="w-full bg-white border-t border-slate-200/80 px-4 sm:px-6 py-2.5 flex items-center justify-center gap-2.5 sm:gap-4 shrink-0">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0 || outcome !== 'playing' || isPaused}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none text-slate-800 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer min-h-[42px]"
        >
          <Undo2 className="w-4 h-4" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={outcome !== 'playing' || isPaused}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer min-h-[42px] disabled:opacity-40 disabled:pointer-events-none ${
            hintIndex !== null
              ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
          }`}
        >
          <Lightbulb className="w-4 h-4" />
          <span>Hint</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (outcome !== 'playing') return;
            soundEngine.playButton();
            setIsPaused((p) => !p);
          }}
          disabled={outcome !== 'playing'}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none text-slate-800 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer min-h-[42px]"
        >
          {isPaused ? (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleRetrySame}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer min-h-[42px]"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={() => handleNewPuzzle()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer min-h-[42px]"
        >
          <Shuffle className="w-4 h-4" />
          <span>New Puzzle</span>
        </button>
      </footer>
    </div>
  );
};
