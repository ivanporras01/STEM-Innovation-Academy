/** Launch QA Mode — shared constants (safe to import from client components). */

/** Cookie flag that keeps Launch QA Mode active while a SUPER_ADMIN reviews courses. */
export const QA_MODE_COOKIE = "nova_qa_mode";

export const QA_MODE_COOKIE_VALUE = "active";

/** QA sessions expire after 8 hours so a forgotten review never persists. */
export const QA_MODE_MAX_AGE_SECONDS = 60 * 60 * 8;

/** Watermark applied to every certificate generated inside Launch QA Mode. */
export const QA_TEST_CERTIFICATE_LABEL = "TEST CERTIFICATE";

/** Metadata flag written on certificates issued from Launch QA Mode. */
export const QA_TEST_CERTIFICATE_FLAG = "qaTest";

/** Submission body used when QA simulates course completion. */
export const QA_SUBMISSION_CONTENT = "[Launch QA Mode] Automated QA submission — not learner work.";
