-- Tally-style e-Way Bill details on sales invoices (captured at raise).
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS eway_details JSONB;

COMMENT ON COLUMN public.invoices.eway_details IS
  'Tally-like e-way bill payload: billDate, transporter, vehicle, distance, places, etc.';
