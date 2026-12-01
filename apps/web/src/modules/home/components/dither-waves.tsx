"use client";

import { useEffect, useRef } from "react";

/** Pitch of the print grid in CSS pixels; must match dither.css. */
const PITCH = 4;
/** Dither reads best a little choppy, and it is a third of the work. */
const FRAME_MS = 80;
const SPEED = 0.0006;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** 4×4 Bayer matrix: the order in which cells switch on as tone rises. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (rank) => (rank + 0.5) / 16
);

/** How far down the band's edge reaches at column `x`, as a share of the height. */
function crest(x: number, t: number) {
  return (
    0.3 +
    0.13 * Math.sin(x * 0.021 + t) +
    0.08 * Math.sin(x * 0.047 - t * 1.6) +
    0.06 * Math.sin(x * 0.009 + t * 0.5)
  );
}

/**
 * Tone under the edge: solid above it, then swells rolling away below, each
 * fainter than the last, gone by the bottom.
 */
function tone(depth: number, t: number) {
  if (depth <= 0) {
    return 1;
  }
  const fade = Math.max(0, 1 - depth * 1.45);
  const swell = 0.5 + 0.5 * Math.cos(depth * 30 - t * 2.4);
  return fade * fade * (0.35 + 0.65 * swell);
}

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  for (let x = 0; x < w; x += 1) {
    const edge = crest(x, t);
    let from = -1;
    // Each lit cell is one pixel; runs of them go down as a single rectangle.
    for (let y = 0; y <= h; y += 1) {
      const lit =
        y < h &&
        tone(y / h - edge, t) > (BAYER[(y % 4) * 4 + (x % 4)] as number);
      if (lit && from < 0) {
        from = y;
      } else if (!lit && from >= 0) {
        ctx.fillRect(x, from, 1, y - from);
        from = -1;
      }
    }
  }
}

/**
 * The lower edge of the top band: waves in ordered dither, one canvas pixel
 * per printed dot. Paints about twelve times a second, stops off-screen, and
 * draws one still frame under reduced motion.
 */
export function DitherWaves() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!(canvas && ctx)) {
      return;
    }

    const still = window.matchMedia(REDUCED_MOTION).matches;
    let frame = 0;
    let last = 0;
    let seen = true;

    const draw = (now: number) => {
      frame = 0;
      if (still || now - last >= FRAME_MS) {
        last = now;
        ctx.fillStyle = getComputedStyle(canvas).color;
        paint(ctx, canvas.width, canvas.height, now * SPEED);
      }
      if (seen && !still) {
        frame = requestAnimationFrame(draw);
      }
    };
    const start = () => {
      last = 0;
      if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    };

    const sized = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (!box) {
        return;
      }
      // Whole cells only, so the dots stay on the page's grid.
      canvas.width = Math.ceil(box.width / PITCH);
      canvas.height = Math.ceil(box.height / PITCH);
      canvas.style.width = `${canvas.width * PITCH}px`;
      canvas.style.height = `${canvas.height * PITCH}px`;
      start();
    });
    const watched = new IntersectionObserver(([entry]) => {
      seen = entry?.isIntersecting ?? false;
      if (seen) {
        start();
      }
    });
    const themed = new MutationObserver(start);

    const host = canvas.parentElement;
    if (host) {
      sized.observe(host);
      watched.observe(host);
    }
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
    <div aria-hidden="true" className="waves">
      <canvas ref={ref} />
    </div>
  );
}
