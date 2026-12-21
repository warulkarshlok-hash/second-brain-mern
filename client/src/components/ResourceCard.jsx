import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  BookOpen,
  Globe,
  Inbox,
  Link as LinkIcon,
  MoreHorizontal,
  NotebookPen,
  Play,
  Star,
  Video,
  X,
} from "lucide-react";
import NoteReadingDialog from "./NoteReadingDialog.jsx";

const resourceDetails = {
  note: {
    label: "Note",
    Icon: NotebookPen,
    accent: "text-resource-note",
    badge: "bg-resource-note/10",
  },
  bookmark: {
    label: "Link / Profile",
    Icon: LinkIcon,
    accent: "text-resource-bookmark",
    badge: "bg-resource-bookmark/10",
  },
  article: {
    label: "Article",
    Icon: BookOpen,
    accent: "text-resource-article",
    badge: "bg-resource-article/10",
  },
  youtube: {
    label: "YouTube",
    Icon: Video,
    accent: "text-resource-youtube",
    badge: "bg-resource-youtube/10",
  },
};

const reservedProfiles = {
  github: new Set([
    "about",
    "collections",
    "enterprise",
    "events",
    "explore",
    "features",
    "issues",
    "login",
    "marketplace",
    "notifications",
    "orgs",
    "pricing",
    "search",
    "settings",
    "sponsors",
    "topics",
  ]),
  instagram: new Set(["accounts", "direct", "explore", "p", "reels", "stories"]),
};

function getHttpUrl(value) {
  if (typeof value !== "string") {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function matchesDomain(hostname, domain) {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function getPlatform(url) {
  if (!url || url.username || url.password) {
    return { name: null, identity: null };
  }

  const hostname = url.hostname.toLowerCase();
  const canonicalHostname = hostname.replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean);

  if (matchesDomain(hostname, "github.com")) {
    const candidate =
      canonicalHostname === "github.com" && segments.length === 1 ? segments[0] : null;
    const isProfile = candidate && !reservedProfiles.github.has(candidate.toLowerCase());
    return { name: "GitHub", identity: isProfile ? `@${candidate}` : null };
  }

  if (matchesDomain(hostname, "linkedin.com")) {
    const isProfile =
      canonicalHostname === "linkedin.com" &&
      segments.length >= 2 &&
      segments[0].toLowerCase() === "in";
    return { name: "LinkedIn", identity: isProfile ? `/${segments[0]}/${segments[1]}` : null };
  }

  if (matchesDomain(hostname, "instagram.com")) {
    const candidate =
      canonicalHostname === "instagram.com" && segments.length === 1 ? segments[0] : null;
    const isProfile = candidate && !reservedProfiles.instagram.has(candidate.toLowerCase());
    return { name: "Instagram", identity: isProfile ? `@${candidate}` : null };
  }

  return { name: hostname.replace(/^www\./, ""), identity: null };
}

function getCreatedLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date);
}

function getReadingTime(content = "") {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

function ResourceCard({ resource, variant = "full", actions }) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const [notePreviewLines, setNotePreviewLines] = useState(1);
  const notePreviewRef = useRef(null);
  const notePreviewTextRef = useRef(null);
  const menuRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const focusMenuAfterOpenRef = useRef(false);
  const compact = variant === "compact";
  const menuOpen = actions?.menuResourceId === resource._id;
  const onMenuOpen = actions?.openMenu || (() => {});
  const onMenuClose = actions?.closeMenu;
  const onEdit = actions?.edit || (() => {});
  const onDelete = actions?.remove || (() => {});
  const onToggleFavourite = actions?.toggleFavourite || (() => {});
  const onSetStatus = actions?.setStatus || (() => {});
  const isMutating = actions?.isPending?.(resource._id) || false;
  const details = resourceDetails[resource.type] || resourceDetails.bookmark;
  const { Icon } = details;
  const url = getHttpUrl(resource.url);
  const safeUrl = url && !url.username && !url.password ? url : null;
  const platform = resource.type === "bookmark" ? getPlatform(url) : null;
  const hostname = url?.hostname.toLowerCase().replace(/^www\./, "") || "";
  const titleMatchesHostname =
    resource.title
      .trim()
      .toLowerCase()
      .replace(/^www\./, "") === hostname;
  const linkPrimary = platform?.name || hostname || "Website";
  const linkSecondary =
    platform?.identity ||
    (url?.pathname && url.pathname !== "/"
      ? `${url.pathname}${url.search}`
      : titleMatchesHostname
        ? "Open website"
        : "Website link");
  const videoId =
    resource.type === "youtube" &&
    typeof resource.youtubeVideoId === "string" &&
    /^[A-Za-z0-9_-]{11}$/.test(resource.youtubeVideoId)
      ? resource.youtubeVideoId
      : null;
  const thumbnailUrl = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
  const tags = Array.isArray(resource.tags) ? resource.tags : [];
  const shownTags = compact ? tags.slice(0, 2) : tags.slice(0, 3);
  const hiddenTagCount = tags.length - shownTags.length;
  const createdLabel = getCreatedLabel(resource.createdAt);
  const description = typeof resource.description === "string" ? resource.description.trim() : "";
  const closeMenu = useCallback(
    (restoreFocus = false) => {
      onMenuClose?.(restoreFocus);
      if (restoreFocus) {
        menuTriggerRef.current?.focus();
      }
    },
    [onMenuClose],
  );

  useEffect(() => {
    const preview = notePreviewRef.current;
    const text = notePreviewTextRef.current;
    if (!preview || !text || typeof ResizeObserver === "undefined") {
      return undefined;
    }

    let active = true;
    const observer = new ResizeObserver(() => {
      if (!active) {
        return;
      }
      const lineHeight = Number.parseFloat(window.getComputedStyle(text).lineHeight);
      if (!Number.isFinite(lineHeight) || lineHeight <= 0) {
        return;
      }

      const lines = Math.max(1, Math.floor(preview.clientHeight / lineHeight));
      setNotePreviewLines((current) => (current === lines ? current : lines));
    });
    observer.observe(preview);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (menuOpen && focusMenuAfterOpenRef.current) {
      menuRef.current?.querySelector("button")?.focus();
      focusMenuAfterOpenRef.current = false;
    }
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }
    function dismissOutside(event) {
      if (
        !menuRef.current?.contains(event.target) &&
        !menuTriggerRef.current?.contains(event.target)
      ) {
        closeMenu(false);
      }
    }
    function dismissEscape(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      }
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissEscape);
    };
  }, [closeMenu, menuOpen]);

  function openMenu(event) {
    event.preventDefault();
    event.stopPropagation();
    const bounds = event.currentTarget.getBoundingClientRect();
    const menuWidth = 224;
    const menuHeight = resource.status === "inbox" ? 188 : 156;
    const left = Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top =
      bounds.bottom + menuHeight > window.innerHeight - 8
        ? Math.max(8, bounds.top - menuHeight - 6)
        : bounds.bottom + 6;
    setMenuPosition({ left, top });
    menuTriggerRef.current = event.currentTarget;
    focusMenuAfterOpenRef.current = true;
    onMenuOpen(resource._id);
  }

  function handleMenuKeyDown(event) {
    if (event.key === "Tab") {
      closeMenu(true);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      return;
    }
    const items = [...(menuRef.current?.querySelectorAll('[role="menuitem"]') || [])];
    if (!items.length) {
      return;
    }
    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement);
    const nextIndex =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : (currentIndex + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
    items[nextIndex].focus();
  }

  return (
    <>
      <article
        className={`group flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border shadow-sm transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${
          resource.type === "note"
            ? "border-resource-note/20 bg-resource-note/5 hover:border-resource-note/40"
            : "border-border bg-surface hover:border-primary/30"
        }`}
      >
        {thumbnailUrl && safeUrl && !thumbnailFailed ? (
          <a
            aria-label={`Watch ${resource.title} on YouTube`}
            className="relative block aspect-video w-full max-w-full overflow-hidden bg-background focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
            href={safeUrl?.href}
            rel="noopener noreferrer"
            target="_blank"
          >
            <img
              alt=""
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              loading="lazy"
              onError={() => setThumbnailFailed(true)}
              src={thumbnailUrl}
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center bg-black/10"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/70 text-white">
                <Play className="ml-0.5" fill="currentColor" size={20} />
              </span>
            </span>
          </a>
        ) : resource.type === "youtube" ? (
          safeUrl ? (
            <a
              aria-label={`Open ${resource.title} on YouTube`}
              className="flex aspect-video w-full max-w-full items-center justify-center gap-2 bg-resource-youtube/10 text-resource-youtube focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              href={safeUrl.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Video size={24} aria-hidden="true" />
              <span className="text-sm font-medium">Video preview unavailable</span>
            </a>
          ) : (
            <div className="flex aspect-video items-center justify-center gap-2 bg-resource-youtube/10 text-resource-youtube">
              <Video size={24} aria-hidden="true" />
              <span className="text-sm font-medium">Video preview unavailable</span>
            </div>
          )
        ) : null}

        <div
          className={`flex min-h-0 min-w-0 flex-1 flex-col p-4 sm:p-5 ${compact ? "sm:p-4" : ""}`}
        >
          <div className="flex min-w-0 items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${details.badge} ${details.accent}`}
              >
                <Icon size={14} aria-hidden="true" />
                {details.label}
              </span>
              {resource.status === "inbox" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-1 text-[11px] text-muted">
                  <Inbox size={12} aria-hidden="true" /> Inbox
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                aria-label={resource.isFavourite ? "Remove from favourites" : "Add to favourites"}
                aria-pressed={resource.isFavourite}
                aria-busy={isMutating}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-50 ${
                  resource.isFavourite ? "text-amber-500" : "text-muted hover:text-amber-500"
                }`}
                disabled={isMutating}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onToggleFavourite(resource);
                }}
                type="button"
              >
                <Star
                  fill={resource.isFavourite ? "currentColor" : "none"}
                  size={18}
                  aria-hidden="true"
                />
              </button>
              <button
                aria-controls={`resource-actions-${resource._id}`}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label={`Actions for ${resource.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-50"
                disabled={isMutating}
                onClick={menuOpen ? () => closeMenu(true) : openMenu}
                ref={menuTriggerRef}
                type="button"
              >
                {menuOpen ? (
                  <X size={18} aria-hidden="true" />
                ) : (
                  <MoreHorizontal size={19} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <h3 className="mt-3 wrap-break-word text-base font-semibold leading-6 text-heading">
            {safeUrl ? (
              <a
                className="rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                href={safeUrl.href}
                rel="noopener noreferrer"
                target="_blank"
              >
                {resource.title}
              </a>
            ) : (
              resource.title
            )}
          </h3>

          {resource.type === "bookmark" && safeUrl && (
            <a
              className="mt-3 flex min-w-0 max-w-full items-center gap-3 rounded-xl border border-resource-bookmark/15 bg-resource-bookmark/5 p-3 text-resource-bookmark hover:border-resource-bookmark/30 hover:bg-resource-bookmark/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              href={safeUrl.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-resource-bookmark/15 bg-surface text-resource-bookmark">
                {platform?.name === hostname ? (
                  <Globe size={20} aria-hidden="true" />
                ) : (
                  <LinkIcon size={20} aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block wrap-break-word text-sm font-semibold">{linkPrimary}</span>
                <span className="mt-0.5 block wrap-break-word text-xs text-muted">
                  {linkSecondary}
                </span>
              </span>
              <ArrowUpRight className="shrink-0" size={16} aria-hidden="true" />
            </a>
          )}

          {resource.type === "article" && hostname && !titleMatchesHostname && (
            <p className="mt-1 truncate text-xs text-muted">{hostname}</p>
          )}
          {resource.type === "youtube" && hostname && !titleMatchesHostname && (
            <p className="mt-1 truncate text-xs text-muted">{hostname}</p>
          )}
          {resource.type === "note" && (
            <p className="mt-1 text-xs text-muted">{getReadingTime(resource.content)}</p>
          )}

          <div
            className={
              resource.type === "note"
                ? "mt-3 flex min-h-0 min-w-0 flex-1 flex-col"
                : `${compact ? "min-h-12" : "min-h-16"} mt-3`
            }
          >
            {resource.type === "note" && resource.content ? (
              <>
                <div ref={notePreviewRef} className="min-h-0 min-w-0 flex-1 overflow-hidden">
                  <p
                    className="line-clamp-1 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-muted"
                    ref={notePreviewTextRef}
                    style={{ WebkitLineClamp: notePreviewLines }}
                  >
                    {resource.content}
                  </p>
                </div>
                {description && (
                  <p className="mt-2 shrink-0 line-clamp-2 wrap-break-word text-xs leading-5 text-muted">
                    {description}
                  </p>
                )}
              </>
            ) : description ? (
              <p className="line-clamp-3 wrap-break-word text-sm leading-6 text-muted">
                {description}
              </p>
            ) : resource.type === "article" ? (
              <p className="text-sm italic text-muted">No description added.</p>
            ) : null}
          </div>

          <div className="mt-auto">
            {resource.type === "note" && (
              <button
                className="mt-3 min-h-9 rounded-lg px-2 text-sm font-semibold text-resource-note hover:bg-resource-note/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={() => setIsNoteOpen(true)}
                type="button"
              >
                Read full note
              </button>
            )}

            {safeUrl && resource.type === "article" && (
              <a
                className="mt-3 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-resource-article hover:bg-resource-article/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                href={safeUrl.href}
                rel="noopener noreferrer"
                target="_blank"
              >
                Open article
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            )}

            {tags.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {shownTags.map((tag) => (
                  <button
                    aria-label={`Filter resources by tag ${tag}`}
                    className="max-w-full wrap-break-word rounded-full border border-border px-2 py-1 text-[11px] text-muted hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    key={tag}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      actions?.filterByTag?.(tag);
                    }}
                    type="button"
                  >
                    {tag}
                  </button>
                ))}
                {hiddenTagCount > 0 && (
                  <details className="relative">
                    <summary className="cursor-pointer rounded-full border border-border px-2 py-1 text-[11px] font-medium text-muted hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                      +{hiddenTagCount} more
                    </summary>
                    <ul
                      aria-label="Remaining tags"
                      className="mt-2 flex max-w-full flex-wrap gap-1.5 rounded-xl border border-border bg-surface p-2"
                    >
                      {tags.slice(shownTags.length).map((tag) => (
                        <li key={tag}>
                          <button
                            aria-label={`Filter resources by tag ${tag}`}
                            className="max-w-full wrap-break-word rounded-full bg-background px-2 py-1 text-[11px] text-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              actions?.filterByTag?.(tag);
                            }}
                            type="button"
                          >
                            {tag}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}

            <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted">
              <time dateTime={resource.createdAt}>{createdLabel}</time>
              {resource.status === "organized" && <span>Organized</span>}
            </footer>
          </div>
        </div>
      </article>
      {isNoteOpen && <NoteReadingDialog resource={resource} onClose={() => setIsNoteOpen(false)} />}
      {menuOpen &&
        menuPosition &&
        createPortal(
          <div
            id={`resource-actions-${resource._id}`}
            aria-label={`Actions for ${resource.title}`}
            className="z-[100] max-h-[calc(100dvh-1rem)] w-56 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-xl"
            onKeyDown={handleMenuKeyDown}
            ref={menuRef}
            role="menu"
            style={{ left: menuPosition.left, position: "fixed", top: menuPosition.top }}
          >
            <button
              className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm text-heading hover:bg-background focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => {
                closeMenu(false);
                onEdit(resource, menuTriggerRef.current);
              }}
              role="menuitem"
              type="button"
            >
              Edit resource
            </button>
            <button
              className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm text-heading hover:bg-background focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => {
                closeMenu(true);
                onSetStatus(resource, resource.status === "inbox" ? "organized" : "inbox");
              }}
              role="menuitem"
              type="button"
            >
              {resource.status === "inbox" ? "Mark as organized" : "Move to Inbox"}
            </button>
            <button
              className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm text-danger hover:bg-danger/5 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => {
                const trigger = menuTriggerRef.current;
                closeMenu(false);
                onDelete(resource, trigger);
              }}
              role="menuitem"
              type="button"
            >
              Delete resource
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}

export default ResourceCard;
