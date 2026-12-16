"use client";

import { useState } from "react";
import { ActionForm, SubmitButton, useFieldErrors } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { DEFAULT_INVOICE, GST_RATES, INVOICE_FIELDS, SAMPLE_INVOICE, withInvoiceDefaults, type InvoiceConfig, type InvoiceFieldKey } from "@/lib/invoice";
import { saveInvoiceSettings } from "@/server/actions/invoice";
import { InvoiceSheet } from "./invoice-sheet";

export function InvoiceSettingsForm({ initial }: { initial: InvoiceConfig }) {
  const [c, setC] = useState(initial);
  const set = (patch: Partial<InvoiceConfig>) => setC((p) => ({ ...p, ...patch }));
  const setField = (k: InvoiceFieldKey, patch: Partial<{ show: boolean; label: string }>) =>
    setC((p) => ({ ...p, fields: { ...p.fields, [k]: { ...p.fields[k], ...patch } } }));

  return (
    <ActionForm action={saveInvoiceSettings} className="flex flex-col gap-6">
      <input type="hidden" name="config" value={JSON.stringify(c)} />
      <section className="overflow-hidden rounded-3xl border border-line/80 bg-surface p-6 shadow-soft">
        <h2 className="text-[16px] font-semibold">Preview</h2>
        <p className="mb-4 mt-0.5 text-[13px] text-muted">Sample job. Changes show here as you type and apply once you save.</p>
        <div className="overflow-x-auto rounded-2xl bg-canvas p-4">
          <InvoiceSheet d={SAMPLE_INVOICE} c={withInvoiceDefaults(c)} className="mx-auto shadow-lift [zoom:0.85]" />
        </div>
      </section>

      <Wording c={c} set={set} />

      <section className="rounded-3xl border border-line/80 bg-surface p-6 shadow-soft">
        <h2 className="text-[16px] font-semibold">Lines on the invoice</h2>
        <p className="mb-4 mt-0.5 text-[13px] text-muted">Untick a line to hide it. Edit the text to rename it; clear it to go back to the standard name.</p>
        <div className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
          {INVOICE_FIELDS.map((f) => (
            <div key={f.key} className="flex items-center gap-3">
              <input type="checkbox" aria-label={`Show ${f.label}`} checked={c.fields[f.key].show} onChange={(e) => setField(f.key, { show: e.target.checked })} className="size-4 shrink-0 accent-[#1d1d1f]" />
              {"fixed" in f ? (
                <span className="flex h-10 items-center text-[14px]">{f.label}</span>
              ) : (
                <Input aria-label={`Name for ${f.label}`} value={c.fields[f.key].label} placeholder={f.label} maxLength={60} disabled={!c.fields[f.key].show} onChange={(e) => setField(f.key, { label: e.target.value })} />
              )}
            </div>
          ))}
        </div>
        <label className="mt-5 flex w-fit cursor-pointer items-center gap-2.5 border-t border-line pt-4 text-[14px]">
          <input type="checkbox" checked={c.partPrices} onChange={(e) => set({ partPrices: e.target.checked })} className="size-4 accent-[#1d1d1f]" />
          Show the price of each part
        </label>
      </section>

      <div className="flex items-center justify-end gap-4">
        <button type="button" onClick={() => setC(DEFAULT_INVOICE)} className="text-[13px] text-muted hover:text-ink">Reset to standard</button>
        <SubmitButton size="lg" pendingText="Saving…">Save invoice</SubmitButton>
      </div>
    </ActionForm>
  );
}

function Wording({ c, set }: { c: InvoiceConfig; set: (p: Partial<InvoiceConfig>) => void }) {
  const e = useFieldErrors();
  return (
    <section className="rounded-3xl border border-line/80 bg-surface p-6 shadow-soft">
      <h2 className="mb-4 text-[16px] font-semibold">Title, GST and wording</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Title" htmlFor="inv-title" error={e.title}>
          <Input id="inv-title" value={c.title} maxLength={40} onChange={(x) => set({ title: x.target.value })} />
        </Field>
        <Field label="GSTIN" htmlFor="inv-gstin" error={e.gstin} hint="Leave blank if not registered.">
          <Input id="inv-gstin" value={c.gstin} maxLength={15} className="font-mono uppercase" onChange={(x) => set({ gstin: x.target.value.toUpperCase() })} />
        </Field>
        <Field label="GST in the price" htmlFor="inv-rate" error={e.gstRate} hint="Splits the total into taxable value, CGST and SGST. The total stays the same.">
          <Select id="inv-rate" value={c.gstRate} onChange={(x) => set({ gstRate: Number(x.target.value) })}>
            {GST_RATES.map((r) => <option key={r} value={r}>{r ? `${r}%` : "No GST lines"}</option>)}
          </Select>
        </Field>
        <Field label="Terms & conditions" htmlFor="inv-terms" error={e.terms} hint="One per line. Leave blank to use each branch's job sheet terms." className="sm:col-span-3">
          <Textarea id="inv-terms" value={c.terms} onChange={(x) => set({ terms: x.target.value })} />
        </Field>
        <Field label="Footer note" htmlFor="inv-footer" error={e.footer} hint="Optional, e.g. a thank-you line." className="sm:col-span-3">
          <Input id="inv-footer" value={c.footer} maxLength={300} onChange={(x) => set({ footer: x.target.value })} />
        </Field>
      </div>
    </section>
  );
}
