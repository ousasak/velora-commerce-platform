"use client";

import Link from "next/link";
import { useMemo } from "react";
import { LogOut } from "lucide-react";
import { NAV_ICONS } from "@/components/layout/nav-icons";
import { SidebarBrand } from "@/components/layout/sidebar-brand";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useText } from "@/lib/i18n";
import {
  getGroupedNav,
  getUserDisplayName,
  getUserInitials,
  type NavItem,
} from "@/config/navigation";
import type { AuthUser } from "@/types/auth";
import type { DashboardOverviewData } from "@/modules/dashboard/dashboard.types";
import { cn } from "cn";

type SidebarProps = {
  navItems: NavItem[];
  pathname: string;
  user: AuthUser;
  attention: DashboardOverviewData["attention"] | null;
  collapsed: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onLogout: () => void;
};

function isItemActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({
  navItems,
  pathname,
  user,
  attention,
  collapsed,
  mobileOpen,
  onMobileOpenChange,
  onLogout,
}: SidebarProps) {
  const t = useText();

  const groupedNav = useMemo(() => getGroupedNav(navItems), [navItems]);
  const badges = useMemo<Partial<Record<string, number>>>(() => {
    if (!attention) return {};
    return {
      "/orders": attention.pending_orders,
      "/reviews": attention.pending_reviews,
      "/inventory": attention.low_stock_items + attention.out_of_stock_items,
    };
  }, [attention]);

  return (
    <>
      <aside
        data-slot="app-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col border-e border-sidebar-border bg-sidebar transition-[width] duration-300 ease-in-out lg:flex",
          collapsed ? "w-[72px]" : "w-[260px]"
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border px-4",
            collapsed && "justify-center px-3"
          )}
        >
          <SidebarBrand collapsed={collapsed} />
        </div>

        <SidebarNavContent
          groups={groupedNav}
          pathname={pathname}
          collapsed={collapsed}
          badges={badges}
        />

        <SidebarUserFooter
          user={user}
          navItems={navItems}
          collapsed={collapsed}
          onLogout={onLogout}
        />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent
          side="left"
          className="flex w-[260px] flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground sm:max-w-[260px]"
        >
          <SheetTitle className="sr-only">{t("Main navigation")}</SheetTitle>
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border px-4">
            <SidebarBrand
              collapsed={false}
              onNavigate={() => onMobileOpenChange(false)}
            />
          </div>

          <SidebarNavContent
            groups={groupedNav}
            pathname={pathname}
            collapsed={false}
            badges={badges}
            onNavigate={() => onMobileOpenChange(false)}
          />

          <SidebarUserFooter
            user={user}
            navItems={navItems}
            collapsed={false}
            onNavigate={() => onMobileOpenChange(false)}
            onLogout={onLogout}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}

function SidebarNavContent({
  groups,
  pathname,
  collapsed,
  badges,
  onNavigate,
}: {
  groups: ReturnType<typeof getGroupedNav>;
  pathname: string;
  collapsed: boolean;
  badges: Partial<Record<string, number>>;
  onNavigate?: () => void;
}) {
  const t = useText();

  return (
    <nav
      aria-label={t("Main navigation")}
      className="scrollbar-fade flex-1 space-y-3 overflow-y-auto px-3 py-4"
    >
      {groups.map((group, idx) => {
        const showDivider = idx > 0 && (group.dividerBefore || collapsed);

        return (
          <div key={group.id}>
            {showDivider ? (
              <div className="my-2 border-t border-sidebar-border" />
            ) : null}

            {!collapsed ? (
              <p
                data-slot="nav-group-label"
                className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/60"
              >
                {t(group.label)}
              </p>
            ) : null}

            <div className={cn("space-y-0.5", !collapsed && "mt-1")}>
              {group.items.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={isItemActive(pathname, item.href)}
                  collapsed={collapsed}
                  badgeCount={badges[item.href]}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function SidebarLink({
  item,
  active,
  collapsed,
  badgeCount,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  badgeCount?: number;
  onNavigate?: () => void;
}) {
  const Icon = NAV_ICONS[item.icon];
  const t = useText();
  const hasBadge = typeof badgeCount === "number" && badgeCount > 0;
  const formattedBadge = hasBadge && badgeCount > 99 ? "99+" : badgeCount;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      title={collapsed ? t(item.label) : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        collapsed && "justify-center px-2",
        active
          ? "bg-sidebar-accent text-sidebar-primary"
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "h-[18px] w-[18px] shrink-0 transition-colors",
          active
            ? "text-sidebar-primary"
            : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground/85"
        )}
      />
      <span
        data-slot="nav-label"
        className={cn("flex-1 truncate", collapsed && "sr-only")}
      >
        {t(item.label)}
      </span>
      {hasBadge && !collapsed ? (
        <span
          data-slot="nav-badge"
          className="flex h-5 min-w-5 items-center justify-center rounded-full bg-sidebar-primary/15 px-1.5 text-[10px] font-semibold text-sidebar-primary"
        >
          {formattedBadge}
        </span>
      ) : null}
      {hasBadge && collapsed ? (
        <span
          data-slot="nav-badge-dot"
          className="absolute ltr:right-2 rtl:left-2 top-1.5 h-2 w-2 rounded-full bg-sidebar-primary"
        />
      ) : null}
    </Link>
  );
}

function SidebarUserFooter({
  user,
  navItems,
  collapsed,
  onNavigate,
  onLogout,
}: {
  user: AuthUser;
  navItems: NavItem[];
  collapsed: boolean;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const t = useText();
  const displayName = getUserDisplayName(user);
  const initials = getUserInitials(displayName);
  const roleLabel =
    user.roles?.map((role) => t(role.name)).join(", ") || t("Staff");
  const profileHref = navItems.some((item) => item.href === "/settings")
    ? "/settings"
    : "/dashboard";

  return (
    <div className="shrink-0 border-t border-sidebar-border p-3">
      <div
        className={cn(
          "flex items-center gap-2",
          collapsed && "justify-center"
        )}
      >
        <Link
          href={profileHref}
          onClick={onNavigate}
          title={collapsed ? `${displayName} · ${roleLabel}` : undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-sidebar-accent/50",
            collapsed && "flex-none justify-center px-1.5"
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sidebar-primary/80 to-sidebar-primary text-[11px] font-bold text-sidebar-primary-foreground">
            {initials}
          </div>
          {!collapsed ? (
            <div data-slot="nav-label" className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-sidebar-foreground">
                {displayName}
              </span>
              <span className="truncate text-[11px] text-sidebar-foreground/60">
                {roleLabel}
              </span>
            </div>
          ) : null}
        </Link>
        {!collapsed ? (
          <button
            type="button"
            data-slot="nav-label"
            onClick={() => {
              onNavigate?.();
              onLogout();
            }}
            aria-label={t("Sign out")}
            title={t("Sign out")}
            className="rounded-md p-1.5 text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground/85"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
