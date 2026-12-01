import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ExperienceList } from "@/components/experience-list";
import { SocialLinks } from "@/components/social-links";
import { PageTransition } from "@/modules/motion/page-transition";
import { getPageImageUrl } from "@/modules/og/lib/og";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("about"),
  ]);
  return {
    description: t("subtitle"),
    openGraph: {
      images: [{ url: getPageImageUrl([locale, "about"]) }],
    },
    title: `${t("title")} · Martin Vila`,
  };
}

export default async function AboutPage() {
  const t = await getTranslations("about");

  return (
    <PageTransition>
      <article className="station station-page" data-station="board">
        <header className="page-head">
          <h1 className="page-title" data-testid="about-shell">
            {t("title")}
          </h1>
          <p className="lede">{t("bio")}</p>
          <SocialLinks />
        </header>
        <section aria-labelledby="experience" className="section">
          <div className="section-head">
            <h2 id="experience">{t("experience")}</h2>
          </div>
          <ExperienceList />
        </section>
      </article>
    </PageTransition>
  );
}
