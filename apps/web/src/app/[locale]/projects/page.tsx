import { getLocale, getTranslations } from "next-intl/server";
import { ProjectCatalogue } from "@/components/project-catalogue";
import { PageTransition } from "@/modules/motion/page-transition";
import { getPageImageUrl } from "@/modules/og/lib/og";
import { getGitHubRepos } from "@/modules/projects/lib/github";
import { toProjectItem } from "@/modules/projects/lib/query";

export async function generateMetadata() {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("projects"),
  ]);
  return {
    description: t("subtitle"),
    openGraph: {
      images: [{ url: getPageImageUrl([locale, "projects"]) }],
    },
    title: `${t("title")} · Martin Vila`,
  };
}

/** Fully prerendered: the cached repo list is part of the static page. */
export default async function ProjectsPage() {
  const [locale, t, repos] = await Promise.all([
    getLocale(),
    getTranslations("projects"),
    getGitHubRepos(),
  ]);

  return (
    <PageTransition>
      <article className="station station-page" data-station="code">
        <header className="page-head">
          <h1 className="page-title" data-testid="projects-shell">
            {t("title")}
          </h1>
          <p className="lede">{t("subtitle")}</p>
        </header>
        <ProjectCatalogue
          items={repos.map((repo) => toProjectItem(repo, locale))}
        />
      </article>
    </PageTransition>
  );
}
