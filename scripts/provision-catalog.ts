/**
 * Idempotently provision every catalog program into the LMS: Course row,
 * CourseProduct price and Module/Lesson curriculum. Safe to run against
 * production (no destructive schema flags, no data loss) whenever the catalog
 * changes:
 *
 *   DATABASE_URL="postgresql://..." npm run db:provision
 */
import { NOVA_PROGRAM_CATALOG } from "../src/data/courses";
import { courseSlugForProgram, ensureProgramCourse } from "../src/lib/program-enrollment";

async function main() {
  let ok = 0;
  const failures: string[] = [];

  for (const program of NOVA_PROGRAM_CATALOG) {
    const slug = courseSlugForProgram(program);
    try {
      await ensureProgramCourse(program);
      ok += 1;
      console.log(`✓ ${program.slug} → ${slug}`);
    } catch (error) {
      failures.push(program.slug);
      console.error(`✗ ${program.slug} → ${slug}`, error);
    }
  }

  console.log(`\nProvisioned ${ok}/${NOVA_PROGRAM_CATALOG.length} programs.`);
  if (failures.length > 0) {
    console.error(`Failed: ${failures.join(", ")}`);
    process.exit(1);
  }
}

main();
