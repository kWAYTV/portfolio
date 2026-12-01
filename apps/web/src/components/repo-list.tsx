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

function RepoMeta({ repo }: { repo: RepoItem }) {
  return (
    <span className="row-meta mono">
      {repo.language ? (
        <span className="row-language">{repo.language}</span>
      ) : null}
      <span className="row-stars">
        <StarIcon />
        {repo.starsLabel}
      </span>
    </span>
  );
}

/**
 * Every row is two lines tall, with or without a description. `minRows` pads
 * a short page with blank rows so what follows the list never moves.
 */
export function RepoList({
  minRows = 0,
  repos,
}: {
  minRows?: number;
  repos: RepoItem[];
}) {
  const blanks = Math.max(0, minRows - repos.length);

  return (
    <ul className="rows repos">
      {repos.map((repo) => (
        <li key={repo.key}>
          <a
            className="row"
            href={repo.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span className="row-body">
              <span className="row-title">{repo.name}</span>
              <span className="row-sub">{repo.description ?? " "}</span>
            </span>
            <RepoMeta repo={repo} />
          </a>
        </li>
      ))}
      {Array.from({ length: blanks }, (_, i) => (
        <li aria-hidden="true" className="is-blank" key={`blank-${i}`}>
          <span className="row">
            <span className="row-body">
              <span className="row-title">{" "}</span>
              <span className="row-sub">{" "}</span>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Featured work, as three plain cards. */
export function RepoCards({ repos }: { repos: RepoItem[] }) {
  return (
    <ul className="cards">
      {repos.map((repo) => (
        <li key={repo.key}>
          <a
            className="card"
            href={repo.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span className="row-title">{repo.name}</span>
            <span className="card-sub">{repo.description ?? " "}</span>
            <RepoMeta repo={repo} />
          </a>
        </li>
      ))}
    </ul>
  );
}
