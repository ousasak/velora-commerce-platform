"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Bell, LogOut, Menu } from "lucide-react";
import { LanguageSelector } from "@/components/layout/language-selector";
import { NAV_ICONS } from "@/components/layout/nav-icons";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useText } from "@/lib/i18n";
import {
  getUserDisplayName,
  getUserInitials,
  type NavItem,
} from "@/config/navigation";
import type { AuthUser } from "@/types/auth";
import type { DashboardOverviewData } from "@/modules/dashboard/dashboard.types";

export function Topbar({
  user,
  navItems,
  attention,
  sidebarCollapsed,
  onToggleSidebarCollapse,
  onOpenMobileMenu,
  onLogout,
}: {
  user: AuthUser;
  navItems: NavItem[];
  attention: DashboardOverviewData["attention"] | null;
  sidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}) {
  const t = useText();

  const navHrefs = useMemo(
    () => new Set(navItems.map((item) => item.href)),
    [navItems]
  );

  const accountLinks = useMemo(
    () =>
      navItems.filter((item) =>
        ["/settings", "/users", "/site-settings"].includes(item.href)
      ),
    [navItems]
  );

  const roleLabel =
    user.roles?.map((role) => t(role.name)).join(", ") || t("Staff");
  const displayName = getUserDisplayName(user);
  const initials = getUserInitials(displayName);

  const pendingOrders = attention?.pending_orders ?? 0;
  const pendingReviews = attention?.pending_reviews ?? 0;
  const stockAlerts =
    (attention?.low_stock_items ?? 0) + (attention?.out_of_stock_items ?? 0);
  const totalAlerts = pendingOrders + pendingReviews + stockAlerts;

  return (
    <div data-slot="app-header" className="sticky top-0 z-30">
      <header className="flex h-16 items-center justify-between gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-xl sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t("Open sidebar")}
            title={t("Open sidebar")}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-slot="sidebar-collapse-toggle"
            onClick={onToggleSidebarCollapse}
            aria-label={
              sidebarCollapsed ? t("Expand sidebar") : t("Collapse sidebar")
            }
            aria-expanded={!sidebarCollapsed}
            title={
              sidebarCollapsed ? t("Expand sidebar") : t("Collapse sidebar")
            }
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:inline-flex"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageSelector />

          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={t("Notifications")}
                title={t("Notifications")}
                className="relative flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {totalAlerts > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute ltr:right-1.5 rtl:left-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive"
                  />
                ) : null}
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={8}
              className="w-76 rounded-xl p-4"
            >
              <PopoverHeader>
                <PopoverTitle className="text-sm font-semibold">
                  {t("Notifications")}
                </PopoverTitle>
              </PopoverHeader>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t("Check your store reports, orders, and catalog performance.")}
              </p>
              <div className="mt-3 flex flex-col gap-1.5">
                {navHrefs.has("/orders") ? (
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="justify-between"
                  >
                    <Link href="/orders">
                      <span>{t("Pending orders")}</span>
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                        {pendingOrders}
                      </span>
                    </Link>
                  </Button>
                ) : null}
                {navHrefs.has("/inventory") ? (
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="justify-between"
                  >
                    <Link href="/inventory">
                      <span>{t("Stock alerts")}</span>
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                        {stockAlerts}
                      </span>
                    </Link>
                  </Button>
                ) : null}
                {navHrefs.has("/reviews") ? (
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="justify-between"
                  >
                    <Link href="/reviews">
                      <span>{t("Pending reviews")}</span>
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                        {pendingReviews}
                      </span>
                    </Link>
                  </Button>
                ) : null}
              </div>
            </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("Account menu")}
                title={`${displayName} · ${roleLabel}`}
                className="ms-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {initials}
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-56 max-w-[calc(100vw-1rem)] rounded-xl p-1.5 shadow-lg"
            >
              <div className="px-2.5 py-2">
                <p className="truncate text-sm font-semibold text-foreground">
                  {displayName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {user.email}
                </p>
              </div>

              {accountLinks.length > 0 ? (
                <>
                  <DropdownMenuSeparator className="my-1" />
                  <div className="space-y-0.5">
                    <DropdownMenuLabel className="sr-only">
                      {t("Account links")}
                    </DropdownMenuLabel>
                    {accountLinks.map((item) => {
                      const Icon = NAV_ICONS[item.icon];
                      return (
                        <DropdownMenuItem
                          key={item.href}
                          asChild
                          className="gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-normal"
                        >
                          <Link href={item.href}>
                            <Icon
                              className="h-4 w-4 text-muted-foreground"
                              aria-hidden="true"
                            />
                            {t(item.label)}
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </div>
                </>
              ) : null}

              <DropdownMenuSeparator className="my-1" />

              <DropdownMenuItem
                variant="destructive"
                onClick={onLogout}
                className="gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-normal"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {t("Sign out")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
    </div>
  );
}
