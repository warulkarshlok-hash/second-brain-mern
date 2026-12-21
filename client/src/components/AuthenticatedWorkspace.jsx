import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { fetchCurrentUser } from "../api/auth.js";
import Dashboard from "../pages/Dashboard.jsx";
import LibraryPage from "../pages/LibraryPage.jsx";
import AppLayout from "./AppLayout.jsx";
import ErrorPanel from "./ErrorPanel.jsx";
import LoadingScreen from "./LoadingScreen.jsx";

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

function AuthenticatedWorkspace({ user, onRetry, onLogout }) {
  return (
    <BrowserRouter>
      <BackendIdentityVerification user={user} onRetry={onRetry} onLogout={onLogout} />
    </BrowserRouter>
  );
}

export default AuthenticatedWorkspace;
