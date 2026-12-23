-- Reuse the established Paystack ledger for invoice-free TSO instalments.
-- Preserve the production invoice ID's exact unsigned BIGINT type.
ALTER TABLE paystack_payments
  MODIFY COLUMN invoice_id BIGINT(20) UNSIGNED NULL,
  ADD COLUMN payment_notification_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  ADD COLUMN payment_notification_registrations_sent TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN payment_notification_other_services_sent TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN payment_notification_last_error VARCHAR(500) DEFAULT NULL;
