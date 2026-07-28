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

/** True when the given address is the official SUPER_ADMIN account. */
export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}
