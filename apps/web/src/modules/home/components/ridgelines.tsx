"use client";

import { useEffect, useRef } from "react";

const ROWS = 20;
const STEP = 6;
const SPEED = 0.0007;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function trace(
  ctx: CanvasRenderingContext2D,
  row: number,
  w: number,
  h: number,
  t: number
) {
  const base = h * (0.36 + (row / ROWS) * 0.64);
  ctx.beginPath();
  for (let x = 0; x <= w + STEP; x += STEP) {
    const middle = Math.exp(-(((x - w / 2) / (w * 0.2)) ** 2));
    const peak =
      Math.sin(x * 0.021 + row * 1.7 + t * 0.6) +
      Math.sin(x * 0.047 - row * 0.9 - t * 0.9) +
      Math.sin(x * 0.011 + row + t * 0.3);
    const ripple = Math.sin(x * 0.09 + row * 2.1 + t) * 1.2;
    ctx.lineTo(x, base - (Math.abs(peak) / 3) * middle * h * 0.32 - ripple);
  }
}

/** Back rows first; each row erases what it covers, then inks its own line. */
function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  colour: string
) {
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1;
  ctx.lineJoin = "round";

  for (let row = 0; row < ROWS; row += 1) {
    trace(ctx, row, w, h, t);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    ctx.fill();

    trace(ctx, row, w, h, t);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.3 + 0.7 * (row / ROWS);
    ctx.stroke();
  }
}

/**
 * Pen-plotter ridgelines, adapted from the Ridgelines design on designs.here.
 * Strokes in the canvas's CSS `color`, so it follows the theme. The loop stops
 * while the canvas is off-screen and draws a single still frame under reduced
 * motion.
 */
export function Ridgelines() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!(canvas && ctx)) {
      return;
    }

    const still = window.matchMedia(REDUCED_MOTION).matches;
    let w = 0;
    let h = 0;
    let frame = 0;
    let seen = true;

    const draw = (now: number) => {
      frame = 0;
      paint(ctx, w, h, now * SPEED, getComputedStyle(canvas).color);
      if (seen && !still) {
        frame = requestAnimationFrame(draw);
      }
    };
    const start = () => {
      if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    };

    const sized = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      start();
    });
    const watched = new IntersectionObserver(([entry]) => {
      seen = entry?.isIntersecting ?? false;
      if (seen) {
        start();
      }
    });
    // Under reduced motion nothing repaints, so follow theme changes by hand.
    const themed = new MutationObserver(start);

    sized.observe(canvas);
    watched.observe(canvas);
    themed.observe(document.documentElement, {
      attributeFilter: ["class"],
      attributes: true,
    });

    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      watched.disconnect();
      themed.disconnect();
    };
  }, []);

  return (
    <div aria-hidden="true" className="ridge">
      <canvas ref={ref} />
    </div>
  );
}
