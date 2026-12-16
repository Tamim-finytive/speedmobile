import type { Metadata } from "next";
import { InvoiceSettingsForm } from "@/components/invoice/invoice-settings-form";
import { PageHeader } from "@/components/ui/card";
import { getActor } from "@/server/access";
import { getInvoiceConfig } from "@/server/queries/invoice";

// Reads the session / request on every load, so this segment renders per request.
export const instant = false;
export const metadata: Metadata = { title: "Invoice" };

export default async function InvoiceSettingsPage() {
  await getActor("admin");
  const config = await getInvoiceConfig();
  return (
    <>
      <PageHeader eyebrow="Settings" title="Invoice" description="Choose what prints on the invoice and what each line is called. Applies to every branch; the address and phone come from each branch." />
      <InvoiceSettingsForm initial={config} />
    </>
  );
}
