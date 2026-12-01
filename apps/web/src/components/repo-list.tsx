import { StarIcon } from "@/components/icons";

/** Already formatted for the locale, so server and browser render the same. */
export interface RepoItem {
  description: string | null;
  key: string;
  language: string | null;
  name: string;
  starsLabel: string;
  url: string;
}

export function RepoList({ repos }: { repos: RepoItem[] }) {
  return (
    <ul className="rows">
      {repos.map((repo) => (
        <li key={repo.key}>
          <a
            className="row"
            href={repo.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span className="row-body">
              <span className="row-title">
                <span>{repo.name}</span>
              </span>
              {repo.description ? (
                <span className="row-sub">{repo.description}</span>
              ) : null}
            </span>
            <span className="row-meta mono">
              {repo.language ? (
                <span className="row-language">{repo.language}</span>
              ) : null}
              <span className="row-stars">
                <StarIcon />
                {repo.starsLabel}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
