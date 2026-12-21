import { useEffect, useRef, useState } from "react";
import { Link, LoaderCircle, Plus } from "lucide-react";
import { useAuth0 } from "@auth0/auth0-react";
import { createUrlResource, getDashboardErrorMessage } from "../api/dashboard.js";

function QuickCapture({ onSaved }) {
  const { getAccessTokenSilently } = useAuth0();
  const [url, setUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const savingRef = useRef(false);
  const activeRef = useRef(true);
  const requestRef = useRef(null);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      requestRef.current?.abort();
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    const submittedUrl = url.trim();

    if (!submittedUrl || savingRef.current) {
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    setFeedback(null);
    const controller = new AbortController();
    requestRef.current = controller;

    try {
      const accessToken = await getAccessTokenSilently();
      if (controller.signal.aborted) {
        return;
      }

      await createUrlResource(accessToken, submittedUrl, { signal: controller.signal });
      if (!activeRef.current) {
        return;
      }

      setUrl("");
      setFeedback({ type: "success", message: "Resource saved to your inbox." });

      try {
        await onSaved();
      } catch {
        if (activeRef.current) {
          setFeedback({
            type: "warning",
            message:
              "Resource saved, but the dashboard could not refresh. Refresh it to see updates.",
          });
        }
      }
    } catch (error) {
      if (activeRef.current && error.name !== "AbortError") {
        setFeedback({ type: "error", message: getDashboardErrorMessage(error) });
      }
    } finally {
      savingRef.current = false;
      if (activeRef.current) {
        requestRef.current = null;
        setIsSaving(false);
      }
    }
  }

  return (
    <section
      aria-labelledby="quick-capture-heading"
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Plus size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-heading" id="quick-capture-heading">
            Quick Capture
          </h2>
          <p className="mt-1 text-sm leading-5 text-muted">
            Save a link now and organize it later.
          </p>
        </div>
      </div>

      <form className="mt-5 flex min-w-0 flex-col gap-3 sm:flex-row" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="quick-capture-url">
          Resource URL
        </label>
        <div className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-background px-4 focus-within:ring-2 focus-within:ring-primary">
          <Link className="shrink-0 text-muted" size={18} aria-hidden="true" />
          <input
            aria-describedby={feedback ? "quick-capture-feedback" : undefined}
            autoComplete="url"
            className="min-w-0 flex-1 bg-transparent py-3 text-sm text-heading outline-none placeholder:text-muted"
            disabled={isSaving}
            id="quick-capture-url"
            onChange={(event) => {
              setUrl(event.target.value);
              setFeedback(null);
            }}
            placeholder="Paste a YouTube video, article or any link"
            type="url"
            value={url}
          />
        </div>
        <button
          aria-busy={isSaving}
          className={`inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-70 sm:w-auto sm:min-w-28 ${
            isSaving ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"
          }`}
          disabled={isSaving || !url.trim()}
          type="submit"
        >
          {isSaving ? (
            <>
              <LoaderCircle
                className="animate-spin motion-reduce:animate-none"
                size={17}
                aria-hidden="true"
              />
              Saving
            </>
          ) : (
            "Save link"
          )}
        </button>
      </form>

      {feedback && (
        <p
          className={`mt-3 text-sm ${feedback.type === "success" ? "text-success" : "text-danger"}`}
          id="quick-capture-feedback"
          role={feedback.type === "success" ? "status" : "alert"}
        >
          {feedback.message}
        </p>
      )}
    </section>
  );
}

export default QuickCapture;
