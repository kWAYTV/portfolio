import type { Chunk, Fit } from "@/modules/scene/world";
import { buildWorld, MONITOR, WALL } from "@/modules/scene/world";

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
const MAX_FRAME_PX = 720;
const FRAME_MARGIN_PX = 24;
/** Space between the hero text and the monitor's edge. */
const FRAME_PAD_PX = 36;
/** Corridor walls meet the screen edge at this distance on any viewport. */
const EDGE_DEPTH = 5;
const MIN_SHRINK = 0.5;

const NEAR = 0.25;
const FAR = 46;
/** Lines this close fade out, so nothing pops as it passes the lens. */
const NEAR_FADE = 1.4;
const BUCKETS = 5;
const INK_ALPHA = 0.5;
const ACCENT_ALPHA = 0.95;
/** How fast the camera closes on its target: looser with a mouse wheel,
    near-locked under a finger, where lag reads as the scene swimming. */
const GLIDE = 5;
const GLIDE_TOUCH = 16;
const LOOK = 3;
const LOOK_REACH = 0.45;
const SETTLED = 0.002;
const MAX_DELTA = 0.1;
const ARRIVE_MS = 500;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const TOUCH = "(pointer: coarse)";

const damp = (from: number, to: number, rate: number, delta: number) =>
  from + (to - from) * (1 - Math.exp(-rate * delta));

/** Camera depth for a station whose box starts `top` px down the viewport. */
function depthAt(station: string, top: number, height: number, line: number) {
  const range = STATIONS[station];
  if (!range || height === 0 || top > line) {
    return null;
  }
  const progress = Math.min(1, (line - top) / height);
  return range[0] + (range[1] - range[0]) * progress;
}

/** The camera depth the stations on screen ask for. */
function readDepth(line: number): number {
  let depth = HOME_DEPTH;
  // Next keeps the page you just left mounted but hidden: its stations have
  // no height and are skipped, or a page nobody is looking at would steer.
  for (const node of document.querySelectorAll<HTMLElement>("[data-station]")) {
    const rect = node.getBoundingClientRect();
    depth =
      depthAt(node.dataset.station ?? "", rect.top, rect.height, line) ?? depth;
  }
  return depth;
}

interface View {
  cx: number;
  cy: number;
  focal: number;
  /** The monitor, stretched and moved to sit around the hero text. */
  frame: { dy: number; sx: number; sy: number };
  shrink: number;
  squeeze: number;
  x: number;
  y: number;
  z: number;
}

/**
 * Fits the monitor around the element marked `data-scene-frame`, as it
 * stands when the page is scrolled to the top. Without one the monitor
 * keeps its own shape, sized to the column.
 */
function fitFrame(view: View, width: number) {
  const hero = document.querySelector<HTMLElement>("[data-scene-frame]");
  const rect = hero?.getBoundingClientRect();
  if (!(hero && rect && rect.height > 0)) {
    view.frame = { dy: 0, sx: 1, sy: 1 };
    return;
  }

  const station = hero.closest<HTMLElement>("[data-station]");
  const box = station?.getBoundingClientRect();
  const opening =
    (station &&
      box &&
      depthAt(
        station.dataset.station ?? "",
        box.top + window.scrollY,
        box.height,
        view.cy
      )) ??
    HOME_DEPTH;
  // Pixels per world unit at the distance the page opens on.
  const scale = view.focal / opening;
  const pad = Math.min(FRAME_PAD_PX, (width - rect.width) / 2 - 4);
  const centre = rect.top + window.scrollY + rect.height / 2;

  view.frame = {
    dy: (view.cy - centre) / scale,
    sx: (rect.width + pad * 2) / (MONITOR.width * scale),
    sy: (rect.height + FRAME_PAD_PX * 2) / (MONITOR.height * scale),
  };
}

/** How each kind of chunk is stretched and moved before projection. */
const SCALE: Record<Fit, (view: View) => View["frame"]> = {
  frame: (view) => view.frame,
  shrink: (view) => ({ dy: 0, sx: view.shrink, sy: view.shrink }),
  squeeze: (view) => ({ dy: 0, sx: view.squeeze, sy: 1 }),
};

/** Projects one segment and adds it to the path for its brightness. */
function plot(
  chunk: Chunk,
  i: number,
  view: View,
  paths: Path2D[],
  { dy, sx: kx, sy: ky }: View["frame"]
) {
  const { data } = chunk;

  let ax = (data[i] as number) * kx - view.x;
  let ay = (data[i + 1] as number) * ky + dy - view.y;
  let ad = view.z - (data[i + 2] as number);
  let bx = (data[i + 3] as number) * kx - view.x;
  let by = (data[i + 4] as number) * ky + dy - view.y;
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
    (chunk.accent ? Math.sqrt(fog) : fog * fog) *
    Math.min(1, depth / NEAR_FADE);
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
    const scale = SCALE[chunk.fit](view);
    for (let i = 0; i < chunk.data.length; i += 6) {
      plot(chunk, i, view, paths, scale);
    }
  }
}

/**
 * Runs the descent on a canvas: a wireframe world, projected by hand and
 * stroked in ink. It draws only while the camera is still moving toward
 * where the scroll position puts it, so a page at rest costs nothing.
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
  const glide = window.matchMedia(TOUCH).matches ? GLIDE_TOUCH : GLIDE;
  const view: View = {
    cx: 0,
    cy: 0,
    focal: 1,
    frame: { dy: 0, sx: 1, sy: 1 },
    shrink: 1,
    squeeze: 1,
    x: 0,
    y: 0,
    z: HOME_DEPTH,
  };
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
      target = readDepth(view.cy);
    }

    view.z = still ? target : damp(view.z, target, glide, delta);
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
  /**
   * The canvas is as tall as the large viewport, so this runs on rotation
   * and window resizes, never when a phone's toolbar slides in or out.
   */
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
    const framed = Math.min(size.w - FRAME_MARGIN_PX, MAX_FRAME_PX);
    view.focal = (framed * HOME_DEPTH) / MONITOR.width;
    view.squeeze = Math.min(1, size.w / 2 / ((WALL * view.focal) / EDGE_DEPTH));
    view.shrink = Math.max(MIN_SHRINK, view.squeeze);
    fitFrame(view, size.w);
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
      fitFrame(view, size.w);
      target = readDepth(view.cy);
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
