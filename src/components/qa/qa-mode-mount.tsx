"use client";

import { useSession } from "next-auth/react";
import { useQaMode } from "@/lib/qa/client-state";
import { QaToolbar } from "@/components/qa/qa-toolbar";

/**
 * Mounts the Launch QA Mode toolbar. Renders nothing unless the session role is
 * SUPER_ADMIN and QA Mode is active, so no other role ever loads QA UI.
 */
export function QaModeMount() {
  const { data: session } = useSession();
  const { active } = useQaMode();

  if (!active || !session?.user) return null;

  return <QaToolbar reviewerName={`${session.user.firstName} ${session.user.lastName}`} />;
}
