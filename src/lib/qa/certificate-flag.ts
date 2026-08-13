import type { Prisma } from "@prisma/client";
import { QA_TEST_CERTIFICATE_FLAG } from "@/lib/qa/constants";

/** True when a certificate was generated inside Launch QA Mode. */
export function isQaTestCertificate(metadata: Prisma.JsonValue | null | undefined): boolean {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  return metadata[QA_TEST_CERTIFICATE_FLAG] === true;
}
