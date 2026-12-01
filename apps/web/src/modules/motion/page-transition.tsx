import type { ReactNode } from "react";
import { ViewTransition } from "react";

/**
 * Wraps a page's document. On a route change the outgoing page fades out
 * (`.page-out`) and the incoming one fades in (`.page-in`). Lives in each
 * `page.tsx`, not the layout: layouts persist across navigations, so
 * enter/exit never fire there.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition default="none" enter="page-in" exit="page-out">
      {children}
    </ViewTransition>
  );
}
