"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocaleText } from "@/components/shared/locale-text";

type LogoProps = {
  href?: string;
  className?: string;
  height?: number;
  priority?: boolean;
};

export function Logo({
  href = "/",
  className = "",
  height = 40,
  priority = true,
}: LogoProps) {
  const t = useLocaleText();
  const width = Math.round(height * (1321 / 446));

  return (
    <Link
      href={href}
      className={`inline-flex items-center ${className}`}
      aria-label={t("Velora Store home", "ទំព័រដើម Velora Store")}
    >
      <Image
        src="/assets/logo/velora-store-logo.png?v=4"
        alt="ទឹកអប់វេឡូរ៉ា · Velora Perfume & Beauty"
        width={width}
        height={height}
        priority={priority}
        unoptimized
        className="block rounded-md object-contain"
        style={{ width: "auto", height }}
      />
    </Link>
  );
}
