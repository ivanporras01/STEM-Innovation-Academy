"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Rocket, ShieldCheck } from "lucide-react";
import { useQaMode } from "@/lib/qa/client-state";

/**
 * SUPER_ADMIN entry point for Launch QA Mode. Renders nothing for any other
 * role; the toggle endpoint enforces the same restriction server-side.
 */
export function QaModeLauncher() {
  const router = useRouter();
  const { isSuperAdmin, active, refresh } = useQaMode();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!isSuperAdmin || active) return null;

  async function enable() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/qa/mode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enable" }),
      });
      if (!res.ok) {
        setError("Launch QA Mode could not be enabled.");
        return;
      }
      refresh();
      router.push("/courses");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-nova-cyan/30 bg-nova-cyan/5 px-5 py-4">
      <div>
        <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-nova-cyan">
          <ShieldCheck className="h-4 w-4" />
          Launch QA Mode
        </p>
        <p className="mt-1 max-w-xl text-sm text-nova-cyan-light/80">
          Review every course exactly as a student, with a private QA toolbar for navigation,
          progress resets, answer reveal, test certificates and review notes.
        </p>
        {error && <p className="mt-1 text-sm text-red-300">{error}</p>}
      </div>
      <button
        type="button"
        onClick={enable}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl bg-nova-cyan px-4 py-2 text-sm font-bold text-nova-abyss transition hover:bg-nova-cyan-light disabled:opacity-60"
      >
        <Rocket className="h-4 w-4" />
        {busy ? "Entering…" : "Enter QA Mode"}
      </button>
    </div>
  );
}
