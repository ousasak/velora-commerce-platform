import { api } from "@/lib/api";
import type { AuthUser } from "@/types/auth";
import type { CustomerAddress, CustomerOrder } from "@/modules/account/account.types";

export type ProfileUpdateInput = {
  name: string;
  email: string;
  phone: string | null;
};

export type AddressInput = {
  label: string | null;
  full_name: string;
  phone: string | null;
  line1: string;
  line2: string | null;
  city: string;
  state: string | null;
  postal_code: string | null;
  country: string;
  is_default: boolean;
};

export type PasswordUpdateInput = {
  current_password: string;
  password: string;
  password_confirmation: string;
};

export async function updateProfile(input: ProfileUpdateInput) {
  return api<{ user: AuthUser }>("/account/profile", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function loadAddresses() {
  return api<{ items: CustomerAddress[] }>("/account/addresses");
}

export async function saveAddress(id: number | null, body: AddressInput) {
  const path = id ? `/account/addresses/${id}` : "/account/addresses";
  const method = id ? "PUT" : "POST";
  return api<{ address: CustomerAddress }>(path, {
    method,
    body: JSON.stringify(body),
  });
}

export async function deleteAddress(id: number) {
  return api<null>(`/account/addresses/${id}`, { method: "DELETE" });
}

export async function loadOrders() {
  return api<{ items: CustomerOrder[] }>("/account/orders");
}

export async function loadOrderDetail(id: number) {
  return api<{ order: CustomerOrder }>(`/account/orders/${id}`);
}

export async function updatePassword(input: PasswordUpdateInput) {
  return api<null>("/account/password", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}
