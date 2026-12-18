"use client";

import Link from "next/link";
import {
  siFacebook,
  siInstagram,
  siTelegram,
  siTiktok,
} from "simple-icons";
import { Logo } from "@/components/shared/logo";
import { useRegionLanguage } from "@/stores/region-store";

const menuLinks = [
  { labelEn: "Home", labelKm: "ទំព័រដើម", href: "/" },
  { labelEn: "Shop", labelKm: "ទិញទំនិញ", href: "/products" },
  { labelEn: "Categories", labelKm: "ប្រភេទទំនិញ", href: "/categories" },
  { labelEn: "Blog & News", labelKm: "ព័ត៌មាន និងអត្ថបទ", href: "/blog" },
  { labelEn: "Contact", labelKm: "ទំនាក់ទំនង", href: "/contact" },
];

const aboutLinks = [
  { labelEn: "Imprint", labelKm: "ព័ត៌មានអំពីហាង", href: "/about" },
  { labelEn: "Data protection", labelKm: "ការការពារទិន្នន័យ", href: "/privacy" },
  { labelEn: "Refund policy", labelKm: "គោលការណ៍សងប្រាក់", href: "/refunds" },
  { labelEn: "Shipping guidelines", labelKm: "គោលការណ៍ដឹកជញ្ជូន", href: "/shipping" },
  { labelEn: "Terms of Use", labelKm: "លក្ខខណ្ឌប្រើប្រាស់", href: "/terms" },
];

const paymentMethods = [
  {
    id: "khqr",
    label: "KHQR",
    src: "/assets/payments/khqr.webp",
  },
  {
    id: "aba-payway",
    label: "ABA PayWay",
    src: "/assets/payments/aba-payway.svg",
  },
] as const;

const socialLinks = [
  { label: "Facebook", href: "https://facebook.com", icon: "facebook" },
  { label: "Instagram", href: "https://instagram.com", icon: "instagram" },
  { label: "TikTok", href: "https://tiktok.com", icon: "tiktok" },
  { label: "Telegram", href: "https://t.me/", icon: "telegram" },
] as const;

const socialIcons = {
  facebook: siFacebook,
  instagram: siInstagram,
  tiktok: siTiktok,
  telegram: siTelegram,
} as const;

export function SiteFooter() {
  const isKhmer = useRegionLanguage() === "KM";

  return (
    <footer className="relative mt-auto overflow-hidden border-t border-gold/25 bg-lux-footer text-lux-ink transition-colors duration-300">
      <div className="container-lux relative pb-8 pt-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-12">
          <div className="space-y-4">
            <Logo height={52} priority={false} />
            <p
              lang={isKhmer ? "km" : "en"}
              className="max-w-xs text-sm leading-relaxed text-lux-muted"
            >
              {isKhmer
                ? "គ្រឿងសម្អាង ថែរក្សាស្បែក និងទឹកអប់ • បោះដុំ និងលក់រាយទូទាំង ២៥ ខេត្ត-ក្រុង"
                : "Skincare, Cosmetics & Perfume • Wholesale and retail across 25 provinces and cities"}
            </p>
          </div>

          <div>
            <h3 className="label-caps mb-4 uppercase tracking-[0.14em] text-lux-gold-text">
              {isKhmer ? "ម៉ឺនុយ" : "Menu"}
            </h3>
            <ul className="space-y-2.5">
              {menuLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm font-medium text-lux-ink/80 transition hover:text-gold"
                  >
                    {isKhmer ? link.labelKm : link.labelEn}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="label-caps mb-4 uppercase tracking-[0.14em] text-lux-gold-text">
              {isKhmer ? "អំពីយើង" : "About Us"}
            </h3>
            <ul className="space-y-2.5">
              {aboutLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm font-medium text-lux-ink/80 transition hover:text-gold"
                  >
                    {isKhmer ? link.labelKm : link.labelEn}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="label-caps mb-4 uppercase tracking-[0.14em] text-lux-gold-text">
              {isKhmer ? "ជំនួយ និងទំនាក់ទំនង" : "Help & Contact"}
            </h3>
            <p className="mb-3 max-w-xs text-sm leading-relaxed text-lux-muted">
              {isKhmer
                ? "ត្រូវការដំបូន្មានមុនពេលទិញមែនទេ? យើងរីករាយជួយអ្នក។"
                : "Need any advice before you buy? We're here to help."}
            </p>
            <Link
              href="/contact"
              className="text-sm font-medium text-lux-gold-text underline decoration-gold/50 underline-offset-4 transition hover:text-gold"
            >
              {isKhmer ? "ទាក់ទងមកយើង" : "Contact Us"}
            </Link>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-2.5">
          {paymentMethods.map((method) => (
            <span
              key={method.id}
              className="inline-flex h-9 min-w-14 items-center justify-center rounded-md border border-gold/25 bg-white px-2.5 shadow-sm"
              title={method.label}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={method.src}
                alt={method.label}
                className="h-6 w-auto object-contain"
              />
            </span>
          ))}
        </div>

        <div className="mt-10 border-t border-gold/20 pt-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-xs text-lux-subtle">
              © {new Date().getFullYear()}. Velora Store.{" "}
              {isKhmer
                ? "ហាងគ្រឿងសម្អាង និងទឹកអប់ប្រណិត"
                : "Beauty, Skincare & Perfume"}
            </p>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <div className="flex items-center gap-3">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gold/30 bg-lux-panel text-lux-ink/80 transition hover:border-gold hover:bg-gold hover:text-noir"
                  >
                    <SocialGlyph name={social.icon} />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

function SocialGlyph({ name }: { name: (typeof socialLinks)[number]["icon"] }) {
  const icon = socialIcons[name];
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d={icon.path} />
    </svg>
  );
}
