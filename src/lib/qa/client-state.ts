"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { QA_MODE_COOKIE, QA_MODE_COOKIE_VALUE } from "@/lib/qa/constants";

export type QaViewport = "desktop" | "tablet" | "mobile";

export type QaClientState = {
  /** Highlight the correct option of every assessment question. */
  showAnswers: boolean;
  /** Show the rationale of each assessment question. */
  revealExplanations: boolean;
  /** Bumped by the toolbar to auto-fill the open assessment with correct answers. */
  autoCompleteToken: number;
  viewport: QaViewport;
};

const STORAGE_KEY = "nova.qa.state";
const CHANGE_EVENT = "nova-qa-state-change";

const DEFAULT_STATE: QaClientState = {
  showAnswers: false,
  revealExplanations: false,
  autoCompleteToken: 0,
  viewport: "desktop",
};

function isViewport(value: unknown): value is QaViewport {
  return value === "desktop" || value === "tablet" || value === "mobile";
}

function parseState(raw: string | null): QaClientState {
  if (!raw) return DEFAULT_STATE;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_STATE;
    const record: Record<string, unknown> = { ...parsed };
    return {
      showAnswers: record.showAnswers === true,
      revealExplanations: record.revealExplanations === true,
      autoCompleteToken:
        typeof record.autoCompleteToken === "number" ? record.autoCompleteToken : 0,
      viewport: isViewport(record.viewport) ? record.viewport : "desktop",
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function getQaClientState(): QaClientState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  return parseState(window.sessionStorage.getItem(STORAGE_KEY));
}

export function setQaClientState(patch: Partial<QaClientState>): QaClientState {
  const next = { ...getQaClientState(), ...patch };
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  return next;
}

export function resetQaClientState(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

/** Subscribe to the QA toolbar state shared across components. */
export function useQaClientState(): QaClientState {
  const [state, setState] = useState<QaClientState>(DEFAULT_STATE);

  useEffect(() => {
    const sync = () => setState(getQaClientState());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);

  return state;
}

function hasQaCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split("; ")
    .some((entry) => entry === `${QA_MODE_COOKIE}=${QA_MODE_COOKIE_VALUE}`);
}

/**
 * Client-side view of Launch QA Mode. Rendering is gated by the SUPER_ADMIN
 * session role plus the QA cookie; every QA action is re-validated server-side.
 */
export function useQaMode(): { isSuperAdmin: boolean; active: boolean; refresh: () => void } {
  const { data: session } = useSession();
  const isSuperAdmin = session?.user?.role === "SUPER_ADMIN";
  const [cookiePresent, setCookiePresent] = useState(false);

  const refresh = useCallback(() => setCookiePresent(hasQaCookie()), []);

  useEffect(() => {
    refresh();
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  return { isSuperAdmin, active: isSuperAdmin && cookiePresent, refresh };
}
