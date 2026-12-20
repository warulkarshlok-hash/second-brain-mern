import { createContext, useContext } from "react";

const THEME_STORAGE_KEY = "second-brain-theme";

export const ThemeContext = createContext(null);

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }

  return context;
}

export function persistThemePreference(theme) {
  try {
    const storage = window.localStorage;
    if (!storage) {
      console.warn("Theme preference cannot persist because localStorage is unavailable.");
      return;
    }

    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    if (error.name !== "SecurityError" && error.name !== "QuotaExceededError") {
      throw error;
    }

    console.warn("Theme preference cannot persist because localStorage is unavailable.");
  }
}
