"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { useText } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  resolveErrorInfo,
  type ErrorStatusCode,
} from "@/lib/error-info";

type ErrorScreenProps = {
  error?: Error & { digest?: string };
  status?: ErrorStatusCode;
  onRetry?: () => void;
};

function getStatusColorClass(status: ErrorStatusCode): string {
  if (status >= 500 && status !== 503) {
    return "text-destructive";
  }
  if (status === 403) {
    return "text-destructive";
  }
  if (status === 400 || status === 408 || status === 429 || status === 503) {
    return "text-amber-600 dark:text-amber-400";
  }
  return "text-primary";
}

export function ErrorScreen({ error, status, onRetry }: ErrorScreenProps) {
  const t = useText();
  const info = resolveErrorInfo(error, status);

  return (
    <div
      role="alert"
      className="flex min-h-[65vh] w-full flex-col items-center justify-center px-4 py-12 text-center"
    >
      <h1
        className={`text-7xl font-bold tracking-tight tabular-nums sm:text-8xl ${getStatusColorClass(
          info.status
        )}`}
      >
        {info.status}
      </h1>

      <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
        {t(info.titleKey)}
      </h2>

      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        {t(info.descriptionKey)}
      </p>

      {error?.digest ? (
        <p className="mt-4 inline-block rounded-md border border-border bg-muted/50 px-3 py-1 font-mono text-xs text-muted-foreground">
          {t("Reference ID")}: {error.digest}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {info.isChunkError ? (
          <Button type="button" onClick={() => window.location.reload()}>
            <RefreshCw className="size-4" aria-hidden="true" />
            {t("Reload page")}
          </Button>
        ) : onRetry ? (
          <Button type="button" onClick={onRetry}>
            <RefreshCw className="size-4" aria-hidden="true" />
            {t("Retry")}
          </Button>
        ) : null}

        <Button
          variant={onRetry || info.isChunkError ? "outline" : "default"}
          asChild
        >
          <Link href={info.requiresSignIn ? "/" : "/dashboard"}>
            {info.requiresSignIn
              ? t("Sign in again")
              : t("Back to dashboard")}
          </Link>
        </Button>
      </div>
    </div>
  );
}
