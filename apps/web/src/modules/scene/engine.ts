import type { Chunk } from "@/modules/scene/world";
import { buildWorld } from "@/modules/scene/world";

/**
 * Camera z, from → to, while a section marked `data-station` crosses the
 * middle of the screen. Stations tile down the page, so the camera keeps
 * moving for as long as you scroll.
 */
const STATIONS: Record<string, readonly [from: number, to: number]> = {
  board: [-52, -112],
  chip: [-112, -152],
  code: [2, -52],
  screen: [22, 2],
  signal: [-152, -200],
};

/** Where the camera rests on a page without stations. */
const HOME_DEPTH = 13;
/** Distance at which the monitor exactly frames the column. */
const FRAME_DEPTH = 13;
const FRAME_WIDTH = 9;
const MAX_FRAME_PX = 720;
const FRAME_MARGIN_PX = 24;

const NEAR = 0.25;
const FAR = 46;
/** Lines this close fade out, so nothing pops as it passes the lens. */
const NEAR_FADE = 1.4;
const BUCKETS = 5;
const INK_ALPHA = 0.5;
const ACCENT_ALPHA = 0.95;
const GLIDE = 5;
const LOOK = 3;
const LOOK_REACH = 0.45;
const SETTLED = 0.002;
const MAX_DELTA = 0.1;
const ARRIVE_MS = 500;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const damp = (from: number, to: number, rate: number, delta: number) =>
  from + (to - from) * (1 - Math.exp(-rate * delta));

/** The camera depth the stations on screen ask for. */
function readDepth(): number {
  const line = window.innerHeight / 2;
  let depth = HOME_DEPTH;

  for (const node of document.querySelectorAll<HTMLElement>("[data-station]")) {
    const range = STATIONS[node.dataset.station ?? ""];
    const rect = node.getBoundingClientRect();
    // Next keeps the page you just left mounted but hidden: skip its
    // stations, or a page nobody is looking at steers the camera.
    if (!range || rect.height === 0 || rect.top > line) {
      continue;
    }
    const progress = Math.min(1, (line - rect.top) / rect.height);
    depth = range[0] + (range[1] - range[0]) * progress;
  }
  return depth;
}

interface View {
  cx: number;
  cy: number;
  focal: number;
  x: number;
  y: number;
  z: number;
}

/** Projects one segment and adds it to the path for its brightness. */
function plot(
  data: Float32Array,
  i: number,
  view: View,
  paths: Path2D[],
  accent: boolean
) {
  let ax = (data[i] as number) - view.x;
  let ay = (data[i + 1] as number) - view.y;
  let ad = view.z - (data[i + 2] as number);
  let bx = (data[i + 3] as number) - view.x;
  let by = (data[i + 4] as number) - view.y;
  let bd = view.z - (data[i + 5] as number);
  if (ad < NEAR && bd < NEAR) {
    return;
  }
  // One end behind the lens: cut the segment at the near plane.
  if (ad < NEAR) {
    const t = (NEAR - ad) / (bd - ad);
    ax += (bx - ax) * t;
    ay += (by - ay) * t;
    ad = NEAR;
  } else if (bd < NEAR) {
    const t = (NEAR - bd) / (ad - bd);
    bx += (ax - bx) * t;
    by += (ay - by) * t;
    bd = NEAR;
  }

  const depth = (ad + bd) / 2;
  const fog = 1 - depth / FAR;
  if (fog <= 0) {
    return;
  }
  // The accent line is the destination: it stays bright from far off.
  const strength =
    (accent ? Math.sqrt(fog) : fog * fog) * Math.min(1, depth / NEAR_FADE);
  const path = paths[Math.min(BUCKETS - 1, Math.floor(strength * BUCKETS))];
  if (!path) {
    return;
  }
  path.moveTo(
    view.cx + (view.focal * ax) / ad,
    view.cy - (view.focal * ay) / ad
  );
  path.lineTo(
    view.cx + (view.focal * bx) / bd,
    view.cy - (view.focal * by) / bd
  );
}

/** Sorts every visible segment into a path per brightness step. */
function trace(chunks: Chunk[], view: View, ink: Path2D[], accent: Path2D[]) {
  for (const chunk of chunks) {
    if (chunk.far > view.z - NEAR || chunk.near < view.z - FAR) {
      continue;
    }
    const paths = chunk.accent ? accent : ink;
    for (let i = 0; i < chunk.data.length; i += 6) {
      plot(chunk.data, i, view, paths, chunk.accent);
    }
  }
}

/**
 * Runs the descent on a canvas: a wireframe world, projected by hand and
 * stroked in ink. It draws only while the camera is still moving toward
 * where the scroll position puts it, so a page at rest costs nothing.
 * Returns the function that stops it.
 */
export function startScene(
  canvas: HTMLCanvasElement,
  weeks: number[]
): { arrive: () => void; stop: () => void } {
  const noop = { arrive: () => undefined, stop: () => undefined };
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return noop;
  }

  const chunks = buildWorld(weeks);
  const still = window.matchMedia(REDUCED_MOTION).matches;
  const view: View = { cx: 0, cy: 0, focal: 1, x: 0, y: 0, z: HOME_DEPTH };
  const look = { x: 0, y: 0 };
  const size = { h: 0, w: 0 };
  const colours = { accent: "", ink: "" };
  let target = HOME_DEPTH;
  let frame = 0;
  let last = 0;
  let stale = true;

  const draw = () => {
    const ink = Array.from({ length: BUCKETS }, () => new Path2D());
    const accent = Array.from({ length: BUCKETS }, () => new Path2D());
    trace(chunks, view, ink, accent);

    ctx.clearRect(0, 0, size.w, size.h);
    for (let step = 0; step < BUCKETS; step += 1) {
      const level = (step + 1) / BUCKETS;
      ctx.strokeStyle = colours.ink;
      ctx.globalAlpha = level * INK_ALPHA;
      ctx.stroke(ink[step] as Path2D);
      ctx.strokeStyle = colours.accent;
      ctx.globalAlpha = level * ACCENT_ALPHA;
      ctx.stroke(accent[step] as Path2D);
    }
  };

  const tick = (now: number) => {
    frame = 0;
    const delta = Math.min(MAX_DELTA, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (stale) {
      stale = false;
      target = readDepth();
    }

    view.z = still ? target : damp(view.z, target, GLIDE, delta);
    view.x = damp(view.x, look.x, LOOK, delta);
    view.y = damp(view.y, look.y, LOOK, delta);
    draw();

    const moving =
      Math.abs(view.z - target) > SETTLED ||
      Math.abs(view.x - look.x) > SETTLED ||
      Math.abs(view.y - look.y) > SETTLED;
    if (moving && !still) {
      frame = requestAnimationFrame(tick);
    } else {
      last = 0;
    }
  };
  const wake = () => {
    if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  };

  const handleScroll = () => {
    stale = true;
    wake();
  };
  const handlePointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") {
      return;
    }
    look.x = (event.clientX / size.w - 0.5) * 2 * LOOK_REACH;
    look.y = -(event.clientY / size.h - 0.5) * 2 * LOOK_REACH;
    wake();
  };
  const readColours = () => {
    const styles = getComputedStyle(canvas);
    colours.ink = styles.color;
    colours.accent = styles.getPropertyValue("--color-accent").trim();
    wake();
  };
  const measure = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    size.w = canvas.clientWidth;
    size.h = canvas.clientHeight;
    canvas.width = size.w * ratio;
    canvas.height = size.h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = 1;
    ctx.lineCap = "round";
    view.cx = size.w / 2;
    view.cy = size.h / 2;
    // At the opening distance the monitor is as wide as the text column.
    const framed = Math.min(size.w - FRAME_MARGIN_PX, MAX_FRAME_PX);
    view.focal = (framed * FRAME_DEPTH) / FRAME_WIDTH;
    stale = true;
    wake();
  };

  const sized = new ResizeObserver(measure);
  const themed = new MutationObserver(readColours);
  sized.observe(canvas);
  themed.observe(document.documentElement, {
    attributeFilter: ["class"],
    attributes: true,
  });
  readColours();
  if (!still) {
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pointermove", handlePointer, { passive: true });
  }

  return {
    /** A new page is a cut, not a flight: jump there and come up from blank. */
    arrive: () => {
      target = readDepth();
      view.z = target;
      stale = false;
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: still ? 0 : ARRIVE_MS,
        easing: "ease-out",
      });
      wake();
    },
    stop: () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      themed.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pointermove", handlePointer);
    },
  };
}
