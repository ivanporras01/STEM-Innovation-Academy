import type { AppLocale } from "@/lib/locale";

const LOCALE_SET = new Set<AppLocale>(["en", "es", "pt"]);

/** Certificates are issued in English only, platform-wide. */
const CERTIFICATE_LOCALE: AppLocale = "en";

export function isCertificateLocale(value: string): value is AppLocale {
  return LOCALE_SET.has(value as AppLocale);
}

/**
 * Certificate language. English is the platform's official credential wording
 * for every program and every route locale, so neither the course slug nor a
 * requested locale changes it.
 */
export function resolveCertificateLocale(): AppLocale {
  return CERTIFICATE_LOCALE;
}

export function normalizeCertificateLocale(): AppLocale {
  return CERTIFICATE_LOCALE;
}
