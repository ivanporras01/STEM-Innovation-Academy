/**
 * Single source of truth for the platform's official SUPER_ADMIN identity.
 *
 * Override with the SUPER_ADMIN_EMAIL environment variable once the official
 * company domain is available — no code change is required.
 */

const DEFAULT_SUPER_ADMIN_EMAIL = "hectorporras0916@gmail.com";

export const SUPER_ADMIN_EMAIL = (
  process.env.SUPER_ADMIN_EMAIL?.trim() || DEFAULT_SUPER_ADMIN_EMAIL
).toLowerCase();

/**
 * Temporary password used when seeding the SUPER_ADMIN account. Override with
 * SUPER_ADMIN_PASSWORD; rotate it from the platform once the account is in use.
 */
export const SUPER_ADMIN_TEMP_PASSWORD =
  process.env.SUPER_ADMIN_PASSWORD?.trim() || "NovaQA-Launch-2026!";

/** True when the given address is the official SUPER_ADMIN account. */
export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}
