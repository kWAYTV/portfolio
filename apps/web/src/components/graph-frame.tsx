"use client";

import type { CSSProperties, PointerEvent, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The interactive shell around a server-rendered contribution grid. The
 * readout echoes the hovered cell's `aria-label`, so no day data crosses to
 * the client. On narrow screens the year scrolls sideways and opens on today.
 */
export function GraphFrame({
  children,
  gridLabel,
  legend,
  months,
  sheetStyle,
  totalLabel,
}: {
  children: ReactNode;
  gridLabel: string;
  legend: ReactNode;
  months: ReactNode;
  sheetStyle: CSSProperties;
  totalLabel: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (scroller) {
      scroller.scrollLeft = scroller.scrollWidth;
    }
  }, []);

  const handlePointerOver = useCallback((event: PointerEvent<HTMLElement>) => {
    setActive((event.target as HTMLElement).getAttribute("aria-label"));
  }, []);

  const handlePointerLeave = useCallback(() => {
    setActive(null);
  }, []);

  return (
    <figure className="graph">
      <div className="graph-scroll" ref={scrollRef}>
        <div className="graph-sheet" style={sheetStyle}>
          {months}
          <ol
            aria-label={gridLabel}
            className="graph-grid"
            onPointerLeave={handlePointerLeave}
            onPointerOver={handlePointerOver}
          >
            {children}
          </ol>
        </div>
      </div>
      <figcaption className="graph-foot">
        <p aria-live="polite" className="mono">
          {active ?? totalLabel}
        </p>
        {legend}
      </figcaption>
    </figure>
  );
}
