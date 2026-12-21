import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import { getResourceViewKey, RESOURCE_PAGE_SIZE } from "../api/resources.js";
import ResourceCard from "../components/ResourceCard.jsx";
import ResourceFilters from "../components/ResourceFilters.jsx";
import ResourceListLoadingState from "../components/ResourceListLoadingState.jsx";
import useResources from "../hooks/useResources.js";
import {
  clearResourceFilters,
  parseResourceQuery,
  resourceMatchesQuery,
  updateResourceQuery,
} from "../utils/resourceQuery.js";

const libraryViews = {
  "/resources": {
    heading: "All Resources",
    description: "Everything you have collected in one place.",
    view: "all",
  },
  "/inbox": {
    heading: "Inbox",
    description: "Resources waiting for you to organize.",
    view: "inbox",
  },
  "/favourites": {
    heading: "Favourites",
    description: "The resources you have marked as favourites.",
    view: "favourites",
  },
  "/notes": {
    heading: "Notes",
    description: "Your thoughts and ideas, kept close at hand.",
    view: "all",
    type: "note",
  },
  "/bookmarks": {
    heading: "Links & Profiles",
    description: "Useful links, profiles, and websites you want to find again.",
    view: "all",
    type: "bookmark",
  },
  "/articles": {
    heading: "Articles",
    description: "Articles saved for reading and reference.",
    view: "all",
    type: "article",
  },
  "/youtube": {
    heading: "YouTube",
    description: "Videos worth keeping in your library.",
    view: "all",
    type: "youtube",
  },
};

const resourceNames = {
  note: { singular: "note", plural: "notes", article: "a" },
  bookmark: { singular: "link or profile", plural: "links or profiles", article: "a" },
  article: { singular: "article", plural: "articles", article: "an" },
  youtube: { singular: "YouTube video", plural: "YouTube videos", article: "a" },
};

function LibraryPage({ path, userId }) {
  const viewDetails = libraryViews[path] || libraryViews["/resources"];
  const [searchParams, setSearchParams] = useSearchParams();
  const parsedQuery = useMemo(
    () => parseResourceQuery(searchParams, viewDetails.type),
    [searchParams, viewDetails.type],
  );
  const query = parsedQuery;
  const page = query.page;
  const {
    applyMutation,
    data,
    error,
    key: dataKey,
    status,
    refreshing,
    revision,
    refresh,
  } = useResources(userId, {
    type: query.type || undefined,
    view: viewDetails.view,
    page,
    q: query.q,
    tag: query.tag,
    sort: query.sort,
  });
  const {
    cardActions,
    openResourceModal,
    registerResourceCreatedHandler,
    registerResourceMutationHandler,
  } = useOutletContext();
  const [creationFeedback, setCreationFeedback] = useState(null);
  const count = data?.total;
  const pageCount = data ? Math.ceil(data.total / data.limit) : 0;
  const viewKeyForPage = useCallback(
    (targetPage) =>
      getResourceViewKey(userId, {
        type: query.type || undefined,
        view: viewDetails.view,
        page: targetPage,
        q: query.q,
        tag: query.tag,
        sort: query.sort,
      }),
    [query.q, query.sort, query.tag, query.type, userId, viewDetails.view],
  );

  const setFilters = useCallback(
    (updates) => {
      setSearchParams(updateResourceQuery(searchParams, updates, { resetPage: true }));
    },
    [searchParams, setSearchParams],
  );
  const clearFilters = useCallback(() => {
    setSearchParams(clearResourceFilters(searchParams));
  }, [searchParams, setSearchParams]);
  const setPage = useCallback(
    (nextPage) => {
      const nextParams = new URLSearchParams(searchParams);
      if (nextPage === 1) {
        nextParams.delete("page");
      } else {
        nextParams.set("page", String(nextPage));
      }
      setSearchParams(nextParams);
    },
    [searchParams, setSearchParams],
  );

  const handleCreated = useCallback(
    async (resource) => {
      const matchesView = resourceMatchesQuery(resource, {
        type: query.type || undefined,
        view: viewDetails.view,
        q: query.q,
        tag: query.tag,
      });

      if (!matchesView) {
        setCreationFeedback({
          type: "info",
          routeKey: viewKeyForPage(page),
          message: "Resource created. It does not match the current search or filters.",
        });
        return;
      }

      const targetPage =
        query.sort === "oldest"
          ? Math.max(1, Math.ceil(((data?.total || 0) + 1) / RESOURCE_PAGE_SIZE))
          : 1;
      setCreationFeedback({
        type: "refreshing",
        message: "Resource created. Refreshing this view…",
        page: targetPage,
        routeKey: viewKeyForPage(targetPage),
        baselineRevision: revision,
      });

      if (page !== targetPage) {
        setPage(targetPage);
        return;
      }

      try {
        await refresh(targetPage);
      } catch {
        // The hook exposes the refresh failure in the page state and the notice below.
      }
    },
    [data?.total, page, query, refresh, revision, setPage, viewDetails.view, viewKeyForPage],
  );
  useEffect(
    () => registerResourceCreatedHandler(handleCreated),
    [handleCreated, registerResourceCreatedHandler],
  );
  const handleResourceMutation = useCallback(
    async ({ kind, resource, previous }) => {
      applyMutation({ kind, resource, previous });
      const membershipRemoved =
        kind === "deleted" ||
        (resourceMatchesQuery(previous, {
          ...query,
          type: query.type || undefined,
          view: viewDetails.view,
        }) &&
          !resourceMatchesQuery(resource, {
            ...query,
            type: query.type || undefined,
            view: viewDetails.view,
          }));
      if (membershipRemoved) {
        document.getElementById("library-heading")?.focus();
      }
      if (membershipRemoved && data && page > 1 && data.total - 1 <= (page - 1) * data.limit) {
        setPage(page - 1);
        return;
      }
      await refresh(page);
    },
    [applyMutation, data, page, query, refresh, setPage, viewDetails.view],
  );
  useEffect(
    () => registerResourceMutationHandler(handleResourceMutation),
    [handleResourceMutation, registerResourceMutationHandler],
  );

  const matchesRefreshTarget =
    creationFeedback?.type === "refreshing" && dataKey === viewKeyForPage(creationFeedback.page);
  const visibleCreationFeedback =
    creationFeedback?.routeKey !== dataKey
      ? null
      : creationFeedback?.type === "refreshing" && matchesRefreshTarget
        ? error
          ? {
              type: "warning",
              message: "Resource created, but the library could not refresh. Retry to see it.",
            }
          : status === "ready" && revision > creationFeedback.baselineRevision
            ? {
                type: "success",
                message: `Resource created and added to ${viewDetails.heading}.`,
              }
            : creationFeedback
        : creationFeedback;

  const retry = useCallback(async () => {
    try {
      await refresh();
    } catch {
      // The request error remains visible in the library state.
    }
  }, [refresh]);

  const isCreationRefreshWarning = visibleCreationFeedback?.type === "warning";
  const isInitialError = status === "error" && !data && !isCreationRefreshWarning;
  const isEmpty = status === "ready" && data?.total === 0;
  const outOfRange = status === "ready" && data?.total > 0 && page > pageCount;
  const hasNarrowingFilters = Boolean(query.q || query.tag || (query.type && !viewDetails.type));
  const emptyHeading = hasNarrowingFilters
    ? "No resources match these filters"
    : viewDetails.type
      ? `No ${resourceNames[viewDetails.type].plural} yet`
      : viewDetails.view === "inbox"
        ? "Your inbox is clear"
        : viewDetails.view === "favourites"
          ? "No favourites yet"
          : "Your library is ready";
  const emptyDescription = hasNarrowingFilters
    ? "Try changing or clearing the search and filters to find what you are looking for."
    : viewDetails.type
      ? `Add ${resourceNames[viewDetails.type].article} ${resourceNames[viewDetails.type].singular} to start building this collection.`
      : viewDetails.view === "inbox"
        ? "Newly captured resources will appear here until you organize them."
        : viewDetails.view === "favourites"
          ? "Mark a resource as a favourite when you want to find it quickly."
          : "Save a note or link to start building your personal knowledge library.";

  return (
    <section aria-labelledby="library-heading" className="w-full min-w-0">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="text-sm font-medium text-primary">Your library</p>
          <h1
            className="mt-2 wrap-break-word text-3xl font-bold tracking-tight text-heading sm:text-4xl"
            id="library-heading"
            tabIndex={-1}
          >
            {viewDetails.heading}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
            {viewDetails.description}
          </p>
        </div>
        <button
          aria-haspopup="dialog"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:self-auto"
          onClick={() => openResourceModal(viewDetails.type)}
          type="button"
        >
          <Plus size={17} aria-hidden="true" />
          Add Resource
        </button>
      </div>

      {visibleCreationFeedback && (
        <div
          className={`mt-6 rounded-xl border px-4 py-3 text-sm ${
            visibleCreationFeedback.type === "success"
              ? "border-success/30 bg-success/5 text-success"
              : visibleCreationFeedback.type === "warning"
                ? "border-danger/30 bg-danger/5 text-danger"
                : visibleCreationFeedback.type === "info"
                  ? "border-primary/20 bg-primary/5 text-heading"
                  : "border-border bg-surface text-muted"
          }`}
          role={visibleCreationFeedback.type === "warning" ? "alert" : "status"}
        >
          {visibleCreationFeedback.message}
          {visibleCreationFeedback.type === "warning" && (
            <button
              className="ml-2 inline-flex items-center gap-1 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={retry}
              type="button"
            >
              Retry
            </button>
          )}
          {visibleCreationFeedback.type === "info" && (
            <Link
              className="ml-1 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              to="/resources"
            >
              View All Resources
            </Link>
          )}
        </div>
      )}

      <div className="mt-8 flex min-h-6 items-center justify-between gap-4">
        <p className="text-sm text-muted" aria-live="polite">
          {count !== undefined ? `${count} ${count === 1 ? "resource" : "resources"}` : ""}
        </p>
        {refreshing && (
          <span className="inline-flex items-center gap-2 text-xs text-muted" role="status">
            <LoaderCircle
              className="animate-spin motion-reduce:animate-none"
              size={14}
              aria-hidden="true"
            />
            Updating
          </span>
        )}
      </div>

      <ResourceFilters
        allowType={["/resources", "/inbox", "/favourites"].includes(path)}
        onChange={setFilters}
        onClear={clearFilters}
        query={query}
      />

      {error && data && !isCreationRefreshWarning && (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger sm:flex-row sm:items-center sm:justify-between">
          <p role="alert">{error}</p>
          <button
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-danger/30 px-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:self-auto"
            onClick={retry}
            type="button"
          >
            <RefreshCw size={14} aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {status === "loading" && !data && (
        <div className="mt-4">
          <ResourceListLoadingState />
        </div>
      )}

      {isInitialError && (
        <div
          className="mt-4 rounded-2xl border border-border bg-surface px-5 py-8 text-center sm:px-8"
          role="alert"
        >
          <h2 className="text-lg font-semibold text-heading">Your resources could not be loaded</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">{error}</p>
          <button
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={retry}
            type="button"
          >
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        </div>
      )}

      {isEmpty && (
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center sm:px-8">
          <h2 className="text-lg font-semibold text-heading">{emptyHeading}</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">{emptyDescription}</p>
          {hasNarrowingFilters ? (
            <button
              className="mt-5 min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={clearFilters}
              type="button"
            >
              Clear filters
            </button>
          ) : (
            <button
              className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={() => openResourceModal(viewDetails.type)}
              type="button"
            >
              <Plus size={16} aria-hidden="true" />
              Add your first resource
            </button>
          )}
        </div>
      )}

      {outOfRange && (
        <div className="mt-4 rounded-2xl border border-border bg-surface px-5 py-8 text-center">
          <p className="text-sm text-muted">
            There are {pageCount} pages of resources. Choose a valid page to continue.
          </p>
          <button
            className="mt-4 min-h-10 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={() => setPage(pageCount)}
            type="button"
          >
            Go to last page
          </button>
        </div>
      )}

      {status === "ready" && data?.items.length > 0 && !outOfRange && (
        <>
          <div className="mt-4 grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.items.map((resource) => (
              <ResourceCard actions={cardActions} key={resource._id} resource={resource} />
            ))}
          </div>
          {pageCount > 1 && (
            <nav
              aria-label="Resource pages"
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <button
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-heading hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                type="button"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Previous
              </button>
              <p className="px-2 text-sm text-muted" aria-live="polite">
                Page {page} of {pageCount}
              </p>
              <button
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-heading hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
                disabled={page >= pageCount}
                onClick={() => setPage(page + 1)}
                type="button"
              >
                Next
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export default LibraryPage;
