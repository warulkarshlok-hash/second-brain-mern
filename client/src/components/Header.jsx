import { Menu } from "lucide-react";
import WorkspaceSearch from "./WorkspaceSearch.jsx";

function Header({ title, onMenuOpen, menuButtonRef, isMenuOpen }) {
  return (
    <header className="flex min-h-16 min-w-0 flex-wrap items-center gap-3 border-b border-border bg-surface px-4 pb-3 pt-3 sm:flex-nowrap sm:gap-4 sm:px-8 sm:py-0">
      <button
        aria-controls="primary-sidebar"
        aria-expanded={isMenuOpen}
        aria-label="Open navigation"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-background hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
        onClick={onMenuOpen}
        ref={menuButtonRef}
        type="button"
      >
        <Menu size={21} aria-hidden="true" />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-heading sm:max-w-[30%] sm:flex-none sm:text-lg lg:text-xl">
        {title}
      </h1>
      <div className="basis-full min-w-0 sm:flex-1 sm:basis-0">
        <WorkspaceSearch />
      </div>
    </header>
  );
}

export default Header;
