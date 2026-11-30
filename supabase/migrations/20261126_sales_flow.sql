-- Sales flow: customer PO / verbal source, optional proforma gate, batch mapping,
-- GST split (CGST+SGST intra-state / IGST inter-state), e-way bill flag, customer PO documents.

-- Documents: allow Customer PO uploads (safe if 20261124_documents.sql hasn't been run yet)
DO $$
BEGIN
  IF to_regclass('public.documents') IS NOT NULL THEN
    ALTER TABLE public.documents DROP CONSTRAINT IF EXISTS documents_category_check;
    ALTER TABLE public.documents
      ADD CONSTRAINT documents_category_check
      CHECK (category IN ('coa', 'purchase_order', 'purchase_invoice', 'sales_invoice', 'customer_po'));
  END IF;
END $$;

-- Orders: source, customer PO reference, optional proforma, batch mapping, stock flag
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS order_source TEXT NOT NULL DEFAULT 'verbal'
    CHECK (order_source IN ('verbal', 'customer_po')),
  ADD COLUMN IF NOT EXISTS customer_po_number TEXT,
  ADD COLUMN IF NOT EXISTS customer_po_date DATE,
  ADD COLUMN IF NOT EXISTS customer_po_document_id TEXT,
  ADD COLUMN IF NOT EXISTS proforma_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS proforma_status TEXT NOT NULL DEFAULT 'Not required'
    CHECK (proforma_status IN ('Not required', 'Pending', 'Sent', 'Paid')),
  ADD COLUMN IF NOT EXISTS proforma_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS proforma_utr TEXT,
  ADD COLUMN IF NOT EXISTS proforma_received_date DATE,
  ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES public.product_batches(id),
  ADD COLUMN IF NOT EXISTS batch_number TEXT,
  ADD COLUMN IF NOT EXISTS stock_deducted BOOLEAN NOT NULL DEFAULT FALSE;

-- Invoices: customer PO ref, place of supply, GST split, e-way bill
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS customer_po_number TEXT,
  ADD COLUMN IF NOT EXISTS place_of_supply TEXT NOT NULL DEFAULT 'Intra-state'
    CHECK (place_of_supply IN ('Intra-state', 'Inter-state')),
  ADD COLUMN IF NOT EXISTS taxable_value NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eway_bill_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS eway_bill_no TEXT;
