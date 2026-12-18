import type { NextResponse } from "next/server";
import { STORE_API_ORIGIN } from "@/lib/env";

export const TOKEN_COOKIE = "velora_token";
export const STORE_ROLE = "customer";
export const TOKEN_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
export const UPSTREAM_TIMEOUT_MS = 20_000;

export function apiOrigin(): string {
  return (
    process.env.LARAVEL_API_ORIGIN ??
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, "") ??
    STORE_API_ORIGIN
  );
}

export function laravelApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${apiOrigin()}/api/v1${normalized}`;
}

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(
    TOKEN_COOKIE,
    token,
    cookieOptions(TOKEN_COOKIE_MAX_AGE)
  );
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(TOKEN_COOKIE, "", cookieOptions(0));
}

export function hasCustomerRole(
  user?: { roles?: Array<{ slug: string }> } | null
): boolean {
  return Boolean(user?.roles?.some((role) => role.slug === STORE_ROLE));
}
