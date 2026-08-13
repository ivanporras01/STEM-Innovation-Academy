"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckoutModal } from "@/components/checkout/checkout-modal";

export function EnrollButton({
  courseId,
  programSlug,
  courseSlug,
  courseTitle,
  enrolled,
  pendingPayment,
  priceCents,
  stripeAvailable,
}: {
  courseId: string | null;
  /** Catalog slug used to provision the course on the first request. */
  programSlug?: string;
  courseSlug: string;
  courseTitle: string;
  enrolled: boolean;
  pendingPayment?: boolean;
  priceCents?: number;
  stripeAvailable?: boolean;
}) {
  const [showCheckout, setShowCheckout] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const hasPrice = Boolean(priceCents && priceCents > 0);

  /**
   * Course access is free, so enroll straight away. Checkout only opens when the
   * server reports this path still requires payment.
   */
  async function handleEnroll() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, programSlug }),
      });
      const data = await res.json();

      if (res.ok) {
        setSuccessMessage(
          "You're in! Your mission path is unlocked — launch when you're ready.",
        );
        router.refresh();
        return;
      }

      if (data?.checkoutRequired) {
        setShowCheckout(true);
        return;
      }

      setError(data?.error ?? "Enrollment failed. Please try again.");
    } catch {
      setError("Enrollment failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (enrolled) {
    return (
      <span className="inline-flex items-center rounded-xl bg-nova-green/10 px-4 py-2 text-sm font-semibold text-nova-green">
        ✓ Mission Path Unlocked — launch your next mission below
      </span>
    );
  }

  return (
    <div className="space-y-2">
      {successMessage && (
        <div className="rounded-xl border border-nova-green/30 bg-nova-green/10 px-4 py-3 text-sm text-nova-green">
          {successMessage}
        </div>
      )}

      {pendingPayment && (
        <p className="text-sm text-nova-orange">
          You have an earlier enrollment request on this path — unlock it now, no payment needed.
        </p>
      )}

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleEnroll}
        disabled={loading}
        className="nova-btn-primary disabled:opacity-60"
      >
        {loading ? "Unlocking your mission path..." : "Enroll free — start now"}
      </button>

      {hasPrice && (
        <p className="text-xs text-nova-cyan-light/60">
          Full path access is free during launch. Certificates may be offered separately later.
        </p>
      )}

      {showCheckout && (
        <CheckoutModal
          courseId={courseId}
          programSlug={programSlug}
          courseSlug={courseSlug}
          courseTitle={courseTitle}
          priceCents={priceCents ?? 0}
          stripeAvailable={stripeAvailable}
          onClose={() => setShowCheckout(false)}
          onSuccess={() =>
            setSuccessMessage("You're in! Your mission path is unlocked — launch when you're ready.")
          }
        />
      )}
    </div>
  );
}
