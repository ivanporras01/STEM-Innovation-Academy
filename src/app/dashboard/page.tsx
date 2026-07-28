import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { dashboardRoutes } from "@/lib/auth.config";
import { isQaModeActive } from "@/lib/qa/session";

export default async function DashboardPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  // Launch QA Mode routes the reviewer to the student portal instead of admin.
  if (await isQaModeActive()) {
    redirect("/dashboard/student");
  }

  redirect(dashboardRoutes[session.user.role] ?? "/dashboard/student");
}
