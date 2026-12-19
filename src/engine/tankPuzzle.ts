import { DifficultyTier, Direction, PipeType } from '../types/game';
import {
  findMatchingRotation,
  getMinClockwiseTaps,
  getPipePorts,
} from './pipeLogic';

export interface TankPuzzleDefinition {
  id: number;
  seed: number;
  difficulty: DifficultyTier;
  width: number;
  height: number;
  entryRow: number;
  exitRow: number;
  drainSeconds: number;
  pipeTypes: PipeType[];
  solutionOrientations: number[];
  startingOrientations: number[];
  solutionPath: number[];
  parMoves: number;
}

export interface TankEvaluation {
  connected: boolean[];
  onWinningPath: boolean[];
  distances: number[];
  flowFromDir: (Direction | null)[];
  unmatchedPorts: [boolean, boolean, boolean, boolean][];
  winningPath: number[];
  connectedCount: number;
  isConnectedToTank2: boolean;
}

const TANK_CONFIG: Record<
  DifficultyTier,
  { size: number; minPath: number; drainSeconds: number; scrambleRatio: number }
> = {
  Beginner: { size: 3, minPath: 5, drainSeconds: 60, scrambleRatio: 0.7 },
  Easy: { size: 4, minPath: 8, drainSeconds: 75, scrambleRatio: 0.78 },
  Medium: { size: 5, minPath: 12, drainSeconds: 95, scrambleRatio: 0.85 },
  Hard: { size: 6, minPath: 17, drainSeconds: 120, scrambleRatio: 0.9 },
  Expert: { size: 7, minPath: 23, drainSeconds: 150, scrambleRatio: 0.95 },
};

const DIR_DELTAS: { dr: number; dc: number; dir: Direction; opp: Direction }[] = [
  { dr: -1, dc: 0, dir: 0, opp: 2 }, // North
  { dr: 0, dc: 1, dir: 1, opp: 3 },  // East
  { dr: 1, dc: 0, dir: 2, opp: 0 },  // South
  { dr: 0, dc: -1, dir: 3, opp: 1 }, // West
];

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
  if ((ports[0] && ports[2]) || (ports[1] && ports[3])) {
    return 'straight';
  }
  return 'elbow';
}

function findWindingPath(
  width: number,
  height: number,
  entryRow: number,
  exitRow: number,
  minLength: number,
  rng: () => number
): number[] | null {
  const start = entryRow * width;
  const target = exitRow * width + (width - 1);
  const visited = new Array<boolean>(width * height).fill(false);
  const path: number[] = [start];
  visited[start] = true;

  let steps = 0;
  const maxSteps = 4500;

  function dfs(curr: number): boolean {
    if (++steps > maxSteps) return false;
    if (curr === target) {
      return path.length >= minLength;
    }

    const r = Math.floor(curr / width);
    const c = curr % width;

    const candidates: number[] = [];
    for (const d of DIR_DELTAS) {
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      const nIdx = nr * width + nc;
      if (!visited[nIdx]) {
        candidates.push(nIdx);
      }
    }

    // Shuffle with slight bias against hitting the target too early
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    if (path.length < minLength - 1) {
      candidates.sort((a, b) => {
        if (a === target) return 1;
        if (b === target) return -1;
        // Prefer vertical winding early on so paths feel interesting
        const ar = Math.floor(a / width);
        const br = Math.floor(b / width);
        const aVert = ar !== r ? 1 : 0;
        const bVert = br !== r ? 1 : 0;
        return bVert - aVert + (rng() - 0.5) * 1.4;
      });
    }

    for (const next of candidates) {
      visited[next] = true;
      path.push(next);
      if (dfs(next)) return true;
      path.pop();
      visited[next] = false;
    }
    return false;
  }

  return dfs(start) ? path : null;
}

export function evaluateTankPath(
  pipeTypes: PipeType[],
  rotations: number[],
  width: number,
  height: number,
  entryRow: number,
  exitRow: number
): TankEvaluation {
  const totalPipes = width * height;
  const entryIdx = entryRow * width;
  const exitIdx = exitRow * width + (width - 1);

  const connected = new Array<boolean>(totalPipes).fill(false);
  const onWinningPath = new Array<boolean>(totalPipes).fill(false);
  const distances = new Array<number>(totalPipes).fill(-1);
  const flowFromDir = new Array<Direction | null>(totalPipes).fill(null);
  const parent = new Array<number>(totalPipes).fill(-1);
  const unmatchedPorts: [boolean, boolean, boolean, boolean][] = Array.from(
    { length: totalPipes },
    () => [false, false, false, false]
  );

  const portsByCell = pipeTypes.map((type, idx) =>
    getPipePorts(type, rotations[idx] ?? 0)
  );

  // Detect unmatched open ports on active network (West of entry & East of exit connect to tanks)
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const ports = portsByCell[idx];
      for (const d of DIR_DELTAS) {
        if (!ports[d.dir]) continue;
        if (idx === entryIdx && d.dir === 3) continue; // Tank 1 spout
        if (idx === exitIdx && d.dir === 1) continue;  // Tank 2 spout
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr < 0 || nr >= height || nc < 0 || nc >= width) {
          unmatchedPorts[idx][d.dir] = true;
        } else {
          const nIdx = nr * width + nc;
          if (!portsByCell[nIdx][d.opp]) {
            unmatchedPorts[idx][d.dir] = true;
          }
        }
      }
    }
  }

  // Water enters ONLY if entry cell opens West (dir = 3) toward Tank 1
  const queue: number[] = [];
  if (entryIdx >= 0 && entryIdx < totalPipes && portsByCell[entryIdx][3]) {
    connected[entryIdx] = true;
    distances[entryIdx] = 0;
    flowFromDir[entryIdx] = 3; // Water enters from Tank 1 (West)
    queue.push(entryIdx);
  }

  let head = 0;
  let connectedCount = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    connectedCount++;
    const r = Math.floor(curr / width);
    const c = curr % width;
    const ports = portsByCell[curr];

    for (const d of DIR_DELTAS) {
      if (!ports[d.dir]) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      const nIdx = nr * width + nc;
      if (portsByCell[nIdx][d.opp] && !connected[nIdx]) {
        connected[nIdx] = true;
        distances[nIdx] = distances[curr] + 1;
        flowFromDir[nIdx] = d.opp;
        parent[nIdx] = curr;
        queue.push(nIdx);
      }
    }
  }

  // Tank 2 receives water iff exit cell is connected AND opens East (dir = 1)
  const isConnectedToTank2 =
    exitIdx >= 0 &&
    exitIdx < totalPipes &&
    connected[exitIdx] &&
    portsByCell[exitIdx][1];

  const winningPath: number[] = [];
  if (isConnectedToTank2) {
    let curr = exitIdx;
    while (curr !== -1) {
      winningPath.push(curr);
      onWinningPath[curr] = true;
      curr = parent[curr];
    }
    winningPath.reverse();
    // Set exact sequential flow hop distance along winning path for crisp wave animation
    winningPath.forEach((cellIdx, stepIdx) => {
      distances[cellIdx] = stepIdx;
    });
  }

  return {
    connected,
    onWinningPath,
    distances,
    flowFromDir,
    unmatchedPorts,
    winningPath,
    connectedCount,
    isConnectedToTank2,
  };
}

export function generateTankPuzzle(
  difficulty: DifficultyTier,
  seed: number
): TankPuzzleDefinition {
  const cfg = TANK_CONFIG[difficulty];
  const width = cfg.size;
  const height = cfg.size;
  const total = width * height;
  const rng = createRng(seed * 7919 + 31337);

  let entryRow = Math.floor(rng() * height);
  let exitRow = Math.floor(rng() * height);
  // Prefer different rows on larger boards for a more engaging route
  if (height >= 4 && entryRow === exitRow) {
    exitRow = (exitRow + 1 + Math.floor(rng() * (height - 1))) % height;
  }

  let path: number[] | null = null;
  for (let attempt = 0; attempt < 25; attempt++) {
    const attemptRng = createRng(seed * 4099 + attempt * 131 + 19);
    const candidate = findWindingPath(
      width,
      height,
      entryRow,
      exitRow,
      cfg.minPath,
      attemptRng
    );
    if (candidate) {
      path = candidate;
      break;
    }
  }

  // Guaranteed serpentine fallback if DFS somehow misses minLength
  if (!path) {
    path = [];
    entryRow = 0;
    for (let r = 0; r < height; r++) {
      if (r % 2 === 0) {
        for (let c = 0; c < width; c++) path.push(r * width + c);
      } else {
        for (let c = width - 1; c >= 0; c--) path.push(r * width + c);
      }
    }
    exitRow = height - 1;
    // Ensure exit cell is on right edge (col width - 1)
    if (path[path.length - 1] !== exitRow * width + (width - 1)) {
      path = [];
      for (let c = 0; c < width; c++) path.push(c);
      for (let r = 1; r < height; r++) path.push(r * width + (width - 1));
    }
  }

  const pipeTypes: PipeType[] = new Array<PipeType>(total).fill('elbow');
  const solutionOrientations: number[] = new Array<number>(total).fill(0);
  const onPathSet = new Set<number>(path);

  // Build exact ports for every cell along the winning Tank 1 -> Tank 2 path
  for (let i = 0; i < path.length; i++) {
    const curr = path[i];
    const cr = Math.floor(curr / width);
    const cc = curr % width;
    const ports: [boolean, boolean, boolean, boolean] = [
      false,
      false,
      false,
      false,
    ];

    if (i === 0) {
      ports[3] = true; // Connects West to Tank 1
    } else {
      const prev = path[i - 1];
      const pr = Math.floor(prev / width);
      const pc = prev % width;
      for (const d of DIR_DELTAS) {
        if (cr + d.dr === pr && cc + d.dc === pc) {
          ports[d.dir] = true;
          break;
        }
      }
    }

    if (i === path.length - 1) {
      ports[1] = true; // Connects East to Tank 2
    } else {
      const next = path[i + 1];
      const nr = Math.floor(next / width);
      const nc = next % width;
      for (const d of DIR_DELTAS) {
        if (cr + d.dr === nr && cc + d.dc === nc) {
          ports[d.dir] = true;
          break;
        }
      }
    }

    const type = classifyPipe(ports);
    pipeTypes[curr] = type;
    solutionOrientations[curr] = findMatchingRotation(type, ports);
  }

  // Populate non-path decoy tiles with varied believable pipes
  const decoyPool: PipeType[] =
    difficulty === 'Beginner'
      ? ['straight', 'elbow', 'elbow']
      : difficulty === 'Easy'
      ? ['straight', 'elbow', 'elbow', 'tee']
      : ['straight', 'elbow', 'elbow', 'tee', 'tee', 'end'];

  for (let i = 0; i < total; i++) {
    if (onPathSet.has(i)) continue;
    const decoyType = decoyPool[Math.floor(rng() * decoyPool.length)];
    pipeTypes[i] = decoyType;
    solutionOrientations[i] = Math.floor(rng() * 4);
  }

  // Scramble orientations along the path (and randomize decoys)
  const startingOrientations = [...solutionOrientations];
  const shuffledPath = [...path];
  for (let i = shuffledPath.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledPath[i], shuffledPath[j]] = [shuffledPath[j], shuffledPath[i]];
  }

  const scrambleCount = Math.max(
    3,
    Math.round(shuffledPath.length * cfg.scrambleRatio)
  );
  for (let k = 0; k < scrambleCount && k < shuffledPath.length; k++) {
    const idx = shuffledPath[k];
    const type = pipeTypes[idx];
    const sol = solutionOrientations[idx];
    if (type === 'straight') {
      startingOrientations[idx] = (sol + 1) % 4;
    } else {
      startingOrientations[idx] = (sol + 1 + Math.floor(rng() * 3)) % 4;
    }
  }

  // Guarantee starting board does NOT already connect Tank 1 to Tank 2
  let check = evaluateTankPath(
    pipeTypes,
    startingOrientations,
    width,
    height,
    entryRow,
    exitRow
  );
  let guard = 0;
  while (check.isConnectedToTank2 && guard < shuffledPath.length) {
    const idx = shuffledPath[guard++];
    startingOrientations[idx] = (startingOrientations[idx] + 1) % 4;
    check = evaluateTankPath(
      pipeTypes,
      startingOrientations,
      width,
      height,
      entryRow,
      exitRow
    );
  }

  let parMoves = 0;
  for (const idx of path) {
    parMoves += getMinClockwiseTaps(
      pipeTypes[idx],
      startingOrientations[idx],
      solutionOrientations[idx]
    );
  }

  return {
    id: seed,
    seed,
    difficulty,
    width,
    height,
    entryRow,
    exitRow,
    drainSeconds: cfg.drainSeconds,
    pipeTypes,
    solutionOrientations,
    startingOrientations,
    solutionPath: path,
    parMoves,
  };
}
