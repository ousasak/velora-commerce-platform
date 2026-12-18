"use client";

import { useCallback, useSyncExternalStore } from "react";
import enActivities from "../locales/en/activities.json" with { type: "json" };
import enAuth from "../locales/en/auth.json" with { type: "json" };
import enBrands from "../locales/en/brands.json" with { type: "json" };
import enCommon from "../locales/en/common.json" with { type: "json" };
import enCustomers from "../locales/en/customers.json" with { type: "json" };
import enDashboard from "../locales/en/dashboard.json" with { type: "json" };
import enErrors from "../locales/en/errors.json" with { type: "json" };
import enLayout from "../locales/en/layout.json" with { type: "json" };
import enOrders from "../locales/en/orders.json" with { type: "json" };
import enProducts from "../locales/en/products.json" with { type: "json" };
import enReports from "../locales/en/reports.json" with { type: "json" };
import enSettings from "../locales/en/settings.json" with { type: "json" };
import enSiteSettings from "../locales/en/site-settings.json" with { type: "json" };
import enUsers from "../locales/en/users.json" with { type: "json" };

import kmActivities from "../locales/km/activities.json" with { type: "json" };
import kmAuth from "../locales/km/auth.json" with { type: "json" };
import kmBrands from "../locales/km/brands.json" with { type: "json" };
import kmCommon from "../locales/km/common.json" with { type: "json" };
import kmCustomers from "../locales/km/customers.json" with { type: "json" };
import kmDashboard from "../locales/km/dashboard.json" with { type: "json" };
import kmErrors from "../locales/km/errors.json" with { type: "json" };
import kmLayout from "../locales/km/layout.json" with { type: "json" };
import kmOrders from "../locales/km/orders.json" with { type: "json" };
import kmProducts from "../locales/km/products.json" with { type: "json" };
import kmReports from "../locales/km/reports.json" with { type: "json" };
import kmSettings from "../locales/km/settings.json" with { type: "json" };
import kmSiteSettings from "../locales/km/site-settings.json" with { type: "json" };
import kmUsers from "../locales/km/users.json" with { type: "json" };

export type Language = "en" | "km";

export const LANGUAGE_STORAGE_KEY = "velora-admin-language";
export const LANGUAGE_CHANGE_EVENT = "velora-admin-language-change";

export const LOCALE_MODULES = {
  en: {
    common: enCommon,
    layout: enLayout,
    auth: enAuth,
    dashboard: enDashboard,
    products: enProducts,
    brands: enBrands,
    orders: enOrders,
    customers: enCustomers,
    users: enUsers,
    reports: enReports,
    activities: enActivities,
    settings: enSettings,
    "site-settings": enSiteSettings,
    errors: enErrors,
  },
  km: {
    common: kmCommon,
    layout: kmLayout,
    auth: kmAuth,
    dashboard: kmDashboard,
    products: kmProducts,
    brands: kmBrands,
    orders: kmOrders,
    customers: kmCustomers,
    users: kmUsers,
    reports: kmReports,
    activities: kmActivities,
    settings: kmSettings,
    "site-settings": kmSiteSettings,
    errors: kmErrors,
  },
} as const;

export type LocaleNamespace = keyof typeof LOCALE_MODULES.en;

function mergeNamespaces(
  modules: Record<LocaleNamespace, Record<string, string>>
): Record<string, string> {
  return Object.assign({}, ...Object.values(modules));
}

export const MESSAGES: Record<Language, Record<string, string>> = {
  en: mergeNamespaces(LOCALE_MODULES.en),
  km: mergeNamespaces(LOCALE_MODULES.km),
};

export function getLanguageSnapshot(): Language {
  if (typeof window === "undefined") return "en";
  return window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === "km"
    ? "km"
    : "en";
}

export function getServerLanguageSnapshot(): Language {
  return "en";
}

export function subscribeToLanguage(onChange: () => void) {
  window.addEventListener(LANGUAGE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(LANGUAGE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function setLanguage(nextLanguage: Language) {
  window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
  window.dispatchEvent(new Event(LANGUAGE_CHANGE_EVENT));
}

export function translate(
  key: string,
  language: Language,
  customKhmer?: string,
  namespace?: LocaleNamespace
): string {
  if (language === "km") {
    if (customKhmer !== undefined) return customKhmer;
    if (namespace) {
      const scoped = LOCALE_MODULES.km[namespace] as Record<string, string>;
      const common = LOCALE_MODULES.km.common as Record<string, string>;
      if (key in scoped) return scoped[key];
      if (key in common) return common[key];
    }
    return MESSAGES.km[key] ?? MESSAGES.en[key] ?? key;
  }

  if (namespace) {
    const scoped = LOCALE_MODULES.en[namespace] as Record<string, string>;
    const common = LOCALE_MODULES.en.common as Record<string, string>;
    if (key in scoped) return scoped[key];
    if (key in common) return common[key];
  }
  return MESSAGES.en[key] ?? key;
}

export function useLanguage(): Language {
  return useSyncExternalStore(
    subscribeToLanguage,
    getLanguageSnapshot,
    getServerLanguageSnapshot
  );
}

export function useText(namespace?: LocaleNamespace) {
  const language = useLanguage();
  return useCallback(
    (key: string, customKhmer?: string) =>
      translate(key, language, customKhmer, namespace),
    [language, namespace]
  );
}
