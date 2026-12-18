import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ADMIN_SESSION_COOKIES = ["velora_admin_token", "velora_admin_refresh"];

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/users",
  "/products",
  "/categories",
  "/inventory",
  "/brands",
  "/orders",
  "/coupons",
  "/reviews",
  "/customers",
  "/reports",
  "/activities",
  "/site-settings",
  "/settings",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Next.js 16 optimistic request proxy: gates dashboard routes when no admin
 * session cookies are present. Full RBAC and token refresh run on the server.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isProtectedPath(pathname)) {
    const hasSessionCookie = ADMIN_SESSION_COOKIES.some((cookieName) =>
      Boolean(request.cookies.get(cookieName)?.value)
    );

    if (!hasSessionCookie) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/users/:path*",
    "/products/:path*",
    "/categories/:path*",
    "/inventory/:path*",
    "/brands/:path*",
    "/orders/:path*",
    "/coupons/:path*",
    "/reviews/:path*",
    "/customers/:path*",
    "/reports/:path*",
    "/activities/:path*",
    "/site-settings/:path*",
    "/settings/:path*",
  ],
};
