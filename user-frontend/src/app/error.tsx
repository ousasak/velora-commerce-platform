"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/components/shared/error-screen";

export default function StoreErrorPage({
  error,
  reset,
  retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  useEffect(() => {
    console.error("[store-error-boundary]", error);
  }, [error]);

  return <ErrorScreen error={error} onRetry={retry ?? reset} />;
}
