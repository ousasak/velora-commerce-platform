"use client";

import { useThemeStore } from "@/stores/theme-store";
import { useLocaleText } from "@/components/shared/locale-text";

type ThemeToggleProps = {
  variant?: "default" | "header" | "topbar";
};

export function ThemeToggle({ variant = "default" }: ThemeToggleProps) {
  const t = useLocaleText();
  const theme = useThemeStore((state) => state.theme);
  const toggleTheme = useThemeStore((state) => state.toggleTheme);
  const isDark = theme === "dark";

  const buttonClass =
    variant === "topbar"
      ? "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border border-gold/30 bg-white/60 px-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-lux-gold-text transition hover:border-gold hover:text-gold dark:bg-white/[0.04] dark:text-gold-champagne dark:hover:text-gold"
      : variant === "header"
        ? "cursor-pointer rounded p-1.5 text-lux-ink/85 transition hover:text-gold min-[360px]:p-2"
        : "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-gold/30 bg-lux-panel text-lux-ink/85 transition hover:border-gold hover:text-gold sm:h-10 sm:w-10";

  const iconClass = variant === "topbar" ? "h-3.5 w-3.5" : "h-5 w-5";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={buttonClass}
      title={
        isDark
          ? t("Switch to light mode", "ប្តូរទៅរបៀបភ្លឺ")
          : t("Switch to dark mode", "ប្តូរទៅរបៀបងងឹត")
      }
      aria-label={
        isDark
          ? t("Switch to light mode", "ប្តូរទៅរបៀបភ្លឺ")
          : t("Switch to dark mode", "ប្តូរទៅរបៀបងងឹត")
      }
    >
      {isDark ? (
        <svg
          className={iconClass}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
          />
        </svg>
      ) : (
        <svg
          className={iconClass}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
          />
        </svg>
      )}
      {variant === "topbar" ? (
        <span className="hidden md:inline">
          {isDark ? t("Light", "ភ្លឺ") : t("Dark", "ងងឹត")}
        </span>
      ) : null}
    </button>
  );
}
