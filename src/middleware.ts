import NextAuth from "next-auth";
import { ADMIN_ROLES, authConfig, dashboardRoutes } from "@/lib/auth.config";
import { NextResponse } from "next/server";
import { QA_MODE_COOKIE, QA_MODE_COOKIE_VALUE } from "@/lib/qa/constants";

const { auth } = NextAuth(authConfig);

const protectedPrefixes = ["/dashboard", "/admin"];

function isProtectedPath(pathname: string): boolean {
  if (protectedPrefixes.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  return /\/courses\/[^/]+\/lessons\//.test(pathname);
}

function isAuthPage(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/register" ||
    pathname.startsWith("/register/") ||
    pathname === "/es/register" ||
    pathname.startsWith("/es/register/")
  );
}

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = !!req.auth;

  const isProtected = isProtectedPath(pathname);

  if (isProtected && !isLoggedIn) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage(pathname) && isLoggedIn) {
    const role = req.auth?.user?.role ?? "STUDENT";
    return NextResponse.redirect(
      new URL(dashboardRoutes[role] ?? "/dashboard/student", req.nextUrl.origin)
    );
  }

  // Launch QA Mode: the administration area is unreachable while a SUPER_ADMIN
  // reviews the platform as a student. Exiting QA Mode restores it.
  if (
    isLoggedIn &&
    req.auth?.user?.role === "SUPER_ADMIN" &&
    req.cookies.get(QA_MODE_COOKIE)?.value === QA_MODE_COOKIE_VALUE &&
    (pathname.startsWith("/admin") || pathname.startsWith("/dashboard/admin"))
  ) {
    return NextResponse.redirect(new URL("/dashboard/student", req.nextUrl.origin));
  }

  if (pathname.startsWith("/admin") && isLoggedIn) {
    const role = req.auth?.user?.role;
    if (!role || !ADMIN_ROLES.includes(role)) {
      return NextResponse.redirect(new URL("/dashboard", req.nextUrl.origin));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/courses/:slug/lessons/:path*",
    "/admin/:path*",
    "/login",
    "/register",
    "/es/register",
  ],
};
