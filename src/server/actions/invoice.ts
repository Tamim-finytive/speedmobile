"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { invoiceSettings } from "@/db/schema";
import { invoiceSchema, withInvoiceDefaults } from "@/lib/invoice";
import { getActor } from "../access";
import type { ActionState } from "./tickets";

export async function saveInvoiceSettings(_prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await getActor("admin");
  let raw: unknown = null;
  try {
    raw = JSON.parse(String(form.get("config") ?? ""));
  } catch {}
  const p = invoiceSchema.safeParse(raw);
  if (!p.success) return { ok: false, message: "Please fix the highlighted fields.", errors: z.flattenError(p.error).fieldErrors };
  const config = withInvoiceDefaults(p.data);
  await db
    .insert(invoiceSettings)
    .values({ id: 1, config, updatedById: actor.id })
    .onConflictDoUpdate({ target: invoiceSettings.id, set: { config, updatedById: actor.id, updatedAt: new Date() } });
  revalidatePath("/settings/invoice");
  return { ok: true, message: "Invoice settings saved." };
}
