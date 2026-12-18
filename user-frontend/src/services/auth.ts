import type { ApiResponse } from "@/types/api";
import type { AuthUser } from "@/types/auth";

export type LoginCredentials = {
  email: string;
  password: string;
};

export type RegisterCredentials = {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
};

export async function loginCustomer(credentials: LoginCredentials): Promise<{
  ok: boolean;
  payload: ApiResponse<{ user: AuthUser }>;
}> {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    credentials: "include",
    body: JSON.stringify(credentials),
  });

  const payload = (await response.json()) as ApiResponse<{ user: AuthUser }>;
  return { ok: response.ok, payload };
}

export async function registerCustomer(credentials: RegisterCredentials): Promise<{
  ok: boolean;
  payload: ApiResponse<{ user: AuthUser }>;
}> {
  const response = await fetch("/api/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    credentials: "include",
    body: JSON.stringify(credentials),
  });

  const payload = (await response.json()) as ApiResponse<{ user: AuthUser }>;
  return { ok: response.ok, payload };
}
