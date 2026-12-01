"use client";

import type { KeyboardEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RunnerGame } from "@/modules/game/runner";

type Phase = "idle" | "over" | "paused" | "playing";

const JUMP_KEYS = new Set([" ", "ArrowUp", "Enter", "w", "W"]);
const DIVE_KEYS = new Set(["ArrowDown", "s", "S"]);
const SCORE_DIGITS = 5;

const pad = (value: number) => String(value).padStart(SCORE_DIGITS, "0");

/**
 * The runner in the footer. The game is its own chunk, fetched when the
 * footer comes near the screen, so the first press is instant and pages that
 * are never scrolled to the bottom never load it. Press, tap, Space or the up
 * arrow starts it and jumps (hold for a higher jump); the down arrow drops.
 * Keys only count while the game has focus, so Space still scrolls the page.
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
  const game = useRef<RunnerGame | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [night, setNight] = useState(false);
  const [flash, setFlash] = useState(0);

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
        const { startRunner } = await import("@/modules/game/runner");
        if (cancelled) {
          return;
        }
        game.current = startRunner(canvas, {
          onMilestone: () => setFlash((count) => count + 1),
          onNight: setNight,
          onOver: setBest,
          onPhase: setPhase,
          onScore: setScore,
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

  const press = useCallback(() => game.current?.press(), []);
  const release = useCallback(() => game.current?.release(), []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (JUMP_KEYS.has(event.key)) {
        event.preventDefault();
        // A held key repeats: only the first one is a press.
        if (!event.repeat) {
          game.current?.press();
        }
      } else if (DIVE_KEYS.has(event.key)) {
        event.preventDefault();
        game.current?.dive();
      }
    },
    []
  );
  const handleKeyUp = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (JUMP_KEYS.has(event.key)) {
      event.preventDefault();
      game.current?.release();
    }
  }, []);

  const hints: Record<Phase, string> = {
    idle: labels.play,
    over: labels.over,
    paused: labels.paused,
    playing: "",
  };

  return (
    <button
      className="footgame"
      data-night={night || undefined}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onPointerCancel={release}
      onPointerDown={press}
      onPointerLeave={release}
      onPointerUp={release}
      ref={buttonRef}
      type="button"
    >
      <canvas ref={canvasRef} />
      <span className="sr-only">{labels.game}. </span>
      <span className="footgame-hint">{hints[phase]}</span>
      {phase === "idle" ? null : (
        <span className="footgame-score mono">
          {best > 0 ? (
            <span className="footgame-best">
              {labels.best} {pad(best)}
            </span>
          ) : null}
          <span data-flash={flash > 0 || undefined} key={flash}>
            {pad(score)}
          </span>
        </span>
      )}
    </button>
  );
}
