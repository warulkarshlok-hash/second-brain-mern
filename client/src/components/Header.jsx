import { Menu } from "lucide-react";

function Header({ title, onMenuOpen, menuButtonRef, isMenuOpen }) {
  return (
    <header className="flex min-h-16 items-center gap-4 border-b border-border bg-surface px-4 sm:px-8">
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
      <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-heading sm:text-xl">
        {title}
      </h1>
    </header>
  );
}

export default Header;
