import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProgramEnrollSection } from "@/components/enrollment/program-enroll-section";
import {
  getAllEnrollableProgramSlugs,
  getProgramEnrollmentView,
} from "@/lib/program-enrollment";
import { getProgramBySlug } from "@/data/courses";
import { localizeProgram } from "@/lib/program-locale-copy";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ registered?: string }> };

export async function generateStaticParams() {
  return getAllEnrollableProgramSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const program = getProgramBySlug(slug);
  if (!program) return { title: "Program not found" };
  const copy = localizeProgram(program, "en");
  return {
    title: `Enroll — ${copy.title}`,
    description: `Register and pay for ${copy.title}. ${program.tuitionLabel}.`,
  };
}

export default async function EnrollProgramPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { registered } = await searchParams;
  const view = await getProgramEnrollmentView(slug);
  if (!view) notFound();

  const { program, course, courseSlug, lmsHref, priceCents } = view;

  return (
    <div className="flex flex-1 flex-col">
      <main className="nova-page-main flex-1 py-12">
        <div className="nova-container max-w-3xl">
          <Link
            href="/enroll"
            className="mb-6 inline-block text-sm text-nova-cyan hover:underline"
          >
            ← All enrollment options
          </Link>

          <ProgramEnrollSection
            program={program}
            courseId={course?.id ?? null}
            courseSlug={courseSlug}
            priceCents={priceCents}
            lmsHref={lmsHref}
            justRegistered={registered === "1"}
          />

          <p className="mt-6 text-center text-sm text-nova-cyan-light/70">
            <Link href={program.catalogHref} className="text-nova-cyan hover:underline">
              View full syllabus
            </Link>
            {" · "}
            <Link href="/catalog" className="text-nova-cyan hover:underline">
              Compare all programs
            </Link>
          </p>
        </div>
      </main>
      </div>
  );
}
