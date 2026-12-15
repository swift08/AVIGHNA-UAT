ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS customer_po_number TEXT,
  ADD COLUMN IF NOT EXISTS customer_po_date DATE;
