/**
 * A brick breaker for the footer, drawn like everything else: one canvas
 * pixel per printed dot. The paddle slides along the bottom of the strip and
 * follows the pointer or a thumb, so it plays the same on a phone as with a
 * mouse. The loop only runs while a game is in play, and it pauses itself
 * when its tab or its strip goes out of sight.
 *
 * It is tuned to be easy to pick up: the paddle goes exactly where you point,
 * the ball starts slow and gains a little with every brick, and there are
 * three lives.
 */

/** Pitch of the print grid in CSS pixels; must match dither.css. */
const PITCH = 4;
const BEST_KEY = "bricks:best";

/** Physics runs at a fixed rate, so the game plays the same on any display. */
const STEP = 1 / 120;
const MAX_FRAME = 0.1;

const BALL = 2;
const PADDLE_HEIGHT = 2;
const PADDLE_LIFT = 3;
const KEY_SPEED = 110;
/** The wall starts below the row the score is written on. */
const BRICK = { gap: 1, height: 2, rows: 3, top: 7, width: 6 } as const;
const START_SPEED = 46;
const TOP_SPEED = 96;
/** Each brick makes the ball this much faster. */
const QUICKEN = 1.012;
/** Each cleared wall starts this much faster than the last. */
const LEVEL_UP = 1.1;
/** Steepest angle off the paddle's edge, in radians from straight up. */
const MAX_ANGLE = 1.05;
const LIVES = 3;

type Phase = "idle" | "over" | "paused" | "playing";

export interface BricksGame {
  /** Hold a direction with the keys: -1 left, 1 right, 0 let go. */
  move: (direction: number) => void;
  /** Launch the ball, resume, or start again. */
  press: () => void;
  /** Put the paddle's centre at this share of the strip's width. */
  steer: (share: number) => void;
  stop: () => void;
}

export interface BricksEvents {
  onOver: (best: number) => void;
  onPhase: (phase: Phase) => void;
  onStats: (score: number, lives: number) => void;
}

const NOOP: BricksGame = {
  move: () => undefined,
  press: () => undefined,
  steer: () => undefined,
  stop: () => undefined,
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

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

interface Brick {
  alive: boolean;
  x: number;
  y: number;
}

export function startBricks(
  canvas: HTMLCanvasElement,
  events: BricksEvents
): BricksGame {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return NOOP;
  }

  const size = { h: 0, w: 0 };
  const ball = { speed: START_SPEED, vx: 0, vy: 0, x: 0, y: 0 };
  let phase: Phase = "idle";
  let bricks: Brick[] = [];
  let paddle = 0;
  let paddleWidth = 16;
  let held = 0;
  /** The ball rides the paddle until it is launched. */
  let resting = true;
  let lives = LIVES;
  let score = 0;
  let level = 0;
  let frame = 0;
  let last = 0;
  let owed = 0;

  const setPhase = (next: Phase) => {
    phase = next;
    events.onPhase(next);
  };
  const paddleTop = () => size.h - PADDLE_LIFT - PADDLE_HEIGHT;

  const buildWall = () => {
    const pitch = BRICK.width + BRICK.gap;
    const columns = Math.max(1, Math.floor((size.w - 2) / pitch));
    const left = Math.floor((size.w - (columns * pitch - BRICK.gap)) / 2);
    bricks = [];
    for (let row = 0; row < BRICK.rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        bricks.push({
          alive: true,
          x: left + column * pitch,
          y: BRICK.top + row * (BRICK.height + BRICK.gap),
        });
      }
    }
  };

  const draw = () => {
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.fillStyle = getComputedStyle(canvas).color;
    for (const brick of bricks) {
      if (brick.alive) {
        ctx.fillRect(brick.x, brick.y, BRICK.width, BRICK.height);
      }
    }
    ctx.fillRect(Math.round(paddle), paddleTop(), paddleWidth, PADDLE_HEIGHT);
    ctx.fillRect(Math.round(ball.x), Math.round(ball.y), BALL, BALL);
  };

  const rest = () => {
    resting = true;
    ball.x = paddle + paddleWidth / 2 - BALL / 2;
    ball.y = paddleTop() - BALL;
  };

  const launch = () => {
    resting = false;
    const angle = (Math.random() - 0.5) * 0.9;
    ball.vx = Math.sin(angle) * ball.speed;
    ball.vy = -Math.cos(angle) * ball.speed;
  };

  /** Off the paddle, steeper the further from its middle the ball lands. */
  const bounce = () => {
    const offset =
      (ball.x + BALL / 2 - (paddle + paddleWidth / 2)) / (paddleWidth / 2);
    const angle = clamp(offset, -1, 1) * MAX_ANGLE;
    ball.y = paddleTop() - BALL;
    ball.vx = Math.sin(angle) * ball.speed;
    ball.vy = -Math.cos(angle) * ball.speed;
  };

  const breakBrick = (fromY: number) => {
    const brick = bricks.find(
      (candidate) =>
        candidate.alive &&
        ball.x + BALL > candidate.x &&
        ball.x < candidate.x + BRICK.width &&
        ball.y + BALL > candidate.y &&
        ball.y < candidate.y + BRICK.height
    );
    if (!brick) {
      return;
    }
    brick.alive = false;
    score += 1;
    events.onStats(score, lives);
    // Came in from above or below: turn back. Otherwise it clipped a side.
    const vertical = fromY + BALL <= brick.y || fromY >= brick.y + BRICK.height;
    if (vertical) {
      ball.vy = -ball.vy;
    } else {
      ball.vx = -ball.vx;
    }
    ball.speed = Math.min(TOP_SPEED, ball.speed * QUICKEN);

    if (bricks.every((candidate) => !candidate.alive)) {
      level += 1;
      ball.speed = Math.min(TOP_SPEED, START_SPEED * LEVEL_UP ** level);
      buildWall();
      rest();
    }
  };

  const drop = () => {
    lives -= 1;
    events.onStats(score, lives);
    if (lives > 0) {
      rest();
      return;
    }
    const best = Math.max(readBest(), score);
    writeBest(best);
    setPhase("over");
    events.onOver(best);
    navigator.vibrate?.(40);
  };

  const advance = () => {
    paddle = clamp(paddle + held * KEY_SPEED * STEP, 0, size.w - paddleWidth);
    if (resting) {
      rest();
      return;
    }

    const fromY = ball.y;
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    if (ball.x <= 0 || ball.x >= size.w - BALL) {
      ball.x = clamp(ball.x, 0, size.w - BALL);
      ball.vx = -ball.vx;
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = -ball.vy;
    }

    const onPaddle =
      ball.vy > 0 &&
      ball.y + BALL >= paddleTop() &&
      ball.y + BALL <= paddleTop() + PADDLE_HEIGHT + 1 &&
      ball.x + BALL > paddle &&
      ball.x < paddle + paddleWidth;
    if (onPaddle) {
      bounce();
    } else if (ball.y > size.h) {
      drop();
    } else {
      breakBrick(fromY);
    }
  };

  const tick = (now: number) => {
    frame = 0;
    owed += Math.min(MAX_FRAME, last ? (now - last) / 1000 : STEP);
    last = now;
    while (owed >= STEP && phase === "playing") {
      owed -= STEP;
      advance();
    }
    draw();
    if (phase === "playing") {
      frame = requestAnimationFrame(tick);
    }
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
    lives = LIVES;
    score = 0;
    level = 0;
    ball.speed = START_SPEED;
    buildWall();
    rest();
    events.onStats(score, lives);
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
    // A narrow screen gets a paddle that is wider for its court.
    paddleWidth = size.w < 110 ? 18 : 20;
    paddle = clamp(
      paddle || (size.w - paddleWidth) / 2,
      0,
      size.w - paddleWidth
    );
    if (phase === "idle" || phase === "over") {
      buildWall();
      rest();
    }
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
  // The strip changes colour with the theme: repaint when nothing is moving.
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
    move: (direction) => {
      held = direction;
    },
    press: () => {
      if (phase === "paused") {
        run();
      } else if (phase !== "playing") {
        begin();
        launch();
      } else if (resting) {
        launch();
      }
    },
    steer: (share) => {
      paddle = clamp(share * size.w - paddleWidth / 2, 0, size.w - paddleWidth);
      if (phase !== "playing") {
        if (resting) {
          rest();
        }
        draw();
      }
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
