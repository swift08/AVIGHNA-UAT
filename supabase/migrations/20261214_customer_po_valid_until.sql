-- Store the exact contract end date extracted or confirmed from a Customer PO.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_po_valid_until DATE;
