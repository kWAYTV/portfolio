"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const IDLE_DELAY_MS = 300;

type Running = ReturnType<
  typeof import("@/modules/scene/engine").startScene
> | null;

/**
 * The fixed ground under every page: the descent, drawn on one canvas. It
 * lives in the layout, so it survives navigation. The engine is a separate
 * chunk that loads a moment after hydration, once the page is usable.
 * `weeks` is the contribution year, one total per week.
 */
export function Scene({ weeks }: { weeks: number[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const running = useRef<Running>(null);
  const pathname = usePathname();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let cancelled = false;

    const boot = async () => {
      const { startScene } = await import("@/modules/scene/engine");
      if (cancelled) {
        return;
      }
      running.current = startScene(canvas, weeks);
      running.current.arrive();
    };
    // Safari has no requestIdleCallback: a short timer stands in.
    const idle = window.setTimeout(boot, IDLE_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(idle);
      running.current?.stop();
      running.current = null;
    };
  }, [weeks]);

  // Arriving on another page: the camera cuts to that page's first station.
  useEffect(() => {
    running.current?.arrive();
  }, [pathname]);

  return (
    <div aria-hidden="true" className="scene">
      <canvas ref={canvasRef} />
    </div>
  );
}
