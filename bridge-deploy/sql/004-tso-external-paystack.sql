-- The existing paystack_payments ledger is reused for direct TSO Paystack payments.
-- Only invoice_id becomes nullable; hosting and domain rows continue to carry invoice IDs.
ALTER TABLE paystack_payments
  MODIFY COLUMN invoice_id BIGINT(20) UNSIGNED NULL;
