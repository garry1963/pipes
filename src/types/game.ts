export type PipeType = 'end' | 'straight' | 'elbow' | 'tee' | 'cross';

export type Direction = 0 | 1 | 2 | 3; // 0: North, 1: East, 2: South, 3: West

export type DifficultyTier = 'Beginner' | 'Easy' | 'Medium' | 'Hard' | 'Expert';

export type ScreenView =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'TANK_TRANSFER'
  | 'LEVEL_SELECT'
  | 'PUZZLE_BANK'
  | 'STATISTICS'
  | 'SETTINGS'
  | 'HOW_TO_PLAY';

export type PlayMode = 'campaign' | 'daily' | 'weekly' | 'generated' | 'bank';

export interface LevelDefinition {
  id: number;
  title: string;
  difficulty: DifficultyTier;
  width: number;
  height: number;
  sourceIndex: number;
  pipeTypes: PipeType[];
  startingOrientations: number[]; // 0..3
  solutionOrientations: number[]; // 0..3
  parMoves: number;
}

export interface SavedPuzzle extends LevelDefinition {
  bankId: string;
  createdAt: number;
  completed: boolean;
  bestMoves: number | null;
}

export interface BoardEvaluation {
  connected: boolean[];
  distances: number[];
  flowFromDir: (Direction | null)[];
  unmatchedPorts: [boolean, boolean, boolean, boolean][];
  connectedCount: number;
  totalPipes: number;
  unmatchedCount: number;
  isSolved: boolean;
}

export interface MoveRecord {
  index: number;
  prevSteps: number;
  nextSteps: number;
}

export interface LevelStatistics {
  levelId: number;
  completed: boolean;
  bestMoves: number | null;
  lastMoves: number | null;
  hintsUsed: number;
}

export interface PlayerProgress {
  currentLevel: number;
  highestUnlockedLevel: number;
  completedLevels: number[];
  totalMoves: number;
  totalPlaytime: number; // seconds
  totalPuzzlesCompleted: number;
  totalHintsUsed: number;
  levelStats: Record<number, LevelStatistics>;
  dailyStreak: number;
  bestDailyStreak: number;
  lastDailyCompletedDate: string | null;
  dailyBestMoves: Record<string, number>;
  weeklyStreak: number;
  bestWeeklyStreak: number;
  lastWeeklyCompletedWeek: string | null;
  weeklyBestMoves: Record<string, number>;
  savedPuzzles: SavedPuzzle[];
  tankTransferWins: number;
  tankTransferBestWaterPct: number | null;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  animationsEnabled: boolean;
}
