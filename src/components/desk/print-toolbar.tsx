"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

/** A4 minus the 8mm @page margins is 281mm; a little less leaves room for printer rounding. */
const PAGE_PX = (274 * 96) / 25.4;

/** Keep the job sheet on one page: when the content runs long, shrink it just enough (print only). */
function fitToOnePage() {
  const sheet = document.getElementById("job-sheet");
  if (!sheet) return;
  sheet.style.padding = "0"; // measure it the way it prints
  const height = sheet.offsetHeight;
  sheet.style.padding = "";
  if (!height) return;
  sheet.style.setProperty("--sheet-zoom", String(Math.max(0.5, Math.min(1, PAGE_PX / height))));
}

export function PrintToolbar({ ticketId, auto }: { ticketId: string; auto: boolean }) {
  useEffect(() => {
    fitToOnePage();
    void document.fonts.ready.then(fitToOnePage);
    window.addEventListener("beforeprint", fitToOnePage);
    return () => window.removeEventListener("beforeprint", fitToOnePage);
  }, []);

  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => window.print(), 400); // let QR/fonts settle
    return () => clearTimeout(t);
  }, [auto]);

  return (
    <div className="no-print mx-auto mb-6 flex w-[194mm] max-w-full items-center justify-between gap-3 px-1">
      <ButtonLink href={`/desk/tickets/${ticketId}`} variant="ghost" size="sm">
        <ArrowLeft className="size-4" /> Back to job sheet
      </ButtonLink>
      <Button size="sm" onClick={() => window.print()}>
        <Printer className="size-4" /> Print
      </Button>
    </div>
  );
}
