"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/components/shared/error-screen";

export default function AdminErrorPage({
  error,
  reset,
  retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  useEffect(() => {
    console.error("[admin-error-boundary]", error);
  }, [error]);

  return <ErrorScreen error={error} onRetry={retry ?? reset} />;
}
