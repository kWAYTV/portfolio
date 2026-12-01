import { summarizeContributions } from "@repo/github";
import { getLocale, getTranslations } from "next-intl/server";
import { ContributionGraph } from "@/components/contribution-graph";
import { ExperienceList } from "@/components/experience-list";
import { ArrowIcon } from "@/components/icons";
import { RepoList } from "@/components/repo-list";
import { SocialLinks } from "@/components/social-links";
import { Ridgelines } from "@/modules/home/components/ridgelines";
import { stack } from "@/modules/home/consts/stack";
import { LocaleLink } from "@/modules/i18n/navigation";
import { PageTransition } from "@/modules/motion/page-transition";
import { getPageImageUrl } from "@/modules/og/lib/og";
import { getFeaturedRepos } from "@/modules/projects/lib/featured";
import {
  getGitHubContributionCalendar,
  getGitHubRepos,
} from "@/modules/projects/lib/github";
import { toRepoItem } from "@/modules/projects/lib/query";

export async function generateMetadata() {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("common"),
  ]);
  return {
    description: t("siteDescription"),
    openGraph: {
      images: [{ url: getPageImageUrl([locale]) }],
    },
    title: t("siteTitle"),
  };
}

/** Fully prerendered: the GitHub reads below are `use cache`. */
export default async function HomePage() {
  const t = await getTranslations("hero");
  const tCommon = await getTranslations("common");
  const tAbout = await getTranslations("about");

  return (
    <PageTransition>
      <article>
        <header className="station station-hero" data-station="screen">
          <div data-scene-frame>
            <Ridgelines />
            <h1 className="page-title" data-testid="home-shell">
              {tCommon("siteName")}
            </h1>
            <p className="role">
              {t("role")}
              <span aria-hidden="true">·</span>
              {t("place")}
              <span aria-hidden="true">·</span>
              <span className="status">{t("open")}</span>
            </p>
            <p className="lede">
              <strong>{t("headline")}</strong> {t("bio")}
            </p>
            <SocialLinks />
          </div>
        </header>
        <div className="station" data-station="code">
          <FeaturedWork />
        </div>
        <div className="station" data-station="board">
          <section aria-labelledby="experience" className="section">
            <div className="section-head">
              <h2 id="experience">{tAbout("experience")}</h2>
              <LocaleLink className="link" href="/about">
                {tAbout("title")}
                <ArrowIcon />
              </LocaleLink>
            </div>
            <ExperienceList />
          </section>
        </div>
        <div className="station" data-station="chip">
          <section aria-labelledby="stack" className="section is-wide">
            <div className="section-head">
              <h2 id="stack">{t("stack")}</h2>
            </div>
            <ul className="stack">
              {stack.map((tool) => (
                <li key={tool.name}>
                  <a
                    className="link"
                    href={tool.href}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {tool.name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="station" data-station="signal">
          <Activity />
        </div>
      </article>
    </PageTransition>
  );
}

async function FeaturedWork() {
  const locale = await getLocale();
  const t = await getTranslations("projects");
  const repos = getFeaturedRepos(await getGitHubRepos());

  return (
    <section aria-labelledby="work" className="section">
      <div className="section-head">
        <h2 id="work">{t("featured")}</h2>
        <LocaleLink className="link" href="/projects">
          {t("viewAll")}
          <ArrowIcon />
        </LocaleLink>
      </div>
      {repos.length === 0 ? (
        <p className="meta">{t("noProjects")}</p>
      ) : (
        <RepoList repos={repos.map((repo) => toRepoItem(repo, locale))} />
      )}
    </section>
  );
}

async function Activity() {
  const locale = await getLocale();
  const t = await getTranslations("graph");
  const calendar = await getGitHubContributionCalendar();

  if (!calendar || calendar.days.length === 0) {
    return null;
  }

  const stats = summarizeContributions(calendar.days);
  const numbers = new Intl.NumberFormat(locale);

  return (
    <section
      aria-labelledby="activity"
      className="section is-wide"
      data-testid="home-activity"
    >
      <div className="section-head">
        <h2 id="activity">{t("title")}</h2>
      </div>
      <div>
        <ContributionGraph days={calendar.days} total={calendar.total} />
        <dl className="facts">
          <div>
            <dd className="mono">{numbers.format(stats.activeDays)}</dd>
            <dt>{t("activeDays")}</dt>
          </div>
          <div>
            <dd className="mono">
              {t("days", { count: stats.longestStreak })}
            </dd>
            <dt>{t("longestStreak")}</dt>
          </div>
          <div>
            <dd className="mono">
              {t("days", { count: stats.currentStreak })}
            </dd>
            <dt>{t("currentStreak")}</dt>
          </div>
        </dl>
      </div>
    </section>
  );
}
