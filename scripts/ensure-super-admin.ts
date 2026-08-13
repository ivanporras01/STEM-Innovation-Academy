/**
 * Idempotently provision the official SUPER_ADMIN identity used by Launch QA Mode.
 *
 * Runs on every deploy: it only touches that single account and never seeds or
 * deletes learner data, so it is safe against the production database.
 */
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SUPER_ADMIN_EMAIL, SUPER_ADMIN_TEMP_PASSWORD } from "../src/lib/platform-accounts";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.user.findUnique({
    where: { email: SUPER_ADMIN_EMAIL },
    select: { id: true, role: true },
  });

  if (existing) {
    if (existing.role !== Role.SUPER_ADMIN) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: Role.SUPER_ADMIN },
      });
      console.log(`[super-admin] promoted ${SUPER_ADMIN_EMAIL} to SUPER_ADMIN`);
    } else {
      console.log(`[super-admin] ${SUPER_ADMIN_EMAIL} already provisioned`);
    }
    return;
  }

  await prisma.user.create({
    data: {
      email: SUPER_ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(SUPER_ADMIN_TEMP_PASSWORD, 12),
      firstName: "NOVA",
      lastName: "Founder",
      role: Role.SUPER_ADMIN,
    },
  });
  console.log(`[super-admin] created ${SUPER_ADMIN_EMAIL}`);
}

main()
  .catch((error) => {
    console.error("[super-admin] provisioning failed", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
