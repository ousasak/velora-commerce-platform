import { requestData } from "@/lib/api";
import type {
  AdminStaffUser,
  UserOptionsData,
  UsersListData,
} from "@/modules/users/users.types";

export async function loadUserOptions(): Promise<UserOptionsData> {
  return requestData<UserOptionsData>(
    "/admin/users/options",
    undefined,
    "Unable to load user options."
  );
}

export async function loadUsers(
  params: URLSearchParams
): Promise<UsersListData> {
  return requestData<UsersListData>(
    `/admin/users?${params.toString()}`,
    undefined,
    "Unable to load users."
  );
}

export async function saveUser(
  id: number | null,
  body: Record<string, unknown>
): Promise<AdminStaffUser> {
  const path = id ? `/admin/users/${id}` : "/admin/users";
  const result = await requestData<{ user: AdminStaffUser }>(
    path,
    {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    },
    "Unable to save user."
  );
  return result.user;
}

export async function deleteUser(id: number): Promise<void> {
  await requestData<null>(
    `/admin/users/${id}`,
    { method: "DELETE" },
    "Unable to delete user."
  );
}

export async function toggleUserActive(
  id: number,
  isActive: boolean
): Promise<AdminStaffUser> {
  const result = await requestData<{ user: AdminStaffUser }>(
    `/admin/users/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify({ is_active: isActive }),
    },
    "Unable to update user status."
  );
  return result.user;
}
