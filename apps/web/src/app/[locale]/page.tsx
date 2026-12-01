import { summarizeContributions } from "@repo/github";
import { getLocale, getTranslations } from "next-intl/server";
import { ContributionGraph } from "@/components/contribution-graph";
import { ExperienceList } from "@/components/experience-list";
import { ArrowIcon } from "@/components/icons";
import { RepoCards } from "@/components/repo-list";
import { SocialLinks } from "@/components/social-links";
import { DitherWaves } from "@/modules/home/components/dither-waves";
import { skillSites } from "@/modules/home/consts/skill-sites";
import { skills } from "@/modules/home/consts/skills";
import { skillSpriteHref, symbolId } from "@/modules/home/lib/skill-sprite";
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
        <header className="page-head hero">
          <DitherWaves />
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
        </header>
        <FeaturedWork />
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
        <section aria-labelledby="stack" className="section">
          <div className="section-head">
            <h2 id="stack">{t("stack")}</h2>
          </div>
          <ul className="stack">
            {skills.map((skill) => (
              <li key={skill.title}>
                <a
                  className="stack-mark"
                  href={skillSites[skill.title]}
                  rel="noopener noreferrer"
                  target="_blank"
                  title={skill.title}
                >
                  <svg aria-hidden="true">
                    <use href={`${skillSpriteHref}#${symbolId(skill.title)}`} />
                  </svg>
                  <span className="sr-only">
                    {t("site", { name: skill.title })}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <Activity />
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
        <RepoCards repos={repos.map((repo) => toRepoItem(repo, locale))} />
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
      className="section"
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
