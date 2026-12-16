import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintToolbar } from "@/components/desk/print-toolbar";
import { InvoiceSheet } from "@/components/invoice/invoice-sheet";
import { DESK_ROLES } from "@/lib/permissions";
import { getActor, ticketCaps } from "@/server/access";
import { getInvoiceConfig, invoiceDataFor } from "@/server/queries/invoice";
import { getTicketDetail } from "@/server/queries/tickets";

// Reads the session / request on every load, so this segment renders per request.
export const instant = false;
export const metadata: Metadata = { title: "Print invoice", robots: { index: false } };

export default async function InvoicePage({ params, searchParams }: PageProps<"/print/invoice/[id]">) {
  const actor = await getActor(...DESK_ROLES);
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTicketDetail(id);
  if (!t || !(await ticketCaps(actor, t)).print) notFound();
  const [config, data] = await Promise.all([getInvoiceConfig(), invoiceDataFor(t)]);

  return (
    <div className="min-h-full bg-canvas py-8 print:bg-white print:py-0">
      <PrintToolbar ticketId={t.id} auto={sp.auto === "1"} />
      <InvoiceSheet id="job-sheet" d={data} c={config} className="mx-auto shadow-lift print:w-auto print:px-0 print:py-0 print:shadow-none print:[zoom:var(--sheet-zoom,1)]" />
    </div>
  );
}
