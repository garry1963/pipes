import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  Play,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  DIFFICULTY_TIERS,
  generatePuzzleForDifficulty,
} from '../data/levels';
import { evaluateBoard } from '../engine/pipeLogic';
import {
  DifficultyTier,
  GameSettings,
  LevelDefinition,
  SavedPuzzle,
} from '../types/game';
import { PipeSvg } from './PipeSvg';

interface PuzzleBankScreenProps {
  savedPuzzles: SavedPuzzle[];
  settings: GameSettings;
  onGenerateAndPlay: (puzzle: LevelDefinition) => void;
  onSaveToBank: (puzzle: LevelDefinition) => SavedPuzzle;
  onPlayBankPuzzle: (puzzle: SavedPuzzle) => void;
  onDeleteBankPuzzle: (bankId: string) => void;
  onBack: () => void;
}

export const PuzzleBankScreen: React.FC<PuzzleBankScreenProps> = ({
  savedPuzzles,
  settings,
  onGenerateAndPlay,
  onSaveToBank,
  onPlayBankPuzzle,
  onDeleteBankPuzzle,
  onBack,
}) => {
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<DifficultyTier>('Medium');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [seedCounter, setSeedCounter] = useState<number>(() =>
    Math.floor(Date.now() % 1000000)
  );
  const [generatedPuzzle, setGeneratedPuzzle] = useState<LevelDefinition>(() =>
    generatePuzzleForDifficulty('Medium', Math.floor(Date.now() % 1000000), 'Custom Medium')
  );
  const [justSaved, setJustSaved] = useState<boolean>(false);

  const previewEval = useMemo(
    () =>
      evaluateBoard(
        generatedPuzzle.pipeTypes,
        generatedPuzzle.startingOrientations,
        generatedPuzzle.width,
        generatedPuzzle.height,
        generatedPuzzle.sourceIndex
      ),
    [generatedPuzzle]
  );

  const handleGenerate = (tierOverride?: DifficultyTier) => {
    soundEngine.playButton();
    const tier = tierOverride ?? selectedDifficulty;
    const nextSeed = seedCounter + Math.floor(Math.random() * 997 + 17);
    setSeedCounter(nextSeed);
    const label = customTitle.trim() || `${tier} Custom #${(nextSeed % 900) + 100}`;
    setGeneratedPuzzle(generatePuzzleForDifficulty(tier, nextSeed, label));
    setJustSaved(false);
  };

  const handleSaveCurrent = () => {
    soundEngine.playHint();
    const toSave: LevelDefinition = {
      ...generatedPuzzle,
      title: customTitle.trim() || generatedPuzzle.title,
    };
    onSaveToBank(toSave);
    setJustSaved(true);
  };

  const tierColors: Record<DifficultyTier, string> = {
    Beginner: 'text-sky-700',
    Easy: 'text-emerald-700',
    Medium: 'text-amber-700',
    Hard: 'text-orange-700',
    Expert: 'text-indigo-700',
  };

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900 flex flex-col">
      <header className="w-full bg-white border-b border-slate-200/80 px-5 sm:px-8 py-4 flex items-center justify-between gap-4 sticky top-0 z-20">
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
              Puzzle Generator & Bank
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Create puzzles of any difficulty and save them to your personal bank
            </p>
          </div>
        </div>
      </header>

      <main className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Puzzle Generator */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Generate New Puzzle
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Choose a difficulty level and preview your generated board.
            </p>
          </div>

          {/* Difficulty Segmented Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              Difficulty Level
            </label>
            <div className="grid grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-xl">
              {DIFFICULTY_TIERS.map((t) => (
                <button
                  key={t.tier}
                  type="button"
                  onClick={() => {
                    setSelectedDifficulty(t.tier);
                    handleGenerate(t.tier);
                  }}
                  className={`py-2 px-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-center ${
                    selectedDifficulty === t.tier
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <div>{t.tier}</div>
                  <div className="text-[11px] font-mono-nums text-slate-500">
                    {t.gridLabel}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Optional Name Input */}
          <div>
            <label
              htmlFor="custom-puzzle-name"
              className="block text-xs font-semibold text-slate-600 mb-1.5"
            >
              Puzzle Name (optional)
            </label>
            <input
              id="custom-puzzle-name"
              type="text"
              maxLength={32}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={generatedPuzzle.title}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm text-slate-900"
            />
          </div>

          {/* Live Mini Board Preview */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>
                {generatedPuzzle.difficulty} · {generatedPuzzle.width} ×{' '}
                {generatedPuzzle.height}
              </span>
              <span className="font-mono-nums">
                Par {generatedPuzzle.parMoves} moves
              </span>
            </div>

            <div
              className="w-full max-w-[230px] aspect-square bg-white p-2 rounded-xl border border-slate-200 grid gap-1"
              style={{
                gridTemplateColumns: `repeat(${generatedPuzzle.width}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${generatedPuzzle.height}, minmax(0, 1fr))`,
              }}
            >
              {generatedPuzzle.pipeTypes.map((type, idx) => (
                <div
                  key={idx}
                  className={`rounded-md ${
                    previewEval.connected[idx] ? 'bg-sky-50' : 'bg-slate-100/80'
                  }`}
                >
                  <PipeSvg
                    type={type}
                    rotationSteps={generatedPuzzle.startingOrientations[idx]}
                    isConnected={previewEval.connected[idx]}
                    isSolved={false}
                    isSource={idx === generatedPuzzle.sourceIndex}
                    animationsEnabled={settings.animationsEnabled}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleGenerate()}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4" />
                <span>Generate New</span>
              </button>

              <button
                type="button"
                onClick={handleSaveCurrent}
                disabled={justSaved}
                className={`inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap ${
                  justSaved
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                    : 'bg-white border border-slate-200 hover:bg-slate-50 text-slate-800'
                }`}
              >
                {justSaved ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Saved to Bank</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4 text-sky-600" />
                    <span>Save to Bank</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playButton();
                onGenerateAndPlay({
                  ...generatedPuzzle,
                  title: customTitle.trim() || generatedPuzzle.title,
                });
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 active:scale-[0.99] text-white font-semibold text-sm sm:text-base transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play Generated Puzzle</span>
            </button>
          </div>
        </section>

        {/* Right Column: Saved Puzzle Bank */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Saved Puzzle Bank
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 font-mono-nums">
                {savedPuzzles.length} saved{' '}
                {savedPuzzles.length === 1 ? 'puzzle' : 'puzzles'}
              </p>
            </div>
          </div>

          {savedPuzzles.length === 0 ? (
            <div className="py-12 px-6 rounded-2xl bg-slate-50 border border-slate-200/70 text-center">
              <p className="text-sm font-semibold text-slate-700 mb-1">
                Your Puzzle Bank is empty
              </p>
              <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
                Generate a puzzle on the left and click Save to Bank, or save
                any generated puzzle right from the game board.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {savedPuzzles.map((item) => (
                <div
                  key={item.bankId}
                  className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-colors ${
                    item.completed
                      ? 'bg-emerald-50/35 border-emerald-200'
                      : 'bg-slate-50/70 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-bold text-base text-slate-900 truncate">
                          {item.title}
                        </h3>
                        {item.completed && (
                          <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            tierColors[item.difficulty]
                          }`}
                        >
                          {item.difficulty}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-nums">
                          {item.width}×{item.height}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-nums">
                          {item.bestMoves !== null
                            ? `Best ${item.bestMoves}`
                            : `Par ${item.parMoves}`}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playButton();
                        onDeleteBankPuzzle(item.bankId);
                      }}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      aria-label={`Delete ${item.title}`}
                      title="Delete saved puzzle"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButton();
                      onPlayBankPuzzle(item);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 text-sky-600 fill-current" />
                    <span>{item.completed ? 'Play Again' : 'Play Puzzle'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
