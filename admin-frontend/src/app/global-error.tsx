"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function getLangSnapshot(): "en" | "km" {
  try {
    return window.localStorage.getItem("velora-admin-language") === "km"
      ? "km"
      : "en";
  } catch {
    return "en";
  }
}

function getServerSnapshot(): "en" | "km" {
  return "en";
}

export default function AdminGlobalError({
  error,
  reset,
  retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  const lang = useSyncExternalStore(
    subscribe,
    getLangSnapshot,
    getServerSnapshot
  );
  const isKhmer = lang === "km";

  useEffect(() => {
    console.error("[admin-global-error]", error);
  }, [error]);

  const handleRetry = retry ?? reset;

  return (
    <html lang={lang}>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#ffffff",
          color: "#09090b",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "1.5rem",
        }}
      >
        <main
          role="alert"
          style={{
            width: "100%",
            maxWidth: "28rem",
            textAlign: "center",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "4.5rem",
              lineHeight: 1,
              fontWeight: 700,
              letterSpacing: "-0.025em",
              color: "#dc2626",
            }}
          >
            500
          </p>
          <h1
            style={{
              margin: "1rem 0 0",
              fontSize: "1.5rem",
              fontWeight: 600,
              color: "#09090b",
            }}
          >
            {isKhmer ? "កំហុសប្រព័ន្ធធ្ងន់ធ្ងរ" : "Internal Server Error"}
          </h1>
          <p
            style={{
              margin: "0.5rem 0 0",
              fontSize: "0.875rem",
              color: "#71717a",
              lineHeight: 1.6,
            }}
          >
            {isKhmer
              ? "ប្រព័ន្ធគ្រប់គ្រងបានជួបកំហុសមិនរំពឹងទុក។ សូមព្យាយាមម្តងទៀត ឬផ្ទុកទំព័រឡើងវិញ។"
              : "The admin portal encountered an unexpected error. Please retry or reload the page."}
          </p>
          {error.digest ? (
            <p
              style={{
                marginTop: "1rem",
                display: "inline-block",
                padding: "0.25rem 0.75rem",
                backgroundColor: "#f4f4f5",
                border: "1px solid #e4e4e7",
                borderRadius: "0.5rem",
                fontFamily: "monospace",
                fontSize: "0.75rem",
                color: "#71717a",
              }}
            >
              {isKhmer ? "លេខកូដយោង" : "Reference ID"}: {error.digest}
            </p>
          ) : null}
          <div
            style={{
              marginTop: "1.5rem",
              display: "flex",
              gap: "0.75rem",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => handleRetry()}
              style={{
                backgroundColor: "#059669",
                color: "#ffffff",
                border: "none",
                borderRadius: "0.5rem",
                padding: "0.5rem 1rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              {isKhmer ? "ព្យាយាមម្តងទៀត" : "Retry"}
            </button>
            <Link
              href="/"
              style={{
                backgroundColor: "#ffffff",
                color: "#09090b",
                border: "1px solid #e4e4e7",
                borderRadius: "0.5rem",
                padding: "0.5rem 1rem",
                fontSize: "0.875rem",
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              {isKhmer ? "ត្រឡប់ទៅការចូលប្រព័ន្ធ" : "Back to sign in"}
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
