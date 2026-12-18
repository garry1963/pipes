import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { evaluateBoard, hasSameConnectivity } from '../engine/pipeLogic';
import { GameSettings, LevelDefinition, MoveRecord, PlayMode } from '../types/game';
import { PipeSvg } from './PipeSvg';

interface GameBoardProps {
  level: LevelDefinition;
  playMode: PlayMode;
  bestMoves: number | null;
  hasNextLevel: boolean;
  isSavedToBank?: boolean;
  settings: GameSettings;
  onToggleSound: () => void;
  onBackToMenu: () => void;
  onOpenLevels: () => void;
  onOpenPuzzleBank: () => void;
  onOpenTutorial: () => void;
  onSaveToBank?: () => void;
  onMoveRecorded: () => void;
  onHintUsed: () => void;
  onLevelSolved: (moves: number) => void;
  onNextLevel: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  level,
  playMode,
  bestMoves,
  hasNextLevel,
  isSavedToBank = false,
  settings,
  onToggleSound,
  onBackToMenu,
  onOpenLevels,
  onOpenPuzzleBank,
  onOpenTutorial,
  onSaveToBank,
  onMoveRecorded,
  onHintUsed,
  onLevelSolved,
  onNextLevel,
}) => {
  const [rotations, setRotations] = useState<number[]>(() => [
    ...level.startingOrientations,
  ]);
  const [history, setHistory] = useState<MoveRecord[]>([]);
  const [moves, setMoves] = useState<number>(0);
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const [hasReportedSolve, setHasReportedSolve] = useState<boolean>(false);
  const [showCelebration, setShowCelebration] = useState<boolean>(false);
  const [showPauseModal, setShowPauseModal] = useState<boolean>(false);

  const prevConnectedCountRef = useRef<number>(0);

  // Reset board state whenever level ID changes
  useEffect(() => {
    setRotations([...level.startingOrientations]);
    setHistory([]);
    setMoves(0);
    setHintIndex(null);
    setHasReportedSolve(false);
    setShowCelebration(false);
    setShowPauseModal(false);
    const initialEval = evaluateBoard(
      level.pipeTypes,
      level.startingOrientations,
      level.width,
      level.height,
      level.sourceIndex
    );
    prevConnectedCountRef.current = initialEval.connectedCount;
  }, [level]);

  const evaluation = useMemo(
    () =>
      evaluateBoard(
        level.pipeTypes,
        rotations,
        level.width,
        level.height,
        level.sourceIndex
      ),
    [level, rotations]
  );

  // Detect puzzle completion & connection chimes; delay visual pulse until final 90° rotation lands
  useEffect(() => {
    if (evaluation.isSolved && !hasReportedSolve) {
      setHasReportedSolve(true);
      setHintIndex(null);
      soundEngine.playComplete();
      onLevelSolved(moves);
    } else if (
      !evaluation.isSolved &&
      evaluation.connectedCount > prevConnectedCountRef.current
    ) {
      soundEngine.playConnect();
    }
    prevConnectedCountRef.current = evaluation.connectedCount;
  }, [evaluation.isSolved, evaluation.connectedCount, hasReportedSolve, moves, onLevelSolved]);

  useEffect(() => {
    if (!evaluation.isSolved) {
      setShowCelebration(false);
      return;
    }
    if (!settings.animationsEnabled) {
      setShowCelebration(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowCelebration(true);
    }, 175);
    return () => window.clearTimeout(timer);
  }, [evaluation.isSolved, settings.animationsEnabled]);

  // Clear active hint automatically if the hinted tile reaches its solution connectivity
  useEffect(() => {
    if (hintIndex !== null) {
      if (
        hasSameConnectivity(
          level.pipeTypes[hintIndex],
          rotations[hintIndex],
          level.solutionOrientations[hintIndex]
        )
      ) {
        setHintIndex(null);
      }
    }
  }, [hintIndex, rotations, level]);

  const handleTileTap = (idx: number) => {
    if (evaluation.isSolved || showPauseModal) return;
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
    if (history.length === 0 || evaluation.isSolved) return;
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

  const handleReset = () => {
    soundEngine.playButton();
    setRotations([...level.startingOrientations]);
    setHistory([]);
    setMoves(0);
    setHintIndex(null);
    setHasReportedSolve(false);
    setShowCelebration(false);
    const initialEval = evaluateBoard(
      level.pipeTypes,
      level.startingOrientations,
      level.width,
      level.height,
      level.sourceIndex
    );
    prevConnectedCountRef.current = initialEval.connectedCount;
  };

  const handleHint = () => {
    if (evaluation.isSolved) return;

    // Prefer a misaligned tile currently connected to or adjacent to the active network
    const candidates: number[] = [];
    for (let i = 0; i < level.pipeTypes.length; i++) {
      if (
        !hasSameConnectivity(
          level.pipeTypes[i],
          rotations[i],
          level.solutionOrientations[i]
        )
      ) {
        candidates.push(i);
      }
    }

    if (candidates.length === 0) return;

    // Pick a connected mismatched tile first (often leaking), else first candidate
    const connectedMismatch = candidates.find((i) => evaluation.connected[i]);
    const target = connectedMismatch ?? candidates[0];

    setHintIndex(target);
    soundEngine.playHint();
    onHintUsed();
  };

  const tierColors: Record<string, string> = {
    Beginner: 'text-sky-700',
    Easy: 'text-emerald-700',
    Medium: 'text-amber-700',
    Hard: 'text-orange-700',
    Expert: 'text-indigo-700',
  };

  const progressPct = Math.round(
    (evaluation.connectedCount / evaluation.totalPipes) * 100
  );

  return (
    <div className="h-dvh w-full flex flex-col bg-[#F4F6F9] text-slate-900 overflow-hidden select-none">
      {/* Top Information Bar */}
      <header className="w-full bg-white border-b border-slate-200/80 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButton();
              setShowPauseModal(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.98] text-slate-700 font-semibold text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Pause and Menu"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu</span>
          </button>

          <div className="h-6 w-px bg-slate-200 hidden sm:block" />

          <div className="flex items-baseline gap-2.5 truncate">
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 whitespace-nowrap">
              {playMode === 'daily'
                ? 'Daily Challenge'
                : playMode === 'weekly'
                ? 'Weekly Challenge'
                : playMode === 'generated' || playMode === 'bank'
                ? level.title
                : `Level ${level.id}`}
            </h1>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span
              className={`text-sm font-semibold whitespace-nowrap ${
                tierColors[level.difficulty] ?? 'text-slate-600'
              }`}
            >
              {level.difficulty}
            </span>
            <span className="text-slate-300 hidden md:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-sm text-slate-500 font-medium hidden md:inline truncate">
              {playMode === 'campaign'
                ? level.title
                : `${level.width}×${level.height}`}
            </span>
          </div>
        </div>

        {/* Center/Right Metrics & Quick Controls */}
        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
          <div className="flex items-center gap-4 text-sm">
            <div className="text-right">
              <div className="text-xs text-slate-500 font-medium leading-tight">
                Moves
              </div>
              <div className="font-mono-nums text-base sm:text-lg font-bold text-slate-900 leading-tight">
                {moves}
              </div>
            </div>

            {bestMoves !== null && (
              <div className="text-right hidden sm:block">
                <div className="text-xs text-slate-500 font-medium leading-tight">
                  Best
                </div>
                <div className="font-mono-nums text-base sm:text-lg font-semibold text-emerald-700 leading-tight">
                  {bestMoves}
                </div>
              </div>
            )}

            <div className="text-right hidden md:block">
              <div className="text-xs text-slate-500 font-medium leading-tight">
                Connected
              </div>
              <div className="font-mono-nums text-base sm:text-lg font-semibold text-sky-700 leading-tight">
                {evaluation.connectedCount}/{evaluation.totalPipes}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playButton();
                onToggleSound();
              }}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              aria-label={settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
              title={settings.soundEnabled ? 'Sound On' : 'Sound Off'}
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playButton();
                onOpenTutorial();
              }}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer hidden sm:inline-flex"
              aria-label="How to Play"
              title="How to Play"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {onSaveToBank && (playMode === 'generated' || playMode === 'daily' || playMode === 'weekly') && (
              <button
                type="button"
                onClick={() => {
                  if (isSavedToBank) return;
                  soundEngine.playHint();
                  onSaveToBank();
                }}
                disabled={isSavedToBank}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-colors whitespace-nowrap ${
                  isSavedToBank
                    ? 'bg-emerald-50 text-emerald-700 cursor-default'
                    : 'bg-sky-50 hover:bg-sky-100 text-sky-700 cursor-pointer'
                }`}
                aria-label={isSavedToBank ? 'Saved to Puzzle Bank' : 'Save to Puzzle Bank'}
              >
                {isSavedToBank ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span className="hidden sm:inline">Saved</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4" />
                    <span className="hidden sm:inline">Save to Bank</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
              aria-label="Restart level"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          </div>
        </div>
      </header>

      {/* Central Puzzle Area */}
      <main className="flex-1 min-h-0 w-full flex flex-col items-center px-4 py-2 sm:py-3 gap-2 overflow-hidden">
        {/* Fixed-height status / completion bar (prevents any layout shift on solve) */}
        <div className="shrink-0 w-full max-w-2xl h-[54px] flex items-center justify-center">
          {showCelebration ? (
            <div className="w-full h-full bg-white border border-emerald-200 rounded-2xl px-3.5 sm:px-5 shadow-xs flex items-center justify-between gap-3 animate-completion-in">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
                    {playMode === 'daily'
                      ? 'Daily Challenge Completed'
                      : playMode === 'weekly'
                      ? 'Weekly Challenge Completed'
                      : playMode === 'generated' || playMode === 'bank'
                      ? `${level.title} Completed`
                      : `Level ${level.id} Completed`}
                  </h2>
                  <p className="text-xs text-slate-600 font-mono-nums truncate">
                    {moves} {moves === 1 ? 'move' : 'moves'}
                    {bestMoves !== null ? ` · Best ${bestMoves}` : ''}
                    {` · Par ${level.parMoves}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  Replay
                </button>
                {playMode === 'campaign' && hasNextLevel ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButton();
                      onNextLevel();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-semibold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer"
                  >
                    <span>Next Level</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : playMode === 'generated' || playMode === 'bank' ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButton();
                      onOpenPuzzleBank();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Puzzle Bank</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButton();
                      onBackToMenu();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Main Menu</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[540px] flex flex-col justify-center gap-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                <span>
                  {evaluation.isSolved
                    ? 'Network complete'
                    : 'Tap any pipe to rotate clockwise'}
                </span>
                <span className="font-mono-nums">{progressPct}% linked</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    evaluation.isSolved ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Auto-scaling container-query puzzle wrapper guarantees full header + footer visibility */}
        <div
          className="flex-1 min-h-0 w-full flex items-center justify-center"
          style={{ containerType: 'size' }}
        >
          <div
            className={`relative bg-white p-2 sm:p-3 rounded-2xl shadow-sm border transition-colors duration-200 ${
              showCelebration
                ? 'border-emerald-300'
                : 'border-slate-200/90'
            } ${
              showCelebration && settings.animationsEnabled
                ? 'animate-pipe-complete'
                : ''
            }`}
            style={{
              width: 'min(100cqw, 100cqh, 560px)',
              height: 'min(100cqw, 100cqh, 560px)',
            }}
          >
            <div
              className="w-full h-full grid gap-1 sm:gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${level.width}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${level.height}, minmax(0, 1fr))`,
              }}
            >
              {level.pipeTypes.map((type, idx) => {
                const isConnected = evaluation.connected[idx];
                const isSource = idx === level.sourceIndex;
                const isHinted = hintIndex === idx;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleTileTap(idx)}
                    disabled={evaluation.isSolved}
                    className={`relative w-full h-full rounded-xl transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      evaluation.isSolved
                        ? 'bg-emerald-50/70 cursor-default'
                        : isHinted
                        ? 'bg-amber-50 ring-2 ring-amber-400 cursor-pointer'
                        : isConnected
                        ? 'bg-sky-50/60 hover:bg-sky-50 active:scale-[0.97] cursor-pointer'
                        : 'bg-slate-100/75 hover:bg-slate-100 active:scale-[0.97] cursor-pointer'
                    }`}
                    aria-label={`Pipe cell ${idx + 1}, ${type}${
                      isSource ? ', water source' : ''
                    }${isConnected ? ', connected' : ''}`}
                  >
                    {/* Ghost solution preview when hinted */}
                    {isHinted && (
                      <div className="absolute inset-0">
                        <PipeSvg
                          type={type}
                          rotationSteps={level.solutionOrientations[idx]}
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
                      isConnected={isConnected}
                      isSolved={evaluation.isSolved}
                      showFlowAnimation={showCelebration}
                      flowDistance={evaluation.distances[idx]}
                      flowFromDir={evaluation.flowFromDir[idx]}
                      isSource={isSource}
                      animationsEnabled={settings.animationsEnabled}
                      unmatchedPorts={evaluation.unmatchedPorts[idx]}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Control Bar */}
      <footer className="w-full bg-white border-t border-slate-200/80 px-4 sm:px-8 py-2.5 flex items-center justify-center gap-3 sm:gap-5 shrink-0">
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0 || evaluation.isSolved}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none text-slate-800 font-semibold text-sm sm:text-base transition-colors whitespace-nowrap cursor-pointer min-h-[44px]"
        >
          <Undo2 className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          onClick={handleHint}
          disabled={evaluation.isSolved}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm sm:text-base transition-colors whitespace-nowrap cursor-pointer min-h-[44px] disabled:opacity-40 disabled:pointer-events-none ${
            hintIndex !== null
              ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
          }`}
        >
          <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Hint</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm sm:text-base transition-colors whitespace-nowrap cursor-pointer min-h-[44px]"
        >
          <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>Reset Puzzle</span>
        </button>

        {playMode === 'campaign' && evaluation.isSolved && hasNextLevel && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playButton();
              onNextLevel();
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm sm:text-base transition-colors whitespace-nowrap cursor-pointer min-h-[44px]"
          >
            <span>Next Level</span>
            <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        )}
      </footer>

      {/* Pause / Menu Modal */}
      {showPauseModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-6">
            <h2 className="font-display text-2xl font-bold text-slate-900 mb-1">
              Game Paused
            </h2>
            <p className="text-sm text-slate-500 mb-6">
              {playMode === 'campaign'
                ? `Level ${level.id} · ${level.difficulty} · ${level.title}`
                : `${level.difficulty} · ${level.title}`}
            </p>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButton();
                  setShowPauseModal(false);
                }}
                className="w-full py-3.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-base transition-colors cursor-pointer"
              >
                Resume Puzzle
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPauseModal(false);
                  handleReset();
                }}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-base transition-colors cursor-pointer"
              >
                Restart Level
              </button>

              {(playMode === 'generated' || playMode === 'bank') && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButton();
                    setShowPauseModal(false);
                    onOpenPuzzleBank();
                  }}
                  className="w-full py-3.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-base transition-colors cursor-pointer"
                >
                  Puzzle Bank
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playButton();
                  setShowPauseModal(false);
                  onOpenLevels();
                }}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-base transition-colors cursor-pointer"
              >
                Level Selection
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playButton();
                  setShowPauseModal(false);
                  onBackToMenu();
                }}
                className="w-full py-3.5 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-base transition-colors cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
