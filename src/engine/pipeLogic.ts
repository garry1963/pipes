import { BoardEvaluation, Direction, PipeType } from '../types/game';

const BASE_PORTS: Record<PipeType, [boolean, boolean, boolean, boolean]> = {
  end: [true, false, false, false],
  straight: [true, false, true, false],
  elbow: [true, true, false, false],
  tee: [true, true, true, false],
  cross: [true, true, true, true],
};

const DIR_DELTAS: Record<Direction, { dr: number; dc: number }> = {
  0: { dr: -1, dc: 0 }, // North
  1: { dr: 0, dc: 1 },  // East
  2: { dr: 1, dc: 0 },  // South
  3: { dr: 0, dc: -1 }, // West
};

export function normalizeRotation(steps: number): number {
  return ((steps % 4) + 4) % 4;
}

export function getPipePorts(
  type: PipeType,
  steps: number
): [boolean, boolean, boolean, boolean] {
  const rot = normalizeRotation(steps);
  const base = BASE_PORTS[type];
  return [
    base[(0 - rot + 4) % 4],
    base[(1 - rot + 4) % 4],
    base[(2 - rot + 4) % 4],
    base[(3 - rot + 4) % 4],
  ];
}

export function getPortMask(type: PipeType, steps: number): number {
  const ports = getPipePorts(type, steps);
  return (
    (ports[0] ? 1 : 0) |
    (ports[1] ? 2 : 0) |
    (ports[2] ? 4 : 0) |
    (ports[3] ? 8 : 0)
  );
}

export function hasSameConnectivity(
  type: PipeType,
  stepsA: number,
  stepsB: number
): boolean {
  return getPortMask(type, stepsA) === getPortMask(type, stepsB);
}

export function getMinClockwiseTaps(
  type: PipeType,
  fromSteps: number,
  toSteps: number
): number {
  const from = normalizeRotation(fromSteps);
  for (let taps = 0; taps < 4; taps++) {
    if (hasSameConnectivity(type, from + taps, toSteps)) {
      return taps;
    }
  }
  return 0;
}

export function findMatchingRotation(
  type: PipeType,
  targetPorts: [boolean, boolean, boolean, boolean]
): number {
  for (let r = 0; r < 4; r++) {
    const p = getPipePorts(type, r);
    if (
      p[0] === targetPorts[0] &&
      p[1] === targetPorts[1] &&
      p[2] === targetPorts[2] &&
      p[3] === targetPorts[3]
    ) {
      return r;
    }
  }
  return 0;
}

export function evaluateBoard(
  pipeTypes: PipeType[],
  rotations: number[],
  width: number,
  height: number,
  sourceIndex: number
): BoardEvaluation {
  const totalPipes = width * height;
  const connected = new Array<boolean>(totalPipes).fill(false);
  const distances = new Array<number>(totalPipes).fill(-1);
  const flowFromDir = new Array<Direction | null>(totalPipes).fill(null);
  const unmatchedPorts: [boolean, boolean, boolean, boolean][] = Array.from(
    { length: totalPipes },
    () => [false, false, false, false]
  );

  const portsByCell = pipeTypes.map((type, idx) =>
    getPipePorts(type, rotations[idx] ?? 0)
  );

  let unmatchedCount = 0;

  // Check every cell's open ports against neighbors
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      const ports = portsByCell[idx];
      for (let d = 0; d < 4; d++) {
        if (!ports[d]) continue;
        const dir = d as Direction;
        const nr = r + DIR_DELTAS[dir].dr;
        const nc = c + DIR_DELTAS[dir].dc;
        if (nr < 0 || nr >= height || nc < 0 || nc >= width) {
          unmatchedPorts[idx][d] = true;
          unmatchedCount++;
        } else {
          const nIdx = nr * width + nc;
          const opp = (d + 2) % 4;
          if (!portsByCell[nIdx][opp]) {
            unmatchedPorts[idx][d] = true;
            unmatchedCount++;
          }
        }
      }
    }
  }

  // BFS from sourceIndex following mutually matched ports
  const queue: number[] = [];
  if (sourceIndex >= 0 && sourceIndex < totalPipes) {
    connected[sourceIndex] = true;
    distances[sourceIndex] = 0;
    queue.push(sourceIndex);
  }

  let head = 0;
  let connectedCount = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    connectedCount++;
    const r = Math.floor(curr / width);
    const c = curr % width;
    const ports = portsByCell[curr];

    for (let d = 0; d < 4; d++) {
      if (!ports[d]) continue;
      const dir = d as Direction;
      const nr = r + DIR_DELTAS[dir].dr;
      const nc = c + DIR_DELTAS[dir].dc;
      if (nr < 0 || nr >= height || nc < 0 || nc >= width) continue;
      const nIdx = nr * width + nc;
      const opp = ((d + 2) % 4) as Direction;
      if (portsByCell[nIdx][opp] && !connected[nIdx]) {
        connected[nIdx] = true;
        distances[nIdx] = distances[curr] + 1;
        flowFromDir[nIdx] = opp;
        queue.push(nIdx);
      }
    }
  }

  const isSolved = connectedCount === totalPipes && unmatchedCount === 0;

  return {
    connected,
    distances,
    flowFromDir,
    unmatchedPorts,
    connectedCount,
    totalPipes,
    unmatchedCount,
    isSolved,
  };
}
