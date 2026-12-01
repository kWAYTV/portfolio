"use client";

import { useTranslations } from "next-intl";
import type { ChangeEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import { SearchIcon } from "@/components/icons";
import { RepoList } from "@/components/repo-list";
import type { ProjectItem, ProjectSort } from "@/modules/projects/lib/query";
import {
  PROJECTS_PER_PAGE,
  parseProjectSort,
  queryProjects,
} from "@/modules/projects/lib/query";

const SORTS: ProjectSort[] = ["updated", "stars", "created", "name"];

interface View {
  page: number;
  q: string;
  sort: ProjectSort;
}

const DEFAULT_VIEW: View = { page: 1, q: "", sort: "updated" };

function readView(): View {
  const params = new URLSearchParams(window.location.search);
  return {
    page: Number.parseInt(params.get("page") ?? "1", 10) || 1,
    q: params.get("q") ?? "",
    sort: parseProjectSort(params.get("sort")),
  };
}

function writeView(view: View) {
  const params = new URLSearchParams();
  if (view.q) {
    params.set("q", view.q);
  }
  if (view.sort !== DEFAULT_VIEW.sort) {
    params.set("sort", view.sort);
  }
  if (view.page > 1) {
    params.set("page", String(view.page));
  }
  const qs = params.toString();
  const { pathname } = window.location;
  window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
}

function SortButton({
  active,
  label,
  onSelect,
  value,
}: {
  active: boolean;
  label: string;
  onSelect: (value: ProjectSort) => void;
  value: ProjectSort;
}) {
  const handleClick = useCallback(() => onSelect(value), [onSelect, value]);

  return (
    <button
      aria-pressed={active}
      className="link"
      onClick={handleClick}
      type="button"
    >
      {label}
    </button>
  );
}

/**
 * The whole repo list ships in the prerendered page; search, sort and paging
 * run here, so nothing waits on a server. The view is mirrored to the URL
 * with `replaceState` and read back after mount: reading `useSearchParams`
 * during render would push the list out of the static shell.
 */
export function ProjectCatalogue({ items }: { items: ProjectItem[] }) {
  const t = useTranslations("projects");
  const [view, setView] = useState(DEFAULT_VIEW);

  useEffect(() => {
    if (window.location.search) {
      setView(readView());
    }
  }, []);

  // The URL write stays out of the state updater: Next routes on
  // `replaceState`, and a router update during render is an error.
  const update = useCallback(
    (patch: Partial<View>) => {
      const next = { ...view, page: 1, ...patch };
      setView(next);
      writeView(next);
    },
    [view]
  );

  const handleSearch = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      update({ q: event.target.value });
    },
    [update]
  );
  const handleSort = useCallback(
    (sort: ProjectSort) => update({ sort }),
    [update]
  );

  const result = queryProjects(items, view);
  const handlePrev = useCallback(
    () => update({ page: result.page - 1 }),
    [result.page, update]
  );
  const handleNext = useCallback(
    () => update({ page: result.page + 1 }),
    [result.page, update]
  );

  return (
    <div data-testid="projects-catalogue">
      <div className="filters">
        <search className="search">
          <SearchIcon />
          <input
            aria-label={t("search")}
            onChange={handleSearch}
            placeholder={t("searchPlaceholder")}
            type="search"
            value={view.q}
          />
        </search>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to plain toggle buttons */}
        <div aria-label={t("sortBy")} className="sorts" role="group">
          {SORTS.map((value) => (
            <SortButton
              active={value === view.sort}
              key={value}
              label={t(`sort.${value}`)}
              onSelect={handleSort}
              value={value}
            />
          ))}
        </div>
      </div>
      <p aria-live="polite" className="meta catalogue-count">
        {t("projectCount", { count: result.totalCount })}
        {view.q.trim() ? ` ${t("matching", { query: view.q.trim() })}` : ""}
      </p>
      {result.repos.length > 0 ? (
        <RepoList
          minRows={result.totalPages > 1 ? PROJECTS_PER_PAGE : 0}
          repos={result.repos}
        />
      ) : null}
      {result.totalPages > 1 ? (
        <nav aria-label="Pagination" className="pager">
          <button
            className="link"
            disabled={result.page <= 1}
            onClick={handlePrev}
            type="button"
          >
            {t("prev")}
          </button>
          <span className="mono">
            {result.page} / {result.totalPages}
          </span>
          <button
            className="link"
            disabled={result.page >= result.totalPages}
            onClick={handleNext}
            type="button"
          >
            {t("next")}
          </button>
        </nav>
      ) : null}
    </div>
  );
}
