ALTER TABLE school_eligibility_applications
  ADD COLUMN package VARCHAR(20) NULL AFTER contact_role;

CREATE TABLE IF NOT EXISTS school_eligibility_payment_plans (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  application_reference VARCHAR(40) NOT NULL,
  client_id BIGINT UNSIGNED NOT NULL,
  package VARCHAR(20) NOT NULL,
  payment_plan VARCHAR(20) NOT NULL,
  payment_preference VARCHAR(20) NOT NULL,
  installment_amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
  invoice_id BIGINT UNSIGNED DEFAULT NULL,
  payment_reference VARCHAR(100) DEFAULT NULL,
  notification_status VARCHAR(20) NOT NULL DEFAULT 'pending',
  notification_registrations_sent TINYINT(1) NOT NULL DEFAULT 0,
  notification_other_services_sent TINYINT(1) NOT NULL DEFAULT 0,
  notification_sent_at DATETIME DEFAULT NULL,
  notification_last_error VARCHAR(500) DEFAULT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_school_payment_application (application_reference),
  UNIQUE KEY uq_school_payment_reference (payment_reference),
  KEY idx_school_payment_client (client_id),
  KEY idx_school_payment_status (payment_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
