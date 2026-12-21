import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth0 } from "@auth0/auth0-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  deleteResource as deleteResourceRequest,
  getResourceErrorMessage,
  updateResource as updateResourceRequest,
} from "../api/resources.js";
import AddResourceModal from "./AddResourceModal.jsx";
import DeleteResourceDialog from "./DeleteResourceDialog.jsx";
import Header from "./Header.jsx";
import Sidebar from "./Sidebar.jsx";
import { updateResourceQuery } from "../utils/resourceQuery.js";

const pageTitles = {
  "/": "Dashboard",
  "/resources": "All Resources",
  "/inbox": "Inbox",
  "/favourites": "Favourites",
  "/notes": "Notes",
  "/bookmarks": "Links & Profiles",
  "/articles": "Articles",
  "/youtube": "YouTube",
};
const emptyPendingResources = new Set();

function AppLayout({ user, userId, onLogout }) {
  const { getAccessTokenSilently } = useAuth0();
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [resourceModal, setResourceModal] = useState(null);
  const [deletingResourceState, setDeletingResource] = useState(null);
  const [pendingResourceState, setPendingResources] = useState(() => ({
    userId,
    ids: new Set(),
  }));
  const [menuState, setMenuState] = useState(null);
  const [mutationFeedback, setMutationFeedback] = useState(null);
  const deletingResource = deletingResourceState?.userId === userId ? deletingResourceState : null;
  const pendingResources =
    pendingResourceState.userId === userId ? pendingResourceState.ids : emptyPendingResources;
  const menuResourceId = menuState?.userId === userId ? menuState.id : null;
  const visibleMutationFeedback =
    mutationFeedback?.userId === userId && mutationFeedback.routeKey === location.key
      ? mutationFeedback
      : null;
  const visibleResourceModal = resourceModal?.userId === userId ? resourceModal : null;
  const menuButtonRef = useRef(null);
  const sidebarRef = useRef(null);
  const closeButtonRef = useRef(null);
  const wasOpen = useRef(false);
  const restoreMenuFocusRef = useRef(false);
  const createdHandlerRef = useRef(null);
  const mutationHandlerRef = useRef(null);
  const pendingMutationIdsRef = useRef(new Set());
  const mutationControllersRef = useRef(new Map());
  const activeUserIdRef = useRef(userId);
  const mutationFeedbackSequenceRef = useRef(0);
  const deleteOpenerRef = useRef(null);
  const editOpenerRef = useRef(null);
  const restoreDeleteFocusRef = useRef(false);

  const closeDrawer = useCallback(() => setIsMobileOpen(false), []);
  const openDrawer = useCallback(() => setIsMobileOpen(true), []);
  const openResourceModal = useCallback(
    (initialType) => {
      restoreMenuFocusRef.current = isMobileOpen;
      setResourceModal({ userId, initialType: initialType || null });
      if (isMobileOpen) {
        setIsMobileOpen(false);
      }
    },
    [isMobileOpen, userId],
  );
  const registerResourceCreatedHandler = useCallback((handler) => {
    createdHandlerRef.current = handler;
    return () => {
      if (createdHandlerRef.current === handler) {
        createdHandlerRef.current = null;
      }
    };
  }, []);
  const registerResourceMutationHandler = useCallback((handler) => {
    mutationHandlerRef.current = handler;
    return () => {
      if (mutationHandlerRef.current === handler) {
        mutationHandlerRef.current = null;
      }
    };
  }, []);
  const closeResourceModal = useCallback(() => {
    setResourceModal(null);
    const editOpener = editOpenerRef.current;
    editOpenerRef.current = null;
    if (editOpener?.isConnected) {
      editOpener.focus();
    }
    if (restoreMenuFocusRef.current) {
      menuButtonRef.current?.focus();
    }
    restoreMenuFocusRef.current = false;
  }, []);
  const handleResourceCreated = useCallback(async (resource) => {
    await createdHandlerRef.current?.(resource);
  }, []);
  const reportMutationFeedback = useCallback(
    (
      feedback,
      ownerId = userId,
      sequence = mutationFeedbackSequenceRef.current,
      routeKey = location.key,
    ) => {
      if (sequence !== mutationFeedbackSequenceRef.current) {
        return;
      }
      setMutationFeedback({ ...feedback, userId: ownerId, routeKey });
    },
    [location.key, userId],
  );
  const dispatchMutation = useCallback(
    async (kind, resource, previous, requestUserId, feedbackSequence) => {
      if (activeUserIdRef.current !== requestUserId) {
        return;
      }
      reportMutationFeedback(
        {
          type: "success",
          message:
            kind === "deleted"
              ? "Resource deleted."
              : kind === "favourite"
                ? resource.isFavourite
                  ? "Added to favourites."
                  : "Removed from favourites."
                : kind === "status"
                  ? resource.status === "inbox"
                    ? "Resource moved to Inbox."
                    : "Resource marked as organized."
                  : "Resource changes saved.",
        },
        requestUserId,
        feedbackSequence,
      );
      try {
        await mutationHandlerRef.current?.({ kind, resource, previous });
      } catch {
        if (activeUserIdRef.current === requestUserId) {
          reportMutationFeedback(
            {
              type: "warning",
              message:
                "The change was saved, but this view could not refresh. Retry by revisiting it.",
            },
            requestUserId,
            feedbackSequence,
          );
        }
      }
    },
    [reportMutationFeedback],
  );
  const setPending = useCallback(
    (resourceId, pending) => {
      setPendingResources((current) => {
        const next = new Set(current.userId === userId ? current.ids : []);
        if (pending) {
          next.add(resourceId);
        } else {
          next.delete(resourceId);
        }
        return { userId, ids: next };
      });
    },
    [userId],
  );
  const beginEditMutation = useCallback(
    (resource) => {
      if (activeUserIdRef.current !== userId || pendingMutationIdsRef.current.has(resource._id)) {
        return false;
      }
      pendingMutationIdsRef.current.add(resource._id);
      setPending(resource._id, true);
      setMutationFeedback(null);
      return ++mutationFeedbackSequenceRef.current;
    },
    [setPending, userId],
  );
  const endEditMutation = useCallback(
    (resource) => {
      if (activeUserIdRef.current !== userId) {
        return;
      }
      pendingMutationIdsRef.current.delete(resource._id);
      setPending(resource._id, false);
    },
    [setPending, userId],
  );
  const runResourceUpdate = useCallback(
    async (resource, changes, kind) => {
      const requestUserId = userId;
      if (activeUserIdRef.current !== requestUserId) {
        return;
      }
      if (pendingMutationIdsRef.current.has(resource._id)) {
        return;
      }
      if (resourceModal?.resource?._id === resource._id) {
        return;
      }
      pendingMutationIdsRef.current.add(resource._id);
      setPending(resource._id, true);
      const controller = new AbortController();
      mutationControllersRef.current.set(resource._id, controller);
      const feedbackSequence = ++mutationFeedbackSequenceRef.current;
      reportMutationFeedback(
        {
          type: "pending",
          message:
            kind === "favourite"
              ? resource.isFavourite
                ? "Removing from favourites…"
                : "Adding to favourites…"
              : changes.status === "inbox"
                ? "Moving resource to Inbox…"
                : changes.status === "organized"
                  ? "Marking resource as organized…"
                  : "Saving resource changes…",
        },
        requestUserId,
        feedbackSequence,
      );
      try {
        const accessToken = await getAccessTokenSilently();
        if (controller.signal.aborted || activeUserIdRef.current !== requestUserId) {
          return;
        }
        const updated = await updateResourceRequest(accessToken, resource._id, changes, {
          signal: controller.signal,
        });
        if (controller.signal.aborted || activeUserIdRef.current !== requestUserId) {
          return;
        }
        await dispatchMutation(kind, updated, resource, requestUserId, feedbackSequence);
      } catch (error) {
        if (!controller.signal.aborted && activeUserIdRef.current === requestUserId) {
          reportMutationFeedback(
            { type: "error", message: getResourceErrorMessage(error) },
            requestUserId,
            feedbackSequence,
          );
        }
      } finally {
        if (mutationControllersRef.current.get(resource._id) === controller) {
          mutationControllersRef.current.delete(resource._id);
        }
        if (activeUserIdRef.current === requestUserId) {
          pendingMutationIdsRef.current.delete(resource._id);
          setPending(resource._id, false);
        }
      }
    },
    [
      dispatchMutation,
      getAccessTokenSilently,
      reportMutationFeedback,
      resourceModal,
      setPending,
      userId,
    ],
  );
  const toggleFavourite = useCallback(
    (resource) => runResourceUpdate(resource, { isFavourite: !resource.isFavourite }, "favourite"),
    [runResourceUpdate],
  );
  const setResourceStatus = useCallback(
    (resource, status) => runResourceUpdate(resource, { status }, "status"),
    [runResourceUpdate],
  );
  const openEditResource = useCallback(
    (resource, opener) => {
      if (pendingMutationIdsRef.current.has(resource._id)) {
        return;
      }
      editOpenerRef.current = opener;
      setResourceModal({ resource, userId });
    },
    [userId],
  );
  const openDeleteResource = useCallback(
    (resource, opener) => {
      if (pendingMutationIdsRef.current.has(resource._id)) {
        return;
      }
      deleteOpenerRef.current = opener;
      setDeletingResource({ resource, error: null, userId });
    },
    [userId],
  );
  const closeDeleteResource = useCallback(() => {
    if (deletingResource && pendingMutationIdsRef.current.has(deletingResource.resource._id)) {
      return;
    }
    restoreDeleteFocusRef.current = true;
    setDeletingResource(null);
  }, [deletingResource]);
  const confirmDeleteResource = useCallback(async () => {
    if (!deletingResource) {
      return;
    }
    if (activeUserIdRef.current !== userId) {
      return;
    }
    const { resource } = deletingResource;
    if (pendingMutationIdsRef.current.has(resource._id)) {
      return;
    }
    pendingMutationIdsRef.current.add(resource._id);
    setPending(resource._id, true);
    const controller = new AbortController();
    mutationControllersRef.current.set(resource._id, controller);
    const requestUserId = userId;
    const feedbackSequence = ++mutationFeedbackSequenceRef.current;
    setMutationFeedback(null);
    try {
      const accessToken = await getAccessTokenSilently();
      if (controller.signal.aborted || activeUserIdRef.current !== requestUserId) {
        return;
      }
      await deleteResourceRequest(accessToken, resource._id, { signal: controller.signal });
      if (controller.signal.aborted || activeUserIdRef.current !== requestUserId) {
        return;
      }
      deleteOpenerRef.current = null;
      setDeletingResource(null);
      restoreDeleteFocusRef.current = true;
      await dispatchMutation("deleted", resource, resource, requestUserId, feedbackSequence);
    } catch (error) {
      if (!controller.signal.aborted && activeUserIdRef.current === requestUserId) {
        setDeletingResource((current) =>
          current?.userId === requestUserId && current.resource._id === resource._id
            ? { ...current, error: getResourceErrorMessage(error) }
            : current,
        );
      }
    } finally {
      if (mutationControllersRef.current.get(resource._id) === controller) {
        mutationControllersRef.current.delete(resource._id);
      }
      if (activeUserIdRef.current === requestUserId) {
        pendingMutationIdsRef.current.delete(resource._id);
        setPending(resource._id, false);
      }
    }
  }, [deletingResource, dispatchMutation, getAccessTokenSilently, setPending, userId]);
  const handleResourceUpdated = useCallback(
    async (updated, previous, feedbackSequence) => {
      const sequence = Number.isSafeInteger(feedbackSequence)
        ? feedbackSequence
        : ++mutationFeedbackSequenceRef.current;
      await dispatchMutation("updated", updated, previous, userId, sequence);
    },
    [dispatchMutation, userId],
  );
  const openMenu = useCallback(
    (resourceId) => {
      setMenuState({ id: resourceId, userId });
    },
    [userId],
  );
  const closeMenu = useCallback(() => {
    setMenuState(null);
  }, []);
  const filterByTag = useCallback(
    (tag) => {
      const current = new URLSearchParams(location.search);
      const next = updateResourceQuery(current, { tag }, { resetPage: true });
      const pathname = location.pathname === "/" ? "/resources" : location.pathname;
      navigate(
        { pathname, search: next.toString() ? `?${next.toString()}` : "" },
        { replace: false },
      );
    },
    [location.pathname, location.search, navigate],
  );
  const cardActions = useMemo(
    () => ({
      menuResourceId,
      openMenu,
      closeMenu,
      edit: openEditResource,
      remove: openDeleteResource,
      toggleFavourite,
      setStatus: setResourceStatus,
      filterByTag,
      isPending: (resourceId) => pendingResources.has(resourceId),
    }),
    [
      closeMenu,
      filterByTag,
      menuResourceId,
      openMenu,
      openDeleteResource,
      openEditResource,
      pendingResources,
      setResourceStatus,
      toggleFavourite,
    ],
  );
  const outletContext = useMemo(
    () => ({
      openResourceModal,
      registerResourceCreatedHandler,
      registerResourceMutationHandler,
      cardActions,
    }),
    [
      cardActions,
      openResourceModal,
      registerResourceCreatedHandler,
      registerResourceMutationHandler,
    ],
  );

  useEffect(() => {
    if (activeUserIdRef.current !== userId) {
      for (const controller of mutationControllersRef.current.values()) {
        controller.abort();
      }
      mutationControllersRef.current.clear();
      pendingMutationIdsRef.current.clear();
      deleteOpenerRef.current = null;
      editOpenerRef.current = null;
      restoreDeleteFocusRef.current = false;
      activeUserIdRef.current = userId;
    }
  }, [userId]);

  useEffect(
    () => () => {
      for (const controller of mutationControllersRef.current.values()) {
        controller.abort();
      }
    },
    [],
  );

  useEffect(() => {
    if (!deletingResource && restoreDeleteFocusRef.current) {
      if (deleteOpenerRef.current?.isConnected) {
        deleteOpenerRef.current.focus();
      } else {
        (
          document.getElementById("library-heading") || document.getElementById("dashboard-heading")
        )?.focus();
      }
      restoreDeleteFocusRef.current = false;
      deleteOpenerRef.current = null;
    }
  }, [deletingResource]);

  useEffect(() => {
    if (!isMobileOpen) {
      if (wasOpen.current) {
        menuButtonRef.current?.focus();
      }
      wasOpen.current = false;
      return undefined;
    }

    wasOpen.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = sidebarRef.current?.querySelectorAll("a[href], button:not(:disabled)");
      if (!focusable?.length) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    const desktopViewport = window.matchMedia("(min-width: 1024px)");
    function closeOnDesktop(event) {
      if (event.matches) {
        closeDrawer();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    desktopViewport.addEventListener("change", closeOnDesktop);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      desktopViewport.removeEventListener("change", closeOnDesktop);
    };
  }, [closeDrawer, isMobileOpen]);

  const routePath = location.pathname.replace(/\/+$/, "") || "/";
  const title = pageTitles[routePath] || "Page not found";
  const sidebarResourceTypes = {
    "/notes": "note",
    "/bookmarks": "bookmark",
    "/articles": "article",
    "/youtube": "youtube",
  };

  return (
    <div className="flex min-h-screen bg-background">
      {isMobileOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={closeDrawer}
          type="button"
        />
      )}
      <Sidebar
        closeButtonRef={closeButtonRef}
        isMobileOpen={isMobileOpen}
        onAddResource={() => openResourceModal(sidebarResourceTypes[routePath])}
        onClose={closeDrawer}
        onLogout={onLogout}
        sidebarRef={sidebarRef}
        user={user}
        userId={userId}
      />
      <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col">
        <Header
          isMenuOpen={isMobileOpen}
          menuButtonRef={menuButtonRef}
          onMenuOpen={openDrawer}
          title={title}
        />
        {visibleMutationFeedback && (
          <div
            className={`mx-4 mt-4 rounded-xl border px-4 py-3 text-sm sm:mx-8 ${
              visibleMutationFeedback.type === "pending"
                ? "border-border bg-surface text-muted"
                : visibleMutationFeedback.type === "error" ||
                    visibleMutationFeedback.type === "warning"
                  ? "border-danger/30 bg-danger/5 text-danger"
                  : "border-success/30 bg-success/5 text-success"
            }`}
            role={
              visibleMutationFeedback.type === "error" || visibleMutationFeedback.type === "warning"
                ? "alert"
                : "status"
            }
          >
            {visibleMutationFeedback.message}
            {visibleMutationFeedback.type !== "pending" && (
              <button
                aria-label="Dismiss message"
                className="ml-3 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={() => {
                  mutationFeedbackSequenceRef.current += 1;
                  setMutationFeedback(null);
                }}
                type="button"
              >
                Dismiss
              </button>
            )}
          </div>
        )}
        <main className="w-full min-w-0 flex-1 px-4 py-8 sm:px-8 sm:py-10">
          <div className="mx-auto w-full min-w-0 max-w-6xl">
            <Outlet context={outletContext} key={location.pathname} />
          </div>
        </main>
      </div>
      {visibleResourceModal && !isMobileOpen && (
        <AddResourceModal
          initialType={visibleResourceModal.initialType}
          initialResource={visibleResourceModal.resource}
          onClose={closeResourceModal}
          onCreated={handleResourceCreated}
          onEditEnd={endEditMutation}
          onEditStart={beginEditMutation}
          onUpdated={handleResourceUpdated}
        />
      )}
      {deletingResource && (
        <DeleteResourceDialog
          error={deletingResource.error}
          isDeleting={pendingResources.has(deletingResource.resource._id)}
          onCancel={closeDeleteResource}
          onConfirm={confirmDeleteResource}
          resource={deletingResource.resource}
        />
      )}
    </div>
  );
}

export default AppLayout;
