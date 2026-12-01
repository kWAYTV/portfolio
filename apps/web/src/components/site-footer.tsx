import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";
import { FooterGame } from "@/components/footer-game";
import { LocaleLink } from "@/modules/i18n/navigation";

// biome-ignore lint/suspicious/useAwait: async required for "use cache"
async function getCopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const tCommon = await getTranslations("common");
  const year = await getCopyrightYear();

  return (
    <footer className="site-footer">
      <FooterGame
        labels={{
          best: t("best"),
          game: t("game"),
          over: t("over"),
          paused: t("paused"),
          play: t("play"),
        }}
      />
      <div className="colophon">
        <span className="meta">
          © {year} {tCommon("siteName")}
        </span>
        <nav aria-label={t("links")}>
          <a
            className="link"
            href="https://github.com/kWAYTV/portfolio"
            rel="noopener noreferrer"
            target="_blank"
          >
            {t("source")}
          </a>
          <LocaleLink className="link" href="/privacy">
            {t("privacy")}
          </LocaleLink>
        </nav>
      </div>
    </footer>
  );
}
