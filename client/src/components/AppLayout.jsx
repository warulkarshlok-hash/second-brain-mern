import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AddResourceModal from "./AddResourceModal.jsx";
import Header from "./Header.jsx";
import Sidebar from "./Sidebar.jsx";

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

function AppLayout({ user, userId, onLogout }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [resourceModal, setResourceModal] = useState(null);
  const menuButtonRef = useRef(null);
  const sidebarRef = useRef(null);
  const closeButtonRef = useRef(null);
  const wasOpen = useRef(false);
  const restoreMenuFocusRef = useRef(false);
  const createdHandlerRef = useRef(null);
  const location = useLocation();

  const closeDrawer = useCallback(() => setIsMobileOpen(false), []);
  const openDrawer = useCallback(() => setIsMobileOpen(true), []);
  const openResourceModal = useCallback(
    (initialType) => {
      restoreMenuFocusRef.current = isMobileOpen;
      setResourceModal({ initialType: initialType || null });
      if (isMobileOpen) {
        setIsMobileOpen(false);
      }
    },
    [isMobileOpen],
  );
  const registerResourceCreatedHandler = useCallback((handler) => {
    createdHandlerRef.current = handler;
    return () => {
      if (createdHandlerRef.current === handler) {
        createdHandlerRef.current = null;
      }
    };
  }, []);
  const closeResourceModal = useCallback(() => {
    setResourceModal(null);
    if (restoreMenuFocusRef.current) {
      menuButtonRef.current?.focus();
    }
    restoreMenuFocusRef.current = false;
  }, []);
  const handleResourceCreated = useCallback(async (resource) => {
    await createdHandlerRef.current?.(resource);
  }, []);
  const outletContext = useMemo(
    () => ({ openResourceModal, registerResourceCreatedHandler }),
    [openResourceModal, registerResourceCreatedHandler],
  );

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
        <main className="w-full min-w-0 flex-1 px-4 py-8 sm:px-8 sm:py-10">
          <div className="mx-auto w-full min-w-0 max-w-6xl">
            <Outlet context={outletContext} key={location.pathname} />
          </div>
        </main>
      </div>
      {resourceModal && !isMobileOpen && (
        <AddResourceModal
          initialType={resourceModal.initialType}
          onClose={closeResourceModal}
          onCreated={handleResourceCreated}
        />
      )}
    </div>
  );
}

export default AppLayout;
