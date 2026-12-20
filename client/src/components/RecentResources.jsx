import { useMemo } from "react";
import { ArrowUpRight, Bookmark, FileText, Newspaper, Video } from "lucide-react";
import { Link } from "react-router-dom";

const resourceTypes = {
  note: { label: "Note", Icon: FileText },
  bookmark: { label: "Bookmark", Icon: Bookmark },
  article: { label: "Article", Icon: Newspaper },
  youtube: { label: "YouTube", Icon: Video },
};

function getExternalUrl(value) {
  if (typeof value !== "string") {
    return null;
  }

  try {
    const url = new URL(value);
    const isHttpUrl = url.protocol === "http:" || url.protocol === "https:";
    return isHttpUrl && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function getHostname(value) {
  const safeUrl = getExternalUrl(value);
  return safeUrl ? new URL(safeUrl).hostname : null;
}

function getCreatedLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return dateFormatter.format(date);
}

function RecentResources({ resources, total }) {
  const entries = useMemo(
    () =>
      resources.map((resource) => ({
        ...resource,
        externalUrl: getExternalUrl(resource.url),
        hostname: getHostname(resource.url),
        createdLabel: getCreatedLabel(resource.createdAt),
        typeInfo: resourceTypes[resource.type],
      })),
    [resources],
  );

  return (
    <section
      aria-labelledby="recent-resources-heading"
      className="rounded-2xl border border-border bg-surface"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <h2 className="text-base font-semibold text-heading" id="recent-resources-heading">
          Recent Resources
        </h2>
        <Link
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          to="/resources"
        >
          View all
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {entries.length ? (
        <ul className="divide-y divide-border">
          {entries.map((resource) => {
            const { Icon } = resource.typeInfo;
            const title = (
              <>
                <span className="block break-words text-sm font-medium text-heading">
                  {resource.title}
                </span>
                <span className="mt-1 block truncate text-xs text-muted">
                  {resource.typeInfo.label}
                  {resource.hostname ? ` · ${resource.hostname}` : ""} · {resource.createdLabel}
                </span>
              </>
            );

            return (
              <li
                className="flex min-w-0 items-center gap-3 px-5 py-4 sm:gap-4 sm:px-6"
                key={resource._id}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background text-muted">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  {resource.externalUrl ? (
                    <a
                      className="block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      href={resource.externalUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {title}
                    </a>
                  ) : (
                    title
                  )}
                  {resource.description && (
                    <span className="mt-1 block break-words text-xs text-muted">
                      {resource.description}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-muted sm:px-6">
          {total === 0
            ? "No resources yet. Save a link above to start your library."
            : "No recent resources are available right now."}
        </p>
      )}
    </section>
  );
}

export default RecentResources;
