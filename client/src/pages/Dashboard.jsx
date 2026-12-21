import { useCallback, useEffect, useState } from "react";
import { CircleExclamationPoint, RefreshCw } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import DashboardLoadingState from "../components/DashboardLoadingState.jsx";
import DashboardStats from "../components/DashboardStats.jsx";
import QuickCapture from "../components/QuickCapture.jsx";
import RecentResources from "../components/RecentResources.jsx";
import useDashboardData from "../hooks/useDashboardData.js";

function getFirstName(user) {
  const firstName = user?.given_name || user?.name?.trim().split(/\s+/)[0] || user?.nickname;
  return typeof firstName === "string" && firstName.trim() ? firstName.trim() : null;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return "Good morning";
  }
  if (hour < 17) {
    return "Good afternoon";
  }
  return "Good evening";
}

function Dashboard({ user, userId }) {
  const firstName = getFirstName(user);
  const { applyMutation, data, error, refresh, refreshing, status } = useDashboardData(userId);
  const { cardActions, registerResourceCreatedHandler, registerResourceMutationHandler } =
    useOutletContext();
  const [creationFeedback, setCreationFeedback] = useState(null);
  const handleResourceCreated = useCallback(async () => {
    setCreationFeedback({ type: "success", message: "Resource saved. Updating dashboard…" });
    try {
      await refresh();
      setCreationFeedback({ type: "success", message: "Resource saved and dashboard updated." });
    } catch {
      setCreationFeedback({
        type: "warning",
        message: "Resource saved, but dashboard data could not refresh. Try refreshing again.",
      });
    }
  }, [refresh]);

  useEffect(
    () => registerResourceCreatedHandler(handleResourceCreated),
    [handleResourceCreated, registerResourceCreatedHandler],
  );
  const handleResourceMutation = useCallback(
    async (mutation) => {
      applyMutation(mutation);
      await refresh();
    },
    [applyMutation, refresh],
  );
  useEffect(
    () => registerResourceMutationHandler(handleResourceMutation),
    [handleResourceMutation, registerResourceMutationHandler],
  );

  async function retryCreationRefresh() {
    try {
      await refresh();
      setCreationFeedback({ type: "success", message: "Dashboard updated." });
    } catch {
      setCreationFeedback({
        type: "warning",
        message: "Resource saved, but dashboard data could not refresh. Try again.",
      });
    }
  }

  return (
    <section aria-labelledby="dashboard-heading" className="w-full min-w-0">
      <p className="text-sm font-medium text-primary">Your personal workspace</p>
      <h2
        className="mt-2 max-w-full wrap-break-word text-3xl font-bold tracking-tight text-heading sm:text-4xl"
        id="dashboard-heading"
        tabIndex={-1}
      >
        {firstName ? `${getGreeting()}, ${firstName}` : "Welcome to your Second Brain"}
      </h2>
      <p className="mt-3 w-full max-w-2xl wrap-break-word text-sm leading-6 text-muted sm:text-base">
        A thoughtful home for the notes, links and ideas you want to find again.
      </p>

      <div className="mt-8 space-y-6">
        <QuickCapture onSaved={refresh} />

        {creationFeedback && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              creationFeedback.type === "warning"
                ? "border-danger/30 bg-danger/5 text-danger"
                : "border-success/30 bg-success/5 text-success"
            }`}
            role={creationFeedback.type === "warning" ? "alert" : "status"}
          >
            {creationFeedback.message}
            {creationFeedback.type === "warning" && (
              <button
                className="ml-2 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={retryCreationRefresh}
                type="button"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {status === "loading" && <DashboardLoadingState />}

        {status === "error" && (
          <div
            className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center"
            role="alert"
          >
            <div className="flex items-start gap-3">
              <CircleExclamationPoint
                className="mt-0.5 shrink-0 text-danger"
                size={19}
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-semibold text-heading">Dashboard unavailable</h2>
                <p className="mt-1 text-sm text-muted">{error}</p>
              </div>
            </div>
            <button
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium text-heading hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={() => refresh().catch(() => {})}
              type="button"
            >
              <RefreshCw size={16} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {data && (
          <>
            {refreshing && (
              <p className="text-sm text-muted" role="status">
                Updating dashboard…
              </p>
            )}
            {error && (
              <div
                className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 sm:flex-row sm:items-center"
                role="alert"
              >
                <p className="text-sm text-muted">{error}</p>
                <button
                  className="min-h-9 shrink-0 rounded-lg px-2 text-sm font-medium text-primary hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  disabled={refreshing}
                  onClick={() => refresh().catch(() => {})}
                  type="button"
                >
                  Retry refresh
                </button>
              </div>
            )}
            <DashboardStats stats={data.stats} />
            <RecentResources
              actions={cardActions}
              resources={data.recentResources}
              total={data.stats.total}
            />
          </>
        )}
      </div>
    </section>
  );
}

export default Dashboard;
