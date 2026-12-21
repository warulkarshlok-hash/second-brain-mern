function ResourceListLoadingState() {
  return (
    <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" role="status">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          aria-hidden="true"
          className="min-h-52 animate-pulse rounded-2xl border border-border bg-surface p-5 motion-reduce:animate-none"
          key={index}
        >
          <div className="h-4 w-24 rounded bg-background" />
          <div className="mt-6 h-5 w-3/4 rounded bg-background" />
          <div className="mt-3 h-3 w-1/2 rounded bg-background" />
          <div className="mt-8 h-3 w-full rounded bg-background" />
          <div className="mt-2 h-3 w-2/3 rounded bg-background" />
        </div>
      ))}
      <span className="sr-only">Loading resources</span>
    </div>
  );
}

export default ResourceListLoadingState;
