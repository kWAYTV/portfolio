import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import { ViewTransition } from "react";

/**
 * Wraps a page's document. On a route change the incoming page is printed
 * over the outgoing one as a dither dissolve (`.page-in` / `.page-out` in
 * index.css). Keyed by locale, so switching language, which keeps the same
 * page mounted, counts as leaving one page and entering another. Lives in
 * each `page.tsx`, not the layout: layouts persist across navigations, so
 * enter/exit never fire there.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const locale = useLocale();

  return (
    <ViewTransition default="none" enter="page-in" exit="page-out" key={locale}>
      {children}
    </ViewTransition>
  );
}
