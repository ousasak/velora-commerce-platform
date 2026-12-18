"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useLocaleText } from "@/components/shared/locale-text";

const STORAGE_KEY = "velora-splash-seen";
const MIN_VISIBLE_MS = 1500;
const FADE_MS = 480;

export function SiteSplash() {
  const t = useLocaleText();
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(STORAGE_KEY) === "1") {
        return;
      }
    } catch {
      // Private mode — still show splash once this visit.
    }

    const started = performance.now();
    const showTimer = window.setTimeout(() => {
      setVisible(true);
    }, 0);
    let fadeTimer: number | undefined;
    let hideTimer: number | undefined;
    let fallbackTimer: number | undefined;

    const finish = () => {
      const elapsed = performance.now() - started;
      const wait = Math.max(0, MIN_VISIBLE_MS - elapsed);

      fadeTimer = window.setTimeout(() => {
        setLeaving(true);
        hideTimer = window.setTimeout(() => {
          setVisible(false);
          try {
            window.sessionStorage.setItem(STORAGE_KEY, "1");
          } catch {
            // Ignore storage failures.
          }
        }, FADE_MS);
      }, wait);
    };

    if (document.readyState === "complete") {
      finish();
    } else {
      window.addEventListener("load", finish, { once: true });
      fallbackTimer = window.setTimeout(finish, 2800);
    }

    return () => {
      window.clearTimeout(showTimer);
      if (fadeTimer !== undefined) window.clearTimeout(fadeTimer);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      window.removeEventListener("load", finish);
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <div
      className={`site-splash ${leaving ? "site-splash--leave" : ""}`}
      role="status"
      aria-live="polite"
      aria-label={t("Loading Velora Store", "កំពុងផ្ទុក Velora Store")}
    >
      <div className="site-splash__mark" aria-hidden>
        <span className="site-splash__ring" />
        <span className="site-splash__ring site-splash__ring--delayed" />
        <div className="site-splash__logo-wrap">
          <Image
            src="/assets/logo/velora-store-logo.png?v=4"
            alt="ទឹកអប់វេឡូរ៉ា · Velora Perfume & Beauty"
            width={1321}
            height={446}
            priority
            unoptimized
            className="site-splash__logo"
          />
        </div>
      </div>
    </div>
  );
}
