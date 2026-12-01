/**
 * Pong for the footer, drawn like everything else: one canvas pixel per
 * printed dot. You are the left paddle; it follows the pointer or a finger,
 * or the arrow keys. First to seven. The loop only runs while a match is in
 * play, and it pauses itself when its tab or its strip goes out of sight.
 *
 * It is tuned to be easy to pick up: the paddle goes exactly where you point,
 * the ball starts slow and gains a little on every hit, and the machine is
 * slower than a well-angled shot, so rallies can be won.
 */

/** Pitch of the print grid in CSS pixels; must match dither.css. */
const PITCH = 4;

/** Physics runs at a fixed rate, so the game plays the same on any display. */
const STEP = 1 / 120;
const MAX_FRAME = 0.1;

const PADDLE = 8;
const INSET = 3;
const BALL = 2;
const KEY_SPEED = 70;
const CPU_SPEED = 44;
const SERVE_SPEED = 62;
const TOP_SPEED = 150;
/** Each return is this much faster than the last. */
const QUICKEN = 1.06;
/** Steepest angle off a paddle's edge, in radians. */
const MAX_ANGLE = 0.95;
const SERVE_DELAY_MS = 700;
const TO_WIN = 7;

type Phase = "idle" | "lost" | "paused" | "playing" | "won";

export interface PongGame {
  /** Hold a direction with the keys: -1 up, 1 down, 0 let go. */
  move: (direction: number) => void;
  /** Serve, resume, or start a new match. */
  press: () => void;
  /** Put the paddle's centre at this share of the strip's height. */
  steer: (share: number) => void;
  stop: () => void;
}

export interface PongEvents {
  onPhase: (phase: Phase) => void;
  onScore: (you: number, cpu: number) => void;
}

const NOOP: PongGame = {
  move: () => undefined,
  press: () => undefined,
  steer: () => undefined,
  stop: () => undefined,
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

export function startPong(
  canvas: HTMLCanvasElement,
  events: PongEvents
): PongGame {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return NOOP;
  }

  const size = { h: 0, w: 0 };
  const ball = { speed: SERVE_SPEED, vx: 0, vy: 0, x: 0, y: 0 };
  const score = { cpu: 0, you: 0 };
  let phase: Phase = "idle";
  let you = 0;
  let cpu = 0;
  let held = 0;
  let serveAt = 0;
  let frame = 0;
  let last = 0;
  let owed = 0;

  const setPhase = (next: Phase) => {
    phase = next;
    events.onPhase(next);
  };
  const limit = () => size.h - PADDLE;

  const draw = () => {
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.fillStyle = getComputedStyle(canvas).color;
    // The net: a dashed line down the middle.
    for (let y = 1; y < size.h; y += 4) {
      ctx.fillRect(Math.floor(size.w / 2), y, 1, 2);
    }
    ctx.fillRect(INSET, Math.round(you), 2, PADDLE);
    ctx.fillRect(size.w - INSET - 2, Math.round(cpu), 2, PADDLE);
    if (phase !== "idle") {
      ctx.fillRect(Math.round(ball.x), Math.round(ball.y), BALL, BALL);
    }
  };

  /** Ball to the middle, heading for whoever is to receive, after a beat. */
  const serve = (toward: number, now: number) => {
    ball.speed = SERVE_SPEED;
    ball.x = size.w / 2 - 1;
    ball.y = size.h / 2 - 1;
    const angle = (Math.random() - 0.5) * 0.7;
    ball.vx = Math.cos(angle) * ball.speed * toward;
    ball.vy = Math.sin(angle) * ball.speed;
    serveAt = now + SERVE_DELAY_MS;
  };

  /** Sends the ball back, steeper the further from the paddle's middle. */
  const strike = (paddleTop: number, toward: number) => {
    const offset =
      (ball.y + BALL / 2 - (paddleTop + PADDLE / 2)) / (PADDLE / 2);
    const angle = clamp(offset, -1, 1) * MAX_ANGLE;
    ball.speed = Math.min(TOP_SPEED, ball.speed * QUICKEN);
    ball.vx = Math.cos(angle) * ball.speed * toward;
    ball.vy = Math.sin(angle) * ball.speed;
  };

  const point = (toYou: boolean, now: number) => {
    if (toYou) {
      score.you += 1;
    } else {
      score.cpu += 1;
    }
    events.onScore(score.you, score.cpu);
    if (score.you >= TO_WIN || score.cpu >= TO_WIN) {
      setPhase(score.you > score.cpu ? "won" : "lost");
      return;
    }
    // Whoever lost the point receives.
    serve(toYou ? 1 : -1, now);
  };

  const movePaddles = () => {
    you = clamp(you + held * KEY_SPEED * STEP, 0, limit());
    // The machine only chases a ball coming its way, and not very fast.
    const aim =
      ball.vx > 0 ? ball.y + BALL / 2 - PADDLE / 2 : size.h / 2 - PADDLE / 2;
    const reach = CPU_SPEED * STEP;
    cpu = clamp(cpu + clamp(aim - cpu, -reach, reach), 0, limit());
  };

  const moveBall = (now: number) => {
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    if (ball.y <= 0 || ball.y >= size.h - BALL) {
      ball.y = clamp(ball.y, 0, size.h - BALL);
      ball.vy = -ball.vy;
    }

    const within = (top: number) =>
      ball.y + BALL > top && ball.y < top + PADDLE;
    const face = INSET + 2;
    const far = size.w - INSET - 2 - BALL;
    if (ball.vx < 0 && ball.x <= face && ball.x >= INSET - 2 && within(you)) {
      ball.x = face;
      strike(you, 1);
    } else if (
      ball.vx > 0 &&
      ball.x >= far &&
      ball.x <= far + 4 &&
      within(cpu)
    ) {
      ball.x = far;
      strike(cpu, -1);
    }

    if (ball.x < -BALL) {
      point(false, now);
    } else if (ball.x > size.w) {
      point(true, now);
    }
  };

  const tick = (now: number) => {
    frame = 0;
    owed += Math.min(MAX_FRAME, last ? (now - last) / 1000 : STEP);
    last = now;
    while (owed >= STEP && phase === "playing") {
      owed -= STEP;
      movePaddles();
      if (now >= serveAt) {
        moveBall(now);
      }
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
    score.you = 0;
    score.cpu = 0;
    events.onScore(0, 0);
    serve(Math.random() < 0.5 ? 1 : -1, performance.now());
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
    const before = size.h;
    // Whole cells only, so the dots stay on the page's grid.
    size.w = Math.ceil(canvas.clientWidth / PITCH);
    size.h = Math.ceil(canvas.clientHeight / PITCH);
    canvas.width = size.w;
    canvas.height = size.h;
    if (before === 0) {
      you = limit() / 2;
      cpu = limit() / 2;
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
      }
    },
    steer: (share) => {
      you = clamp(share * size.h - PADDLE / 2, 0, limit());
      if (phase !== "playing") {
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
