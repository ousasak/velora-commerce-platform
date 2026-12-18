export const STORE_API_ORIGIN =
  process.env.LARAVEL_API_ORIGIN ??
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, "") ??
  "http://127.0.0.1:8000";

export const PUBLIC_API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export const DEFAULT_SITE_URL = "https://velorastore-cambodia.vercel.app";

export const STORE_APP_NAME =
  process.env.NEXT_PUBLIC_APP_NAME ?? "Velora Store";
