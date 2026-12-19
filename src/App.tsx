import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameBoard } from './components/GameBoard';
import { HowToPlay } from './components/HowToPlay';
import { LevelSelect } from './components/LevelSelect';
import { MainMenu } from './components/MainMenu';
import { PuzzleBankScreen } from './components/PuzzleBankScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { StatisticsScreen } from './components/StatisticsScreen';
import { TankTransferScreen } from './components/TankTransferScreen';
import {
  getDailyChallengeLevel,
  getIsoWeekKey,
  getLocalDateKey,
  getPreviousDateKey,
  getPreviousWeekKey,
  getWeeklyChallengeLevel,
  LEVELS,
} from './data/levels';
import {
  loadProgress,
  loadSettings,
  resetAllProgress,
  saveProgress,
  saveSettings,
} from './storage/persistence';
import {
  GameSettings,
  LevelDefinition,
  PlayerProgress,
  PlayMode,
  SavedPuzzle,
  ScreenView,
} from './types/game';

interface ActivePlaySession {
  playMode: PlayMode;
  level: LevelDefinition;
  bankId?: string;
  challengeKey?: string;
}

export default function App() {
  const [screen, setScreen] = useState<ScreenView>('TITLE_MENU');
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [session, setSession] = useState<ActivePlaySession>(() => {
    const initial = loadProgress();
    const lvl = LEVELS.find((l) => l.id === initial.currentLevel) ?? LEVELS[0];
    return { playMode: 'campaign', level: lvl };
  });
  const [isCurrentLevelSolved, setIsCurrentLevelSolved] = useState(false);

  // Sync audio settings with soundEngine
  useEffect(() => {
    soundEngine.configure(settings.soundEnabled, settings.musicEnabled);
  }, [settings.soundEnabled, settings.musicEnabled]);

  // Persist progress whenever it updates
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Persist settings whenever they update
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Track active playtime while playing an unsolved level
  useEffect(() => {
    if (screen !== 'PLAYING' || isCurrentLevelSolved) return;
    const interval = window.setInterval(() => {
      setProgress((prev) => ({
        ...prev,
        totalPlaytime: prev.totalPlaytime + 1,
      }));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [screen, isCurrentLevelSolved]);

  const startCampaignLevel = useCallback((levelId: number) => {
    const safeId = Math.min(LEVELS.length, Math.max(1, levelId));
    const lvl = LEVELS.find((l) => l.id === safeId) ?? LEVELS[0];
    setSession({ playMode: 'campaign', level: lvl });
    setIsCurrentLevelSolved(false);
    setProgress((prev) => ({
      ...prev,
      currentLevel: safeId,
    }));
    setScreen('PLAYING');
  }, []);

  const startDailyChallenge = useCallback(() => {
    const todayKey = getLocalDateKey();
    const lvl = getDailyChallengeLevel(todayKey);
    setSession({ playMode: 'daily', level: lvl, challengeKey: todayKey });
    setIsCurrentLevelSolved(false);
    setScreen('PLAYING');
  }, []);

  const startWeeklyChallenge = useCallback(() => {
    const weekKey = getIsoWeekKey();
    const lvl = getWeeklyChallengeLevel(weekKey);
    setSession({ playMode: 'weekly', level: lvl, challengeKey: weekKey });
    setIsCurrentLevelSolved(false);
    setScreen('PLAYING');
  }, []);

  const startGeneratedPuzzle = useCallback((puzzle: LevelDefinition) => {
    setSession({ playMode: 'generated', level: puzzle });
    setIsCurrentLevelSolved(false);
    setScreen('PLAYING');
  }, []);

  const startBankPuzzle = useCallback((saved: SavedPuzzle) => {
    setSession({ playMode: 'bank', level: saved, bankId: saved.bankId });
    setIsCurrentLevelSolved(false);
    setScreen('PLAYING');
  }, []);

  const handleSaveToBank = useCallback(
    (puzzle: LevelDefinition): SavedPuzzle => {
      const entry: SavedPuzzle = {
        ...puzzle,
        bankId: `bank_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        completed: false,
        bestMoves: null,
      };
      setProgress((prev) => ({
        ...prev,
        savedPuzzles: [entry, ...prev.savedPuzzles],
      }));
      return entry;
    },
    []
  );

  const handleSaveActiveSessionToBank = useCallback(() => {
    if (session.bankId) return;
    const saved = handleSaveToBank(session.level);
    setSession((prev) => ({
      ...prev,
      bankId: saved.bankId,
    }));
  }, [session.bankId, session.level, handleSaveToBank]);

  const handleDeleteBankPuzzle = useCallback((bankId: string) => {
    setProgress((prev) => ({
      ...prev,
      savedPuzzles: prev.savedPuzzles.filter((p) => p.bankId !== bankId),
    }));
  }, []);

  const handleMoveRecorded = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      totalMoves: prev.totalMoves + 1,
    }));
  }, []);

  const handleHintUsed = useCallback(() => {
    setProgress((prev) => {
      if (session.playMode === 'campaign') {
        const lvlId = session.level.id;
        const existing = prev.levelStats[lvlId] ?? {
          levelId: lvlId,
          completed: prev.completedLevels.includes(lvlId),
          bestMoves: null,
          lastMoves: null,
          hintsUsed: 0,
        };
        return {
          ...prev,
          totalHintsUsed: prev.totalHintsUsed + 1,
          levelStats: {
            ...prev.levelStats,
            [lvlId]: {
              ...existing,
              hintsUsed: existing.hintsUsed + 1,
            },
          },
        };
      }
      return {
        ...prev,
        totalHintsUsed: prev.totalHintsUsed + 1,
      };
    });
  }, [session.playMode, session.level.id]);

  const handleLevelSolved = useCallback(
    (moves: number) => {
      setIsCurrentLevelSolved(true);
      setProgress((prev) => {
        if (session.playMode === 'daily') {
          const todayKey = session.challengeKey ?? getLocalDateKey();
          const yesterdayKey = getPreviousDateKey(todayKey);
          const alreadySolvedToday = prev.lastDailyCompletedDate === todayKey;

          let nextDailyStreak = prev.dailyStreak;
          if (!alreadySolvedToday) {
            nextDailyStreak =
              prev.lastDailyCompletedDate === yesterdayKey
                ? prev.dailyStreak + 1
                : 1;
          }

          const prevBest = prev.dailyBestMoves[todayKey];
          const bestForDay =
            prevBest === undefined ? moves : Math.min(prevBest, moves);

          return {
            ...prev,
            dailyStreak: nextDailyStreak,
            bestDailyStreak: Math.max(prev.bestDailyStreak, nextDailyStreak),
            lastDailyCompletedDate: todayKey,
            dailyBestMoves: {
              ...prev.dailyBestMoves,
              [todayKey]: bestForDay,
            },
            totalPuzzlesCompleted: prev.totalPuzzlesCompleted + 1,
          };
        }

        if (session.playMode === 'weekly') {
          const weekKey = session.challengeKey ?? getIsoWeekKey();
          const prevWeekKey = getPreviousWeekKey(weekKey);
          const alreadySolvedThisWeek =
            prev.lastWeeklyCompletedWeek === weekKey;

          let nextWeeklyStreak = prev.weeklyStreak;
          if (!alreadySolvedThisWeek) {
            nextWeeklyStreak =
              prev.lastWeeklyCompletedWeek === prevWeekKey
                ? prev.weeklyStreak + 1
                : 1;
          }

          const prevBest = prev.weeklyBestMoves[weekKey];
          const bestForWeek =
            prevBest === undefined ? moves : Math.min(prevBest, moves);

          return {
            ...prev,
            weeklyStreak: nextWeeklyStreak,
            bestWeeklyStreak: Math.max(prev.bestWeeklyStreak, nextWeeklyStreak),
            lastWeeklyCompletedWeek: weekKey,
            weeklyBestMoves: {
              ...prev.weeklyBestMoves,
              [weekKey]: bestForWeek,
            },
            totalPuzzlesCompleted: prev.totalPuzzlesCompleted + 1,
          };
        }

        if (session.playMode === 'bank' || session.bankId) {
          const targetBankId = session.bankId;
          const updatedBank = prev.savedPuzzles.map((item) => {
            if (item.bankId !== targetBankId) return item;
            return {
              ...item,
              completed: true,
              bestMoves:
                item.bestMoves === null ? moves : Math.min(item.bestMoves, moves),
            };
          });
          return {
            ...prev,
            savedPuzzles: updatedBank,
            totalPuzzlesCompleted: prev.totalPuzzlesCompleted + 1,
          };
        }

        if (session.playMode === 'generated') {
          return {
            ...prev,
            totalPuzzlesCompleted: prev.totalPuzzlesCompleted + 1,
          };
        }

        // Campaign mode
        const lvlId = session.level.id;
        const alreadyCompleted = prev.completedLevels.includes(lvlId);
        const completedLevels = alreadyCompleted
          ? prev.completedLevels
          : [...prev.completedLevels, lvlId].sort((a, b) => a - b);

        const existing = prev.levelStats[lvlId] ?? {
          levelId: lvlId,
          completed: true,
          bestMoves: null,
          lastMoves: null,
          hintsUsed: 0,
        };

        const bestMoves =
          existing.bestMoves === null ? moves : Math.min(existing.bestMoves, moves);

        return {
          ...prev,
          highestUnlockedLevel: 40,
          completedLevels,
          totalPuzzlesCompleted: prev.totalPuzzlesCompleted + 1,
          levelStats: {
            ...prev.levelStats,
            [lvlId]: {
              ...existing,
              completed: true,
              bestMoves,
              lastMoves: moves,
            },
          },
        };
      });
    },
    [session]
  );

  const handleTankTransferWin = useCallback((waterSavedPct: number) => {
    setProgress((prev) => ({
      ...prev,
      tankTransferWins: prev.tankTransferWins + 1,
      tankTransferBestWaterPct:
        prev.tankTransferBestWaterPct === null
          ? waterSavedPct
          : Math.max(prev.tankTransferBestWaterPct, waterSavedPct),
      totalPuzzlesCompleted: prev.totalPuzzlesCompleted + 1,
    }));
  }, []);

  const handleToggleSound = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
    }));
  }, []);

  const handleResetAll = useCallback(() => {
    const fresh = resetAllProgress();
    setProgress(fresh);
    setSession({ playMode: 'campaign', level: LEVELS[0] });
    setIsCurrentLevelSolved(false);
  }, []);

  const activeBestMoves = (() => {
    if (session.playMode === 'daily' && session.challengeKey) {
      return progress.dailyBestMoves[session.challengeKey] ?? null;
    }
    if (session.playMode === 'weekly' && session.challengeKey) {
      return progress.weeklyBestMoves[session.challengeKey] ?? null;
    }
    if (session.bankId) {
      return (
        progress.savedPuzzles.find((p) => p.bankId === session.bankId)?.bestMoves ??
        null
      );
    }
    if (session.playMode === 'campaign') {
      return progress.levelStats[session.level.id]?.bestMoves ?? null;
    }
    return null;
  })();

  switch (screen) {
    case 'PLAYING':
      return (
        <GameBoard
          level={session.level}
          playMode={session.playMode}
          bestMoves={activeBestMoves}
          hasNextLevel={
            session.playMode === 'campaign' && session.level.id < LEVELS.length
          }
          isSavedToBank={Boolean(session.bankId)}
          settings={settings}
          onToggleSound={handleToggleSound}
          onBackToMenu={() => setScreen('TITLE_MENU')}
          onOpenLevels={() => setScreen('LEVEL_SELECT')}
          onOpenPuzzleBank={() => setScreen('PUZZLE_BANK')}
          onOpenTutorial={() => setScreen('HOW_TO_PLAY')}
          onSaveToBank={handleSaveActiveSessionToBank}
          onMoveRecorded={handleMoveRecorded}
          onHintUsed={handleHintUsed}
          onLevelSolved={handleLevelSolved}
          onNextLevel={() => startCampaignLevel(session.level.id + 1)}
        />
      );

    case 'TANK_TRANSFER':
      return (
        <TankTransferScreen
          settings={settings}
          wins={progress.tankTransferWins}
          bestWaterPct={progress.tankTransferBestWaterPct}
          onToggleSound={handleToggleSound}
          onMoveRecorded={handleMoveRecorded}
          onHintUsed={handleHintUsed}
          onWin={handleTankTransferWin}
          onBackToMenu={() => setScreen('TITLE_MENU')}
        />
      );

    case 'LEVEL_SELECT':
      return (
        <LevelSelect
          progress={progress}
          onSelectLevel={(id) => startCampaignLevel(id)}
          onBack={() => setScreen('TITLE_MENU')}
        />
      );

    case 'PUZZLE_BANK':
      return (
        <PuzzleBankScreen
          savedPuzzles={progress.savedPuzzles}
          settings={settings}
          onGenerateAndPlay={startGeneratedPuzzle}
          onSaveToBank={handleSaveToBank}
          onPlayBankPuzzle={startBankPuzzle}
          onDeleteBankPuzzle={handleDeleteBankPuzzle}
          onBack={() => setScreen('TITLE_MENU')}
        />
      );

    case 'STATISTICS':
      return (
        <StatisticsScreen
          progress={progress}
          onBack={() => setScreen('TITLE_MENU')}
        />
      );

    case 'SETTINGS':
      return (
        <SettingsScreen
          settings={settings}
          onUpdateSettings={setSettings}
          onOpenHowToPlay={() => setScreen('HOW_TO_PLAY')}
          onResetAllProgress={handleResetAll}
          onBack={() => setScreen('TITLE_MENU')}
        />
      );

    case 'HOW_TO_PLAY':
      return (
        <HowToPlay
          settings={settings}
          onBack={() => setScreen('TITLE_MENU')}
          onStartPlaying={() => startCampaignLevel(progress.currentLevel)}
        />
      );

    default:
      return (
        <MainMenu
          progress={progress}
          settings={settings}
          onPlayGame={() => startCampaignLevel(1)}
          onContinueGame={() => startCampaignLevel(progress.currentLevel)}
          onPlayDaily={startDailyChallenge}
          onPlayWeekly={startWeeklyChallenge}
          onOpenTankTransfer={() => setScreen('TANK_TRANSFER')}
          onOpenLevelSelect={() => setScreen('LEVEL_SELECT')}
          onOpenPuzzleBank={() => setScreen('PUZZLE_BANK')}
          onOpenStatistics={() => setScreen('STATISTICS')}
          onOpenSettings={() => setScreen('SETTINGS')}
          onOpenHowToPlay={() => setScreen('HOW_TO_PLAY')}
        />
      );
  }
}
