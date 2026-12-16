/**
 * TEST ENVIRONMENTS ONLY: four easy logins where the password equals the login ID
 * (admin, manager, front, tech). Existing accounts with those IDs get the new password.
 *   npx tsx scripts/create-simple-logins.ts
 * Any database that isn't on this computer also needs CONFIRM_HOST=<database host>.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "../src/db/schema";
import { databaseUrl } from "../src/db/url";
import { loginEmail } from "../src/lib/login-id";

const url = databaseUrl("migrate");
const host = new URL(url).hostname;
if (!["localhost", "127.0.0.1"].includes(host) && process.env.CONFIRM_HOST !== host) {
  throw new Error(`This would set guessable passwords on ${host}. Set CONFIRM_HOST=${host} to go ahead.`);
}

const LOGINS = [
  { id: "admin", name: "Administrator", role: "admin" },
  { id: "manager", name: "Test Manager", role: "manager" },
  { id: "front", name: "Test Front Desk", role: "front_desk" },
  { id: "tech", name: "Test Technician", role: "technician" },
] as const;

const client = postgres(url, { max: 1, prepare: false });
const db = drizzle(client, { schema: s });

async function main() {
  await db.transaction(async (tx) => {
    const branch = await tx.query.branches.findFirst({ where: eq(s.branches.isActive, true), orderBy: asc(s.branches.createdAt) });
    if (!branch) throw new Error("Add a branch first.");
    for (const l of LOGINS) {
      const email = loginEmail(l.id);
      const password = await hashPassword(l.id);
      const existing = await tx.query.users.findFirst({ where: eq(s.users.email, email) });
      if (existing && existing.role !== l.role) throw new Error(`${email} already exists as ${existing.role}. Nothing was changed.`);
      const userId = existing?.id ?? randomUUID();
      if (!existing) {
        await tx.insert(s.users).values({ id: userId, name: l.name, email, role: l.role, branchId: l.role === "admin" ? null : branch.id, emailVerified: true });
        if (l.role !== "admin") await tx.insert(s.userBranches).values({ userId, branchId: branch.id }).onConflictDoNothing();
      }
      const updated = await tx
        .update(s.accounts)
        .set({ password })
        .where(and(eq(s.accounts.userId, userId), eq(s.accounts.providerId, "credential")))
        .returning({ id: s.accounts.id });
      if (!updated.length) await tx.insert(s.accounts).values({ id: randomUUID(), userId, accountId: userId, providerId: "credential", password });
      console.log(`${existing ? "password reset" : "created       "}  ${l.id}  (${l.role})`);
    }
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => client.end());
