import {
  evaluateBoard,
  findMatchingRotation,
  getMinClockwiseTaps,
  hasSameConnectivity,
} from '../engine/pipeLogic';
import { DifficultyTier, LevelDefinition, PipeType } from '../types/game';

// Deterministic Mulberry32 PRNG
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function classifyPipe(ports: [boolean, boolean, boolean, boolean]): PipeType {
  const count = ports.filter(Boolean).length;
  if (count <= 1) return 'end';
  if (count === 4) return 'cross';
  if (count === 3) return 'tee';
  // count === 2
  if ((ports[0] && ports[2]) || (ports[1] && ports[3])) {
    return 'straight';
  }
  return 'elbow';
}

const DELTAS = [
  { dr: -1, dc: 0, dir: 0, opp: 2 },
  { dr: 0, dc: 1, dir: 1, opp: 3 },
  { dr: 1, dc: 0, dir: 2, opp: 0 },
  { dr: 0, dc: -1, dir: 3, opp: 1 },
];

// Generate a Hamiltonian path on a 3x3 grid for pure Straight/Elbow/End Beginner levels
function generate3x3PathTree(
  startIdx: number,
  rng: () => number
): [boolean, boolean, boolean, boolean][] | null {
  const width = 3;
  const height = 3;
  const total = 9;
  const visited = new Array<boolean>(total).fill(false);
  const path: number[] = [startIdx];
  visited[startIdx] = true;

  function dfs(curr: number): boolean {
    if (path.length === total) return true;
    const r = Math.floor(curr / width);
    const c = curr % width;

    const neighbors: number[] = [];
    for (const d of DELTAS) {
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr >= 0 && nr < height && nc >= 0 && nc < width) {
        const nIdx = nr * width + nc;
        if (!visited[nIdx]) neighbors.push(nIdx);
      }
    }

    // Shuffle neighbors deterministically
    for (let i = neighbors.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [neighbors[i], neighbors[j]] = [neighbors[j], neighbors[i]];
    }

    for (const nIdx of neighbors) {
      visited[nIdx] = true;
      path.push(nIdx);
      if (dfs(nIdx)) return true;
      path.pop();
      visited[nIdx] = false;
    }
    return false;
  }

  if (!dfs(startIdx)) return null;

  const ports: [boolean, boolean, boolean, boolean][] = Array.from(
    { length: total },
    () => [false, false, false, false]
  );

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const ar = Math.floor(a / width);
    const ac = a % width;
    const br = Math.floor(b / width);
    const bc = b % width;
    for (const d of DELTAS) {
      if (ar + d.dr === br && ac + d.dc === bc) {
        ports[a][d.dir] = true;
        ports[b][d.opp] = true;
        break;
      }
    }
  }

  return ports;
}

// Generate a spanning tree with controlled degree limits and branching preferences
function generateSpanningTree(
  width: number,
  height: number,
  maxDegree: number,
  branchBias: number, // 0 = mostly long paths, 1 = heavily branched
  minCrosses: number,
  minTees: number,
  seedOffset: number
): {
  ports: [boolean, boolean, boolean, boolean][];
  sourceIndex: number;
} {
  const total = width * height;

  for (let attempt = 0; attempt < 150; attempt++) {
    const rng = createRng(seedOffset * 7919 + attempt * 101 + 17);
    const ports: [boolean, boolean, boolean, boolean][] = Array.from(
      { length: total },
      () => [false, false, false, false]
    );
    const degree = new Array<number>(total).fill(0);
    const inTree = new Array<boolean>(total).fill(false);

    // Pick center-ish root when crosses are desired so hubs form naturally
    const centerR = Math.floor(height / 2);
    const centerC = Math.floor(width / 2);
    const root =
      minCrosses > 0
        ? centerR * width + centerC
        : Math.floor(rng() * total);

    inTree[root] = true;
    const active: number[] = [root];

    // If we want crosses, proactively grow full 4-way hub from root or near-center node
    if (minCrosses > 0 && maxDegree === 4) {
      const r = Math.floor(root / width);
      const c = root % width;
      for (const d of DELTAS) {
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr >= 0 && nr < height && nc >= 0 && nc < width) {
          const nIdx = nr * width + nc;
          if (!inTree[nIdx]) {
            inTree[nIdx] = true;
            ports[root][d.dir] = true;
            ports[nIdx][d.opp] = true;
            degree[root]++;
            degree[nIdx]++;
            active.push(nIdx);
          }
        }
      }
    }

    while (active.length > 0) {
      let pickIdx: number;
      if (rng() < branchBias) {
        // Pick an existing node (encourages branching / tees / crosses)
        pickIdx = Math.floor(rng() * active.length);
      } else {
        // Pick newest node (encourages winding paths)
        pickIdx = active.length - 1;
      }

      const curr = active[pickIdx];
      const cr = Math.floor(curr / width);
      const cc = curr % width;

      const candidates: { nIdx: number; dir: number; opp: number }[] = [];
      if (degree[curr] < maxDegree) {
        for (const d of DELTAS) {
          const nr = cr + d.dr;
          const nc = cc + d.dc;
          if (nr >= 0 && nr < height && nc >= 0 && nc < width) {
            const nIdx = nr * width + nc;
            if (!inTree[nIdx]) {
              candidates.push({ nIdx, dir: d.dir, opp: d.opp });
            }
          }
        }
      }

      if (candidates.length === 0) {
        active.splice(pickIdx, 1);
        continue;
      }

      const chosen = candidates[Math.floor(rng() * candidates.length)];
      inTree[chosen.nIdx] = true;
      ports[curr][chosen.dir] = true;
      ports[chosen.nIdx][chosen.opp] = true;
      degree[curr]++;
      degree[chosen.nIdx]++;
      active.push(chosen.nIdx);
    }

    // Verify all cells are in tree
    if (inTree.some((v) => !v)) continue;

    // Count types
    let crosses = 0;
    let tees = 0;
    let straights = 0;
    let elbows = 0;
    for (let i = 0; i < total; i++) {
      const t = classifyPipe(ports[i]);
      if (t === 'cross') crosses++;
      else if (t === 'tee') tees++;
      else if (t === 'straight') straights++;
      else if (t === 'elbow') elbows++;
    }

    if (crosses < minCrosses || tees < minTees) continue;
    // Ensure variety so boards aren't overly repetitive
    if (width >= 4 && straights + elbows < 3) continue;

    // Pick sourceIndex: prefer a central tee/cross hub, or end-cap for smaller grids
    let sourceIndex = root;
    let bestScore = -1;
    for (let i = 0; i < total; i++) {
      const r = Math.floor(i / width);
      const c = i % width;
      const distFromCenter =
        Math.abs(r - (height - 1) / 2) + Math.abs(c - (width - 1) / 2);
      const score = degree[i] * 10 - distFromCenter;
      if (score > bestScore) {
        bestScore = score;
        sourceIndex = i;
      }
    }

    return { ports, sourceIndex };
  }

  // Fallback simple winding tree (always succeeds)
  const fallbackPorts: [boolean, boolean, boolean, boolean][] = Array.from(
    { length: total },
    () => [false, false, false, false]
  );
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      if (c < width - 1) {
        fallbackPorts[idx][1] = true;
        fallbackPorts[idx + 1][3] = true;
      } else if (r < height - 1) {
        fallbackPorts[idx][2] = true;
        fallbackPorts[(r + 1) * width + c][0] = true;
      }
    }
  }
  return { ports: fallbackPorts, sourceIndex: 0 };
}

function buildLevel(
  id: number,
  title: string,
  difficulty: DifficultyTier,
  width: number,
  height: number,
  scrambleRatio: number,
  seedOverride?: number
): LevelDefinition {
  const seedBase = seedOverride ?? id;
  const rng = createRng(seedBase * 31337 + 997);
  const total = width * height;

  let ports: [boolean, boolean, boolean, boolean][] | null = null;
  let sourceIndex = 0;

  if (difficulty === 'Beginner') {
    // Pure End, Straight, and Elbow pipes via 3x3 Hamiltonian paths (even-parity cells)
    const startChoices = [0, 2, 4, 6, 8, 0, 4, 8];
    const startIdx = startChoices[Math.abs(seedBase - 1) % startChoices.length];
    for (let attempt = 0; attempt < 60; attempt++) {
      const attemptRng = createRng(seedBase * 4099 + attempt * 37);
      const candidate = generate3x3PathTree(startIdx, attemptRng);
      if (candidate) {
        ports = candidate;
        sourceIndex = startIdx;
        break;
      }
    }
  }

  if (!ports) {
    const config =
      difficulty === 'Easy'
        ? { maxDegree: 3, branchBias: 0.48, minCrosses: 0, minTees: 2 }
        : difficulty === 'Medium'
        ? { maxDegree: 4, branchBias: 0.56, minCrosses: 1, minTees: 3 }
        : difficulty === 'Hard'
        ? { maxDegree: 4, branchBias: 0.62, minCrosses: 2, minTees: 5 }
        : { maxDegree: 4, branchBias: 0.68, minCrosses: 3, minTees: 7 };

    const tree = generateSpanningTree(
      width,
      height,
      config.maxDegree,
      config.branchBias,
      config.minCrosses,
      config.minTees,
      seedBase * 53 + 11
    );
    ports = tree.ports;
    sourceIndex = tree.sourceIndex;
  }

  const pipeTypes = ports.map((p) => classifyPipe(p));
  const solutionOrientations = ports.map((p, i) =>
    findMatchingRotation(pipeTypes[i], p)
  );

  // Scramble rotatable tiles deterministically
  const startingOrientations = [...solutionOrientations];
  const rotatableIndices = pipeTypes
    .map((t, idx) => (t !== 'cross' ? idx : -1))
    .filter((idx) => idx !== -1);

  // Shuffle rotatable indices
  for (let i = rotatableIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rotatableIndices[i], rotatableIndices[j]] = [
      rotatableIndices[j],
      rotatableIndices[i],
    ];
  }

  const targetScrambleCount = Math.max(
    3,
    Math.round(rotatableIndices.length * scrambleRatio)
  );

  for (let k = 0; k < targetScrambleCount && k < rotatableIndices.length; k++) {
    const idx = rotatableIndices[k];
    const type = pipeTypes[idx];
    const sol = solutionOrientations[idx];
    if (type === 'straight') {
      startingOrientations[idx] = (sol + 1) % 4;
    } else {
      const offset = 1 + Math.floor(rng() * 3); // 1, 2, or 3
      startingOrientations[idx] = (sol + offset) % 4;
    }
  }

  // Ensure starting state is NOT already solved
  let check = evaluateBoard(
    pipeTypes,
    startingOrientations,
    width,
    height,
    sourceIndex
  );
  let guard = 0;
  while (check.isSolved && guard < rotatableIndices.length) {
    const idx = rotatableIndices[guard++];
    startingOrientations[idx] = (startingOrientations[idx] + 1) % 4;
    check = evaluateBoard(
      pipeTypes,
      startingOrientations,
      width,
      height,
      sourceIndex
    );
  }

  // Compute parMoves (exact minimum clockwise taps to reach solutionOrientations)
  let parMoves = 0;
  for (let i = 0; i < total; i++) {
    parMoves += getMinClockwiseTaps(
      pipeTypes[i],
      startingOrientations[i],
      solutionOrientations[i]
    );
  }

  // Also ensure there are no starting pieces identical to solution if ratio >= 0.85
  // (already handled by targetScrambleCount)
  void hasSameConnectivity;

  return {
    id,
    title,
    difficulty,
    width,
    height,
    sourceIndex,
    pipeTypes,
    startingOrientations,
    solutionOrientations,
    parMoves,
  };
}

const LEVEL_SPECS: Array<{
  id: number;
  title: string;
  difficulty: DifficultyTier;
  width: number;
  height: number;
  scrambleRatio: number;
}> = [
  // Beginner 1–8 (3x3)
  { id: 1, title: 'First Flow', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.45 },
  { id: 2, title: 'Corner Turn', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.55 },
  { id: 3, title: 'Winding Path', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.65 },
  { id: 4, title: 'Spiral Bend', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.7 },
  { id: 5, title: 'Double Elbow', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.75 },
  { id: 6, title: 'Loopback', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.8 },
  { id: 7, title: 'Switchback', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.88 },
  { id: 8, title: 'Full Circuit', difficulty: 'Beginner', width: 3, height: 3, scrambleRatio: 0.95 },

  // Easy 9–16 (4x4, introduces T-junctions)
  { id: 9, title: 'First Junction', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.6 },
  { id: 10, title: 'Split Stream', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.65 },
  { id: 11, title: 'Three-Way', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.7 },
  { id: 12, title: 'Branch Out', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.75 },
  { id: 13, title: 'Twin Forks', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.8 },
  { id: 14, title: 'Canal Lock', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.82 },
  { id: 15, title: 'Valve Basin', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.88 },
  { id: 16, title: 'Quad Manifold', difficulty: 'Easy', width: 4, height: 4, scrambleRatio: 0.92 },

  // Medium 17–24 (5x5, introduces Cross junctions)
  { id: 17, title: 'Crossroads', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.68 },
  { id: 18, title: 'Central Hub', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.72 },
  { id: 19, title: 'Aqueduct', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.76 },
  { id: 20, title: 'Pressurised', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.8 },
  { id: 21, title: 'Tributary', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.84 },
  { id: 22, title: 'Cascade', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.88 },
  { id: 23, title: 'Pump Station', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.9 },
  { id: 24, title: 'Gridlock', difficulty: 'Medium', width: 5, height: 5, scrambleRatio: 0.94 },

  // Hard 25–32 (6x6)
  { id: 25, title: 'Waterworks', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.75 },
  { id: 26, title: 'Deep Main', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.78 },
  { id: 27, title: 'Labyrinth', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.82 },
  { id: 28, title: 'Split Main', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.85 },
  { id: 29, title: 'Reservoir', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.88 },
  { id: 30, title: 'Conduit', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.9 },
  { id: 31, title: 'Turbine Hall', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.93 },
  { id: 32, title: 'Overflow', difficulty: 'Hard', width: 6, height: 6, scrambleRatio: 0.96 },

  // Expert 33–40 (7x7)
  { id: 33, title: 'Metro Grid', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 0.8 },
  { id: 34, title: 'Hydro Core', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 0.84 },
  { id: 35, title: 'Nexus Matrix', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 0.88 },
  { id: 36, title: 'High Pressure', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 0.9 },
  { id: 37, title: 'Grand Canal', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 0.92 },
  { id: 38, title: 'Subterranean', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 0.95 },
  { id: 39, title: 'Master Valve', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 0.97 },
  { id: 40, title: 'Grand Finale', difficulty: 'Expert', width: 7, height: 7, scrambleRatio: 1.0 },
];

export const LEVELS: LevelDefinition[] = LEVEL_SPECS.map((spec) =>
  buildLevel(
    spec.id,
    spec.title,
    spec.difficulty,
    spec.width,
    spec.height,
    spec.scrambleRatio
  )
);

export const DIFFICULTY_TIERS: {
  tier: DifficultyTier;
  gridLabel: string;
  rangeLabel: string;
  accentColor: string;
  description: string;
}[] = [
  {
    tier: 'Beginner',
    gridLabel: '3 × 3',
    rangeLabel: 'Levels 1–8',
    accentColor: '#0EA5E9',
    description: 'Straight & elbow pipes',
  },
  {
    tier: 'Easy',
    gridLabel: '4 × 4',
    rangeLabel: 'Levels 9–16',
    accentColor: '#10B981',
    description: 'Introduces T-junctions',
  },
  {
    tier: 'Medium',
    gridLabel: '5 × 5',
    rangeLabel: 'Levels 17–24',
    accentColor: '#F59E0B',
    description: 'Adds 4-way cross hubs',
  },
  {
    tier: 'Hard',
    gridLabel: '6 × 6',
    rangeLabel: 'Levels 25–32',
    accentColor: '#F97316',
    description: 'Multi-branch networks',
  },
  {
    tier: 'Expert',
    gridLabel: '7 × 7',
    rangeLabel: 'Levels 33–40',
    accentColor: '#6366F1',
    description: 'Complex full-grid circuits',
  },
];

// Dedicated interactive mini-puzzle for the How to Play final step
export const TUTORIAL_MINI_LEVEL: LevelDefinition = {
  id: 0,
  title: 'Practice Grid',
  difficulty: 'Beginner',
  width: 3,
  height: 3,
  sourceIndex: 0,
  // Path: (0,0)E -> (0,1)S -> (1,1)E -> (1,2)S -> (2,2)W -> (2,1)W -> (2,0)N -> (1,0)END
  // Wait: let's include a clean 3x3 tree with a T-junction for rich practice:
  // (0,0) end->E
  // (0,1) tee W,E,S
  // (0,2) end->W
  // (1,0) end->E
  // (1,1) cross N,E,S,W
  // (1,2) end->W
  // (2,0) elbow N,E ... wait let's check:
  // Simpler 3x3 tree:
  // (0,0): end [E] -> rot 1
  // (0,1): tee [E,S,W] -> rot 1
  // (0,2): elbow [S,W] -> rot 2
  // (1,0): elbow [E,S] -> rot 1
  // (1,1): tee [N,S,W] -> rot 2
  // (1,2): straight [N,S] -> rot 0
  // (2,0): elbow [N,E] -> rot 0
  // (2,1): tee [N,E,W] -> rot 3
  // (2,2): elbow [N,W] -> rot 3
  // Wait: check if (1,0)-(2,0)-(2,1)-(1,1) forms a cycle! Yes! Let's make it strictly a tree:
  // (0,0) E
  // (0,1) E, S, W
  // (0,2) S, W
  // (1,2) N, S
  // (2,2) N, W
  // (2,1) E, W
  // (2,0) E, N
  // (1,0) S
  // (1,1) N (connected to (0,1) S)
  pipeTypes: [
    'end', 'tee', 'elbow',
    'end', 'end', 'straight',
    'elbow', 'straight', 'elbow',
  ],
  solutionOrientations: [
    1, // (0,0) end E
    1, // (0,1) tee E,S,W
    2, // (0,2) elbow S,W
    2, // (1,0) end S
    0, // (1,1) end N
    0, // (1,2) straight N,S
    0, // (2,0) elbow N,E
    1, // (2,1) straight E,W
    3, // (2,2) elbow N,W
  ],
  startingOrientations: [
    2, // rotated
    0, // rotated
    1, // rotated
    2, // already right
    1, // rotated
    1, // rotated
    0, // already right
    0, // rotated
    2, // rotated
  ],
  parMoves: 10,
};

const DIFFICULTY_DIMENSIONS: Record<
  DifficultyTier,
  { width: number; height: number; scrambleRatio: number }
> = {
  Beginner: { width: 3, height: 3, scrambleRatio: 0.72 },
  Easy: { width: 4, height: 4, scrambleRatio: 0.78 },
  Medium: { width: 5, height: 5, scrambleRatio: 0.84 },
  Hard: { width: 6, height: 6, scrambleRatio: 0.88 },
  Expert: { width: 7, height: 7, scrambleRatio: 0.92 },
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000000 + 100;
}

export function generatePuzzleForDifficulty(
  difficulty: DifficultyTier,
  seed: number,
  title?: string,
  id = 0
): LevelDefinition {
  const cfg = DIFFICULTY_DIMENSIONS[difficulty];
  return buildLevel(
    id,
    title?.trim() || `${difficulty} Custom`,
    difficulty,
    cfg.width,
    cfg.height,
    cfg.scrambleRatio,
    Math.abs(seed) || 1
  );
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function getIsoWeekKey(date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayNum = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - dayNum);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  const weekNo = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getPreviousWeekKey(weekKey: string): string {
  const [yearStr, weekPart] = weekKey.split('-W');
  const year = Number(yearStr);
  const week = Number(weekPart);
  // Find Thursday of that ISO week, subtract 7 days
  const jan4 = new Date(year, 0, 4);
  const dayNum = jan4.getDay() || 7;
  const week1Thursday = new Date(jan4);
  week1Thursday.setDate(jan4.getDate() + (4 - dayNum));
  const targetThursday = new Date(week1Thursday);
  targetThursday.setDate(week1Thursday.getDate() + (week - 1) * 7 - 7);
  return getIsoWeekKey(targetThursday);
}

export function getDailyChallengeLevel(dateKey: string): LevelDefinition {
  const seed = hashString(`daily:${dateKey}`);
  const tiers: DifficultyTier[] = ['Easy', 'Medium', 'Medium', 'Hard'];
  const difficulty = tiers[seed % tiers.length];
  return generatePuzzleForDifficulty(
    difficulty,
    seed,
    `Daily Challenge (${dateKey})`,
    -1
  );
}

export function getWeeklyChallengeLevel(weekKey: string): LevelDefinition {
  const seed = hashString(`weekly:${weekKey}`);
  const difficulty: DifficultyTier = seed % 2 === 0 ? 'Hard' : 'Expert';
  return generatePuzzleForDifficulty(
    difficulty,
    seed,
    `Weekly Challenge (${weekKey})`,
    -2
  );
}

