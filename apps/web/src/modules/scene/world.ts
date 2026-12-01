/**
 * The world of the descent, as line segments. The camera travels down the z
 * axis, from the monitor at z = 0 to the signal at the far end; x is right
 * and y is up. Everything here is built once and never changes.
 */

/** Where each stretch of the route sits on the z axis. */
export const ROUTE = {
  boardEnd: -116,
  boardStart: -58,
  chipStart: -118,
  codeEnd: -56,
  codeStart: -4,
  horizon: -204,
  signalStart: -158,
} as const;

/** A run of segments close together in z, so whole runs can be skipped. */
/**
 * How a chunk adapts to the viewport. `frame` is stretched to fit the hero
 * text, `squeeze` narrows in x so a corridor fits a tall screen, `shrink`
 * scales evenly so turning shapes stay square.
 */
export type Fit = "frame" | "shrink" | "squeeze";

/** Half the width of the corridors: the engine fits this to the screen. */
export const WALL = 4.4;

/** The monitor before fitting: full width and height, centred on y = 0. */
export const MONITOR = { height: 6.6, width: 9 } as const;

export interface Chunk {
  accent: boolean;
  /** x1 y1 z1 x2 y2 z2, repeated. */
  data: Float32Array;
  /** Smallest z in the chunk (furthest down the route). */
  far: number;
  fit: Fit;
  /** Largest z in the chunk. */
  near: number;
}

type Point = readonly [x: number, y: number, z: number];

const CHUNK_DEPTH = 8;
/** Longer segments are cut up, so fog and clipping act on short pieces. */
const MAX_RUN = 3;

/** Small deterministic generator: the world is the same on every visit. */
function seeded(seed: number) {
  const modulus = 2_147_483_647;
  let state = seed % modulus;
  return () => {
    state = (state * 48_271) % modulus;
    return state / modulus;
  };
}

class Pen {
  private readonly runs = new Map<number, number[]>();

  line(a: Point, b: Point) {
    const pieces = Math.max(1, Math.ceil(Math.abs(a[2] - b[2]) / MAX_RUN));
    for (let i = 0; i < pieces; i += 1) {
      const from = i / pieces;
      const to = (i + 1) / pieces;
      const z1 = a[2] + (b[2] - a[2]) * from;
      const z2 = a[2] + (b[2] - a[2]) * to;
      const key = Math.floor((z1 + z2) / 2 / CHUNK_DEPTH);
      const run = this.runs.get(key) ?? [];
      this.runs.set(key, run);
      run.push(
        a[0] + (b[0] - a[0]) * from,
        a[1] + (b[1] - a[1]) * from,
        z1,
        a[0] + (b[0] - a[0]) * to,
        a[1] + (b[1] - a[1]) * to,
        z2
      );
    }
  }

  path(points: Point[], closed = false) {
    for (let i = 1; i < points.length; i += 1) {
      this.line(points[i - 1] as Point, points[i] as Point);
    }
    if (closed && points.length > 2) {
      this.line(points.at(-1) as Point, points[0] as Point);
    }
  }

  /** An upright rectangle facing the camera. */
  frame(x: number, y: number, z: number, halfW: number, halfH: number) {
    this.path(
      [
        [x - halfW, y - halfH, z],
        [x + halfW, y - halfH, z],
        [x + halfW, y + halfH, z],
        [x - halfW, y + halfH, z],
      ],
      true
    );
  }

  /** A box standing on a floor: `x`, `z` are its centre, `y` its base. */
  box(centre: Point, w: number, h: number, d: number) {
    const [x, y, z] = centre;
    const corners = (level: number): Point[] => [
      [x - w / 2, level, z + d / 2],
      [x + w / 2, level, z + d / 2],
      [x + w / 2, level, z - d / 2],
      [x - w / 2, level, z - d / 2],
    ];
    const base = corners(y);
    const top = corners(y + h);
    this.path(base, true);
    this.path(top, true);
    for (const [i, corner] of base.entries()) {
      this.line(corner, top[i] as Point);
    }
  }

  chunks(fit: Fit, accent = false): Chunk[] {
    return [...this.runs.values()].map((run) => {
      let near = Number.NEGATIVE_INFINITY;
      let far = Number.POSITIVE_INFINITY;
      for (let i = 2; i < run.length; i += 3) {
        const z = run[i] as number;
        near = Math.max(near, z);
        far = Math.min(far, z);
      }
      return { accent, data: new Float32Array(run), far, near, fit };
    });
  }
}

/** A monitor seen from the front: the hero text sits inside its screen. */
function drawMonitor(pen: Pen) {
  const y = 0;
  const w = MONITOR.width / 2;
  const h = MONITOR.height / 2;
  pen.frame(0, y, 0, w, h);
  pen.frame(0, y, 0, w - 0.22, h - 0.22);
  // The back of the case, a little smaller, joined at the corners.
  pen.frame(0, y, -0.9, w - 0.5, h - 0.5);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      pen.line(
        [sx * w, y + sy * h, 0],
        [sx * (w - 0.5), y + sy * (h - 0.5), -0.9]
      );
    }
  }
  const foot = y - h - 1.1;
  pen.path([
    [-0.45, y - h, 0],
    [-0.7, foot, 0],
    [0.7, foot, 0],
    [0.45, y - h, 0],
  ]);
  pen.line([-1.9, foot, 0], [1.9, foot, 0]);
}

/** Through the glass: two walls of source, as rows of token-length dashes. */
function drawCode(pen: Pen, random: () => number) {
  const wall = WALL;
  const top = 2.9;
  const { codeEnd, codeStart } = ROUTE;

  for (const side of [-1, 1]) {
    for (let y = -2.6; y <= 2.6; y += 0.42) {
      let z = codeStart - random() * 2;
      while (z > codeEnd) {
        // A blank stretch now and then: the gap between two functions.
        if (random() < 0.16) {
          z -= 2 + random() * 4;
          continue;
        }
        const token = 0.4 + random() * 2.1;
        const end = Math.max(codeEnd, z - token);
        pen.line([side * wall, y, z], [side * wall, y, end]);
        z = end - 0.28;
      }
    }
    for (const y of [-top, top]) {
      pen.line([side * wall, y, codeStart], [side * wall, y, codeEnd]);
    }
  }
  for (let z = codeStart; z >= codeEnd; z -= 13) {
    pen.frame(0, 0, z, wall, top);
  }
}

function drawTraces(pen: Pen, random: () => number, floor: number) {
  const lane = 0.7;
  const { boardEnd, boardStart } = ROUTE;

  for (let start = -7.7; start <= 7.7; start += lane) {
    let x = start;
    let z = boardStart - random() * 6;
    while (z > boardEnd) {
      const end = Math.max(boardEnd, z - 3 - random() * 9);
      pen.line([x, floor, z], [x, floor, end]);
      z = end;
      if (random() < 0.3) {
        // A via: the trace ends in a pad and picks up further on.
        const pad = 0.14;
        pen.path(
          [
            [x - pad, floor, z],
            [x, floor, z - pad],
            [x + pad, floor, z],
            [x, floor, z + pad],
          ],
          true
        );
        z -= 1.6;
      } else if (z > boardEnd + lane) {
        const turn = (random() < 0.5 ? -1 : 1) * lane;
        const next = Math.abs(x + turn) > 8.4 ? x - turn : x + turn;
        pen.line([x, floor, z], [next, floor, z - lane]);
        x = next;
        z -= lane;
      }
    }
  }
}

/** Down onto the board: traces on the floor, parts standing either side. */
function drawBoard(pen: Pen, random: () => number) {
  const floor = -2.4;
  const { boardEnd, boardStart } = ROUTE;
  drawTraces(pen, random, floor);

  for (let i = 0; i < 26; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (3.1 + random() * 4.6);
    const z = boardStart - 2 - random() * (boardStart - boardEnd - 4);
    const w = 0.6 + random() * 1.2;
    const d = 0.6 + random() * 1.8;
    const tall = random() < 0.35;
    const h = tall ? 1.2 + random() * 1.6 : 0.25 + random() * 0.4;
    pen.box([x, floor, z], w, h, d);
    if (!tall) {
      // A flat package gets a row of legs down each long side.
      for (let leg = -d / 2 + 0.15; leg < d / 2; leg += 0.3) {
        for (const edge of [-1, 1]) {
          const at = x + (edge * w) / 2;
          pen.line([at, floor, z + leg], [at + edge * 0.18, floor, z + leg]);
        }
      }
    }
  }
}

/** Into the chip: square layers stacked down the bore, each turned a little. */
function drawChip(pen: Pen) {
  const face = ROUTE.chipStart;
  const half = 3.6;
  pen.frame(0, 0, face, half, half);
  pen.frame(0, 0, face, half - 0.5, half - 0.5);
  for (let at = -half + 0.5; at <= half - 0.4; at += 0.72) {
    for (const edge of [-1, 1]) {
      pen.line([at, edge * half, face], [at, edge * (half + 0.6), face]);
      pen.line([edge * half, at, face], [edge * (half + 0.6), at, face]);
    }
  }

  const size = 3.1;
  let previous: Point[] | null = null;
  for (let layer = 0; layer < 14; layer += 1) {
    const z = face - 2 - layer * 2.7;
    const turn = layer * 0.12;
    const ring: Point[] = [0, 1, 2, 3].map((corner) => {
      const angle = turn + Math.PI / 4 + (corner * Math.PI) / 2;
      return [
        Math.cos(angle) * size * Math.SQRT2,
        Math.sin(angle) * size * Math.SQRT2,
        z,
      ];
    });
    pen.path(ring, true);
    for (const [i, corner] of ring.entries()) {
      const next = ring[(i + 1) % ring.length] as Point;
      // Bond marks along each edge, pointing inward.
      for (const t of [0.3, 0.5, 0.7]) {
        const x = corner[0] + (next[0] - corner[0]) * t;
        const y = corner[1] + (next[1] - corner[1]) * t;
        pen.line([x, y, z], [x * 0.9, y * 0.9, z]);
      }
      if (previous) {
        pen.line(previous[i] as Point, corner);
      }
    }
    previous = ring;
  }
}

/**
 * Out the bottom: scope traces running to the horizon, along the floor and
 * mirrored overhead so a tall screen has something above the text too.
 */
function drawSignal(pen: Pen) {
  const level = 2.4;
  const { horizon, signalStart } = ROUTE;

  for (const side of [-1, 1]) {
    for (let z = signalStart; z >= horizon; z -= 4) {
      pen.line([-9, side * level, z], [9, side * level, z]);
    }
    for (const x of [-6, -3, 3, 6]) {
      const points: Point[] = [];
      for (let z = signalStart; z >= horizon; z -= 0.5) {
        const wave = Math.sin(z * 0.9 + x) * Math.sin(z * 0.17 + x * 2);
        points.push([x, side * (level - 0.7 - wave * 0.55), z]);
      }
      pen.path(points);
    }
  }
}

/**
 * The one accent in the scene: the contribution year as a skyline on the
 * horizon, one step per week, standing above the text. Without data it falls
 * back to a plain wave.
 */
function drawYear(pen: Pen, weeks: number[]) {
  const base = 1.9;
  const rise = 4.2;
  const span = 22;
  const busiest = Math.max(1, ...weeks);
  const count = weeks.length > 1 ? weeks.length : 53;
  const points: Point[] = [];

  for (let i = 0; i < count; i += 1) {
    const x = -span / 2 + (span * i) / (count - 1);
    const level =
      weeks.length > 1
        ? Math.sqrt((weeks[i] ?? 0) / busiest)
        : 0.5 + 0.5 * Math.sin(i * 0.5);
    points.push([x, base + level * rise, ROUTE.horizon]);
  }
  pen.path(points);
  pen.line([-span / 2, base, ROUTE.horizon], [span / 2, base, ROUTE.horizon]);
}

export function buildWorld(weeks: number[]): Chunk[] {
  const random = seeded(1998);
  const monitor = new Pen();
  drawMonitor(monitor);

  const ink = new Pen();
  drawCode(ink, random);
  drawBoard(ink, random);
  drawSignal(ink);

  const chip = new Pen();
  drawChip(chip);

  const year = new Pen();
  drawYear(year, weeks);

  return [
    ...monitor.chunks("frame"),
    ...ink.chunks("squeeze"),
    ...chip.chunks("shrink"),
    ...year.chunks("squeeze", true),
  ];
}
