"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useText } from "@/lib/i18n";
import { loadPublicSiteSettings } from "@/services/site-settings";

const DEFAULT_SHOP_NAME = "Velora Store";
const FULL_LOGO_HEIGHT = 42;
const FULL_LOGO_WIDTH = Math.round(FULL_LOGO_HEIGHT * (1321 / 446));

type SidebarBrandProps = {
  collapsed?: boolean;
  className?: string;
  onNavigate?: () => void;
};

function getShopName(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const name = value.trim().split(/\s+(?:\||—|–)\s+/)[0]?.trim();
  return name || null;
}

export function SidebarBrand({
  collapsed = false,
  className = "",
  onNavigate,
}: SidebarBrandProps) {
  const t = useText();
  const [shopName, setShopName] = useState(DEFAULT_SHOP_NAME);

  useEffect(() => {
    let active = true;

    void loadPublicSiteSettings()
      .then((data) => {
        if (!active) return;
        const configuredName = getShopName(data?.seo?.site_title_en);
        if (configuredName) setShopName(configuredName);
      })
      .catch(() => {
        // Keep default shop name when site settings are unavailable.
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <Link
      href="/dashboard"
      onClick={onNavigate}
      className={`flex min-w-0 items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring rounded-lg ${
        collapsed ? "" : "w-full flex-col gap-0.5 py-1"
      } ${className}`}
      aria-label={`${shopName} ${t("Dashboard")}`}
      title={collapsed ? `${shopName} ${t("Admin Panel")}` : undefined}
    >
      {collapsed ? (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent ring-1 ring-sidebar-border">
          <Image
            src="/assets/logo/logo-mark.png?v=4"
            alt={shopName}
            width={28}
            height={28}
            priority
            unoptimized
            className="h-7 w-7 object-contain"
          />
        </span>
      ) : (
        <>
          <Image
            src="/assets/logo/logo-full.png?v=4"
            alt={shopName}
            width={FULL_LOGO_WIDTH}
            height={FULL_LOGO_HEIGHT}
            priority
            unoptimized
            className="h-[42px] w-auto shrink-0 object-contain"
          />
          <span
            data-slot="nav-label"
            className="text-[10px] font-semibold uppercase leading-none tracking-[0.16em] text-sidebar-primary"
          >
            {t("Admin")}
          </span>
        </>
      )}
    </Link>
  );
}
