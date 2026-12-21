import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { fetchCurrentUser } from "./api/auth.js";
import AppLayout from "./components/AppLayout.jsx";
import Brand from "./components/Brand.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import LibraryPage from "./pages/LibraryPage.jsx";

function LoadingScreen({ message }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <Brand />
      <p className="mt-6 text-sm text-muted" role="status">
        {message}
      </p>
    </main>
  );
}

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

function LandingPage({ onLogin, onSignup, error }) {
  return (
    <main className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6 sm:px-8">
        <Brand compact />
        <button
          className="min-h-10 rounded-lg px-3 text-sm font-semibold text-heading hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={onLogin}
          type="button"
        >
          Log in
        </button>
      </header>
      <section className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-16 sm:px-8">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-heading sm:text-6xl">
            Capture today.
            <br />
            <span className="text-primary">Find it when you need it.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg">
            Keep your notes, links, articles and videos together. Add the context that matters, then
            find the right resource in your own words.
          </p>
          {error && (
            <p className="mt-5 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={onSignup}
              type="button"
            >
              Get started
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button
              className="min-h-12 rounded-xl border border-border bg-surface px-6 font-semibold text-heading transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={onLogin}
              type="button"
            >
              I already have an account
            </button>
          </div>
        </div>
      </section>
      <footer className="mx-auto w-full max-w-6xl px-6 pb-6 text-xs text-muted sm:px-8">
        Your personal library, organized around the way you think.
      </footer>
    </main>
  );
}

function BackendIdentityVerification({ user, onRetry, onLogout }) {
  const { getAccessTokenSilently } = useAuth0();
  const subject = user?.sub;
  const [verification, setVerification] = useState(() =>
    typeof subject === "string" && subject.trim()
      ? { status: "loading" }
      : {
          status: "error",
          message: "We could not verify your account. Please sign out and try again.",
        },
  );

  useEffect(() => {
    if (typeof subject !== "string" || !subject.trim()) {
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    async function verifyIdentity() {
      try {
        const accessToken = await getAccessTokenSilently();
        if (!active) {
          return;
        }

        const verifiedUserId = await fetchCurrentUser(accessToken, {
          signal: controller.signal,
        });

        if (active) {
          if (verifiedUserId !== subject) {
            setVerification({
              status: "error",
              message: "The signed-in identity did not match the account verified by the API.",
            });
            return;
          }

          setVerification({ status: "verified", userId: verifiedUserId });
        }
      } catch (error) {
        if (active && error.name !== "AbortError") {
          const messages = {
            "api-not-configured": "The API address is not configured for this application.",
            "api-auth-rejected": "The API could not verify this session. Try again or sign out.",
            "api-invalid-response": "The API returned an unexpected response. Try again.",
            "api-unavailable": "The API is unavailable right now. Check your connection and retry.",
          };
          setVerification({
            status: "error",
            message:
              messages[error.message] || "We could not verify your session. Please try again.",
          });
        }
      }
    }

    verifyIdentity();

    return () => {
      active = false;
      controller.abort();
    };
  }, [getAccessTokenSilently, subject]);

  if (verification.status === "error") {
    return <ErrorPanel message={verification.message} onRetry={onRetry} onLogout={onLogout} />;
  }

  if (verification.status === "loading") {
    return <LoadingScreen message="Verifying your account…" />;
  }

  return (
    <Routes>
      <Route element={<AppLayout user={user} userId={verification.userId} onLogout={onLogout} />}>
        <Route element={<Dashboard user={user} userId={verification.userId} />} index />
        <Route
          element={<LibraryPage path="/resources" userId={verification.userId} />}
          path="resources"
        />
        <Route element={<LibraryPage path="/inbox" userId={verification.userId} />} path="inbox" />
        <Route
          element={<LibraryPage path="/favourites" userId={verification.userId} />}
          path="favourites"
        />
        <Route element={<LibraryPage path="/notes" userId={verification.userId} />} path="notes" />
        <Route
          element={<LibraryPage path="/bookmarks" userId={verification.userId} />}
          path="bookmarks"
        />
        <Route
          element={<LibraryPage path="/articles" userId={verification.userId} />}
          path="articles"
        />
        <Route
          element={<LibraryPage path="/youtube" userId={verification.userId} />}
          path="youtube"
        />
        <Route
          element={
            <section aria-labelledby="not-found-heading">
              <h2 className="text-3xl font-bold text-heading" id="not-found-heading">
                Page not found
              </h2>
              <p className="mt-3 text-sm text-muted">This workspace view does not exist.</p>
            </section>
          }
          path="*"
        />
      </Route>
    </Routes>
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
    <BackendIdentityVerification
      key={`${user?.sub ?? "missing-subject"}-${retryCount}`}
      user={user}
      onRetry={() => setRetryCount((count) => count + 1)}
      onLogout={() => logout({ logoutParams: { returnTo: window.location.origin } })}
    />
  );
}

export default App;
