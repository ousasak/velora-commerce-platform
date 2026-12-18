import enCommon from "../locales/en/common.json" with { type: "json" };
import enErrors from "../locales/en/errors.json" with { type: "json" };
import kmCommon from "../locales/km/common.json" with { type: "json" };
import kmErrors from "../locales/km/errors.json" with { type: "json" };

export type Language = "en" | "km";

export const LOCALE_MODULES = {
  en: {
    common: enCommon,
    errors: enErrors,
  },
  km: {
    common: kmCommon,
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
