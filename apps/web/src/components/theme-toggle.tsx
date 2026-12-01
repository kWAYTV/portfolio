"use client";

import { analytics } from "@repo/analytics";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { ThemeIcon } from "@/components/icons";
import { useTheme } from "@/modules/theming/components/theme-provider";

const FLIP_CLASS = "theme-flip";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Swap theme inside a view transition. The `theme-flip` class (see
 * index.css) prints the new palette down the page through a band of dots and
 * un-anchors the masthead so the whole page is one snapshot.
 */
function flipTheme(apply: () => void) {
  if (
    typeof document.startViewTransition !== "function" ||
    window.matchMedia(REDUCED_MOTION).matches
  ) {
    apply();
    return;
  }

  const root = document.documentElement;
  root.classList.add(FLIP_CLASS);
  const transition = document.startViewTransition(() => flushSync(apply));
  transition.finished.finally(() => root.classList.remove(FLIP_CLASS));
}

export function ThemeToggle() {
  const theme = useTheme();
  const resolvedTheme = theme?.resolvedTheme;
  const setTheme = theme?.setTheme;
  const t = useTranslations("theme");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";
  const nextTheme = isDark ? "light" : "dark";
  const handleClick = useCallback(() => {
    flipTheme(() => setTheme?.(nextTheme));
    analytics.themeToggle(nextTheme);
  }, [nextTheme, setTheme]);

  return (
    <button
      aria-label={t(nextTheme)}
      aria-pressed={isDark}
      className="icon-button"
      onClick={handleClick}
      title={t(nextTheme)}
      type="button"
    >
      <ThemeIcon className="dial" />
    </button>
  );
}
