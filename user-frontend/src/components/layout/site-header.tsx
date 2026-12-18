"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { STORE_NAV_ITEMS as navLinks, type NavItem } from "@/config/navigation";
import {
  REGION_PRESETS,
  useRegionLanguage,
  useRegionStore,
} from "@/stores/region-store";
import { useCartStore } from "@/stores/cart-store";
import { useWishlistStore } from "@/stores/wishlist-store";
import { useAuthStore } from "@/stores/auth-store";

export function SiteHeader() {
  const pathname = usePathname();
  const language = useRegionLanguage();
  const isKhmer = language === "KM";
  const hydrateRegion = useRegionStore((state) => state.hydrate);
  const setRegionId = useRegionStore((state) => state.setRegionId);

  const user = useAuthStore((state) => state.user);
  const hydrateAuth = useAuthStore((state) => state.hydrate);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [query, setQuery] = useState("");
  const openCart = useCartStore((state) => state.openCart);
  const items = useCartStore((state) => state.items);
  const wishlistItems = useWishlistStore((state) => state.items);

  const itemCount = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items]
  );
  const wishlistCount = wishlistItems.length;

  useEffect(() => {
    hydrateRegion();
    void hydrateAuth();
  }, [hydrateRegion, hydrateAuth]);

  useEffect(() => {
    document.documentElement.lang = isKhmer ? "km" : "en";
  }, [isKhmer]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function toggleLanguage() {
    const nextPreset = isKhmer
      ? REGION_PRESETS.find((preset) => preset.language === "EN")
      : REGION_PRESETS.find((preset) => preset.language === "KM");
    if (nextPreset) {
      setRegionId(nextPreset.id);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    if (!query.trim()) {
      event.preventDefault();
    }
  }

  function isActiveLink(item: NavItem) {
    if (!item.matchPath) return false;
    if (item.matchPath === "/") return pathname === "/";
    return pathname === item.matchPath || pathname.startsWith(`${item.matchPath}/`);
  }

  const accountLabel = user?.name?.trim().split(/\s+/)[0] || (isKhmer ? "ចូលគណនី" : "Sign In");

  return (
    <>
      <div className="border-b border-gold/25 bg-[#FAF7F2] text-lux-gold-text dark:bg-noir dark:text-gold-champagne">
        <div className="container-lux flex h-9 items-center justify-between gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr]">
          <div className="hidden sm:block" aria-hidden="true" />
          <p
            lang={isKhmer ? "km" : "en"}
            className="label-caps truncate text-center text-[11px] uppercase tracking-[0.14em]"
          >
            {isKhmer
              ? "ដឹកជញ្ជូនឥតគិតថ្លៃទូទាំងពិភពលោកសម្រាប់ការបញ្ជាទិញលើសពី $100"
              : "FREE WORLDWIDE SHIPPING ON ORDERS OVER $100"}
          </p>
          <div className="flex shrink-0 justify-end">
            <ThemeToggle variant="topbar" />
          </div>
        </div>
      </div>

      <header
        className={`sticky top-0 z-40 border-b border-gold/25 bg-white/95 text-lux-ink backdrop-blur transition-all duration-300 dark:bg-noir/95 ${
          scrolled
            ? "shadow-[0_10px_30px_-18px_rgba(138,97,24,0.2)] dark:shadow-[0_10px_30px_-18px_rgba(0,0,0,0.6)]"
            : ""
        }`}
      >
      <div className="container-lux">
        <div className="flex h-24 items-center justify-between gap-4">
          <Link
            href="/"
            className="ml-px flex shrink-0 items-center"
            aria-label={isKhmer ? "ទំព័រដើម Velora Store" : "Velora Store home"}
          >
            <Image
              src="/assets/logo/velora-store-logo.png?v=4"
              alt="ទឹកអប់វេឡូរ៉ា · Velora Perfume & Beauty"
              width={1321}
              height={446}
              priority
              unoptimized
              className="h-[30px] w-auto object-contain min-[360px]:h-11 sm:h-14 lg:h-16"
            />
          </Link>

          <form
            action="/products"
            onSubmit={submitSearch}
            className="relative hidden max-w-xl flex-1 md:block"
          >
            <label className="sr-only" htmlFor="desktop-site-search">
              {isKhmer ? "ស្វែងរកទំនិញ" : "Search products"}
            </label>
            <button
              type="submit"
              aria-label={isKhmer ? "ស្វែងរក" : "Search"}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-gold/70 transition hover:text-gold"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
                />
              </svg>
            </button>
            <input
              id="desktop-site-search"
              lang={isKhmer ? "km" : "en"}
              name="q"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="input-lux pl-10 placeholder:text-lux-subtle hover:border-gold/60 focus:border-gold"
              placeholder={
                isKhmer
                  ? "ស្វែងរកទឹកអប់ ថែរក្សាស្បែក គ្រឿងសម្អាង..."
                  : "Search Perfume, Skincare, Cosmetics..."
              }
            />
          </form>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleLanguage}
              className="cursor-pointer rounded border border-gold/45 px-1.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-lux-gold-text transition hover:border-gold hover:text-gold min-[360px]:px-2.5 dark:border-gold/40 dark:text-gold-champagne dark:hover:text-gold"
              aria-label={isKhmer ? "ប្តូរទៅភាសាអង់គ្លេស" : "Switch to Khmer"}
            >
              {isKhmer ? "EN" : "ខ្មែរ"}
            </button>

            <Link
              href="/account"
              className="hidden items-center gap-1.5 rounded px-2 py-2 text-lux-ink/85 transition hover:text-gold sm:flex"
              aria-label={isKhmer ? "គណនី" : "Account"}
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.25a7.5 7.5 0 0 1 15 0"
                />
              </svg>
              <span
                lang={isKhmer ? "km" : "en"}
                className="hidden text-xs font-medium md:inline"
              >
                {accountLabel}
              </span>
            </Link>

            {!user ? (
              <Link
                href="/account?mode=register"
                lang={isKhmer ? "km" : "en"}
                className="hidden rounded border border-gold bg-transparent px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-lux-gold-text transition hover:bg-gold hover:text-white dark:border-gold dark:text-gold dark:hover:text-noir lg:inline-flex"
              >
                {isKhmer ? "ចុះឈ្មោះ" : "Join"}
              </Link>
            ) : null}

            <Link
              href="/wishlist"
              className="relative hidden rounded p-2 text-lux-ink/85 transition hover:text-gold sm:inline-flex"
              aria-label={
                isKhmer
                  ? `បញ្ជីចំណូលចិត្ត${wishlistCount > 0 ? `, ${wishlistCount} មុខ` : ""}`
                  : wishlistCount > 0
                    ? `Wishlist, ${wishlistCount} items`
                    : "Wishlist"
              }
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
                />
              </svg>
              {wishlistCount > 0 ? (
                <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-noir">
                  {wishlistCount}
                </span>
              ) : null}
            </Link>

            <button
              type="button"
              onClick={openCart}
              className="relative cursor-pointer rounded p-1.5 text-lux-ink/85 transition hover:text-gold min-[360px]:p-2"
              aria-label={
                isKhmer
                  ? `បើកកន្ត្រក${itemCount > 0 ? `, ${itemCount} មុខ` : ""}`
                  : itemCount > 0
                    ? `Open cart, ${itemCount} items`
                    : "Open cart"
              }
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.36-1.5 1.17 2.34A1.5 1.5 0 0 1 19.35 15H4.65a1.5 1.5 0 0 1-1.47-1.16l1.17-2.34m15 0a1.5 1.5 0 0 1-1.5 1.5h-12a1.5 1.5 0 0 1-1.5-1.5m15 0V8.25A1.5 1.5 0 0 0 19.86 6.75L18.69 4.4A1.5 1.5 0 0 0 17.25 3.75H6.75A1.5 1.5 0 0 0 5.31 4.4L4.14 6.75"
                />
              </svg>
              {itemCount > 0 ? (
                <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-noir">
                  {itemCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={isKhmer ? "បើកម៉ឺនុយ" : "Menu"}
              aria-expanded={mobileOpen}
              className="cursor-pointer rounded p-1.5 text-lux-ink/85 transition hover:text-gold min-[360px]:p-2 lg:hidden"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/flags/kh.svg"
              alt="Cambodia"
              title="Cambodia"
              className="ml-1 h-6 w-auto rounded-[3px] shadow-[0_0_0_1px_rgba(198,161,91,0.35)] sm:ml-2 sm:h-8"
            />
          </div>
        </div>

        <nav
          aria-label={isKhmer ? "ម៉ឺនុយចម្បង" : "Main navigation"}
          lang={isKhmer ? "km" : "en"}
          className="hidden items-center justify-center gap-6 border-t border-gold/25 py-3 lg:flex"
        >
          {navLinks.map((item) => {
            const active = isActiveLink(item);
            return (
              <div key={item.href} className="relative">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`nav-link text-lux-ink/90 after:bg-gold hover:text-gold ${
                    active ? "nav-link-active !text-lux-gold-text dark:!text-gold" : ""
                  }`}
                >
                  {isKhmer ? item.labelKm : item.labelEn}
                </Link>
              </div>
            );
          })}
        </nav>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-60 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            aria-label={isKhmer ? "បិទផ្ទាំងម៉ឺនុយ" : "Close menu overlay"}
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute left-0 top-0 flex h-full w-[min(88vw,22rem)] flex-col border-r border-gold/25 bg-lux-surface text-lux-ink shadow-2xl">
            <div className="flex items-center justify-between border-b border-gold/20 px-4 py-4">
              <Link href="/" onClick={() => setMobileOpen(false)} className="flex items-center">
                <Image
                  src="/assets/logo/velora-store-logo.png?v=4"
                  alt="ទឹកអប់វេឡូរ៉ា · Velora Perfume & Beauty"
                  width={1321}
                  height={446}
                  unoptimized
                  className="h-9 w-auto object-contain"
                />
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-gold/30 text-lux-ink/85 transition hover:border-gold hover:text-gold"
                aria-label={isKhmer ? "បិទម៉ឺនុយ" : "Close menu"}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              action="/products"
              onSubmit={(event) => {
                submitSearch(event);
                if (query.trim()) {
                  setMobileOpen(false);
                }
              }}
              className="border-b border-gold/15 p-4 md:hidden"
            >
              <label className="sr-only" htmlFor="mobile-site-search">
                {isKhmer ? "ស្វែងរកទំនិញ" : "Search products"}
              </label>
              <div className="relative">
                <button
                  type="submit"
                  aria-label={isKhmer ? "ស្វែងរក" : "Search"}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-gold/70 transition hover:text-gold"
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
                    />
                  </svg>
                </button>
                <input
                  id="mobile-site-search"
                  lang={isKhmer ? "km" : "en"}
                  name="q"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="input-lux pl-10 placeholder:text-lux-subtle focus:border-gold"
                  placeholder={
                    isKhmer
                      ? "ស្វែងរកទឹកអប់ ថែរក្សាស្បែក..."
                      : "Search Perfume, Skincare..."
                  }
                />
              </div>
            </form>

            <nav
              lang={isKhmer ? "km" : "en"}
              className="flex flex-1 flex-col gap-1 overflow-y-auto p-4"
            >
              {navLinks.map((item) => {
                const active = isActiveLink(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-md px-3 py-2.5 text-sm font-medium transition hover:bg-lux-panel hover:text-gold ${
                      active ? "bg-gold/15 text-lux-gold-text dark:text-gold" : "text-lux-ink/85"
                    }`}
                  >
                    {isKhmer ? item.labelKm : item.labelEn}
                  </Link>
                );
              })}

              <div className="my-3 border-t border-gold/20" />

              <Link
                href="/wishlist"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium text-lux-ink/85 transition hover:bg-lux-panel hover:text-gold"
              >
                <span>{isKhmer ? "បញ្ជីចំណូលចិត្ត" : "Wishlist"}</span>
                {wishlistCount > 0 ? (
                  <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-noir">
                    {wishlistCount}
                  </span>
                ) : null}
              </Link>

              <Link
                href="/account"
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm font-medium text-lux-ink/85 transition hover:bg-lux-panel hover:text-gold"
              >
                {user ? accountLabel : isKhmer ? "ចូលគណនី" : "Sign In"}
              </Link>

              {!user ? (
                <Link
                  href="/account?mode=register"
                  onClick={() => setMobileOpen(false)}
                  className="mt-2 inline-flex items-center justify-center rounded border border-gold px-3 py-2 text-xs font-semibold uppercase tracking-[0.1em] text-lux-gold-text transition hover:bg-gold hover:text-noir dark:text-gold"
                >
                  {isKhmer ? "ចុះឈ្មោះ" : "Join"}
                </Link>
              ) : null}
            </nav>

            <div className="mt-auto flex items-center justify-between gap-3 border-t border-gold/20 p-4">
              <ThemeToggle />
              <button
                type="button"
                onClick={toggleLanguage}
                className="cursor-pointer rounded border border-gold/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-lux-gold-text transition hover:border-gold hover:text-gold"
              >
                {isKhmer ? "English (USD)" : "ខ្មែរ (KHR)"}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
      </header>
    </>
  );
}
