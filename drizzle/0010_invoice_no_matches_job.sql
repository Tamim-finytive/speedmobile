-- Invoice No. is now the job sheet number, set when the job is created.
-- Fill in jobs that never had one; numbers already issued to customers stay as they are.
UPDATE "tickets" t SET "invoice_no" = t."job_sheet_no"
WHERE t."invoice_no" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "tickets" o WHERE o."invoice_no" = t."job_sheet_no");
