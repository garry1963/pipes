import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { TUTORIAL_MINI_LEVEL } from '../data/levels';
import { evaluateBoard, hasSameConnectivity } from '../engine/pipeLogic';
import { GameSettings, PipeType } from '../types/game';
import { PipeSvg } from './PipeSvg';

interface HowToPlayProps {
  settings: GameSettings;
  onBack: () => void;
  onStartPlaying: () => void;
}

const STAGE_TITLES = [
  '1. The Pipe Grid',
  '2. Tap a Pipe',
  '3. 90° Clockwise Rotation',
  '4. Matching Pipe Openings',
  '5. Connect the Network',
  '6. Try a Practice Puzzle',
];

export const HowToPlay: React.FC<HowToPlayProps> = ({
  settings,
  onBack,
  onStartPlaying,
}) => {
  const [stage, setStage] = useState<number>(0);

  // Stage 2 & 3 interactive single-tile rotation
  const [singleRot, setSingleRot] = useState<number>(0);

  // Stage 4 interactive 2-tile match
  const [pairRots, setPairRots] = useState<[number, number]>([1, 2]);

  // Stage 5 interactive 3-tile network
  const [trioRots, setTrioRots] = useState<[number, number, number]>([1, 0, 2]);

  // Stage 6 full 3x3 tutorial mini-puzzle
  const [miniRots, setMiniRots] = useState<number[]>([
    ...TUTORIAL_MINI_LEVEL.startingOrientations,
  ]);

  const pairEval = useMemo(
    () => evaluateBoard(['end', 'end'], pairRots, 2, 1, 0),
    [pairRots]
  );

  const trioEval = useMemo(
    () => evaluateBoard(['end', 'straight', 'end'], trioRots, 3, 1, 0),
    [trioRots]
  );

  const miniEval = useMemo(
    () =>
      evaluateBoard(
        TUTORIAL_MINI_LEVEL.pipeTypes,
        miniRots,
        TUTORIAL_MINI_LEVEL.width,
        TUTORIAL_MINI_LEVEL.height,
        TUTORIAL_MINI_LEVEL.sourceIndex
      ),
    [miniRots]
  );

  const stage4Match = hasSameConnectivity('end', pairRots[1], 3);

  const goStage = (next: number) => {
    soundEngine.playButton();
    setStage(next);
  };

  const renderStageVisual = () => {
    switch (stage) {
      case 0: {
        // Stage 1: Introduce the pipe puzzle grid & pipe types
        const sampleTypes: PipeType[] = ['end', 'straight', 'elbow', 'tee', 'cross'];
        const labels = ['End-Cap', 'Straight', 'Elbow', 'T-Junction', 'Cross'];
        return (
          <div className="flex flex-col items-center gap-6">
            <div className="grid grid-cols-5 gap-3 w-full max-w-lg">
              {sampleTypes.map((t, i) => (
                <div
                  key={t}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-col items-center gap-2"
                >
                  <div className="w-16 h-16">
                    <PipeSvg
                      type={t}
                      rotationSteps={0}
                      isConnected={true}
                      isSolved={false}
                      animationsEnabled={settings.animationsEnabled}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-700 text-center">
                    {labels[i]}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-sm text-slate-600 text-center max-w-md">
              Every grid holds a mix of pipe shapes. The valve marker shows
              where water enters the network.
            </p>
          </div>
        );
      }

      case 1:
      case 2: {
        // Stage 2 & 3: Tap to rotate 90° clockwise
        const angleLabel = `${((singleRot % 4) * 90)}°`;
        return (
          <div className="flex flex-col items-center gap-5">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playRotate();
                setSingleRot((r) => r + 1);
              }}
              className="w-36 h-36 rounded-3xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-300 p-3 active:scale-[0.97] transition-all cursor-pointer shadow-xs"
              aria-label="Tap to rotate pipe"
            >
              <PipeSvg
                type="elbow"
                rotationSteps={singleRot}
                isConnected={true}
                isSolved={false}
                animationsEnabled={settings.animationsEnabled}
              />
            </button>
            <div className="text-sm font-semibold text-slate-700 font-mono-nums">
              Current rotation: {angleLabel} · Tap to rotate +90° clockwise
            </div>
          </div>
        );
      }

      case 3: {
        // Stage 4: Matching pipe openings connect
        return (
          <div className="flex flex-col items-center gap-5">
            <div className="grid grid-cols-2 gap-2 p-3 bg-slate-100 rounded-2xl border border-slate-200">
              {(['end', 'end'] as PipeType[]).map((type, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playRotate();
                    setPairRots((prev) => {
                      const next: [number, number] = [...prev] as [number, number];
                      next[idx] = next[idx] + 1;
                      return next;
                    });
                  }}
                  className={`w-28 h-28 rounded-2xl transition-colors cursor-pointer ${
                    pairEval.isSolved
                      ? 'bg-emerald-50'
                      : pairEval.connected[idx]
                      ? 'bg-sky-50'
                      : 'bg-white'
                  }`}
                >
                  <PipeSvg
                    type={type}
                    rotationSteps={pairRots[idx]}
                    isConnected={pairEval.connected[idx]}
                    isSolved={pairEval.isSolved}
                    showFlowAnimation={pairEval.isSolved}
                    flowDistance={pairEval.distances[idx]}
                    flowFromDir={pairEval.flowFromDir[idx]}
                    isSource={idx === 0}
                    animationsEnabled={settings.animationsEnabled}
                    unmatchedPorts={pairEval.unmatchedPorts[idx]}
                  />
                </button>
              ))}
            </div>
            <p className="text-sm font-medium text-slate-700 text-center max-w-md">
              {pairEval.isSolved && stage4Match
                ? 'Connected! Both openings align and water flows across.'
                : 'Tap the right pipe until its opening faces left to meet the source pipe.'}
            </p>
          </div>
        );
      }

      case 4: {
        // Stage 5: Connect a complete 3-tile network
        return (
          <div className="flex flex-col items-center gap-5">
            <div className="grid grid-cols-3 gap-2 p-3 bg-slate-100 rounded-2xl border border-slate-200">
              {(['end', 'straight', 'end'] as PipeType[]).map((type, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playRotate();
                    setTrioRots((prev) => {
                      const next = [...prev] as [number, number, number];
                      next[idx] = next[idx] + 1;
                      return next;
                    });
                  }}
                  className={`w-24 h-24 rounded-2xl transition-colors cursor-pointer ${
                    trioEval.isSolved
                      ? 'bg-emerald-50'
                      : trioEval.connected[idx]
                      ? 'bg-sky-50'
                      : 'bg-white'
                  }`}
                >
                  <PipeSvg
                    type={type}
                    rotationSteps={trioRots[idx]}
                    isConnected={trioEval.connected[idx]}
                    isSolved={trioEval.isSolved}
                    showFlowAnimation={trioEval.isSolved}
                    flowDistance={trioEval.distances[idx]}
                    flowFromDir={trioEval.flowFromDir[idx]}
                    isSource={idx === 0}
                    animationsEnabled={settings.animationsEnabled}
                    unmatchedPorts={trioEval.unmatchedPorts[idx]}
                  />
                </button>
              ))}
            </div>
            <p className="text-sm font-medium text-slate-700 text-center max-w-md">
              {trioEval.isSolved
                ? 'Complete network! Notice how the whole circuit turns emerald when zero open ends remain.'
                : 'Rotate the middle straight pipe and end-cap so every opening links cleanly.'}
            </p>
          </div>
        );
      }

      default: {
        // Stage 6: Real playable 3x3 tutorial puzzle
        return (
          <div className="flex flex-col items-center gap-4">
            <div className="w-[260px] h-[260px] bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-3 grid-rows-3 gap-1.5">
              {TUTORIAL_MINI_LEVEL.pipeTypes.map((type, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={miniEval.isSolved}
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playRotate();
                    setMiniRots((prev) => {
                      const next = [...prev];
                      next[idx] = next[idx] + 1;
                      if (
                        evaluateBoard(
                          TUTORIAL_MINI_LEVEL.pipeTypes,
                          next,
                          3,
                          3,
                          TUTORIAL_MINI_LEVEL.sourceIndex
                        ).isSolved
                      ) {
                        soundEngine.playComplete();
                      }
                      return next;
                    });
                  }}
                  className={`rounded-xl transition-colors ${
                    miniEval.isSolved
                      ? 'bg-emerald-50 cursor-default'
                      : miniEval.connected[idx]
                      ? 'bg-sky-50 hover:bg-sky-100 cursor-pointer'
                      : 'bg-slate-100 hover:bg-slate-200 cursor-pointer'
                  }`}
                >
                  <PipeSvg
                    type={type}
                    rotationSteps={miniRots[idx]}
                    isConnected={miniEval.connected[idx]}
                    isSolved={miniEval.isSolved}
                    showFlowAnimation={miniEval.isSolved}
                    flowDistance={miniEval.distances[idx]}
                    flowFromDir={miniEval.flowFromDir[idx]}
                    isSource={idx === TUTORIAL_MINI_LEVEL.sourceIndex}
                    animationsEnabled={settings.animationsEnabled}
                    unmatchedPorts={miniEval.unmatchedPorts[idx]}
                  />
                </button>
              ))}
            </div>

            {miniEval.isSolved ? (
              <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Practice puzzle solved! You are ready for Level 1.</span>
              </div>
            ) : (
              <p className="text-sm text-slate-600 text-center">
                Connect all 9 pipes to the valve with no leaking open ends.
              </p>
            )}
          </div>
        );
      }
    }
  };

  const descriptions = [
    'Each puzzle is a grid of pipe segments. Your goal is to rotate them until every piece joins a single closed network starting from the blue valve.',
    'Tap any tile on the board to rotate that pipe piece. You can tap rapidly without waiting for animations.',
    'Each tap rotates the pipe 90 degrees clockwise. Keep tapping to cycle through all four orientations.',
    'Pipes light up bright blue when their openings align with a connected neighbor. Orange tips show open ends that still need a match.',
    'A puzzle is solved when 100% of pipes are connected to the valve and there are no unconnected or leaking ends.',
    'Put it all together! Solve this 3 × 3 practice grid right here before starting the 40-level campaign.',
  ];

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
              How to Play
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-mono-nums">
              Step {stage + 1} of {STAGE_TITLES.length}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playButton();
            onStartPlaying();
          }}
          className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          Start Playing
        </button>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 flex flex-col justify-center">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Explanation */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
                {STAGE_TITLES[stage]}
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                {descriptions[stage]}
              </p>
            </div>

            {/* Stage Selector Pills (functional step buttons) */}
            <div className="flex items-center gap-2">
              {STAGE_TITLES.map((title, idx) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => goStage(idx)}
                  aria-label={`Go to ${title}`}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    stage === idx
                      ? 'w-8 bg-sky-600'
                      : 'w-2.5 bg-slate-200 hover:bg-slate-300'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={stage === 0}
                onClick={() => goStage(stage - 1)}
                className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:pointer-events-none text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
              >
                Previous
              </button>

              {stage < STAGE_TITLES.length - 1 ? (
                <button
                  type="button"
                  onClick={() => goStage(stage + 1)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  <span>Next Step</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButton();
                    onStartPlaying();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  <span>Play Level 1</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Right Interactive Stage Demo */}
          <div className="lg:col-span-7 flex items-center justify-center bg-slate-50/70 rounded-2xl border border-slate-200/70 p-6 min-h-[320px]">
            {renderStageVisual()}
          </div>
        </div>
      </main>
    </div>
  );
};
