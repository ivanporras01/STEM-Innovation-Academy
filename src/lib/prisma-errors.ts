import { Prisma } from "@prisma/client";

/** True for Prisma P2002 — a concurrent writer already inserted the row. */
export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}
