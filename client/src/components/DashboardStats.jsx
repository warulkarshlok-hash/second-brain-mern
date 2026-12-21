import { FileText, Globe, Inbox, Layers, Newspaper, Star, Video } from "lucide-react";
import { NavLink } from "react-router-dom";

const summaryCards = [
  { key: "total", label: "Total Resources", to: "/resources", Icon: Layers },
  { key: "inbox", label: "Inbox", to: "/inbox", Icon: Inbox },
  { key: "favourites", label: "Favourites", to: "/favourites", Icon: Star },
  { key: "notes", label: "Notes", to: "/notes", Icon: FileText },
];

const resourceTypes = [
  { key: "notes", label: "Notes", Icon: FileText },
  { key: "bookmarks", label: "Links & Profiles", Icon: Globe },
  { key: "articles", label: "Articles", Icon: Newspaper },
  { key: "youtube", label: "YouTube", Icon: Video },
];

function DashboardStats({ stats }) {
  return (
    <section aria-label="Resource statistics" className="space-y-5">
      <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ key, label, to, Icon }) => (
          <NavLink
            className="group flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-surface p-3.5 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-4 sm:p-5"
            key={key}
            to={to}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block wrap-break-word text-xs font-medium text-muted">{label}</span>
              <span className="mt-1 block text-2xl font-semibold tabular-nums text-heading">
                {stats[key]}
              </span>
            </span>
          </NavLink>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-heading">Your library</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 sm:grid-cols-4">
          {resourceTypes.map(({ key, label, Icon }) => (
            <div
              className="flex min-w-0 items-center gap-2 rounded-xl bg-background px-3 py-2.5"
              key={key}
            >
              <Icon className="shrink-0 text-primary" size={17} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm text-muted">{label}</span>
              <span className="shrink-0 rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold tabular-nums text-primary">
                {stats[key]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default DashboardStats;
