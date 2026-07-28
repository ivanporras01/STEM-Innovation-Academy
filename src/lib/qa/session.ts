import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import { QA_MODE_COOKIE, QA_MODE_COOKIE_VALUE } from "@/lib/qa/constants";

export type QaReviewer = {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
};

export type QaState = {
  /** Only a SUPER_ADMIN may ever enter Launch QA Mode. */
  isSuperAdmin: boolean;
  /** QA Mode is active: the platform renders the student experience. */
  active: boolean;
  reviewer: QaReviewer | null;
};

const INACTIVE: QaState = { isSuperAdmin: false, active: false, reviewer: null };

async function hasQaCookie(): Promise<boolean> {
  const store = await cookies();
  return store.get(QA_MODE_COOKIE)?.value === QA_MODE_COOKIE_VALUE;
}

/** Resolve Launch QA Mode state for the current request. */
export async function getQaState(): Promise<QaState> {
  const session = await auth();
  const user = session?.user;
  if (!user || user.role !== "SUPER_ADMIN") return INACTIVE;

  return {
    isSuperAdmin: true,
    active: await hasQaCookie(),
    reviewer: {
      userId: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
    },
  };
}

/** True when the current request belongs to a SUPER_ADMIN running Launch QA Mode. */
export async function isQaModeActive(): Promise<boolean> {
  const state = await getQaState();
  return state.active;
}

/**
 * Guard for every QA endpoint: the caller must be a SUPER_ADMIN with QA Mode
 * active. Returns the reviewer id, or null when the request must be rejected.
 */
export async function requireQaReviewerId(): Promise<string | null> {
  const state = await getQaState();
  if (!state.active || !state.reviewer) return null;
  return state.reviewer.userId;
}
