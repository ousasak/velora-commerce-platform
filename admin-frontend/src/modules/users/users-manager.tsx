"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { ApiRequestError } from "@/lib/api";
import {
  deleteUser,
  loadUserOptions,
  loadUsers as fetchUsers,
  saveUser,
  toggleUserActive,
} from "@/services/users";
import { canAccessNavItem, getUserInitials, NAV_ITEMS } from "@/config/navigation";
import { formatDate } from "@/lib/format";
import { useLanguage, useText } from "@/lib/i18n";
import { useAuthStore } from "@/stores/auth-store";
import {
  ConfirmDialog,
  DataPagination,
  escapeCsvCell,
  FormField,
  NoticeAlert,
  PageHeader,
  SegmentedFilterTabs,
  StatusBadge,
  StatusToggleButton,
  TableEmptyRow,
  TableLoadingRow,
  TableToolbar,
  triggerFileDownload,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  AdminStaffUser,
  StaffRoleOption,
  StaffRoleSlug,
  UserFormValues,
} from "@/modules/users/users.types";

const EMPTY_FORM: UserFormValues = {
  name: "",
  email: "",
  phone: "",
  password: "",
  password_confirmation: "",
  role: "staff",
  is_active: true,
};

function toFormValues(user: AdminStaffUser): UserFormValues {
  const role = user.roles?.find((item) =>
    ["super-admin", "admin", "staff"].includes(item.slug)
  );

  return {
    name: user.name,
    email: user.email,
    phone: user.phone ?? "",
    password: "",
    password_confirmation: "",
    role: (role?.slug as StaffRoleSlug | undefined) ?? "staff",
    is_active: user.is_active,
  };
}

function toPayload(form: UserFormValues, editing: boolean) {
  const payload: Record<string, unknown> = {
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim() || null,
    role: form.role,
    is_active: form.is_active,
  };

  if (!editing || form.password.trim()) {
    payload.password = form.password;
    payload.password_confirmation = form.password_confirmation;
  }

  return payload;
}

export function UsersManager() {
  const t = useText();
  const language = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const currentUser = useAuthStore((state) => state.user);
  const navItem = NAV_ITEMS.find((item) => item.href === "/users");
  const allowed = navItem ? canAccessNavItem(currentUser, navItem) : false;

  const roleSlugs = useMemo(
    () => currentUser?.roles?.map((role) => role.slug) ?? [],
    [currentUser]
  );
  const canManage = roleSlugs.includes("super-admin");

  const [items, setItems] = useState<AdminStaffUser[]>([]);
  const [roles, setRoles] = useState<StaffRoleOption[]>([]);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [search, setSearch] = useState(urlSearch);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStaffUser | null>(null);
  const [form, setForm] = useState<UserFormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string[]>>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminStaffUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const requestIdRef = useRef(0);

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setSearch(urlSearch);
    setPage(1);
  }

  useEffect(() => {
    if (currentUser && !allowed) {
      router.replace("/dashboard");
    }
  }, [currentUser, allowed, router]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === search) return;
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, search]);

  const loadOptions = useCallback(async () => {
    try {
      const data = await loadUserOptions();
      setRoles(data.roles);
    } catch {
      // Ignore option load failures; role dropdown remains empty.
    }
  }, []);

  const loadUsers = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (search) params.set("search", search);
    if (roleFilter) params.set("role", roleFilter);
    if (statusFilter === "active") params.set("is_active", "1");
    if (statusFilter === "inactive") params.set("is_active", "0");

    try {
      const data = await fetchUsers(params);
      if (requestId !== requestIdRef.current) return;
      setItems(data.items);
      setMeta(data.meta);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load users.");
      setItems([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, perPage, search, roleFilter, statusFilter]);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadOptions();
    });
    return () => {
      active = false;
    };
  }, [allowed, loadOptions]);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadUsers();
    });
    return () => {
      active = false;
    };
  }, [allowed, loadUsers]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setModalError(null);
    setModalOpen(true);
  }

  function openEdit(user: AdminStaffUser) {
    setEditing(user);
    setForm(toFormValues(user));
    setFormErrors({});
    setModalError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    setFormErrors({});
    setModalError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormErrors({});
    setModalError(null);
    setNotice(null);

    try {
      await saveUser(editing?.id ?? null, toPayload(form, Boolean(editing)));
      setNotice(editing ? "User updated." : "User created.");
      closeModal();
      await loadUsers();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormErrors(err.rawErrors);
      }
      setModalError(err instanceof Error ? err.message : "Unable to save user.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleteTarget.id === currentUser?.id) return;

    setDeleting(true);
    setNotice(null);
    setError(null);
    try {
      await deleteUser(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("User deleted.");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete user.");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function toggleActive(user: AdminStaffUser) {
    if (!canManage || user.id === currentUser?.id || updatingId === user.id) {
      return;
    }

    setUpdatingId(user.id);
    setError(null);
    try {
      const updated = await toggleUserActive(user.id, !user.is_active);
      setNotice(updated.is_active ? "User activated." : "User deactivated.");
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update user status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  if (!allowed) {
    return (
      <Card className="p-8">
        <p className="text-sm text-muted-foreground">
          {t("You do not have access to this module.")}
        </p>
      </Card>
    );
  }

  function exportUsers(format: "csv" | "json") {
    if (items.length === 0) return;
    if (format === "json") {
      triggerFileDownload(
        JSON.stringify(items, null, 2),
        "application/json;charset=utf-8",
        "users.json"
      );
    } else {
      const headers = ["ID", "Name", "Email", "Phone", "Role", "Status", "Created"];
      const rows = items.map((user) =>
        [
          user.id,
          user.name,
          user.email,
          user.phone ?? "",
          user.roles?.[0]?.name ?? "",
          user.is_active ? "active" : "inactive",
          user.created_at ?? "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      triggerFileDownload(
        [headers.map(escapeCsvCell).join(","), ...rows].join("\n"),
        "text/csv;charset=utf-8",
        "users.csv"
      );
    }
    setNotice("Exported users.");
  }

  return (
    <div data-slot="page-transition" className="space-y-6">
      <div>
        <PageHeader
          title={t("Users & Roles")}
          description={t(
            "Create staff accounts, assign Super Admin, Admin, or Staff roles, and review what each role can access."
          )}
          actions={
            canManage ? (
              <Button type="button" size="sm" onClick={openCreate}>
                <Plus className="size-4" aria-hidden="true" />
                {t("Add user")}
              </Button>
            ) : null
          }
        />

        <SegmentedFilterTabs
          ariaLabel={t("All status")}
          value={statusFilter}
          options={[
            { value: "all", label: t("All") },
            { value: "active", label: t("Active") },
            { value: "inactive", label: t("Inactive") },
          ]}
          onChange={(next) => {
            setPage(1);
            setStatusFilter(next);
          }}
        />

        <div className="space-y-4">
          <TableToolbar
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            searchPlaceholder={t("Search by name, email, or phone...")}
            extraFilters={
              <NativeSelect
                size="sm"
                aria-label={t("All roles")}
                value={roleFilter}
                onChange={(event) => {
                  setPage(1);
                  setRoleFilter(event.target.value);
                }}
                className="w-auto max-w-[160px]"
              >
                <NativeSelectOption value="">{t("All roles")}</NativeSelectOption>
                {roles.map((role) => (
                  <NativeSelectOption key={role.id} value={role.slug}>
                    {t(role.name)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            }
            onExportCsv={() => exportUsers("csv")}
            onExportJson={() => exportUsers("json")}
            exportDisabled={items.length === 0}
          />

          <NoticeAlert
            message={notice}
            variant="info"
            onDismiss={() => setNotice(null)}
          />
          <NoticeAlert
            message={error}
            variant="destructive"
            onRetry={() => void loadUsers()}
          />

          <div
            role="region"
            aria-label={t("Users & Roles")}
            tabIndex={0}
            className="hidden rounded-md border md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Table>
              <caption className="sr-only">{t("Users & Roles")}</caption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("User")}</TableHead>
                  <TableHead>{t("Phone")}</TableHead>
                  <TableHead>{t("Role")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead>{t("Created")}</TableHead>
                  {canManage ? (
                    <TableHead className="text-end">{t("Actions")}</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableLoadingRow
                    colSpan={canManage ? 6 : 5}
                    message={t("Loading users...")}
                  />
                ) : items.length === 0 ? (
                  <TableEmptyRow
                    colSpan={canManage ? 6 : 5}
                    message={t("No users found.")}
                  />
                ) : (
                  items.map((user) => {
                    const isSelf = user.id === currentUser?.id;
                    const primaryRole = user.roles?.[0];

                    return (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                              {getUserInitials(user.name)}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                {user.name}
                                {isSelf ? (
                                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                                    {t("You")}
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {user.phone || "—"}
                        </TableCell>
                        <TableCell>
                          {primaryRole ? (
                            <StatusBadge
                              status={primaryRole.slug}
                              label={primaryRole.name}
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {canManage && !isSelf ? (
                            <StatusToggleButton
                              active={user.is_active}
                              busy={updatingId === user.id}
                              ariaLabel={`${user.is_active ? t("Deactivate") : t("Activate")} ${user.name}`}
                              onToggle={() => void toggleActive(user)}
                            />
                          ) : (
                            <StatusBadge
                              status={user.is_active ? "active" : "inactive"}
                              label={user.is_active ? "Active" : "Inactive"}
                              variant={user.is_active ? "success" : "neutral"}
                            />
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(user.created_at, language)}
                        </TableCell>
                        {canManage ? (
                          <TableCell>
                            <div className="flex justify-end gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                onClick={() => openEdit(user)}
                                aria-label={`${t("Edit")} ${user.name}`}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon-sm"
                                onClick={() => setDeleteTarget(user)}
                                disabled={
                                  (deleting && deleteTarget?.id === user.id) ||
                                  isSelf
                                }
                                aria-label={`${t("Delete")} ${user.name}`}
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </Button>
                            </div>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div data-slot="table-mobile-cards" className="space-y-3 md:hidden">
            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border bg-card px-4 py-12 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {t("Loading users...")}
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
                {t("No users found.")}
              </div>
            ) : (
              items.map((user) => {
                const isSelf = user.id === currentUser?.id;
                const primaryRole = user.roles?.[0];
                return (
                  <div
                    key={user.id}
                    className="space-y-3 rounded-lg border bg-card p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                          {getUserInitials(user.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {user.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.email}
                          </p>
                        </div>
                      </div>
                      {canManage ? (
                        <div className="flex shrink-0 gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={() => openEdit(user)}
                            aria-label={`${t("Edit")} ${user.name}`}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon-sm"
                            onClick={() => setDeleteTarget(user)}
                            disabled={isSelf}
                            aria-label={`${t("Delete")} ${user.name}`}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {t("Role")}
                        </p>
                        <div className="mt-0.5">
                          {primaryRole ? (
                            <StatusBadge
                              status={primaryRole.slug}
                              label={primaryRole.name}
                            />
                          ) : (
                            "—"
                          )}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {t("Status")}
                        </p>
                        <div className="mt-0.5">
                          {canManage && !isSelf ? (
                            <StatusToggleButton
                              active={user.is_active}
                              busy={updatingId === user.id}
                              ariaLabel={`${user.is_active ? t("Deactivate") : t("Activate")} ${user.name}`}
                              onToggle={() => void toggleActive(user)}
                            />
                          ) : (
                            <StatusBadge
                              status={user.is_active ? "active" : "inactive"}
                              label={user.is_active ? "Active" : "Inactive"}
                              variant={user.is_active ? "success" : "neutral"}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <DataPagination
            currentPage={meta.current_page}
            lastPage={meta.last_page}
            perPage={perPage}
            total={meta.total}
            loading={loading}
            onPageChange={setPage}
            onPerPageChange={(nextPerPage) => {
              setPerPage(nextPerPage);
              setPage(1);
            }}
          />
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            {t("Role permission coverage")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "Super Admin has every permission. Admin and Staff keep the access listed below."
            )}
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {roles.map((role) => {
            const groups = role.permissions.reduce<Record<string, string[]>>(
              (accumulator, permission) => {
                const key = permission.group || "general";
                accumulator[key] = accumulator[key] ?? [];
                accumulator[key].push(permission.name);
                return accumulator;
              },
              {}
            );

            return (
              <Card key={role.id} className="py-5">
                <CardHeader className="px-5">
                  <div className="flex items-center justify-between gap-3">
                    <CardTitle className="font-semibold text-foreground">
                      {t(role.name)}
                    </CardTitle>
                    <StatusBadge
                      status={role.slug}
                      label={`${role.permissions.length} ${t("permissions")}`}
                      translate={false}
                    />
                  </div>
                  <CardDescription className="mt-1">
                    {t(role.description || "No description.")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 px-5">
                  {Object.keys(groups).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t("No permissions assigned.")}
                    </p>
                  ) : (
                    Object.entries(groups).map(([group, names]) => (
                      <div key={group}>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t(group)}
                        </p>
                        <ul className="mt-1 space-y-1">
                          {names.map((name) => (
                            <li key={name} className="text-sm text-foreground/80">
                              {t(name)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open && !saving) closeModal();
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {editing ? t("Edit user") : t("Add user")}
            </DialogTitle>
            <DialogDescription>
              {t("Set the account details and staff role.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Name"
                htmlFor="user-name"
                required
                error={formErrors.name?.[0]}
              >
                <Input
                  id="user-name"
                  required
                  value={form.name}
                  aria-invalid={Boolean(formErrors.name?.[0])}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
              </FormField>
              <FormField
                label="Email"
                htmlFor="user-email"
                required
                error={formErrors.email?.[0]}
              >
                <Input
                  id="user-email"
                  required
                  type="email"
                  value={form.email}
                  aria-invalid={Boolean(formErrors.email?.[0])}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                />
              </FormField>
              <FormField
                label="Phone"
                htmlFor="user-phone"
                error={formErrors.phone?.[0]}
              >
                <Input
                  id="user-phone"
                  value={form.phone}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      phone: event.target.value,
                    }))
                  }
                />
              </FormField>
              <FormField
                label="Role"
                htmlFor="user-role"
                required
                error={formErrors.role?.[0]}
              >
                <NativeSelect
                  id="user-role"
                  required
                  value={form.role}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      role: event.target.value as StaffRoleSlug,
                    }))
                  }
                >
                  {roles.map((role) => (
                    <NativeSelectOption key={role.id} value={role.slug}>
                      {t(role.name)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField
                label={editing ? "New password" : "Password"}
                htmlFor="user-password"
                required={!editing}
                error={formErrors.password?.[0]}
              >
                <Input
                  id="user-password"
                  type="password"
                  required={!editing}
                  minLength={editing && !form.password ? undefined : 8}
                  value={form.password}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  }
                  placeholder={editing ? t("Leave blank to keep current") : ""}
                />
              </FormField>
              <FormField
                label="Confirm password"
                htmlFor="user-password-confirm"
                required={!editing && Boolean(form.password)}
                error={formErrors.password_confirmation?.[0]}
              >
                <Input
                  id="user-password-confirm"
                  type="password"
                  required={!editing && Boolean(form.password)}
                  value={form.password_confirmation}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      password_confirmation: event.target.value,
                    }))
                  }
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-4 rounded-xl bg-muted/60 px-4 py-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
                <Checkbox
                  checked={form.is_active}
                  disabled={editing?.id === currentUser?.id}
                  onCheckedChange={(checked) =>
                    setForm((current) => ({
                      ...current,
                      is_active: checked === true,
                    }))
                  }
                />
                {t("Active")}
              </label>
              {formErrors.is_active?.[0] ? (
                <span className="text-xs text-destructive">
                  {t(formErrors.is_active[0])}
                </span>
              ) : null}
            </div>

            <NoticeAlert message={modalError} variant="destructive" />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={closeModal}
                disabled={saving}
              >
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                {editing ? t("Save changes") : t("Create user")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete"
        description={
          deleteTarget
            ? `${t("Delete")} “${deleteTarget.name}”? ${t("This removes the staff account from the admin portal.")}`
            : ""
        }
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
