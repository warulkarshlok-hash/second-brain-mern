import { useAuth0 } from "@auth0/auth0-react";
import { Component, lazy, Suspense, useState } from "react";
import { ArrowRight, LogIn } from "lucide-react";
import Brand from "./components/Brand.jsx";
import ErrorPanel from "./components/ErrorPanel.jsx";
import LandingPreview from "./components/LandingPreview.jsx";
import LoadingScreen from "./components/LoadingScreen.jsx";

const AuthenticatedWorkspace = lazy(() => import("./components/AuthenticatedWorkspace.jsx"));

class WorkspaceLoadErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12">
        <section
          className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-sm"
          role="alert"
        >
          <h1 className="text-lg font-semibold text-heading">Your workspace could not be loaded</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Check your connection, then reload the application to try again.
          </p>
          <button
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            onClick={() => window.location.reload()}
            type="button"
          >
            Reload application
          </button>
        </section>
      </main>
    );
  }
}

function LandingPage({ onLogin, onSignup, error }) {
  return (
    <main className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 sm:py-6">
        <Brand compact />
        <button
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-heading transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={onLogin}
          type="button"
        >
          <LogIn size={16} aria-hidden="true" />
          Log in
        </button>
      </header>
      <section className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12 lg:py-14 xl:gap-16">
        <div className="min-w-0">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-heading sm:text-5xl xl:text-6xl">
              <span className="block">Capture today.</span>
              <span className="mt-1 block text-primary">
                Find it when you <span className="whitespace-nowrap">need it.</span>
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:mt-6 sm:text-lg">
              Keep your notes, links, articles and videos together. Add the context that matters,
              then find the right resource in your own words.
            </p>
            {error && (
              <p className="mt-5 text-sm text-danger" role="alert">
                {error}
              </p>
            )}
            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap">
              <button
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
                onClick={onSignup}
                type="button"
              >
                Get started
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button
                className="min-h-12 w-full rounded-xl border border-border bg-surface px-6 font-semibold text-heading transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto"
                onClick={onLogin}
                type="button"
              >
                I already have an account
              </button>
            </div>
          </div>
        </div>
        <LandingPreview />
      </section>
      <footer className="mx-auto flex w-full max-w-7xl flex-col items-center gap-3 border-t border-border px-5 py-5 text-center text-xs text-muted sm:px-8 md:flex-row md:justify-between md:text-left">
        <p>© 2026 Second Brain · Built with 💜 by Shlok Warulkar</p>
        <a
          className="inline-flex min-h-9 items-center rounded-lg px-2 font-medium text-primary hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          href="https://github.com/warulkarshlok-hash/second-brain-mern"
          rel="noopener noreferrer"
          target="_blank"
        >
          GitHub repository
        </a>
      </footer>
    </main>
  );
}

function App() {
  const {
    error: authError,
    isAuthenticated,
    isLoading,
    loginWithRedirect,
    logout,
    user,
  } = useAuth0();
  const [retryCount, setRetryCount] = useState(0);

  if (isLoading) {
    return <LoadingScreen message="Checking your sign-in…" />;
  }

  if (authError) {
    return (
      <ErrorPanel
        message="Sign-in could not be completed. Return to the landing page and try again."
        onRetry={() => window.location.assign(window.location.origin)}
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <LandingPage
        onLogin={() => loginWithRedirect()}
        onSignup={() => loginWithRedirect({ authorizationParams: { screen_hint: "signup" } })}
      />
    );
  }

  return (
    <WorkspaceLoadErrorBoundary>
      <Suspense fallback={<LoadingScreen message="Loading your workspace…" />}>
        <AuthenticatedWorkspace
          key={`${user?.sub ?? "missing-subject"}-${retryCount}`}
          user={user}
          onRetry={() => setRetryCount((count) => count + 1)}
          onLogout={() => logout({ logoutParams: { returnTo: window.location.origin } })}
        />
      </Suspense>
    </WorkspaceLoadErrorBoundary>
  );
}

export default App;
