"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import {
  resolveStudentEnrollRedirect,
  resolveStudentLoginFallback,
} from "@/lib/post-register-redirect";

const INITIAL_FORM = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  confirmPassword: "",
  role: "STUDENT" as "STUDENT" | "MENTOR" | "PARENT",
};

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="nova-label">
        {label} *
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-nova-cyan-light/70">{hint}</p> : null}
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");

  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof INITIAL_FORM>(field: K, value: (typeof INITIAL_FORM)[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Registration failed");
        return;
      }

      if (form.role === "STUDENT") {
        const destination = resolveStudentEnrollRedirect(callbackUrl);
        const signInResult = await signIn("credentials", {
          email: form.email,
          password: form.password,
          redirect: false,
        });

        if (signInResult?.error) {
          router.push(resolveStudentLoginFallback(callbackUrl));
          return;
        }

        router.push(destination);
        router.refresh();
        return;
      }

      const loginQuery = new URLSearchParams({ registered: "1" });
      if (callbackUrl) loginQuery.set("callbackUrl", callbackUrl);
      router.push(`/login?${loginQuery.toString()}`);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <Field id="role" label="I am joining as">
        <select
          id="role"
          className="nova-input"
          value={form.role}
          onChange={(e) => update("role", e.target.value as typeof form.role)}
        >
          <option value="STUDENT">NOVA Explorer (student)</option>
          <option value="PARENT">Parent / Guardian</option>
          <option value="MENTOR">Innovation Mentor</option>
        </select>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="firstName" label="First name">
          <input
            id="firstName"
            required
            autoComplete="given-name"
            className="nova-input"
            value={form.firstName}
            onChange={(e) => update("firstName", e.target.value)}
          />
        </Field>
        <Field id="lastName" label="Last name">
          <input
            id="lastName"
            required
            autoComplete="family-name"
            className="nova-input"
            value={form.lastName}
            onChange={(e) => update("lastName", e.target.value)}
          />
        </Field>
      </div>

      <Field
        id="email"
        label="Personal email"
        hint="Use your own email — Gmail, Outlook, Yahoo, iCloud or any valid provider."
      >
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          className="nova-input"
          placeholder="you@example.com"
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="password" label="Password">
          <input
            id="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className="nova-input"
            value={form.password}
            onChange={(e) => update("password", e.target.value)}
          />
        </Field>
        <Field id="confirmPassword" label="Confirm password">
          <input
            id="confirmPassword"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className="nova-input"
            value={form.confirmPassword}
            onChange={(e) => update("confirmPassword", e.target.value)}
          />
        </Field>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="nova-btn-primary nova-btn-glow w-full disabled:opacity-60"
      >
        {loading ? "Creating your account..." : "Create account"}
      </button>

      <p className="text-center text-sm text-nova-cyan-light/70">
        Already have an account?{" "}
        <Link
          href={
            callbackUrl
              ? `/login?callbackUrl=${encodeURIComponent(resolveStudentEnrollRedirect(callbackUrl))}`
              : "/login"
          }
          className="font-semibold text-nova-cyan hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
