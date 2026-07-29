import Link from "next/link";
import { EnrollButton } from "@/components/courses/enroll-button";
import { CertificatePreviewPromo } from "@/components/certificates/certificate-preview-promo";
import { FinalAssessmentPanel } from "@/components/certificates/final-assessment-panel";
import { SalePriceFromCents } from "@/components/pricing/sale-price";
import { resolveCertificateLocale } from "@/lib/certificates/locale";
import { hasCourseAccess } from "@/lib/enrollment-access";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { NovaProgram } from "@/data/courses/types";
import { localizeProgram } from "@/lib/program-locale-copy";

type Props = {
  program: NovaProgram;
  /** null until an enrollment request provisions the LMS course. */
  courseId: string | null;
  courseSlug: string;
  priceCents: number;
  lmsHref?: string | null;
  justRegistered?: boolean;
};

export async function ProgramEnrollSection({
  program,
  courseId,
  courseSlug,
  priceCents,
  lmsHref,
  justRegistered = false,
}: Props) {
  const session = await auth();
  let enrolled = false;
  let pendingPayment = false;

  if (session?.user && courseId) {
    try {
      const enrollment = await db.enrollment.findUnique({
        where: { userId_courseId: { userId: session.user.id, courseId } },
      });
      enrolled = hasCourseAccess(enrollment);
      pendingPayment = enrollment?.status === "PENDING_PAYMENT";
    } catch (error) {
      // Never crash the public enrollment page on a database hiccup — the
      // Explorer can still submit the request, which re-checks server side.
      console.error(`[enroll] enrollment lookup failed for ${courseSlug}`, error);
    }
  }

  const registerHref = `/register?callbackUrl=${encodeURIComponent(`/enroll/${program.slug}`)}`;
  const loginHref = `/login?callbackUrl=${encodeURIComponent(`/enroll/${program.slug}`)}`;
  const certLocale = resolveCertificateLocale(courseSlug, program.slug);
  const copy = localizeProgram(program, "en");

  return (
    <section className="nova-glass-island border-2 border-nova-cyan/25 p-6 sm:p-8">
      {justRegistered && (
        <div className="mb-5 rounded-xl border border-nova-green/30 bg-nova-green/10 px-4 py-3 text-sm text-nova-green">
          <strong className="text-white">Welcome, Explorer!</strong> Your account is ready — submit
          your enrollment request below to start your mission path.
        </div>
      )}
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-nova-cyan">
        Request enrollment
      </p>
      <h2 className="mt-2 text-xl font-black text-white">{copy.title}</h2>
      <p className="mt-2 text-sm text-nova-cyan-light/85">
        Tuition:{" "}
        <SalePriceFromCents listCents={priceCents} className="align-middle" /> — submit your
        enrollment request. Access unlocks after your request is reviewed and your payment
        arrangement is confirmed.
      </p>

      <ol className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          { step: "1", title: "Create account", body: "Free Explorer registration" },
          { step: "2", title: "Submit request", body: "Send your enrollment details" },
          { step: "3", title: "Start learning", body: "Full program access unlocked" },
        ].map((item) => (
          <li
            key={item.step}
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm"
          >
            <span className="text-xs font-bold text-nova-cyan">Step {item.step}</span>
            <p className="font-semibold text-white">{item.title}</p>
            <p className="text-xs text-nova-cyan-light/70">{item.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {session ? (
          <EnrollButton
            courseId={courseId}
            programSlug={program.slug}
            courseSlug={courseSlug}
            courseTitle={copy.title}
            enrolled={enrolled}
            pendingPayment={pendingPayment}
            priceCents={priceCents}
            stripeAvailable={false}
          />
        ) : (
          <>
            <Link href={registerHref} className="nova-btn-primary nova-btn-glow inline-flex flex-wrap items-center gap-2">
              <span>Create account &amp; request enrollment —</span>
              <SalePriceFromCents listCents={priceCents} showBadge={false} />
            </Link>
            <Link href={loginHref} className="nova-btn-secondary border-white/20 text-white">
              Already have an account? Login
            </Link>
          </>
        )}
      </div>

      {!enrolled && (
        <div className="mt-8 border-t border-white/10 pt-8">
          {/* Promo copy follows the page language, not the certificate delivery language. */}
          <CertificatePreviewPromo programTitle={copy.title} locale="en" compact />
        </div>
      )}

      {lmsHref && enrolled && (
        <p className="mt-4 text-sm text-nova-green">
          Your program is unlocked —{" "}
          <Link href={lmsHref} className="font-semibold underline">
            open curriculum &amp; missions
          </Link>
          {program.vertical === "college" && lmsHref !== `/courses/${courseSlug}` && (
            <>
              {" "}
              ·{" "}
              <Link href={`/courses/${courseSlug}`} className="font-semibold underline">
                LMS progress
              </Link>
            </>
          )}
        </p>
      )}

      {enrolled && courseId && (
        <div className="mt-8 border-t border-white/10 pt-8">
          <FinalAssessmentPanel
            courseId={courseId}
            courseTitle={copy.title}
            courseSlug={courseSlug}
            locale={certLocale}
          />
        </div>
      )}
    </section>
  );
}
