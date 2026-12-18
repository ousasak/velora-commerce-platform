"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { useText } from "@/lib/i18n";
import { NAV_ITEMS, getNavForUser } from "@/config/navigation";
import { loadDashboardOverview } from "@/services/dashboard";
import { useAuthStore } from "@/stores/auth-store";
import type { DashboardOverviewData } from "@/modules/dashboard/dashboard.types";
import { cn } from "cn";

const SIDEBAR_STORAGE_KEY = "velora-admin-sidebar-collapsed";
const SIDEBAR_CHANGE_EVENT = "velora-admin-sidebar-change";

function subscribeToSidebar(onChange: () => void) {
  window.addEventListener(SIDEBAR_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getSidebarCollapsedSnapshot() {
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
}

function getServerSidebarCollapsedSnapshot() {
  return false;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return <DashboardShell pathname={pathname}>{children}</DashboardShell>;
}

function DashboardShell({
  children,
  pathname,
}: {
  children: React.ReactNode;
  pathname: string;
}) {
  const t = useText();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hydrated = useAuthStore((state) => state.hydrated);
  const logout = useAuthStore((state) => state.logout);
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const [attention, setAttention] = useState<
    DashboardOverviewData["attention"] | null
  >(null);
  const mobileOpen = mobileOpenPath === pathname;

  const sidebarCollapsed = useSyncExternalStore(
    subscribeToSidebar,
    getSidebarCollapsedSnapshot,
    getServerSidebarCollapsedSnapshot
  );

  useEffect(() => {
    const navItem = NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    );
    if (navItem) {
      document.title = `${navItem.label} | Velora Store Admin`;
    }
  }, [pathname]);

  useEffect(() => {
    if (hydrated && !user) {
      router.replace("/");
    }
  }, [hydrated, user, router]);

  useEffect(() => {
    if (!hydrated || !user) return;
    let active = true;

    void loadDashboardOverview("7d")
      .then((overview) => {
        if (active) {
          setAttention(overview.attention);
        }
      })
      .catch(() => {
        // Keep shell usable if attention counters are unavailable.
      });

    return () => {
      active = false;
    };
  }, [hydrated, user, pathname]);

  if (!hydrated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">
          {!hydrated
            ? t("Restoring session...")
            : t("Redirecting to sign in...")}
        </p>
      </div>
    );
  }

  const navItems = getNavForUser(user);

  function toggleSidebarCollapse() {
    const nextCollapsed = !sidebarCollapsed;
    window.localStorage.setItem(
      SIDEBAR_STORAGE_KEY,
      nextCollapsed ? "true" : "false"
    );
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
  }

  function handleLogout() {
    void logout().then(() => router.replace("/"));
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        navItems={navItems}
        pathname={pathname}
        user={user}
        attention={attention}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        onMobileOpenChange={(open) => setMobileOpenPath(open ? pathname : null)}
        onLogout={handleLogout}
      />

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col transition-[margin] duration-300 ease-in-out",
          sidebarCollapsed ? "lg:ml-[72px]" : "lg:ml-[260px]"
        )}
      >
        <Topbar
          user={user}
          navItems={navItems}
          attention={attention}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={toggleSidebarCollapse}
          onOpenMobileMenu={() => setMobileOpenPath(pathname)}
          onLogout={handleLogout}
        />

        <main id="main-content" className="min-w-0 flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
