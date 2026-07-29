"use client";

import Link from "next/link";
import { NovaLogo } from "@/components/ui/nova-logo-mark";

/**
 * Enrollment-specific fallback: a visitor who clicks Enroll must never see a
 * dead end, so keep the mission-critical paths (retry, catalog, contact) in
 * reach even if the route fails.
 */
export default function EnrollError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
      <div className="mb-4">
        <NovaLogo size="sm" showText />
      </div>
      <h1 className="text-2xl font-bold text-white">Enrollment is taking a detour</h1>
      <p className="mt-2 max-w-md text-nova-cyan-light/80">
        We couldn&apos;t load this enrollment page right now. Nothing was charged and no request was
        submitted — try again, or browse the catalog and pick your mission path from there.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={reset} className="nova-btn-primary nova-btn-glow">
          Try again
        </button>
        <Link href="/enroll" className="nova-btn-secondary">
          All enrollment options
        </Link>
        <Link href="/catalog" className="nova-btn-secondary">
          Browse catalog
        </Link>
      </div>
    </div>
  );
}
