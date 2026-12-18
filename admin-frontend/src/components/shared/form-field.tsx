"use client";

import type * as React from "react";
import { Label } from "@/components/ui/label";
import { useText } from "@/lib/i18n";
import { cn } from "cn";

type FormFieldProps = {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  translateLabel?: boolean;
  translateError?: boolean;
  children: React.ReactNode;
  className?: string;
};

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  translateLabel = true,
  translateError = true,
  children,
  className,
}: FormFieldProps) {
  const t = useText();

  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="flex flex-wrap items-baseline gap-1 text-foreground">
        <span>{translateLabel ? t(label) : label}</span>
        {required ? <span className="text-destructive" aria-hidden="true">*</span> : null}
        {hint ? (
          <span className="text-xs font-normal text-muted-foreground">
            ({translateLabel ? t(hint) : hint})
          </span>
        ) : null}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {translateError ? t(error) : error}
        </p>
      ) : null}
    </div>
  );
}
