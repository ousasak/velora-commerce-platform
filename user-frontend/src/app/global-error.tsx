"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function getLangSnapshot(): "en" | "km" {
  try {
    return window.localStorage.getItem("velora-region") === "kh-khr-km"
      ? "km"
      : "en";
  } catch {
    return "en";
  }
}

function getServerSnapshot(): "en" | "km" {
  return "en";
}

export default function StoreGlobalError({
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
    console.error("[store-global-error]", error);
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
          backgroundColor: "#fff7fb",
          color: "#19364a",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "1.5rem",
        }}
      >
        <main
          role="alert"
          style={{
            width: "100%",
            maxWidth: "30rem",
            backgroundColor: "#ffffff",
            border: "1px solid #f1dce8",
            borderRadius: "1rem",
            padding: "2rem",
            textAlign: "center",
            boxShadow: "0 10px 30px rgba(25, 54, 74, 0.08)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "0.75rem",
              fontWeight: 600,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#21a8d8",
            }}
          >
            {isKhmer ? "កូដកំហុស · 500" : "Error code · 500"}
          </p>
          <h1 style={{ margin: "0.5rem 0 0", fontSize: "1.5rem" }}>
            {isKhmer ? "មានបញ្ហាអ្វីមួយបានកើតឡើង" : "Something went wrong"}
          </h1>
          <p
            style={{
              margin: "0.5rem 0 0",
              fontSize: "0.875rem",
              color: "#64748b",
              lineHeight: 1.6,
            }}
          >
            {isKhmer
              ? "ហាងបានជួបកំហុសមិនរំពឹងទុក។ សូមព្យាយាមម្តងទៀត ឬត្រឡប់ទៅទំព័រដើម។"
              : "Velora Store encountered an unexpected error. Please try again or return home."}
          </p>
          {error.digest ? (
            <p
              style={{
                marginTop: "1rem",
                display: "inline-block",
                padding: "0.375rem 0.75rem",
                backgroundColor: "#f8fafc",
                borderRadius: "0.5rem",
                fontFamily: "monospace",
                fontSize: "0.75rem",
                color: "#64748b",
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
                backgroundColor: "#21a8d8",
                color: "#ffffff",
                border: "none",
                borderRadius: "0.625rem",
                padding: "0.625rem 1.25rem",
                fontSize: "0.875rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {isKhmer ? "ព្យាយាមម្តងទៀត" : "Try again"}
            </button>
            <Link
              href="/"
              style={{
                backgroundColor: "#ffffff",
                color: "#19364a",
                border: "1px solid #e2e8f0",
                borderRadius: "0.625rem",
                padding: "0.625rem 1.25rem",
                fontSize: "0.875rem",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              {isKhmer ? "ត្រឡប់ទៅទំព័រដើម" : "Back to home"}
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
