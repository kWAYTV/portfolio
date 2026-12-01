import type { GitHubRepo } from "@repo/github";
import type { RepoItem } from "@/components/repo-list";

export const PROJECTS_PER_PAGE = 10;

export type ProjectSort = "updated" | "stars" | "created" | "name";

/** A repo row plus the fields the browser sorts and searches on. */
export interface ProjectItem extends RepoItem {
  createdAt: number;
  haystack: string;
  pushedAt: number;
  stars: number;
}

export function parseProjectSort(value?: string | null): ProjectSort {
  if (value === "stars" || value === "created" || value === "name") {
    return value;
  }
  return "updated";
}

export function toRepoItem(repo: GitHubRepo, locale: string): RepoItem {
  return {
    description: repo.description,
    key: String(repo.id),
    language: repo.language,
    name: repo.name,
    starsLabel: new Intl.NumberFormat(locale).format(repo.stargazers_count),
    url: repo.html_url,
  };
}

export function toProjectItem(repo: GitHubRepo, locale: string): ProjectItem {
  return {
    ...toRepoItem(repo, locale),
    createdAt: Date.parse(repo.created_at),
    haystack: [
      repo.name,
      repo.full_name,
      repo.description ?? "",
      ...repo.topics,
    ]
      .join(" ")
      .toLowerCase(),
    pushedAt: Date.parse(repo.pushed_at),
    stars: repo.stargazers_count,
  };
}

export function queryProjects(
  items: ProjectItem[],
  {
    page,
    q,
    sort,
  }: {
    page: number;
    q: string;
    sort: ProjectSort;
  }
) {
  const query = q.trim().toLowerCase();
  const filtered = query
    ? items.filter((item) => item.haystack.includes(query))
    : items;

  const sorted = filtered.toSorted((a, b) => {
    switch (sort) {
      case "stars":
        return b.stars - a.stars;
      case "created":
        return b.createdAt - a.createdAt;
      case "name":
        return a.name.localeCompare(b.name);
      default:
        return b.pushedAt - a.pushedAt;
    }
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PROJECTS_PER_PAGE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * PROJECTS_PER_PAGE;

  return {
    page: safePage,
    repos: sorted.slice(start, start + PROJECTS_PER_PAGE),
    totalCount: sorted.length,
    totalPages,
  };
}
