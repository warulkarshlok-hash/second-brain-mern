function DashboardLoadingState() {
  return (
    <div aria-label="Loading dashboard data" className="space-y-5" role="status">
      <span className="sr-only">Loading dashboard data…</span>
      <div className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            className="h-24 animate-pulse rounded-2xl border border-border bg-surface motion-reduce:animate-none"
            key={index}
          />
        ))}
      </div>
      <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface motion-reduce:animate-none" />
      <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface motion-reduce:animate-none" />
    </div>
  );
}

export default DashboardLoadingState;
