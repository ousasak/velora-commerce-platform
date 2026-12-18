"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  FileQuestion,
  Lock,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
  WifiOff,
} from "lucide-react";
import { LocaleText } from "@/components/shared/locale-text";
import {
  resolveStoreErrorInfo,
  type StoreErrorStatus,
} from "@/lib/error-info";
import { MESSAGES } from "@/lib/i18n";

type ErrorScreenProps = {
  error?: Error & { digest?: string };
  status?: StoreErrorStatus;
  onRetry?: () => void;
};

function StatusIcon({ status }: { status: StoreErrorStatus }) {
  const iconClass = "h-6 w-6";
  switch (status) {
    case 401:
      return <Lock className={iconClass} aria-hidden="true" />;
    case 403:
      return <ShieldAlert className={iconClass} aria-hidden="true" />;
    case 404:
      return <FileQuestion className={iconClass} aria-hidden="true" />;
    case 408:
    case 429:
      return <Clock className={iconClass} aria-hidden="true" />;
    case 503:
      return <WifiOff className={iconClass} aria-hidden="true" />;
    case 400:
      return <AlertTriangle className={iconClass} aria-hidden="true" />;
    default:
      return <ServerCrash className={iconClass} aria-hidden="true" />;
  }
}

export function ErrorScreen({ error, status, onRetry }: ErrorScreenProps) {
  const info = resolveStoreErrorInfo(error, status);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <section
        role="alert"
        className="w-full rounded-2xl border border-border bg-card p-8 shadow-sm"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <StatusIcon status={info.status} />
        </div>

        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          <LocaleText en={MESSAGES.en.errorCode} km={MESSAGES.km.errorCode} /> ·{" "}
          {info.status}
        </p>

        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">
          <LocaleText
            en={MESSAGES.en[info.titleKey]}
            km={MESSAGES.km[info.titleKey]}
          />
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          <LocaleText
            en={MESSAGES.en[info.descriptionKey]}
            km={MESSAGES.km[info.descriptionKey]}
          />
        </p>

        {error?.digest ? (
          <p className="mt-4 inline-block rounded-lg bg-muted px-3 py-1.5 font-mono text-xs text-muted-foreground">
            <LocaleText en={MESSAGES.en.referenceId} km={MESSAGES.km.referenceId} />
            : {error.digest}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {info.isChunkError ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <LocaleText en={MESSAGES.en.reloadPage} km={MESSAGES.km.reloadPage} />
            </button>
          ) : onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <LocaleText en={MESSAGES.en.retry} km={MESSAGES.km.retry} />
            </button>
          ) : null}

          <Link
            href={info.requiresSignIn ? "/account" : info.status === 404 ? "/products" : "/"}
            className="inline-flex items-center rounded-lg border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
          >
            {info.requiresSignIn ? (
              <LocaleText en={MESSAGES.en.signIn} km={MESSAGES.km.signIn} />
            ) : info.status === 404 ? (
              <LocaleText en={MESSAGES.en.browseShop} km={MESSAGES.km.browseShop} />
            ) : (
              <LocaleText en={MESSAGES.en.backHome} km={MESSAGES.km.backHome} />
            )}
          </Link>

          {info.status === 404 ? (
            <Link
              href="/"
              className="inline-flex items-center rounded-lg border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
            >
              <LocaleText en={MESSAGES.en.backHome} km={MESSAGES.km.backHome} />
            </Link>
          ) : null}
        </div>
      </section>
    </div>
  );
}
