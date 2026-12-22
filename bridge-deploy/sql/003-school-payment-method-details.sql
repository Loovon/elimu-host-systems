ALTER TABLE school_eligibility_payment_plans
  ADD COLUMN payment_method VARCHAR(32) DEFAULT NULL AFTER payment_status,
  ADD COLUMN payment_details VARCHAR(1500) DEFAULT NULL AFTER payment_method;
