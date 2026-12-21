import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  BookOpen,
  Link,
  NotebookPen,
  Video,
} from "lucide-react";

const typeFilters = [
  { value: "", label: "All", Icon: null },
  { value: "note", label: "Notes", Icon: NotebookPen },
  { value: "bookmark", label: "Links & Profiles", Icon: Link },
  { value: "article", label: "Articles", Icon: BookOpen },
  { value: "youtube", label: "YouTube", Icon: Video },
];

function ResourceFilters({ query, allowType, onChange, onClear }) {
  const activeFilters = [
    ...(query.q ? [{ key: "q", label: `Search: ${query.q}` }] : []),
    ...(allowType && query.type
      ? [{ key: "type", label: typeFilters.find((item) => item.value === query.type)?.label }]
      : []),
    ...(query.tag ? [{ key: "tag", label: `Tag: ${query.tag}` }] : []),
  ];
  return (
    <section
      aria-label="Resource filters"
      className="mt-5 min-w-0 rounded-2xl border border-border bg-surface p-3 sm:p-4"
    >
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {allowType ? (
          <div
            aria-label="Filter by resource type"
            className="flex min-w-0 flex-wrap gap-2"
            role="group"
          >
            {typeFilters.map(({ value, label, Icon }) => (
              <button
                aria-pressed={query.type === value}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm ${
                  query.type === value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted hover:bg-background hover:text-heading"
                }`}
                key={value || "all"}
                onClick={() => onChange({ type: value })}
                type="button"
              >
                {Icon && <Icon size={15} aria-hidden="true" />}
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="min-h-9" />
        )}
        <label className="flex min-h-10 shrink-0 items-center gap-2 self-start rounded-lg border border-border bg-background px-3 text-sm text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary lg:self-auto">
          {query.sort === "oldest" ? (
            <ArrowUpWideNarrow size={16} aria-hidden="true" />
          ) : (
            <ArrowDownWideNarrow size={16} aria-hidden="true" />
          )}
          <span className="sr-only">Sort resources</span>
          <select
            aria-label="Sort resources"
            className="max-w-40 bg-transparent text-heading outline-none"
            onChange={(event) => onChange({ sort: event.target.value })}
            value={query.sort}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>
      {activeFilters.length > 0 && (
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2 border-t border-border pt-3">
          <span className="text-xs font-medium text-muted">Active filters</span>
          {activeFilters.map(({ key, label }) => (
            <button
              aria-label={`Remove ${label} filter`}
              className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-2.5 text-xs text-heading hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              key={key}
              onClick={() => onChange({ [key]: "" })}
              type="button"
            >
              <span className="max-w-full truncate">{label}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
          <button
            className="min-h-8 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={onClear}
            type="button"
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}

export default ResourceFilters;
