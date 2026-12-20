import { Moon, Sun } from "lucide-react";
import { useTheme } from "./theme-context.js";

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === "light" ? "dark" : "light";
  const Icon = theme === "light" ? Moon : Sun;

  return (
    <button
      aria-label={`Switch to ${nextTheme} mode`}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      onClick={toggleTheme}
      type="button"
    >
      <Icon size={18} aria-hidden="true" />
      <span>{theme === "light" ? "Dark theme" : "Light theme"}</span>
    </button>
  );
}

export default ThemeToggle;
