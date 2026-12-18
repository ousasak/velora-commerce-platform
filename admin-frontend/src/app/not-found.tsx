"use client";

import { ErrorScreen } from "@/components/shared/error-screen";

export default function NotFoundPage() {
  return <ErrorScreen status={404} />;
}
