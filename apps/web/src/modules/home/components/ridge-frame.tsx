"use client";

import type { PointerEvent, ReactNode } from "react";
import { useCallback, useState } from "react";

/**
 * The caption under the ridge plot. It echoes the hovered line's `data-label`,
 * so the week data stays in the server-rendered drawing.
 */
export function RidgeFrame({
  caption,
  children,
  height,
  width,
}: {
  caption: string;
  children: ReactNode;
  height: number;
  width: number;
}) {
  const [active, setActive] = useState<string | null>(null);

  const handlePointerOver = useCallback(
    (event: PointerEvent<SVGSVGElement>) => {
      setActive((event.target as SVGElement).dataset.label ?? null);
    },
    []
  );
  const handlePointerLeave = useCallback(() => setActive(null), []);

  return (
    <>
      <div className="ridge">
        <svg
          aria-label={caption}
          fill="none"
          height={height}
          onPointerLeave={handlePointerLeave}
          onPointerOver={handlePointerOver}
          role="img"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
        >
          {children}
        </svg>
      </div>
      <p aria-hidden="true" className="ridge-caption mono">
        {active ?? caption}
      </p>
    </>
  );
}
