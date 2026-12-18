"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import {
  Alert,
  AlertAction,
  AlertDescription,
} from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useText } from "@/lib/i18n";
import { cn } from "cn";

type NoticeVariant = "info" | "success" | "warning" | "destructive";

type NoticeAlertProps = {
  message?: string | null;
  variant?: NoticeVariant;
  translate?: boolean;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
};

export function NoticeAlert({
  message,
  variant = "info",
  translate = true,
  onRetry,
  onDismiss,
  className,
}: NoticeAlertProps) {
  const t = useText();

  if (!message) return null;

  const Icon =
    variant === "destructive" || variant === "warning"
      ? AlertCircle
      : variant === "success"
        ? CheckCircle2
        : Info;

  return (
    <Alert
      variant={variant}
      role={variant === "destructive" ? "alert" : "status"}
      aria-live="polite"
      className={cn(className)}
    >
      <Icon aria-hidden="true" />
      <AlertDescription className="text-current">
        {translate ? t(message) : message}
      </AlertDescription>
      {onRetry || onDismiss ? (
        <AlertAction className="flex items-center gap-1">
          {onRetry ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onRetry}
              className="text-current underline underline-offset-2 hover:bg-black/5 dark:hover:bg-white/10"
            >
              {t("Retry")}
            </Button>
          ) : null}
          {onDismiss ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onDismiss}
              aria-label={t("Close")}
              className="text-current hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X aria-hidden="true" />
            </Button>
          ) : null}
        </AlertAction>
      ) : null}
    </Alert>
  );
}
