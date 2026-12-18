"use client";

import { useEffect } from "react";
import Image from "next/image";
import { setLanguage, useLanguage } from "@/lib/i18n";

export function LanguageSelector() {
  const language = useLanguage();

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const isKhmer = language === "km";
  const nextLanguage = isKhmer ? "en" : "km";
  const label = isKhmer ? "Switch to English" : "ប្តូរទៅភាសាខ្មែរ";

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={label}
      title={label}
      className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Image
        src={isKhmer ? "/assets/flags/kh.svg" : "/assets/flags/gb.svg"}
        alt=""
        aria-hidden="true"
        width={16}
        height={16}
        className="h-4 w-4 shrink-0 rounded-full object-cover ring-1 ring-black/10 dark:ring-white/15"
      />
      <span>{isKhmer ? "KM" : "EN"}</span>
    </button>
  );
}
