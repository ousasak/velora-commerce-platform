"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocaleText } from "@/components/shared/locale-text";

export function ScrollToTop() {
  const t = useLocaleText();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed bottom-6 right-6 z-40 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-gold/50 bg-white/95 text-lux-gold-text shadow-lg backdrop-blur transition hover:border-gold hover:bg-gold hover:text-noir dark:bg-noir/90 dark:text-gold"
      aria-label={t("Scroll to top", "ត្រឡប់ទៅលើ")}
    >
      <ArrowUp className="h-5 w-5" />
    </button>
  );
}
