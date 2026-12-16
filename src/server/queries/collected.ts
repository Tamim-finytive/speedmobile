import "server-only";
/**
 * Money actually taken from customers, on the day it was taken:
 *   advances on the day they were recorded (older jobs: the day the job came in),
 *   balances on the day they were paid at the counter.
 * tickets.advance_paid is the running total, so the advance is what is left after counter payments.
 */
import { and, eq, gte, lt, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { payments, tickets } from "@/db/schema";
import type { Period } from "@/lib/period";

export type CollectedMode = "upi" | "cash" | "unknown";

const counter = db
  .select({ ticketId: payments.ticketId, paid: sql<number>`sum(${payments.amount})`.as("paid") })
  .from(payments)
  .groupBy(payments.ticketId)
  .as("counter");
const advance = sql<number>`(${tickets.advancePaid} - coalesce(${counter.paid}, 0))`;
const advanceDay = sql`coalesce(${tickets.advanceAt}, ${tickets.receivedAt})`;

/** `scope` filters on tickets (branches, technician). */
export async function getCollected(scope: SQL | undefined, period: Pick<Period, "from" | "to">) {
  const [advances, balances] = await Promise.all([
    db
      .select({ mode: tickets.advanceMode, total: sql<string>`sum(${advance})::bigint`, count: sql<number>`count(*)::int` })
      .from(tickets)
      .leftJoin(counter, eq(counter.ticketId, tickets.id))
      .where(and(scope, sql`${advance} > 0`, sql`${advanceDay} >= ${period.from.toISOString()}::timestamptz`, sql`${advanceDay} < ${period.to.toISOString()}::timestamptz`))
      .groupBy(tickets.advanceMode),
    db
      .select({ mode: payments.mode, total: sql<string>`sum(${payments.amount})::bigint`, count: sql<number>`count(*)::int` })
      .from(payments)
      .innerJoin(tickets, eq(tickets.id, payments.ticketId))
      .where(and(scope, gte(payments.createdAt, period.from), lt(payments.createdAt, period.to)))
      .groupBy(payments.mode),
  ]);
  const sum = (rows: { total: string }[]) => rows.reduce((a, r) => a + Number(r.total), 0);
  const all = [...advances, ...balances];
  const byMode = (["upi", "cash", "unknown"] as const)
    .map((mode) => {
      const rows = all.filter((r) => (r.mode ?? "unknown") === mode);
      return { mode: mode as CollectedMode, total: sum(rows), count: rows.reduce((a, r) => a + r.count, 0) };
    })
    .filter((m) => m.count > 0);
  return { total: sum(all), advances: sum(advances), balances: sum(balances), byMode };
}
