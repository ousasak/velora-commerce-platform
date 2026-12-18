import type { AuthUser } from "@/types/auth";

export type NavGroupId = "overview" | "commerce" | "system";

export type NavItem = {
  href: string;
  label: string;
  group: NavGroupId;
  icon:
    | "dashboard"
    | "products"
    | "categories"
    | "brands"
    | "inventory"
    | "orders"
    | "coupons"
    | "reviews"
    | "customers"
    | "reports"
    | "activities"
    | "site-settings"
    | "settings"
    | "users";
  roles: Array<"super-admin" | "admin" | "staff">;
};

export type NavGroup = {
  id: NavGroupId;
  label: string;
  dividerBefore?: boolean;
};

export const NAV_GROUPS: NavGroup[] = [
  { id: "overview", label: "Overview" },
  { id: "commerce", label: "Commerce" },
  { id: "system", label: "System", dividerBefore: true },
];

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    group: "overview",
    icon: "dashboard",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/reports",
    label: "Reports",
    group: "overview",
    icon: "reports",
    roles: ["super-admin", "admin"],
  },
  {
    href: "/activities",
    label: "Activities",
    group: "overview",
    icon: "activities",
    roles: ["super-admin", "admin"],
  },
  {
    href: "/orders",
    label: "Orders",
    group: "commerce",
    icon: "orders",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/products",
    label: "Products",
    group: "commerce",
    icon: "products",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/categories",
    label: "Categories",
    group: "commerce",
    icon: "categories",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/inventory",
    label: "Inventory",
    group: "commerce",
    icon: "inventory",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/brands",
    label: "Brands",
    group: "commerce",
    icon: "brands",
    roles: ["super-admin"],
  },
  {
    href: "/customers",
    label: "Customers",
    group: "commerce",
    icon: "customers",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/coupons",
    label: "Coupons",
    group: "commerce",
    icon: "coupons",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/reviews",
    label: "Reviews",
    group: "commerce",
    icon: "reviews",
    roles: ["super-admin", "admin", "staff"],
  },
  {
    href: "/users",
    label: "Users & Roles",
    group: "system",
    icon: "users",
    roles: ["super-admin"],
  },
  {
    href: "/site-settings",
    label: "Site Settings",
    group: "system",
    icon: "site-settings",
    roles: ["super-admin", "admin"],
  },
  {
    href: "/settings",
    label: "Settings",
    group: "system",
    icon: "settings",
    roles: ["super-admin"],
  },
];

export function userRoleSlugs(user: AuthUser | null | undefined) {
  return new Set(user?.roles?.map((role) => role.slug) ?? []);
}

export function canAccessNavItem(user: AuthUser | null | undefined, item: NavItem) {
  const roles = userRoleSlugs(user);
  return item.roles.some((role) => roles.has(role));
}

export function getNavForUser(user: AuthUser | null | undefined) {
  return NAV_ITEMS.filter((item) => canAccessNavItem(user, item));
}

export function getGroupedNav(items: NavItem[]) {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => item.group === group.id),
  })).filter((group) => group.items.length > 0);
}

export function getUserDisplayName(user: AuthUser | null | undefined) {
  const rawName = user?.name?.trim() || "Staff";
  return rawName.replace(/\s+admin$/i, "").trim() || rawName;
}

export function getUserInitials(displayName: string) {
  return (
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "AD"
  );
}

export function primaryRoleLabel(user: AuthUser | null | undefined) {
  return user?.roles?.map((role) => role.name).join(", ") || "Staff";
}
