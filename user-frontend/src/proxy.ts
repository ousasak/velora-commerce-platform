import { NextResponse } from "next/server";

/**
 * Next.js 16 storefront request proxy.
 * Keeps public catalog pages static/ISR-friendly while running lightweight
 * request hygiene on dynamic interactive routes.
 */
export function proxy() {
  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export const config = {
  matcher: ["/account/:path*", "/checkout/:path*", "/wishlist/:path*"],
};
