import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Music,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { GameSettings } from '../types/game';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenHowToPlay: () => void;
  onResetAllProgress: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onUpdateSettings,
  onOpenHowToPlay,
  onResetAllProgress,
  onBack,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDoneNotice, setResetDoneNotice] = useState(false);

  const toggle = (key: keyof GameSettings) => {
    soundEngine.unlock();
    const next = { ...settings, [key]: !settings[key] };
    onUpdateSettings(next);
    if (key !== 'soundEnabled' || next.soundEnabled) {
      soundEngine.playButton();
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F4F6F9] text-slate-900 flex flex-col">
      <header className="w-full bg-white border-b border-slate-200/80 px-5 sm:px-8 py-4 flex items-center gap-4">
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
            Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Audio, animation preferences, and saved data
          </p>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Preferences */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col gap-5">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Audio & Visuals
          </h2>

          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <Volume2 className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-slate-900 text-sm sm:text-base">
                  Sound Effects
                </div>
                <div className="text-xs text-slate-500">
                  Pipe rotation, connections, and completion chimes
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={() => toggle('soundEnabled')}
              className={`w-13 h-7 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
                settings.soundEnabled ? 'bg-sky-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.soundEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="h-px bg-slate-100" />

          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Music className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-slate-900 text-sm sm:text-base">
                  Background Music
                </div>
                <div className="text-xs text-slate-500">
                  Soft ambient chimes during puzzle play
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.musicEnabled}
              onClick={() => toggle('musicEnabled')}
              className={`w-13 h-7 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
                settings.musicEnabled ? 'bg-sky-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.musicEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="h-px bg-slate-100" />

          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="font-semibold text-slate-900 text-sm sm:text-base">
                  Rotation Animations
                </div>
                <div className="text-xs text-slate-500">
                  Smooth 90° clockwise rotation and completion glow
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.animationsEnabled}
              onClick={() => toggle('animationsEnabled')}
              className={`w-13 h-7 rounded-full transition-colors p-1 cursor-pointer shrink-0 ${
                settings.animationsEnabled ? 'bg-sky-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.animationsEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Help, Data & About */}
        <div className="flex flex-col gap-6">
          <section className="bg-white rounded-2xl border border-slate-200/80 p-6 flex flex-col gap-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Guide & Saved Progress
            </h2>

            <button
              type="button"
              onClick={() => {
                soundEngine.playButton();
                onOpenHowToPlay();
              }}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <BookOpen className="w-4 h-4 text-sky-600" />
                <span>How to Play Tutorial</span>
              </span>
              <span className="text-xs text-slate-500">Interactive</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playButton();
                setConfirmReset(true);
              }}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-semibold text-sm transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>Reset All Game Progress</span>
              </span>
              <span className="text-xs text-rose-600">Erase data</span>
            </button>

            {resetDoneNotice && (
              <p className="text-xs font-medium text-emerald-700">
                All progress, win streaks, and saved bank puzzles have been reset.
              </p>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-slate-200/80 p-6">
            <h2 className="font-display text-lg font-bold text-slate-900 mb-2">
              About Pipes
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Pipes is a calm, offline-first logic puzzle game featuring 40
              progressive levels from 3 × 3 Beginner circuits to 7 × 7 Expert
              networks, daily and weekly challenges, and a custom puzzle
              generator. All progress, streaks, and saved puzzles are stored
              locally on your device.
            </p>
          </section>
        </div>
      </main>

      {/* Confirmation Modal */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Progress Reset"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="font-display text-xl font-bold text-slate-900">
                Reset All Progress?
              </h3>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              This will permanently erase your completed levels, best move
              records, daily and weekly win streaks, statistics, and saved puzzle
              bank.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButton();
                  setConfirmReset(false);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButton();
                  onResetAllProgress();
                  setConfirmReset(false);
                  setResetDoneNotice(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Yes, Reset Progress
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
