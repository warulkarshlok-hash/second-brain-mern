import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import ResourceCard from "./ResourceCard.jsx";

function RecentResources({ resources, total, actions }) {
  const recentResources = resources.slice(0, 3);

  return (
    <section aria-labelledby="recent-resources-heading" className="w-full min-w-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-heading" id="recent-resources-heading">
          Recent Resources
        </h2>
        <Link
          className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          to="/resources"
        >
          View all
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {recentResources.length > 0 ? (
        <div className="grid w-full grid-cols-1 items-stretch gap-3 md:grid-cols-2 xl:grid-cols-3">
          {recentResources.map((resource) => (
            <ResourceCard
              actions={actions}
              key={resource._id}
              resource={resource}
              variant="compact"
            />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-border bg-surface px-5 py-6 text-sm text-muted">
          {total === 0
            ? "No resources yet. Use Quick Capture or Add Resource to start your library."
            : "No recent resources are available right now."}
        </p>
      )}
    </section>
  );
}

export default RecentResources;
