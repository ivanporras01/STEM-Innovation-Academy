import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCourseProduct } from "@/lib/course-products";
import { hasCourseAccess, isCourseAccessFree } from "@/lib/enrollment-access";
import { resolveEnrollableCourse } from "@/lib/enrollment-course-resolver";
import { activateEnrollmentFromPayment } from "@/lib/payments/activate-enrollment";
import { salePriceCents } from "@/lib/pricing";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { courseId: requestedCourseId, programSlug, institutional } = await request.json();

    if (!requestedCourseId && !programSlug) {
      return NextResponse.json({ error: "Course ID required" }, { status: 400 });
    }

    const course = await resolveEnrollableCourse({
      courseId: requestedCourseId,
      programSlug,
    });

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    const courseId = course.id;
    const product = await getCourseProduct(courseId);

    const existing = await db.enrollment.findUnique({
      where: {
        userId_courseId: { userId: session.user.id, courseId },
      },
    });

    if (existing && hasCourseAccess(existing)) {
      return NextResponse.json({ success: true, alreadyEnrolled: true });
    }

    const isPlatformAdmin = session.user.role === "ADMIN";

    // Institutional bulk enroll (school admin / platform admin)
    if (institutional && isPlatformAdmin) {
      await activateEnrollmentFromPayment({
        userId: session.user.id,
        courseId,
        amountCents: 0,
        method: "OTHER",
        notes: `Institutional enrollment by ${session.user.email}`,
        enrollmentStatus: "INSTITUTIONAL",
      });
      return NextResponse.json({ success: true, institutional: true });
    }

    // Mission paths start immediately for any authenticated Explorer while course
    // access is free. A missing product means the price is unknown, so only admins
    // bypass checkout when access is paid again.
    const chargeCents = product ? salePriceCents(product.priceCents) : null;
    if (isCourseAccessFree() || (chargeCents === null ? isPlatformAdmin : chargeCents <= 0)) {
      await db.enrollment.upsert({
        where: { userId_courseId: { userId: session.user.id, courseId } },
        update: { status: "ACTIVE" },
        create: { userId: session.user.id, courseId, status: "ACTIVE" },
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      {
        error: "Payment required",
        message: "Use checkout to enroll in this mission path",
        checkoutRequired: true,
      },
      { status: 402 }
    );
  } catch {
    return NextResponse.json({ error: "Enrollment failed" }, { status: 500 });
  }
}
