"use client";

import Image from "next/image";
import Link from "next/link";
import { useText } from "@/lib/i18n";

type LogoProps = {
  href?: string;
  className?: string;
  /** Visual height of the logo image in pixels */
  height?: number;
  priority?: boolean;
  showAdminLabel?: boolean;
};

export function Logo({
  href = "/",
  className = "",
  height = 40,
  priority = true,
  showAdminLabel = true,
}: LogoProps) {
  const t = useText();
  const width = Math.round(height * (1321 / 446));

  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-3 ${className}`}
      aria-label={`Velora Store ${t("Admin home")}`}
    >
      <Image
        src="/assets/logo/logo-full.png?v=4"
        alt="Velora Store"
        width={width}
        height={height}
        priority={priority}
        unoptimized
        className="h-auto w-auto rounded-md object-contain"
        style={{ height, width: "auto" }}
      />
      {showAdminLabel ? (
        <span className="hidden text-sm font-medium uppercase tracking-wider text-muted-foreground sm:inline">
          {t("Admin")}
        </span>
      ) : null}
    </Link>
  );
}
