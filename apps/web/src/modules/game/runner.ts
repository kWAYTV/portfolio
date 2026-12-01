/**
 * A small endless runner for the footer, drawn like everything else: one
 * canvas pixel per printed dot. The loop only runs while a game is in play.
 *
 * The feel follows what makes the Chrome dinosaur game work:
 * - a held press jumps higher than a tap, and letting go cuts the jump short;
 * - a press just before landing is remembered and fires on touchdown;
 * - the pace ramps, and the gap between obstacles grows with it, so a clean
 *   jump is always possible;
 * - birds only appear once it is fast, low (jump them) or high (run under);
 * - every 700 points the picture flips to its negative for a while;
 * - after a crash, presses are ignored for a moment, so mashing does not
 *   skip the score;
 * - it pauses itself when its tab or its strip goes out of sight.
 */

/** Pitch of the print grid in CSS pixels; must match dither.css. */
const PITCH = 4;
const BEST_KEY = "runner:best";

/** Physics runs at a fixed rate, so the game plays the same on any display. */
const STEP = 1 / 120;
const MAX_FRAME = 0.1;
const GRAVITY = 640;
const JUMP = 126;
/** Letting go while rising faster than this drops to it: the short hop. */
const HOP = 58;
const FAST_FALL = 3;
const BUFFER_MS = 140;
const CRASH_LOCK_MS = 450;

const START_SPEED = 72;
const TOP_SPEED = 165;
/** Cells per second gained for every second survived. */
const RAMP = 2.4;
const BIRD_SPEED = 108;

const RUNNER_X = 6;
const GROUND_INSET = 2;
const POINT = 10;
const NIGHT_EVERY = 700;
const NIGHT_LASTS = 220;
const MILESTONE = 100;

const RUNNER = [
  [
    "......####",
    ".....##.##",
    ".....#####",
    ".....###..",
    "#...####..",
    "##.######.",
    "########.#",
    ".#######..",
    "..#####...",
    "..#...##..",
    "..##......",
  ],
  [
    "......####",
    ".....##.##",
    ".....#####",
    ".....###..",
    "#...####..",
    "##.######.",
    "########.#",
    ".#######..",
    "..#####...",
    "..##..#...",
    "......##..",
  ],
];

/** The same runner after a crash: the eye is a cross. */
const CRASHED = [
  "......####",
  ".....#.#.#",
  ".....##.##",
  ".....###..",
  "#...####..",
  "##.######.",
  "########.#",
  ".#######..",
  "..#####...",
  "..#...#...",
  "..##..##..",
];

const CACTI = [
  ["..#..", "#.#..", "#.#.#", "###.#", "..###", "..#..", "..#..", "..#.."],
  [
    "...#...",
    "...#.#.",
    "#..#.#.",
    "#..###.",
    "####...",
    "...#...",
    "...#...",
    "...#...",
    "...#...",
    "...#...",
    "...#...",
  ],
  [
    "#.#...#.#",
    "#.#.#.#.#",
    "###.#.###",
    ".#.###.#.",
    ".#..#..#.",
    ".#..#..#.",
  ],
];

const BIRD = [
  [
    "..#......",
    ".###.....",
    "#########",
    "...#####.",
    "...###...",
    "...#.....",
  ],
  [
    "...#.....",
    "...###...",
    "#########",
    ".#######.",
    "..#......",
    ".........",
  ],
];

const CLOUD = ["...####....", ".########..", "###########"];

type Phase = "idle" | "over" | "paused" | "playing";

interface Obstacle {
  /** Height of its lowest row above the ground. */
  altitude: number;
  frames: string[][];
  x: number;
}

export interface RunnerGame {
  /** Drop faster while in the air. */
  dive: () => void;
  /** Start, resume, or jump. Hold for a higher jump. */
  press: () => void;
  /** Let go of the jump. */
  release: () => void;
  stop: () => void;
}

export interface RunnerEvents {
  onMilestone: () => void;
  onNight: (night: boolean) => void;
  onOver: (best: number) => void;
  onPhase: (phase: Phase) => void;
  onScore: (score: number) => void;
}

const NOOP: RunnerGame = {
  dive: () => undefined,
  press: () => undefined,
  release: () => undefined,
  stop: () => undefined,
};

function stamp(
  ctx: CanvasRenderingContext2D,
  shape: string[],
  x: number,
  y: number
) {
  for (const [row, line] of shape.entries()) {
    for (let column = 0; column < line.length; column += 1) {
      if (line[column] === "#") {
        ctx.fillRect(Math.round(x) + column, Math.round(y) + row, 1, 1);
      }
    }
  }
}

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeBest(score: number) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private browsing and disabled storage throw.
  }
}

const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function startRunner(
  canvas: HTMLCanvasElement,
  events: RunnerEvents
): RunnerGame {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return NOOP;
  }

  const stride = RUNNER[0] ?? [];
  const tall = stride.length;
  const size = { h: 0, w: 0 };
  let phase: Phase = "idle";
  let obstacles: Obstacle[] = [];
  let clouds: Array<{ x: number; y: number }> = [];
  let frame = 0;
  let last = 0;
  let owed = 0;
  let lift = 0;
  let rise = 0;
  let held = false;
  let diving = false;
  let wanted = 0;
  let lockedUntil = 0;
  let speed = START_SPEED;
  let travelled = 0;
  let nextAt = 0;
  let score = 0;
  let night = false;

  const floor = () => size.h - GROUND_INSET;
  const setPhase = (next: Phase) => {
    phase = next;
    events.onPhase(next);
  };

  const draw = () => {
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.fillStyle = getComputedStyle(canvas).color;
    for (const cloud of clouds) {
      stamp(ctx, CLOUD, cloud.x, cloud.y);
    }
    // The ground: a dashed line that scrolls with the run.
    for (let x = -(Math.floor(travelled) % 6); x < size.w; x += 6) {
      ctx.fillRect(x, floor(), 3, 1);
    }
    let pose = RUNNER[lift > 0 ? 0 : Math.floor(travelled / 8) % 2] ?? stride;
    if (phase === "over") {
      pose = CRASHED;
    }
    stamp(ctx, pose, RUNNER_X, floor() - tall - lift);
    const beat = Math.floor(travelled / 14) % 2;
    for (const obstacle of obstacles) {
      const shape = obstacle.frames[beat % obstacle.frames.length] ?? [];
      stamp(ctx, shape, obstacle.x, floor() - obstacle.altitude - shape.length);
    }
  };

  /** Boxes a cell smaller than the drawing, so near misses feel fair. */
  const crashed = () =>
    obstacles.some((obstacle) => {
      const shape = obstacle.frames[0] ?? [];
      const width = shape[0]?.length ?? 0;
      return (
        obstacle.x + 1 < RUNNER_X + 9 &&
        obstacle.x + width - 1 > RUNNER_X + 2 &&
        lift < obstacle.altitude + shape.length - 1 &&
        lift + tall - 2 > obstacle.altitude
      );
    });

  const spawn = () => {
    const bird = speed > BIRD_SPEED && Math.random() < 0.28;
    if (bird) {
      // Low: jump it. High: stay on the ground and it passes overhead.
      obstacles.push({
        altitude: Math.random() < 0.5 ? 1 : tall + 2,
        frames: BIRD,
        x: size.w + 2,
      });
    } else {
      const shape = pick(CACTI);
      if (shape) {
        obstacles.push({ altitude: 0, frames: [shape], x: size.w + 2 });
      }
    }
    // The gap is measured in time, so it widens as the pace picks up and
    // there is always room to land and jump again.
    nextAt = travelled + speed * (0.72 + Math.random() * 0.85);
  };

  const jump = () => {
    rise = JUMP;
    lift = 0.01;
    wanted = 0;
    diving = false;
  };

  /** The runner: gravity, the short hop, and a buffered press on landing. */
  const fly = (now: number) => {
    if (lift > 0) {
      rise -= GRAVITY * (diving ? FAST_FALL : 1) * STEP;
      // A tap, not a hold: stop climbing early.
      if (!held && rise > HOP) {
        rise = HOP;
      }
      lift = Math.max(0, lift + rise * STEP);
    }
    if (lift === 0 && wanted && now - wanted < BUFFER_MS) {
      jump();
    }
  };

  /** Everything else slides left; clouds drift slower and wrap around. */
  const scroll = () => {
    for (const obstacle of obstacles) {
      obstacle.x -= speed * STEP;
    }
    obstacles = obstacles.filter((obstacle) => obstacle.x > -12);
    for (const cloud of clouds) {
      cloud.x -= speed * 0.18 * STEP;
      if (cloud.x < -12) {
        cloud.x = size.w + Math.random() * 30;
        cloud.y = 5 + Math.floor(Math.random() * 5);
      }
    }
  };

  const advance = (now: number) => {
    speed = Math.min(TOP_SPEED, speed + RAMP * STEP);
    travelled += speed * STEP;
    fly(now);
    scroll();
    if (travelled >= nextAt) {
      spawn();
    }
  };

  const keepScore = () => {
    const reached = Math.floor(travelled / POINT);
    if (reached === score) {
      return;
    }
    score = reached;
    events.onScore(score);
    if (score % MILESTONE === 0) {
      events.onMilestone();
    }
    const dark = score >= NIGHT_EVERY && score % NIGHT_EVERY < NIGHT_LASTS;
    if (dark !== night) {
      night = dark;
      events.onNight(night);
    }
  };

  const end = (now: number) => {
    lockedUntil = now + CRASH_LOCK_MS;
    const best = Math.max(readBest(), score);
    writeBest(best);
    setPhase("over");
    events.onOver(best);
    draw();
    navigator.vibrate?.(40);
  };

  const tick = (now: number) => {
    frame = 0;
    owed += Math.min(MAX_FRAME, last ? (now - last) / 1000 : STEP);
    last = now;
    while (owed >= STEP) {
      owed -= STEP;
      advance(now);
      if (crashed()) {
        end(now);
        return;
      }
    }
    keepScore();
    draw();
    frame = requestAnimationFrame(tick);
  };

  const run = () => {
    last = 0;
    owed = 0;
    setPhase("playing");
    if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  };

  const begin = () => {
    obstacles = [];
    clouds = [0.25, 0.6, 0.95].map((at, index) => ({
      x: size.w * at,
      y: 5 + index * 2,
    }));
    lift = 0;
    rise = 0;
    wanted = 0;
    speed = START_SPEED;
    travelled = 0;
    nextAt = speed * 0.9;
    score = 0;
    if (night) {
      night = false;
      events.onNight(false);
    }
    events.onScore(0);
    run();
  };

  const pause = () => {
    if (phase !== "playing") {
      return;
    }
    cancelAnimationFrame(frame);
    frame = 0;
    setPhase("paused");
  };

  const sized = new ResizeObserver(() => {
    // Whole cells only, so the dots stay on the page's grid.
    size.w = Math.ceil(canvas.clientWidth / PITCH);
    size.h = Math.ceil(canvas.clientHeight / PITCH);
    canvas.width = size.w;
    canvas.height = size.h;
    draw();
  });
  const watched = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) {
      pause();
    }
  });
  const handleVisibility = () => {
    if (document.hidden) {
      pause();
    }
  };
  // The strip changes colour with the theme and at night: repaint when idle.
  const themed = new MutationObserver(() => {
    if (phase !== "playing") {
      requestAnimationFrame(draw);
    }
  });

  sized.observe(canvas);
  watched.observe(canvas);
  themed.observe(document.documentElement, {
    attributeFilter: ["class"],
    attributes: true,
  });
  document.addEventListener("visibilitychange", handleVisibility);

  return {
    dive: () => {
      diving = lift > 0;
    },
    press: () => {
      const now = performance.now();
      held = true;
      if (phase === "playing") {
        if (lift === 0) {
          jump();
        } else {
          wanted = now;
        }
      } else if (phase === "paused") {
        run();
      } else if (now >= lockedUntil) {
        begin();
      }
    },
    release: () => {
      held = false;
    },
    stop: () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      watched.disconnect();
      themed.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
    },
  };
}
