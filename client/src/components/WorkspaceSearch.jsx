import { useCallback, useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { parseResourceQuery, updateResourceQuery } from "../utils/resourceQuery.js";

function isTypingTarget(target) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest("input, textarea, select, [contenteditable='true']"))
  );
}

function WorkspaceSearch() {
  const location = useLocation();
  const appliedSearch = parseResourceQuery(new URLSearchParams(location.search)).q;
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [searchState, setSearchState] = useState(() => ({
    appliedSearch,
    draft: appliedSearch,
    composing: false,
    pendingLocation: null,
  }));
  const draft =
    searchState.appliedSearch === appliedSearch ||
    searchState.composing ||
    (searchState.pendingLocation?.pathname === location.pathname &&
      searchState.pendingLocation.search === location.search)
      ? searchState.draft
      : appliedSearch;

  const applySearch = useCallback(
    (value, replace) => {
      const nextSearch = String(value || "")
        .trim()
        .slice(0, 100);
      const searchParams = new URLSearchParams(location.search);
      const next = updateResourceQuery(searchParams, { q: value }, { resetPage: true });
      const query = next.toString();
      const shouldOpenLibrary = location.pathname === "/" && String(value || "").trim();
      const pathname = shouldOpenLibrary ? "/resources" : location.pathname;
      const search = query ? `?${query}` : "";
      setSearchState({
        appliedSearch: nextSearch,
        draft: String(value || "").slice(0, 100),
        composing: false,
        pendingLocation: { pathname, search },
      });
      if (pathname === location.pathname && query === searchParams.toString()) {
        return;
      }
      navigate({ pathname, search }, { replace });
    },
    [location.pathname, location.search, navigate],
  );

  useEffect(() => {
    if (searchState.composing) {
      return undefined;
    }
    const normalized = draft.trim().slice(0, 100);
    if (normalized === appliedSearch) {
      return undefined;
    }
    const timeout = window.setTimeout(() => {
      if (appliedSearch === normalized) {
        return;
      }
      applySearch(normalized, true);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [appliedSearch, applySearch, draft, searchState.composing]);

  useEffect(() => {
    function handleShortcut(event) {
      if (
        event.key.toLowerCase() !== "k" ||
        (!event.ctrlKey && !event.metaKey) ||
        event.altKey ||
        isTypingTarget(event.target) ||
        document.querySelector("dialog[open]")
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function handleKeyDown(event) {
    if (event.key === "Enter" && !searchState.composing) {
      event.preventDefault();
      applySearch(draft, false);
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (draft) {
        applySearch("", false);
      } else {
        event.currentTarget.blur();
      }
    }
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-background px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 sm:max-w-2xl">
      <Search className="shrink-0 text-muted" size={18} aria-hidden="true" />
      <input
        aria-label="Search titles, notes, descriptions or tags"
        autoComplete="off"
        className="h-11 min-w-0 flex-1 bg-transparent text-sm text-heading outline-none placeholder:text-muted"
        maxLength={100}
        onChange={(event) => {
          const nextDraft = event.target.value.slice(0, 100);
          setSearchState({
            appliedSearch,
            draft: nextDraft,
            composing: searchState.composing,
            pendingLocation: null,
          });
        }}
        onCompositionEnd={(event) => {
          const nextDraft =
            searchState.appliedSearch !== appliedSearch
              ? appliedSearch
              : event.currentTarget.value.slice(0, 100);
          setSearchState({
            appliedSearch,
            draft: nextDraft,
            composing: false,
            pendingLocation: null,
          });
        }}
        onCompositionStart={() => {
          setSearchState({
            appliedSearch,
            draft,
            composing: true,
            pendingLocation: null,
          });
        }}
        onKeyDown={handleKeyDown}
        placeholder="Search titles, notes, descriptions or tags..."
        ref={inputRef}
        type="search"
        value={draft}
      />
      {draft && (
        <button
          aria-label="Clear search"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={() => {
            applySearch("", false);
            inputRef.current?.focus();
          }}
          type="button"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
      <kbd className="hidden shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] text-muted lg:inline">
        Ctrl / Cmd K
      </kbd>
    </div>
  );
}

export default WorkspaceSearch;
