-- Add paid_to (for Cash payments: "paid to whom") and support "Online" mode
-- on both customer receivables (payments) and supplier payables (supplier_payments).

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS paid_to TEXT;

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_payment_method_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_payment_method_check
  CHECK (payment_method IN ('Online', 'Cash', 'Bank Transfer', 'UPI', 'Cheque'));

ALTER TABLE public.supplier_payments
  ADD COLUMN IF NOT EXISTS paid_to TEXT;

ALTER TABLE public.supplier_payments
  DROP CONSTRAINT IF EXISTS supplier_payments_payment_method_check;

ALTER TABLE public.supplier_payments
  ADD CONSTRAINT supplier_payments_payment_method_check
  CHECK (payment_method IN (
    'Online',
    'Cash',
    'PhonePe',
    'Google Pay',
    'UPI',
    'Bank Transfer',
    'Cheque'
  ));
