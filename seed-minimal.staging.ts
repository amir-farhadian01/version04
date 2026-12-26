/**
 * seed-minimal.ts — controlled MINIMAL seed for local staging (G-009).
 * Creates ONLY the owner (admin) account so the admin SPA / admin API can be
 * used for KYC verification during the E2E. All other test data (customer,
 * provider, service, order, payment, review) is created through the real
 * application APIs so the flow under test stays authentic.
 *
 * Run from the pinned worktree:
 *   set -a; source ~/nb-staging/.env.staging; set +a
 *   STAGING_OWNER_PASSWORD='…' npx tsx ~/nb-staging/seed-minimal.ts
 */
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const password = process.env.STAGING_OWNER_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("STAGING_OWNER_PASSWORD must be set (min 12 chars)");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const owner = await prisma.user.upsert({
    where: { email: "owner@neighborly.local" },
    update: { role: "owner", isVerified: true, status: "active" },
    create: {
      email: "owner@neighborly.local",
      normalizedEmail: "owner@neighborly.local",
      displayName: "Staging Owner",
      normalizedDisplayName: "staging owner",
      username: "staging-owner",
      normalizedUsername: "staging-owner",
      password: passwordHash,
      role: "owner",
      isVerified: true,
      status: "active",
    },
  });
  console.log(`[seed-minimal] owner ready: ${owner.email} (${owner.id})`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => { console.error(err); await prisma.$disconnect(); process.exit(1); });
