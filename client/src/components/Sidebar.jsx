import { useState } from "react";
import {
  FileText,
  Globe,
  Inbox,
  LayoutDashboard,
  Library,
  LogOut,
  Newspaper,
  Star,
  Video,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import Brand from "./Brand.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

const workspaceLinks = [
  { label: "Dashboard", to: "/", Icon: LayoutDashboard, end: true },
  { label: "All Resources", to: "/resources", Icon: Library },
  { label: "Inbox", to: "/inbox", Icon: Inbox },
  { label: "Favourites", to: "/favourites", Icon: Star },
];

const libraryLinks = [
  { label: "Notes", to: "/notes", Icon: FileText },
  { label: "Links & Profiles", to: "/bookmarks", Icon: Globe },
  { label: "Articles", to: "/articles", Icon: Newspaper },
  { label: "YouTube", to: "/youtube", Icon: Video },
];

function getInitials(name) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "U"
  );
}

function NavigationGroup({ label, links, onNavigate }) {
  return (
    <div>
      <h2 className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">
        {label}
      </h2>
      <ul className="space-y-1">
        {links.map(({ label: linkLabel, to, Icon, end }) => (
          <li key={to}>
            <NavLink
              aria-label={linkLabel}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted hover:bg-background hover:text-heading"
                }`
              }
              end={end}
              onClick={onNavigate}
              to={to}
            >
              <Icon size={19} aria-hidden="true" />
              <span className="min-w-0 truncate">{linkLabel}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Sidebar({
  user,
  userId,
  isMobileOpen,
  onClose,
  onLogout,
  onAddResource,
  closeButtonRef,
  sidebarRef,
}) {
  const name = user?.name || user?.nickname || user?.email || userId;
  const [pictureFailed, setPictureFailed] = useState(false);

  return (
    <aside
      aria-label="Primary navigation"
      aria-modal={isMobileOpen ? "true" : undefined}
      className={`fixed inset-y-0 left-0 z-50 flex w-[min(84vw,16rem)] flex-col border-r border-border bg-sidebar px-4 py-5 transition-[transform,visibility] duration-200 ease-out motion-reduce:transition-none lg:visible lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:translate-x-0 ${
        isMobileOpen ? "visible translate-x-0" : "invisible -translate-x-full"
      }`}
      id="primary-sidebar"
      ref={sidebarRef}
      role={isMobileOpen ? "dialog" : undefined}
    >
      <div className="px-1 pb-6">
        <div className="flex items-center justify-between gap-2 pb-5">
          <Brand compact />
          <button
            aria-label="Close navigation"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-background hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
            onClick={onClose}
            ref={closeButtonRef}
            type="button"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <button
          aria-haspopup="dialog"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={onAddResource}
          type="button"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            +
          </span>
          Add Resource
        </button>
      </div>

      <nav aria-label="Workspace" className="flex-1 space-y-7 overflow-y-auto">
        <NavigationGroup label="Workspace" links={workspaceLinks} onNavigate={onClose} />
        <NavigationGroup label="Library" links={libraryLinks} onNavigate={onClose} />
      </nav>

      <div className="mt-5 border-t border-border pt-4">
        <ThemeToggle />
        <div
          className="mt-4 flex min-w-0 items-center gap-3 border-t border-border px-2 pt-4"
          role="group"
          title={name}
          aria-label="Signed-in profile"
        >
          {user?.picture && !pictureFailed ? (
            <img
              alt=""
              className="h-10 w-10 shrink-0 rounded-full object-cover"
              onError={() => setPictureFailed(true)}
              src={user.picture}
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              {getInitials(name)}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-heading">{name}</span>
        </div>
        <button
          className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={onLogout}
          type="button"
        >
          <LogOut size={18} aria-hidden="true" />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
