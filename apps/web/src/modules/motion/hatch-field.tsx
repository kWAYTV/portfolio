"use client";

import { useEffect, useRef } from "react";

const GAP = 22;
const LENGTH = 6;
const SPEED = 0.000_35;
const REACH = 170;
const FRAME_MS = 33;
const CLEAR_REM = 1;
const ALPHAS = [0.3, 0.6, 1];
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

interface Field {
  h: number;
  /** The reading column, which stays blank. */
  left: number;
  px: number;
  py: number;
  right: number;
  w: number;
}

/** Each tick's angle: three slow waves crossing the page. */
function lean(x: number, y: number, t: number) {
  return (
    Math.sin(x * 0.004 + t) +
    Math.cos(y * 0.005 - t * 0.8) +
    Math.sin((x + y) * 0.003 + t * 0.6)
  );
}

/** How firmly the pen pressed, 0 to 1. Slow bands sweep across the margins. */
function press(x: number, y: number, t: number) {
  return 0.5 + 0.5 * Math.sin(x * 0.0021 - t * 1.4 + Math.sin(y * 0.003 + t));
}

/** Near the pointer, ticks turn to circle it. Lines repeat every half turn. */
function swirl(angle: number, dx: number, dy: number) {
  const distance = Math.hypot(dx, dy);
  if (distance >= REACH) {
    return angle;
  }
  const target = Math.atan2(dy, dx) + Math.PI / 2;
  const turn =
    ((((target - angle + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) -
    Math.PI / 2;
  return angle + turn * (1 - distance / REACH);
}

function paint(ctx: CanvasRenderingContext2D, field: Field, t: number) {
  const paths = ALPHAS.map(() => new Path2D());

  for (let y = GAP / 2; y < field.h; y += GAP) {
    for (let x = GAP / 2; x < field.w; x += GAP) {
      if (x > field.left && x < field.right) {
        continue;
      }
      const weight = press(x, y, t);
      const path = paths[Math.min(ALPHAS.length - 1, Math.floor(weight * 3))];
      if (!path) {
        continue;
      }
      const angle = swirl(lean(x, y, t), x - field.px, y - field.py);
      const reach = LENGTH * (0.35 + 0.65 * weight);
      const dx = Math.cos(angle) * reach;
      const dy = Math.sin(angle) * reach;
      path.moveTo(x - dx, y - dy);
      path.lineTo(x + dx, y + dy);
    }
  }

  ctx.clearRect(0, 0, field.w, field.h);
  for (const [index, path] of paths.entries()) {
    ctx.globalAlpha = ALPHAS[index] ?? 1;
    ctx.stroke(path);
  }
}

/**
 * Pen hatching in the page margins: a grid of short strokes that lean with a
 * slow field, like grass in wind, and circle the pointer. The reading column
 * is never drawn on, so on screens without margins nothing runs at all. Paints
 * at about 30fps, stops while the tab is hidden and draws one still frame
 * under reduced motion.
 */
export function HatchField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!(canvas && ctx)) {
      return;
    }

    const still = window.matchMedia(REDUCED_MOTION).matches;
    const field: Field = { h: 0, left: 0, px: -1e4, py: -1e4, right: 0, w: 0 };
    let frame = 0;
    let last = 0;

    const draw = (now: number) => {
      frame = 0;
      const idle = field.left <= 0;
      if (!idle && (still || now - last >= FRAME_MS)) {
        last = now;
        ctx.strokeStyle = getComputedStyle(canvas).color;
        paint(ctx, field, now * SPEED);
      }
      if (!(still || idle)) {
        frame = requestAnimationFrame(draw);
      }
    };
    const start = () => {
      if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    };

    const measure = () => {
      const root = getComputedStyle(document.documentElement);
      const rem = Number.parseFloat(root.fontSize);
      const shell = Number.parseFloat(root.getPropertyValue("--shell")) * rem;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      field.w = canvas.clientWidth;
      field.h = canvas.clientHeight;
      field.left = (field.w - shell) / 2 - CLEAR_REM * rem;
      field.right = (field.w + shell) / 2 + CLEAR_REM * rem;
      canvas.width = field.w * ratio;
      canvas.height = field.h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineWidth = 1;
      ctx.lineCap = "round";
      last = 0;
      start();
    };
    const handlePointer = (event: PointerEvent) => {
      if (event.pointerType === "mouse") {
        field.px = event.clientX;
        field.py = event.clientY;
      }
    };

    const sized = new ResizeObserver(measure);
    // Under reduced motion nothing repaints, so follow theme changes by hand.
    const themed = new MutationObserver(start);
    sized.observe(canvas);
    themed.observe(document.documentElement, {
      attributeFilter: ["class"],
      attributes: true,
    });
    window.addEventListener("pointermove", handlePointer, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      themed.disconnect();
      window.removeEventListener("pointermove", handlePointer);
    };
  }, []);

  return (
    <div aria-hidden="true" className="paper">
      <canvas ref={ref} />
    </div>
  );
}
