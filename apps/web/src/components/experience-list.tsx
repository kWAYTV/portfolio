import { getTranslations } from "next-intl/server";
import { experience } from "@/modules/about/consts/experience";

export async function ExperienceList() {
  const t = await getTranslations("experience");

  return (
    <ol className="rows">
      {experience.map((item) => (
        <li key={item.id}>
          <div className="row">
            <span className="row-body">
              <span className="row-title">{t(`${item.key}.role`)}</span>
              <span className="row-sub">{t(`${item.key}.company`)}</span>
            </span>
            <span className="row-meta mono">{t(`${item.key}.period`)}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
