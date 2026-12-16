import "server-only";
import QRCode from "qrcode";
import { db } from "@/db";
import { appUrl } from "@/lib/app-url";
import { withInvoiceDefaults, type InvoiceData } from "@/lib/invoice";
import { inlineIssues } from "@/lib/issues";
import { PUBLIC_STATUS_LABEL, SERVICE_TYPE_LABEL, STAGE_TO_PUBLIC, jobSheetToSlug } from "@/lib/job-sheet";
import { paymentText } from "@/lib/payment";
import { termsFor } from "@/lib/terms";
import { fmtDate, fmtDateTime } from "@/lib/utils";
import { branchAddress, branchTitle } from "./branches";
import type { TicketDetail } from "./tickets";

export async function getInvoiceConfig() {
  return withInvoiceDefaults((await db.query.invoiceSettings.findFirst())?.config);
}

/** Never includes the device passcode, pattern or account: this page goes to the customer. */
export async function invoiceDataFor(t: TicketDetail): Promise<InvoiceData> {
  const url = `${appUrl()}/status/${jobSheetToSlug(t.jobSheetNo)}?k=${t.statusKey}`;
  const phones = [t.branch.phone, t.branch.altPhone].filter(Boolean).join(" / ");
  return {
    headerTitle: branchTitle(t.branch),
    address: branchAddress(t.branch),
    contact: [phones && `Mobile: ${phones}`, `Website: ${t.branch.website ?? "speedmobileservice.in"}`].filter(Boolean).join(" · "),
    qrSvg: await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff00" } }),
    // Fixed for a given job, so a reprint carries the same date.
    date: fmtDateTime(t.deliveredAt ?? t.paidAt ?? t.receivedAt),
    jobSheetNo: t.jobSheetNo,
    invoiceNo: t.invoiceNo ?? t.jobSheetNo,
    serviceType: SERVICE_TYPE_LABEL[t.serviceType],
    expectedDelivery: t.expectedDeliveryAt ? fmtDate(t.expectedDeliveryAt) : "",
    customer: { name: t.customer.name, mobile: t.customer.mobile },
    device: { brand: t.brand, type: t.deviceType, model: t.model, serial: t.serialNumber ?? "Nil" },
    estimatedCost: t.estimatedCost,
    total: t.finalAmount ?? t.estimatedCost,
    paid: t.advancePaid,
    paymentMode: [...(t.advanceMode ? [paymentText(t.advanceMode, t.advanceReference)] : []), ...t.payments.map((p) => paymentText(p.mode, p.reference))].join(", "),
    status: PUBLIC_STATUS_LABEL[STAGE_TO_PUBLIC[t.stage]],
    location: t.branch.name,
    technician: t.assignedTechnician?.name ?? "",
    comment: t.events.find((e) => e.type === "remark" && e.visibility === "customer")?.body ?? "",
    checklist: t.preRepairChecklist.map((c) => ({ label: c.label, result: c.result })),
    configuration: t.productConfiguration ?? "",
    condition: inlineIssues(t.condition) || "",
    warranty: t.warrantyMonths ? `${t.warrantyMonths} month${t.warrantyMonths === 1 ? "" : "s"}${t.warrantyNotes ? `, ${t.warrantyNotes}` : ""}` : "",
    parts: t.parts.map((p) => ({ name: p.name, quantity: p.quantity, unitPrice: p.unitPrice })),
    problem: inlineIssues(t.problemReported) || "",
    branchTerms: termsFor(t.branch.termsText),
  };
}
