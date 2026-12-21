import { RefreshCw } from "lucide-react";

function ErrorPanel({ message, onRetry, onLogout }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
      <section
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-sm"
        role="alert"
      >
        <h1 className="text-lg font-semibold text-heading">We couldn’t verify your account</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{message}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {onRetry && (
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={onRetry}
              type="button"
            >
              <RefreshCw size={17} aria-hidden="true" />
              Try again
            </button>
          )}
          {onLogout && (
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 font-medium text-heading transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={onLogout}
              type="button"
            >
              Sign out
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

export default ErrorPanel;
