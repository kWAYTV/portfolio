"use client";

import { analytics } from "@repo/analytics";
import type { Locale } from "@repo/i18n/config";
import { config } from "@repo/i18n/config";
import { useLocale, useTranslations } from "next-intl";
import type { MouseEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GlobeIcon } from "@/components/icons";
import {
  LocaleLink,
  useLocalePathname,
  useLocaleRouter,
} from "@/modules/i18n/navigation";

const locales = Object.keys(config.locales) as Locale[];
const FLIP_CLASS = "page-flip";
const FLIP_TIMEOUT_MS = 3000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** A language's own name for itself: "English", "español". */
function nameOf(locale: Locale) {
  return new Intl.DisplayNames([locale], { type: "language" }).of(locale);
}

/**
 * Runs a language switch inside a view transition. The other language is
 * fetched on the click: next-intl does not prefetch locale links, and doing it
 * by hand with the router hung the page for first-time visitors.
 * Changing the locale
 * re-renders the whole document, so React's own page transition never fires
 * for it; this holds the old picture until `<html lang>` changes, then the
 * `page-flip` class (see index.css) dissolves the new one in over it.
 */
function flipLocale(navigate: () => void) {
  const root = document.documentElement;
  root.classList.add(FLIP_CLASS);

  const transition = document.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        const done = () => {
          observer.disconnect();
          window.clearTimeout(timer);
          resolve();
        };
        const observer = new MutationObserver(done);
        observer.observe(root, { attributeFilter: ["lang"], attributes: true });
        const timer = window.setTimeout(done, FLIP_TIMEOUT_MS);
        navigate();
      })
  );
  transition.finished.finally(() => root.classList.remove(FLIP_CLASS));
}

function LocaleOption({
  current,
  loc,
  onPick,
  pathname,
}: {
  current: Locale;
  loc: Locale;
  onPick: () => void;
  pathname: string;
}) {
  const localeRouter = useLocaleRouter();

  const handleClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      analytics.localeSwitch(current, loc);
      onPick();
      const plain = !(event.metaKey || event.ctrlKey || event.shiftKey);
      if (
        plain &&
        typeof document.startViewTransition === "function" &&
        !window.matchMedia(REDUCED_MOTION).matches
      ) {
        event.preventDefault();
        // biome-ignore lint/suspicious/noExplicitAny: pathname is a validated app route
        flipLocale(() => localeRouter.push(pathname as any, { locale: loc }));
      }
    },
    [current, loc, localeRouter, onPick, pathname]
  );

  if (loc === current) {
    return (
      <span aria-current="true" className="menu-item">
        {nameOf(loc)}
      </span>
    );
  }

  return (
    <LocaleLink
      className="menu-item"
      // biome-ignore lint/suspicious/noExplicitAny: pathname is a validated app route
      href={pathname as any}
      hrefLang={loc}
      locale={loc}
      onClick={handleClick}
    >
      {nameOf(loc)}
    </LocaleLink>
  );
}

/** A globe button that opens a small menu of languages. */
export function LocaleSwitch() {
  const locale = useLocale() as Locale;
  const pathname = useLocalePathname();
  const t = useTranslations("localeSwitcher");
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const toggle = useCallback(() => setOpen((value) => !value), []);
  const close = useCallback(() => setOpen(false), []);

  // While open: Escape, or a press or focus landing outside, closes it.
  useEffect(() => {
    if (!open) {
      return;
    }
    const menu = menuRef.current;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const handleOutside = (event: Event) => {
      if (!menu?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("focusin", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("focusin", handleOutside);
    };
  }, [open]);

  return (
    <div className="menu" ref={menuRef}>
      <button
        aria-controls="locale-menu"
        aria-expanded={open}
        aria-label={t("selectLanguage")}
        className="icon-button"
        onClick={toggle}
        ref={buttonRef}
        title={t("selectLanguage")}
        type="button"
      >
        <GlobeIcon />
      </button>
      {open ? (
        <div className="menu-pop">
          <div className="menu-panel" id="locale-menu">
            {locales.map((loc) => (
              <LocaleOption
                current={locale}
                key={loc}
                loc={loc}
                onPick={close}
                pathname={pathname}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
