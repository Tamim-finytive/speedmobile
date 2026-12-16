import { gstBreakup, type InvoiceConfig, type InvoiceData, type InvoiceFieldKey } from "@/lib/invoice";
import { cn, formatINR } from "@/lib/utils";

const money = (p: number | null) => formatINR(p, { decimals: true });

/** The printed invoice, laid out like the shop's paper one. Used by the print page and the Settings preview. */
export function InvoiceSheet({ d, c, id, className }: { d: InvoiceData; c: InvoiceConfig; id?: string; className?: string }) {
  const on = (k: InvoiceFieldKey) => c.fields[k].show;
  const label = (k: InvoiceFieldKey) => c.fields[k].label;
  const gst = c.gstRate > 0 && d.total != null ? gstBreakup(d.total, c.gstRate) : null;
  const terms = c.terms ? c.terms.split(/\r?\n/).map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").trim()).filter(Boolean) : d.branchTerms;

  type Row = { key: string; label: string; value: React.ReactNode; wide?: boolean };
  const rows: Row[] = [];
  const add = (k: InvoiceFieldKey, value: React.ReactNode, wide?: boolean) => on(k) && rows.push({ key: k, label: label(k), value, wide });

  add("invoiceNo", d.invoiceNo);
  add("estimatedCost", money(d.estimatedCost));
  add(
    "partsUsed",
    d.parts.map((p, i) => (
      <div key={i} className="flex justify-between gap-3">
        <span>{p.name}{p.quantity > 1 ? ` × ${p.quantity}` : ""}</span>
        {c.partPrices && p.unitPrice != null && <span className="tabular-nums">{money(p.unitPrice * p.quantity)}</span>}
      </div>
    )),
  );
  if (gst) {
    const half = c.gstRate / 2;
    rows.push(
      { key: "taxable", label: "Taxable Value", value: money(gst.taxable) },
      { key: "cgst", label: `CGST ${half}%`, value: money(gst.cgst) },
      { key: "sgst", label: `SGST ${half}%`, value: money(gst.sgst) },
    );
  }
  add("total", <strong>{money(d.total)}{gst ? " (incl. GST)" : ""}</strong>);
  add("paid", money(d.paid));
  add("paymentMode", d.paymentMode);
  add("balance", <strong>{d.total == null ? "—" : money(Math.max(0, d.total - d.paid))}</strong>);
  add("status", d.status);
  add("location", d.location);
  add("technician", d.technician);
  add("comment", d.comment);
  add(
    "checklist",
    <ul>
      {d.checklist.map((x) => (
        <li key={x.label} className="flex items-center gap-1.5 leading-[1.35]">
          <span className="grid size-[9px] shrink-0 place-items-center border border-black text-[7px] font-bold leading-none">
            {x.result === "working" ? "✓" : x.result === "not_working" ? "✕" : ""}
          </span>
          {x.label}
        </li>
      ))}
    </ul>,
  );
  add("configuration", d.configuration, true);
  add("condition", d.condition, true);
  add("warranty", d.warranty);
  add("problem", d.problem, true);
  add("terms", terms.length ? <ol className="mt-0.5 list-decimal pl-4 text-[8.6px] font-normal leading-[1.4]">{terms.map((t, i) => <li key={i}>{t}</li>)}</ol> : "", true);

  const cell = "border border-neutral-400 px-2 py-[4px] align-top text-left font-normal";
  const signatures = (["customerSignature", "authorizedSignature"] as const).filter(on);
  const heads = [on("serviceType") && ([label("serviceType"), d.serviceType] as const), ["Job sheet number", d.jobSheetNo] as const].filter((x) => !!x);

  return (
    <article id={id} className={cn("w-[194mm] bg-white px-[9mm] py-[8mm] text-[10.5px] leading-snug text-black", className)}>
      <header className="flex items-start justify-between gap-6">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {on("logo") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/brand/speed-logo-alt.png" alt="Speed Mobiles" className="h-[14mm] w-auto" />
          )}
          <div className="max-w-[105mm] text-center">
            <p className="text-[17px] font-bold">{d.headerTitle}</p>
            {d.address && <p>{d.address}</p>}
            <p>{d.contact}</p>
            {c.gstin && <p className="font-semibold">GSTIN: {c.gstin}</p>}
          </div>
        </div>
        {on("qr") && (
          <div className="flex shrink-0 flex-col items-center">
            {d.qrSvg ? (
              <div className="size-[21mm]" dangerouslySetInnerHTML={{ __html: d.qrSvg }} />
            ) : (
              <div className="grid size-[21mm] place-items-center border border-dashed border-neutral-400 text-[9px] text-neutral-500">QR code</div>
            )}
            <p className="mt-1 text-[9px]">{label("qr")}</p>
          </div>
        )}
      </header>

      <h1 className="my-2 text-center text-[14px] font-bold uppercase tracking-[0.08em]">{c.title}</h1>

      <table className="w-full table-fixed border-collapse">
        <colgroup>
          <col className="w-[29%]" />
          <col className="w-[36%]" />
          <col className="w-[35%]" />
        </colgroup>
        <tbody>
          <tr className="bg-neutral-100 print:[print-color-adjust:exact]">
            <td className={cell}><B>Date</B> {d.date}</td>
            <td className={cell} colSpan={on("expectedDelivery") ? 1 : 2}>
              {heads.map(([k, v]) => <p key={k}><B>{k}</B> {v}</p>)}
            </td>
            {on("expectedDelivery") && <td className={cell}><B>{label("expectedDelivery")}</B> {d.expectedDelivery}</td>}
          </tr>
          <tr>
            <td className={cell} colSpan={2}>
              <B>Customer</B>
              <p>{d.customer.name}</p>
              <p className="mt-1">Mobile: {d.customer.mobile}</p>
            </td>
            <td className={cell}>
              <p><B>Brand</B> {d.device.brand}</p>
              <p><B>Device</B> {d.device.type}</p>
              <p><B>Device Model</B> {d.device.model}</p>
              {on("serialNumber") && <p><B>{label("serialNumber")}</B> {d.device.serial}</p>}
            </td>
          </tr>
          {rows.map((r, i) => (
            <tr key={r.key} className={cn("break-inside-avoid", i % 2 === 0 && "bg-neutral-100 print:[print-color-adjust:exact]")}>
              {r.wide ? (
                <td className={cell} colSpan={3}><B>{r.label}</B> {r.value}</td>
              ) : (
                <>
                  <td className={cell} colSpan={2}><B>{r.label}</B></td>
                  <td className={cell}>{r.value}</td>
                </>
              )}
            </tr>
          ))}
          {signatures.length > 0 && (
            <tr className="break-inside-avoid">
              {signatures.map((k, i) => (
                <td key={k} className={cn(cell, "h-[15mm]")} colSpan={signatures.length === 1 ? 3 : i === 0 ? 2 : 1}><B>{label(k)}</B></td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
      {c.footer && <p className="mt-3 whitespace-pre-line text-center text-[10px]">{c.footer}</p>}
    </article>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <span className="font-bold">{children}:</span>;
