import {
  getIsoWeekKey,
  getLocalDateKey,
  getPreviousDateKey,
  getPreviousWeekKey,
} from '../data/levels';
import {
  GameSettings,
  LevelStatistics,
  PlayerProgress,
  SavedPuzzle,
} from '../types/game';

const PROGRESS_KEY = 'pipes_game_progress_v1';
const SETTINGS_KEY = 'pipes_game_settings_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  currentLevel: 1,
  highestUnlockedLevel: 40,
  completedLevels: [],
  totalMoves: 0,
  totalPlaytime: 0,
  totalPuzzlesCompleted: 0,
  totalHintsUsed: 0,
  levelStats: {},
  dailyStreak: 0,
  bestDailyStreak: 0,
  lastDailyCompletedDate: null,
  dailyBestMoves: {},
  weeklyStreak: 0,
  bestWeeklyStreak: 0,
  lastWeeklyCompletedWeek: null,
  weeklyBestMoves: {},
  savedPuzzles: [],
  tankTransferWins: 0,
  tankTransferBestWaterPct: null,
};

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  musicEnabled: false,
  animationsEnabled: true,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROGRESS,
        levelStats: {},
        dailyBestMoves: {},
        weeklyBestMoves: {},
        savedPuzzles: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const completed = Array.isArray(parsed.completedLevels)
      ? parsed.completedLevels.filter(
          (n) => typeof n === 'number' && n >= 1 && n <= 40
        )
      : [];
    const current =
      typeof parsed.currentLevel === 'number'
        ? Math.min(40, Math.max(1, parsed.currentLevel))
        : 1;

    const savedPuzzles = Array.isArray(parsed.savedPuzzles)
      ? (parsed.savedPuzzles as SavedPuzzle[]).filter(
          (p) =>
            p &&
            typeof p.bankId === 'string' &&
            Array.isArray(p.pipeTypes) &&
            Array.isArray(p.startingOrientations)
        )
      : [];

    return {
      currentLevel: current,
      highestUnlockedLevel: 40,
      completedLevels: Array.from(new Set(completed)).sort((a, b) => a - b),
      totalMoves: typeof parsed.totalMoves === 'number' ? parsed.totalMoves : 0,
      totalPlaytime:
        typeof parsed.totalPlaytime === 'number' ? parsed.totalPlaytime : 0,
      totalPuzzlesCompleted:
        typeof parsed.totalPuzzlesCompleted === 'number'
          ? parsed.totalPuzzlesCompleted
          : completed.length,
      totalHintsUsed:
        typeof parsed.totalHintsUsed === 'number' ? parsed.totalHintsUsed : 0,
      levelStats:
        parsed.levelStats && typeof parsed.levelStats === 'object'
          ? (parsed.levelStats as Record<number, LevelStatistics>)
          : {},
      dailyStreak:
        typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      bestDailyStreak:
        typeof parsed.bestDailyStreak === 'number' ? parsed.bestDailyStreak : 0,
      lastDailyCompletedDate:
        typeof parsed.lastDailyCompletedDate === 'string'
          ? parsed.lastDailyCompletedDate
          : null,
      dailyBestMoves:
        parsed.dailyBestMoves && typeof parsed.dailyBestMoves === 'object'
          ? (parsed.dailyBestMoves as Record<string, number>)
          : {},
      weeklyStreak:
        typeof parsed.weeklyStreak === 'number' ? parsed.weeklyStreak : 0,
      bestWeeklyStreak:
        typeof parsed.bestWeeklyStreak === 'number'
          ? parsed.bestWeeklyStreak
          : 0,
      lastWeeklyCompletedWeek:
        typeof parsed.lastWeeklyCompletedWeek === 'string'
          ? parsed.lastWeeklyCompletedWeek
          : null,
      weeklyBestMoves:
        parsed.weeklyBestMoves && typeof parsed.weeklyBestMoves === 'object'
          ? (parsed.weeklyBestMoves as Record<string, number>)
          : {},
      savedPuzzles,
      tankTransferWins:
        typeof parsed.tankTransferWins === 'number'
          ? parsed.tankTransferWins
          : 0,
      tankTransferBestWaterPct:
        typeof parsed.tankTransferBestWaterPct === 'number'
          ? parsed.tankTransferBestWaterPct
          : null,
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      levelStats: {},
      dailyBestMoves: {},
      weeklyBestMoves: {},
      savedPuzzles: [],
    };
  }
}

export function getEffectiveDailyStreak(
  progress: PlayerProgress,
  todayKey = getLocalDateKey()
): number {
  if (!progress.lastDailyCompletedDate || progress.dailyStreak <= 0) return 0;
  const yesterdayKey = getPreviousDateKey(todayKey);
  if (
    progress.lastDailyCompletedDate === todayKey ||
    progress.lastDailyCompletedDate === yesterdayKey
  ) {
    return progress.dailyStreak;
  }
  return 0;
}

export function getEffectiveWeeklyStreak(
  progress: PlayerProgress,
  currentWeekKey = getIsoWeekKey()
): number {
  if (!progress.lastWeeklyCompletedWeek || progress.weeklyStreak <= 0) return 0;
  const prevWeekKey = getPreviousWeekKey(currentWeekKey);
  if (
    progress.lastWeeklyCompletedWeek === currentWeekKey ||
    progress.lastWeeklyCompletedWeek === prevWeekKey
  ) {
    return progress.weeklyStreak;
  }
  return 0;
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetAllProgress(): PlayerProgress {
  const fresh: PlayerProgress = {
    ...DEFAULT_PROGRESS,
    completedLevels: [],
    levelStats: {},
    dailyBestMoves: {},
    weeklyBestMoves: {},
    savedPuzzles: [],
  };
  saveProgress(fresh);
  return fresh;
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : false,
      animationsEnabled:
        typeof parsed.animationsEnabled === 'boolean'
          ? parsed.animationsEnabled
          : true,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
