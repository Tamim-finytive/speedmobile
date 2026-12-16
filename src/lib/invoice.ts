import { z } from "zod";

/**
 * Printed invoice: which rows show, what they are called, and the fixed wording.
 * Plain module: the settings form (browser) and the print page (server) both use it.
 * Order here is the order on paper, following the shop's own paper invoice.
 */
export const INVOICE_FIELDS = [
  { key: "logo", label: "Logo", on: false, fixed: true },
  { key: "qr", label: "Scan this to check status", on: true },
  { key: "serviceType", label: "Service type", on: true },
  { key: "expectedDelivery", label: "Expected Delivery Date", on: true },
  { key: "serialNumber", label: "Serial Number", on: true },
  { key: "invoiceNo", label: "Invoice No.", on: true },
  { key: "estimatedCost", label: "Estimated Cost", on: true },
  { key: "partsUsed", label: "Parts used", on: true },
  { key: "total", label: "Total Amount", on: true },
  { key: "paid", label: "Amount Paid", on: true },
  { key: "paymentMode", label: "Payment Mode", on: true },
  { key: "balance", label: "Balance Due", on: true },
  { key: "status", label: "Status", on: true },
  { key: "location", label: "Location", on: true },
  { key: "technician", label: "Technician", on: true },
  { key: "comment", label: "Comment by technician", on: true },
  { key: "checklist", label: "Pre Repair Checklist", on: true },
  { key: "configuration", label: "Product Configuration", on: true },
  { key: "condition", label: "Condition Of The Product", on: true },
  { key: "warranty", label: "Warranty details", on: true },
  { key: "problem", label: "Problem Reported By The Customer", on: true },
  { key: "terms", label: "Terms & Conditions", on: true },
  { key: "customerSignature", label: "Customer signature", on: true },
  { key: "authorizedSignature", label: "Authorized signature", on: true },
] as const satisfies readonly { key: string; label: string; on: boolean; fixed?: boolean }[];

export type InvoiceFieldKey = (typeof INVOICE_FIELDS)[number]["key"];
type FieldSetting = { show: boolean; label: string };

export type InvoiceConfig = {
  title: string;
  fields: Record<InvoiceFieldKey, FieldSetting>;
  /** Print each part's price next to its name. */
  partPrices: boolean;
  gstin: string;
  /** GST %, already inside the price. 0 = no tax lines. */
  gstRate: number;
  /** One per line; blank = the branch's job sheet terms. */
  terms: string;
  footer: string;
};

const defaultFields = () => Object.fromEntries(INVOICE_FIELDS.map((f) => [f.key, { show: f.on, label: f.label }])) as InvoiceConfig["fields"];

export const DEFAULT_INVOICE: InvoiceConfig = { title: "Invoice", fields: defaultFields(), partPrices: false, gstin: "", gstRate: 0, terms: "", footer: "" };

export const GST_RATES = [0, 5, 18, 40] as const;

export const invoiceSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(40, "40 characters at most."),
  fields: z.record(z.string(), z.object({ show: z.boolean(), label: z.string().trim().max(60, "60 characters at most.") })),
  partPrices: z.boolean(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => !v || /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), "Enter the 15-character GSTIN, or leave it blank."),
  gstRate: z.number().refine((v) => (GST_RATES as readonly number[]).includes(v), "Choose a GST rate."),
  terms: z.string().trim().max(4000, "Too long."),
  footer: z.string().trim().max(300, "300 characters at most."),
});

/** Saved settings over the defaults, so fields added later still appear and blank labels fall back. */
export function withInvoiceDefaults(saved: unknown): InvoiceConfig {
  const s = (saved ?? {}) as Partial<InvoiceConfig>;
  const fields = defaultFields();
  for (const f of INVOICE_FIELDS) {
    const v = s.fields?.[f.key];
    if (v) fields[f.key] = { show: !!v.show, label: v.label?.trim() || f.label };
  }
  return { ...DEFAULT_INVOICE, ...s, fields };
}

/** Split a GST-inclusive amount (paise) into taxable value + CGST + SGST; the three always add up to the total. */
export function gstBreakup(total: number, rate: number) {
  const taxable = Math.round((total * 100) / (100 + rate));
  const cgst = Math.floor((total - taxable) / 2);
  return { taxable, cgst, sgst: total - taxable - cgst };
}

/** Everything the sheet prints, already formatted where the format matters. Amounts in paise. */
export type InvoiceData = {
  headerTitle: string;
  address: string;
  contact: string;
  qrSvg: string;
  date: string;
  jobSheetNo: string;
  invoiceNo: string;
  serviceType: string;
  expectedDelivery: string;
  customer: { name: string; mobile: string };
  device: { brand: string; type: string; model: string; serial: string };
  estimatedCost: number | null;
  total: number | null;
  paid: number;
  paymentMode: string;
  status: string;
  location: string;
  technician: string;
  comment: string;
  checklist: { label: string; result: string }[];
  configuration: string;
  condition: string;
  warranty: string;
  parts: { name: string; quantity: number; unitPrice: number | null }[];
  problem: string;
  branchTerms: string[];
};

/** Made-up job for the preview in Settings. */
export const SAMPLE_INVOICE: InvoiceData = {
  headerTitle: "iPhone & iPad Repairs",
  address: "Your branch address, Chennai, Tamil Nadu 600000",
  contact: "Mobile: 90000 00000 · Website: speedmobileservice.in",
  qrSvg: "",
  date: "07-12-2026 13:49",
  jobSheetNo: "TBM-12-2026-0007",
  invoiceNo: "TBM-12-2026-0007",
  serviceType: "Carry in",
  expectedDelivery: "09-12-2026",
  customer: { name: "Sample Customer", mobile: "90000 00001" },
  device: { brand: "Apple", type: "iPhone", model: "13", serial: "Nil" },
  estimatedCost: 450000,
  total: 420000,
  paid: 420000,
  paymentMode: "UPI · Ref 123456789012",
  status: "Delivered",
  location: "Tambaram",
  technician: "Sample Technician",
  comment: "Battery replaced and tested",
  checklist: ["Touch", "Face ID", "Main Camera", "Front Camera", "Speaker", "Mic", "Charging", "Receiver"].map((label, i) => ({ label, result: i === 1 ? "not_working" : i === 2 ? "not_tested" : "working" })),
  configuration: "128 GB, Blue",
  condition: "Minor scratches",
  warranty: "3 months",
  parts: [{ name: "iPhone 13 Battery", quantity: 1, unitPrice: 320000 }],
  problem: "Battery drains fast",
  branchTerms: ["Your branch's terms & conditions print here."],
};
