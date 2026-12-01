"use client";

import type { KeyboardEvent, PointerEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PongGame } from "@/modules/game/pong";

type Phase = "idle" | "lost" | "paused" | "playing" | "won";

const SERVE_KEYS = new Set([" ", "Enter"]);
const UP_KEYS = new Set(["ArrowUp", "w", "W"]);
const DOWN_KEYS = new Set(["ArrowDown", "s", "S"]);

/**
 * Pong in the footer. The game is its own chunk, fetched when the footer
 * comes near the screen, so pages that are never scrolled to the bottom never
 * load it. Your paddle follows the pointer or a finger; a press or Space
 * serves. Keys only count while the game has focus, so the arrows and Space
 * still scroll the page everywhere else.
 */
export function FooterGame({
  labels,
}: {
  labels: {
    cpu: string;
    game: string;
    lost: string;
    paused: string;
    play: string;
    won: string;
    you: string;
  };
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const game = useRef<PongGame | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState({ cpu: 0, you: 0 });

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
        const { startPong } = await import("@/modules/game/pong");
        if (cancelled) {
          return;
        }
        game.current = startPong(canvas, {
          onPhase: setPhase,
          onScore: (you, cpu) => setScore({ cpu, you }),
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
    game.current?.steer((event.clientY - box.top) / box.height);
  }, []);
  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      // Keep following a finger that drifts off the strip mid-rally.
      event.currentTarget.setPointerCapture(event.pointerId);
      steer(event);
      game.current?.press();
    },
    [steer]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (SERVE_KEYS.has(event.key)) {
        event.preventDefault();
        if (!event.repeat) {
          game.current?.press();
        }
      } else if (UP_KEYS.has(event.key)) {
        event.preventDefault();
        game.current?.move(-1);
      } else if (DOWN_KEYS.has(event.key)) {
        event.preventDefault();
        game.current?.move(1);
      }
    },
    []
  );
  const handleKeyUp = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (UP_KEYS.has(event.key) || DOWN_KEYS.has(event.key)) {
      game.current?.move(0);
    }
  }, []);
  const handleBlur = useCallback(() => game.current?.move(0), []);

  const hints: Record<Phase, string> = {
    idle: labels.play,
    lost: labels.lost,
    paused: labels.paused,
    playing: "",
    won: labels.won,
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
          <span>
            {labels.you} {score.you}
          </span>
          <span>
            {score.cpu} {labels.cpu}
          </span>
        </span>
      )}
    </button>
  );
}
