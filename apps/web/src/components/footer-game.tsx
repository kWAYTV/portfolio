"use client";

import type { KeyboardEvent, PointerEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BricksGame } from "@/modules/game/bricks";

type Phase = "idle" | "over" | "paused" | "playing";

const LAUNCH_KEYS = new Set([" ", "Enter", "ArrowUp"]);
const LEFT_KEYS = new Set(["ArrowLeft", "a", "A"]);
const RIGHT_KEYS = new Set(["ArrowRight", "d", "D"]);
const LIVES = [0, 1, 2];

/**
 * The brick breaker in the footer. The game is its own chunk, fetched when
 * the footer comes near the screen, so pages that are never scrolled to the
 * bottom never load it. The paddle follows the pointer or a thumb sliding
 * along the strip; a tap or Space launches the ball. Keys only count while
 * the game has focus, so Space and the arrows still scroll the page.
 */
export function FooterGame({
  labels,
}: {
  labels: {
    best: string;
    game: string;
    over: string;
    paused: string;
    play: string;
  };
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const game = useRef<BricksGame | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [stats, setStats] = useState({ lives: 3, score: 0 });
  const [best, setBest] = useState(0);

  useEffect(() => {
    const button = buttonRef.current;
    const canvas = canvasRef.current;
    if (!(button && canvas)) {
      return;
    }
    let cancelled = false;

    const near = new IntersectionObserver(
      async ([entry]) => {
        if (!entry?.isIntersecting) {
          return;
        }
        near.disconnect();
        const { startBricks } = await import("@/modules/game/bricks");
        if (cancelled) {
          return;
        }
        game.current = startBricks(canvas, {
          onOver: setBest,
          onPhase: setPhase,
          onStats: (score, lives) => setStats({ lives, score }),
        });
      },
      { rootMargin: "400px" }
    );
    near.observe(button);

    return () => {
      cancelled = true;
      near.disconnect();
      game.current?.stop();
      game.current = null;
    };
  }, []);

  const steer = useCallback((event: PointerEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    game.current?.steer((event.clientX - box.left) / box.width);
  }, []);
  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      steer(event);
      game.current?.press();
    },
    [steer]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (LAUNCH_KEYS.has(event.key)) {
        event.preventDefault();
        if (!event.repeat) {
          game.current?.press();
        }
      } else if (LEFT_KEYS.has(event.key)) {
        event.preventDefault();
        game.current?.move(-1);
      } else if (RIGHT_KEYS.has(event.key)) {
        event.preventDefault();
        game.current?.move(1);
      }
    },
    []
  );
  const handleKeyUp = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (LEFT_KEYS.has(event.key) || RIGHT_KEYS.has(event.key)) {
      game.current?.move(0);
    }
  }, []);
  const handleBlur = useCallback(() => game.current?.move(0), []);

  const hints: Record<Phase, string> = {
    idle: labels.play,
    over: labels.over,
    paused: labels.paused,
    playing: "",
  };

  return (
    <button
      className="footgame"
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onPointerDown={handlePointerDown}
      onPointerMove={steer}
      ref={buttonRef}
      type="button"
    >
      <canvas ref={canvasRef} />
      <span className="sr-only">{labels.game}. </span>
      <span className="footgame-hint">{hints[phase]}</span>
      {phase === "idle" ? null : (
        <span className="footgame-score mono">
          <span>{stats.score}</span>
          {phase === "over" && best > 0 ? (
            <span className="footgame-best">
              {labels.best} {best}
            </span>
          ) : null}
          <span aria-hidden="true" className="footgame-lives">
            {LIVES.map((life) => (
              <i data-spent={life >= stats.lives || undefined} key={life} />
            ))}
          </span>
        </span>
      )}
    </button>
  );
}
