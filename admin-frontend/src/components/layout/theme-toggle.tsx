"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useText } from "@/lib/i18n";

const THEME_STORAGE_KEY = "velora-admin-theme";
const THEME_CHANGE_EVENT = "velora-admin-theme-change";

type ThemeMode = "light" | "dark" | "system";

function subscribeToTheme(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getThemeModeSnapshot(): ThemeMode {
  const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  return savedTheme === "dark" || savedTheme === "system" ? savedTheme : "light";
}

function getServerThemeModeSnapshot(): ThemeMode {
  return "light";
}

function applyThemeMode(mode: ThemeMode) {
  window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const darkMode = mode === "dark" || (mode === "system" && systemPrefersDark);
  document.documentElement.classList.toggle("dark", darkMode);
  document.documentElement.style.colorScheme = darkMode ? "dark" : "light";
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function ThemeToggle() {
  const t = useText();
  const themeMode = useSyncExternalStore(
    subscribeToTheme,
    getThemeModeSnapshot,
    getServerThemeModeSnapshot
  );

  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    function syncTheme() {
      const selectedMode = getThemeModeSnapshot();
      const darkMode =
        selectedMode === "dark" ||
        (selectedMode === "system" && preference.matches);
      document.documentElement.classList.toggle("dark", darkMode);
      document.documentElement.style.colorScheme = darkMode ? "dark" : "light";
      window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    }

    syncTheme();
    preference.addEventListener("change", syncTheme);
    return () => preference.removeEventListener("change", syncTheme);
  }, []);

  function handleToggle() {
    const isCurrentlyDark =
      themeMode === "dark" ||
      (themeMode === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    applyThemeMode(isCurrentlyDark ? "light" : "dark");
  }

  const label =
    themeMode === "dark"
      ? t("Switch to light mode")
      : t("Switch to dark mode");

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Sun className="hidden h-4 w-4 dark:block" aria-hidden="true" />
      <Moon className="h-4 w-4 dark:hidden" aria-hidden="true" />
    </button>
  );
}
