<?php
/**
 * ElimuHost TSO payment-plan and notification actions.
 * PHP 7.2 compatible. Included only by the authenticated private bridge.
 *
 * Required shared functions: getDatabaseConnection(), respond().
 * Required existing eligibility helpers: elimuEligibilityReply(),
 * elimuEligibilityFail(), elimuEligibilityGetApp().
 */
if (!isset($action) || !isset($params) || !is_array($params)) {
    return;
}

function elimuTsoPaymentReply($status, $data) {
    respond($status, $data);
    exit;
}

function elimuTsoPaymentFail($status, $message) {
    elimuTsoPaymentReply($status, array('success' => false, 'message' => $message));
}

function elimuTsoPaymentPlanSave($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    $package = isset($params['package']) ? (string)$params['package'] : '';
    $plan = isset($params['payment_plan']) ? (string)$params['payment_plan'] : '';
    $preference = isset($params['payment_preference']) ? (string)$params['payment_preference'] : '';
    $amount = isset($params['installment_amount']) ? (float)$params['installment_amount'] : 0;
    $currency = isset($params['currency']) ? strtoupper((string)$params['currency']) : '';
    $paymentMethod = isset($params['payment_method']) ? trim((string)$params['payment_method']) : '';
    $paymentDetails = isset($params['payment_details']) ? trim((string)$params['payment_details']) : '';
    if (!in_array($paymentMethod, array('', 'not_available', 'mpesa', 'bank_transfer', 'cheque', 'cash', 'other', 'card', 'mobile_money'), true) || strlen($paymentDetails) > 1500) {
        elimuTsoPaymentFail(400, 'Invalid preferred payment details');
    }

    if ($clientId <= 0 || !preg_match('/^ELU-[A-F0-9]{16}$/', $reference) ||
        !in_array($package, array('core','growth','excellence','to_be_confirmed'), true) ||
        !in_array($plan, array('annual','termly','monthly'), true) ||
        !in_array($preference, array('pay_now','arrange_later'), true) ||
        $currency !== 'KES' || !is_finite($amount) || ($package === 'to_be_confirmed' ? ($amount != 0 || $preference !== 'arrange_later') : $amount <= 0)) {
        elimuTsoPaymentFail(400, 'Invalid TSO payment-plan details');
    }

    $annual = array('core' => 35000, 'growth' => 50000, 'excellence' => 75000);
    $divisor = $plan === 'annual' ? 1 : ($plan === 'termly' ? 3 : 12);
    $expected = $package === 'to_be_confirmed' ? 0 : round(($annual[$package] / $divisor) / 100) * 100;
    if (abs($amount - $expected) > 0.01) {
        elimuTsoPaymentFail(400, 'The payment amount does not match the selected TSO package and plan');
    }

    try {
        $pdo = getDatabaseConnection();
        $app = elimuEligibilityGetApp($pdo, $reference, $clientId, true);
        if (!$app || !in_array($app['status'], array('draft','more_information_required','submitted'), true)) {
            elimuTsoPaymentFail(409, 'The application cannot be updated in its current state');
        }

        $existing = $pdo->prepare(
            'SELECT invoice_id, payment_reference, payment_status, package, payment_plan, payment_preference
             FROM school_eligibility_payment_plans
             WHERE application_reference = :reference AND client_id = :client_id FOR UPDATE'
        );
        $existing->execute(array(':reference' => $reference, ':client_id' => $clientId));
        $existingPlan = $existing->fetch(PDO::FETCH_ASSOC);
        if ($existingPlan && (!empty($existingPlan['invoice_id']) || !empty($existingPlan['payment_reference'])) &&
            ($existingPlan['package'] !== $package || $existingPlan['payment_plan'] !== $plan ||
             $existingPlan['payment_preference'] !== $preference) &&
            $existingPlan['payment_status'] !== 'paid') {
            elimuTsoPaymentFail(409, 'An invoice or payment attempt already exists for this application. Contact ElimuHost to change the billing schedule safely.');
        }

        $stmt = $pdo->prepare(
            "INSERT INTO school_eligibility_payment_plans
                (application_reference, client_id, package, payment_plan, payment_preference,
                 installment_amount, currency, payment_status, payment_method, payment_details, created_at, updated_at)
             VALUES
                (:reference, :client_id, :package, :plan, :preference,
                 :amount, 'KES', :payment_status, :payment_method, :payment_details, UTC_TIMESTAMP(), UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE
                package = VALUES(package),
                payment_plan = VALUES(payment_plan),
                payment_preference = VALUES(payment_preference),
                installment_amount = VALUES(installment_amount),
                payment_status = IF(payment_status = 'paid', payment_status, VALUES(payment_status)),
                payment_method = VALUES(payment_method),
                payment_details = VALUES(payment_details),
                updated_at = UTC_TIMESTAMP()"
        );
        $stmt->execute(array(
            ':reference' => $reference,
            ':client_id' => $clientId,
            ':package' => $package,
            ':plan' => $plan,
            ':preference' => $preference,
            ':amount' => number_format($expected, 0, '.', ''),
            ':payment_status' => $preference === 'pay_now' ? 'pending' : 'arrange_later',
            ':payment_method' => $paymentMethod,
            ':payment_details' => $paymentDetails
        ));

        elimuTsoPaymentReply(200, array('success' => true, 'data' => array('saved' => true)));
    } catch (Exception $e) {
        error_log('ElimuHost TSO payment-plan save failed: ' . $e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to save the TSO payment plan');
    }
}

function elimuTsoPaymentGetPlan($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    if ($clientId <= 0 || !preg_match('/^ELU-[A-F0-9]{16}$/', $reference)) {
        elimuTsoPaymentFail(400, 'Invalid payment-plan lookup');
    }
    try {
        $pdo = getDatabaseConnection();
        $app = elimuEligibilityGetApp($pdo, $reference, $clientId, false);
        if (!$app) elimuTsoPaymentFail(404, 'Application not found');
        $stmt = $pdo->prepare(
            'SELECT package, payment_plan, payment_preference, installment_amount, currency,
                    payment_status, payment_method, payment_details,
                    invoice_id, payment_reference, notification_status
             FROM school_eligibility_payment_plans
             WHERE application_reference=:reference AND client_id=:client_id LIMIT 1'
        );
        $stmt->execute(array(':reference'=>$reference, ':client_id'=>$clientId));
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) elimuTsoPaymentFail(404, 'Payment plan not found');
        elimuTsoPaymentReply(200, array('success'=>true, 'data'=>$row));
    } catch (Exception $e) {
        error_log('ElimuHost TSO payment-plan lookup failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to retrieve payment plan');
    }
}

function elimuTsoPaymentUpdateApplication($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    $fields = array(
        'school_name' => array('school_name', 180),
        'registration_number' => array('registration_number', 100),
        'school_email' => array('school_email', 180),
        'school_phone' => array('school_phone', 40),
        'school_type' => array('school_type', 30),
        'county' => array('county', 80),
        'contact_name' => array('contact_name', 120),
        'contact_role' => array('contact_role', 100)
    );
    if ($clientId <= 0 || !preg_match('/^ELU-[A-F0-9]{16}$/', $reference)) {
        elimuTsoPaymentFail(400, 'Invalid application update details');
    }
    $values = array();
    foreach ($fields as $input => $spec) {
        $value = isset($params[$input]) ? trim((string)$params[$input]) : '';
        if ($value === '' || strlen($value) > $spec[1]) {
            elimuTsoPaymentFail(400, 'Please complete all required school and contact fields');
        }
        $values[$spec[0]] = $value;
    }
    if (!filter_var($values['school_email'], FILTER_VALIDATE_EMAIL) ||
        !in_array($values['school_type'], array('public','private','faith_based','other'), true)) {
        elimuTsoPaymentFail(400, 'Invalid school email or category');
    }
    try {
        $pdo = getDatabaseConnection();
        $app = elimuEligibilityGetApp($pdo, $reference, $clientId, true);
        if (!$app || !in_array($app['status'], array('draft','more_information_required','submitted'), true)) {
            elimuTsoPaymentFail(409, 'This application cannot be edited in its current state');
        }
        $set = array();
        $bind = array(':id' => $app['id']);
        foreach ($values as $key => $value) {
            $set[] = $key . ' = :' . $key;
            $bind[':' . $key] = $value;
        }
        $stmt = $pdo->prepare(
            'UPDATE school_eligibility_applications SET ' . implode(', ', $set) .
            ', updated_at = UTC_TIMESTAMP() WHERE id = :id'
        );
        $stmt->execute($bind);
        $resetNotice = $pdo->prepare(
            "UPDATE school_eligibility_payment_plans
             SET notification_status='pending', notification_registrations_sent=0,
                 notification_other_services_sent=0, notification_sent_at=NULL,
                 notification_last_error=NULL, updated_at=UTC_TIMESTAMP()
             WHERE application_reference=:reference AND client_id=:client_id"
        );
        $resetNotice->execute(array(':reference'=>$reference, ':client_id'=>$clientId));
        elimuTsoPaymentReply(200, array('success'=>true, 'data'=>array('updated'=>true)));
    } catch (Exception $e) {
        error_log('ElimuHost school application update failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to update the school application');
    }
}

function elimuTsoPaymentAttachInvoice($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    $invoiceId = isset($params['invoice_id']) ? (int)$params['invoice_id'] : 0;
    $paymentReference = isset($params['payment_reference']) ? trim((string)$params['payment_reference']) : '';
    if ($clientId <= 0 || $invoiceId <= 0 ||
        !preg_match('/^ELU-[A-F0-9]{16}$/', $reference) ||
        !preg_match('/^EH-[0-9]+-[0-9a-f-]{36}$/i', $paymentReference)) {
        elimuTsoPaymentFail(400, 'Invalid invoice attachment details');
    }
    try {
        $pdo = getDatabaseConnection();
        $app = elimuEligibilityGetApp($pdo, $reference, $clientId, true);
        if (!$app || $app['status'] !== 'submitted') {
            elimuTsoPaymentFail(409, 'Application is not ready for invoice attachment');
        }
        $stmt = $pdo->prepare(
            "UPDATE school_eligibility_payment_plans
             SET invoice_id = :invoice_id, payment_reference = :payment_reference,
                 payment_status = 'pending', updated_at = UTC_TIMESTAMP()
             WHERE application_reference = :reference AND client_id = :client_id
               AND (invoice_id IS NULL OR invoice_id = :same_invoice)
               AND (payment_reference IS NULL OR payment_reference = :same_reference)"
        );
        $stmt->execute(array(
            ':invoice_id' => $invoiceId,
            ':payment_reference' => $paymentReference,
            ':reference' => $reference,
            ':client_id' => $clientId,
            ':same_invoice' => $invoiceId,
            ':same_reference' => $paymentReference
        ));
        if ($stmt->rowCount() === 1) {
            elimuTsoPaymentReply(200, array('success' => true, 'data' => array('updated' => true)));
        }
        $check = $pdo->prepare("SELECT invoice_id, payment_reference FROM school_eligibility_payment_plans WHERE application_reference=:reference AND client_id=:client_id LIMIT 1");
        $check->execute(array(':reference'=>$reference, ':client_id'=>$clientId));
        $row = $check->fetch(PDO::FETCH_ASSOC);
        $same = $row && (int)$row['invoice_id'] === $invoiceId && $row['payment_reference'] === $paymentReference;
        elimuTsoPaymentReply($same ? 200 : 409, array('success'=>$same, 'data'=>array('updated'=>$same)));
    } catch (Exception $e) {
        error_log('ElimuHost TSO invoice attachment failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to attach invoice to school application');
    }
}

function elimuTsoPaymentCompleteVerified($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    $paymentReference = isset($params['payment_reference']) ? trim((string)$params['payment_reference']) : '';
    $transactionId = isset($params['transaction_id']) ? trim((string)$params['transaction_id']) : '';
    if ($clientId <= 0 || !preg_match('/^ELU-[A-F0-9]{16}$/', $reference) ||
        !preg_match('/^EH-[0-9]+-[0-9a-f-]{36}$/i', $paymentReference) ||
        !preg_match('/^[0-9]{1,64}$/', $transactionId)) {
        elimuTsoPaymentFail(400, 'Invalid verified TSO payment details');
    }
    $pdo = null;
    try {
        $pdo = getDatabaseConnection();
        $pdo->beginTransaction();

        $paymentQuery = $pdo->prepare(
            "SELECT reference, invoice_id, client_id, payment_type, order_id, status, paystack_transaction_id
             FROM paystack_payments WHERE reference=:reference FOR UPDATE"
        );
        $paymentQuery->execute(array(':reference'=>$paymentReference));
        $payment = $paymentQuery->fetch(PDO::FETCH_ASSOC);
        if (!$payment || $payment['payment_type'] !== 'tso' || $payment['order_id'] !== null ||
            (int)$payment['client_id'] !== $clientId || $payment['status'] !== 'processing' ||
            ($payment['paystack_transaction_id'] !== null && $payment['paystack_transaction_id'] !== $transactionId)) {
            $pdo->rollBack();
            elimuTsoPaymentFail(409, 'TSO payment ledger is not eligible for completion');
        }

        $planQuery = $pdo->prepare(
            "SELECT invoice_id, payment_reference, payment_status
             FROM school_eligibility_payment_plans
             WHERE application_reference=:application_reference AND client_id=:client_id
             FOR UPDATE"
        );
        $planQuery->execute(array(':application_reference'=>$reference, ':client_id'=>$clientId));
        $plan = $planQuery->fetch(PDO::FETCH_ASSOC);
        if (!$plan || (int)$plan['invoice_id'] !== (int)$payment['invoice_id'] ||
            $plan['payment_reference'] !== $paymentReference ||
            !in_array($plan['payment_status'], array('pending','paid'), true)) {
            $pdo->rollBack();
            elimuTsoPaymentFail(409, 'TSO payment does not match the saved application invoice');
        }

        $updatePayment = $pdo->prepare(
            "UPDATE paystack_payments
             SET status='succeeded', paystack_transaction_id=:transaction_id,
                 paystack_status='success', verified_at=COALESCE(verified_at, UTC_TIMESTAMP()),
                 whmcs_recorded_at=COALESCE(whmcs_recorded_at, UTC_TIMESTAMP()),
                 last_error=NULL, updated_at=UTC_TIMESTAMP()
             WHERE reference=:reference AND payment_type='tso'
               AND client_id=:client_id AND invoice_id=:invoice_id
               AND order_id IS NULL AND status='processing'
               AND (paystack_transaction_id IS NULL OR paystack_transaction_id=:same_transaction)"
        );
        $updatePayment->execute(array(
            ':transaction_id'=>$transactionId,
            ':reference'=>$paymentReference,
            ':client_id'=>$clientId,
            ':invoice_id'=>(int)$payment['invoice_id'],
            ':same_transaction'=>$transactionId
        ));

        $updatePlan = $pdo->prepare(
            "UPDATE school_eligibility_payment_plans
             SET payment_status='paid', updated_at=UTC_TIMESTAMP()
             WHERE application_reference=:application_reference AND client_id=:client_id
               AND payment_reference=:payment_reference"
        );
        $updatePlan->execute(array(
            ':application_reference'=>$reference,
            ':client_id'=>$clientId,
            ':payment_reference'=>$paymentReference
        ));

        if ($updatePayment->rowCount() !== 1 && $payment['status'] !== 'succeeded') {
            $pdo->rollBack();
            elimuTsoPaymentFail(409, 'Could not complete TSO payment ledger');
        }
        $pdo->commit();
        elimuTsoPaymentReply(200, array('success'=>true, 'data'=>array('completed'=>true, 'status'=>'succeeded')));
    } catch (Exception $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        error_log('ElimuHost verified TSO completion failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to complete verified TSO payment');
    }
}

function elimuTsoPaymentMarkPaid($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    $paymentReference = isset($params['payment_reference']) ? trim((string)$params['payment_reference']) : '';
    if ($clientId <= 0 || !preg_match('/^ELU-[A-F0-9]{16}$/', $reference) ||
        !preg_match('/^EH-[0-9]+-[0-9a-f-]{36}$/i', $paymentReference)) {
        elimuTsoPaymentFail(400, 'Invalid TSO payment confirmation');
    }
    try {
        $pdo = getDatabaseConnection();
        $stmt = $pdo->prepare(
            "UPDATE school_eligibility_payment_plans
             SET payment_status='paid', updated_at=UTC_TIMESTAMP()
             WHERE application_reference=:reference AND client_id=:client_id
               AND payment_reference=:payment_reference AND payment_status IN ('pending','paid')"
        );
        $stmt->execute(array(':reference'=>$reference, ':client_id'=>$clientId, ':payment_reference'=>$paymentReference));
        $check = $pdo->prepare("SELECT payment_status FROM school_eligibility_payment_plans WHERE application_reference=:reference AND client_id=:client_id AND payment_reference=:payment_reference LIMIT 1");
        $check->execute(array(':reference'=>$reference, ':client_id'=>$clientId, ':payment_reference'=>$paymentReference));
        $row = $check->fetch(PDO::FETCH_ASSOC);
        $ok = $row && $row['payment_status'] === 'paid';
        elimuTsoPaymentReply($ok ? 200 : 409, array('success'=>$ok, 'data'=>array('updated'=>$ok)));
    } catch (Exception $e) {
        error_log('ElimuHost TSO payment confirmation failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to update TSO payment status');
    }
}

function elimuTsoPaymentNotify($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    if ($clientId <= 0 || !preg_match('/^ELU-[A-F0-9]{16}$/', $reference)) {
        elimuTsoPaymentFail(400, 'Invalid application notification reference');
    }

    try {
        $pdo = getDatabaseConnection();
        $app = elimuEligibilityGetApp($pdo, $reference, $clientId, false);
        if (!$app || $app['status'] !== 'submitted') {
            elimuTsoPaymentFail(409, 'Only submitted applications can be notified');
        }

        $query = $pdo->prepare(
            "SELECT package, payment_plan, payment_preference, installment_amount,
                    currency, payment_status, invoice_id, payment_reference,
                    notification_status, notification_sent_at,
                    notification_registrations_sent, notification_other_services_sent
             FROM school_eligibility_payment_plans
             WHERE application_reference = :reference AND client_id = :client_id LIMIT 1"
        );
        $query->execute(array(':reference' => $reference, ':client_id' => $clientId));
        $plan = $query->fetch(PDO::FETCH_ASSOC);
        if (!$plan) elimuTsoPaymentFail(404, 'Saved TSO payment plan was not found');

        if ($plan['notification_status'] === 'sent' && !empty($plan['notification_sent_at'])) {
            elimuTsoPaymentReply(200, array('success' => true, 'data' => array('sent' => true, 'status' => 'sent', 'already_sent' => true)));
        }

        $docs = $pdo->prepare('SELECT original_filename FROM school_eligibility_documents WHERE application_id = :id ORDER BY id');
        $docs->execute(array(':id' => $app['id']));
        $docNames = $docs->fetchAll(PDO::FETCH_COLUMN);
        $safe = function($value) {
            return str_replace(array("\r", "\n"), ' ', (string)$value);
        };

        $subject = 'New Elimu TSO school application: ' . $reference;
        $lines = array(
            'A school eligibility application has been submitted.',
            '',
            'Application reference: ' . $reference,
            'Review status: ' . $app['status'],
            'Domain requested: ' . $app['domain'],
            'School name: ' . $app['school_name'],
            'Registration / recognition number: ' . $app['registration_number'],
            'Official school email: ' . $app['school_email'],
            'School telephone: ' . $app['school_phone'],
            'School category: ' . $app['school_type'],
            'County: ' . $app['county'],
            'Authorised contact: ' . $app['contact_name'],
            'Contact role: ' . $app['contact_role'],
            'TSO package: ' . ($plan['package'] === 'to_be_confirmed' ? 'To be confirmed with Elimu TSO' : ucfirst($plan['package'])),
            'Payment plan: ' . $plan['payment_plan'],
            'Payment preference: ' . $plan['payment_preference'],
            'Instalment amount: ' . ($plan['package'] === 'to_be_confirmed' ? 'To be confirmed by Elimu TSO' : $plan['currency'] . ' ' . number_format((float)$plan['installment_amount'], 0)),
            'Payment status: ' . $plan['payment_status'],
            'WHMCS invoice: ' . ($plan['invoice_id'] ? '#' . $plan['invoice_id'] : 'Not created'),
            'Paystack reference: ' . ($plan['payment_reference'] ? $plan['payment_reference'] : 'Not initialized'),
            'Supporting documents: ' . (count($docNames) ? implode(', ', $docNames) : 'None uploaded'),
            '',
            'Eligibility review is separate from payment. Do not register the domain or activate the school site until the required review and operational gates have passed.'
        );
        $from = getenv('ELIMUHOST_TSO_FROM_EMAIL');
        if (!$from || !filter_var($from, FILTER_VALIDATE_EMAIL)) {
            $error = 'ELIMUHOST_TSO_FROM_EMAIL is not configured with a valid sender address';
            $pdo->prepare("UPDATE school_eligibility_payment_plans SET notification_status='failed', notification_last_error=:error, updated_at=UTC_TIMESTAMP() WHERE application_reference=:reference")
                ->execute(array(':error' => $error, ':reference' => $reference));
            elimuTsoPaymentReply(200, array('success' => true, 'data' => array('sent' => false, 'status' => 'failed', 'reason' => 'Email sender is not configured')));
        }

        $escape = function($value) {
            return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
        };
        $rows = array(
            'Application reference' => $reference,
            'Review status' => $app['status'],
            'Domain requested' => $app['domain'],
            'School name' => $app['school_name'],
            'Registration / recognition number' => $app['registration_number'],
            'Official school email' => $app['school_email'],
            'School telephone' => $app['school_phone'],
            'School category' => $app['school_type'],
            'County' => $app['county'],
            'Authorised contact' => $app['contact_name'],
            'Contact role' => $app['contact_role'],
            'TSO package' => $plan['package'] === 'to_be_confirmed' ? 'To be confirmed with Elimu TSO' : ucfirst($plan['package']),
            'Payment schedule' => ucfirst($plan['payment_plan']),
            'Payment preference' => $plan['payment_preference'] === 'pay_now' ? 'Pay first instalment now' : 'Arrange payment with Elimu TSO',
            'Preferred payment method' => !empty($plan['payment_method']) ? $plan['payment_method'] : 'Not specified',
            'School payment details / instructions' => !empty($plan['payment_details']) ? $plan['payment_details'] : 'None provided',
            'Instalment amount' => $plan['package'] === 'to_be_confirmed' ? 'To be confirmed by Elimu TSO' : $plan['currency'] . ' ' . number_format((float)$plan['installment_amount'], 0),
            'Payment status' => $plan['payment_status'],
            'WHMCS invoice' => $plan['invoice_id'] ? '#' . $plan['invoice_id'] : 'Not created',
            'Paystack reference' => $plan['payment_reference'] ? $plan['payment_reference'] : 'Not initialized',
            'Supporting documents' => count($docNames) ? implode(', ', $docNames) : 'None uploaded'
        );
        $htmlRows = '';
        foreach ($rows as $label => $value) {
            $htmlRows .= '<tr><th align="left" style="padding:10px 12px;border-bottom:1px solid #e8edf2;color:#526174;font-size:13px;width:38%;">' .
                $escape($label) . '</th><td style="padding:10px 12px;border-bottom:1px solid #e8edf2;color:#172334;font-size:14px;">' .
                $escape($value) . '</td></tr>';
        }
        $body = '<!doctype html><html><body style="margin:0;padding:24px;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;color:#172334;">' .
            '<div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e5eaf0;border-radius:12px;overflow:hidden;">' .
            '<div style="padding:24px 28px;background:#102b46;color:#ffffff;"><div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#c8d7e6;">ElimuHost · Elimu TSO</div>' .
            '<h1 style="margin:10px 0 4px;font-size:22px;color:#ffffff;">New school eligibility application</h1>' .
            '<p style="margin:0;font-size:14px;color:#dbe7f1;">A school application has been submitted for review.</p></div>' .
            '<div style="padding:22px 28px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;">' . $htmlRows . '</table>' .
            '<p style="margin:22px 0 0;padding:14px 16px;background:#f4f7fb;border-radius:8px;color:#526174;font-size:13px;line-height:1.6;">Eligibility review is separate from payment. Do not register the domain or activate the school site until the required review and operational gates have passed.</p>' .
            '</div><div style="padding:16px 28px;border-top:1px solid #e8edf2;color:#7a8796;font-size:12px;">ElimuHost · Automated TSO application notification</div></div></body></html>';
        $headers = array(
            'From: ElimuHost TSO <' . $safe($from) . '>',
            'Reply-To: ' . $safe($from),
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8'
        );
        $recipients = array(
            'registrations' => 'tso-registrations@elimu.co.ke',
            'other_services' => 'tso-other-services@elimu.co.ke'
        );
        $sentAll = true;
        $errors = array();
        foreach ($recipients as $column => $recipient) {
            $sentColumn = 'notification_' . $column . '_sent';
            if ((int)$plan[$sentColumn] === 1) {
                continue;
            }
            $accepted = mail($recipient, $subject, $body, implode("\r\n", $headers));
            if ($accepted) {
                $pdo->prepare("UPDATE school_eligibility_payment_plans SET " . $sentColumn . "=1, updated_at=UTC_TIMESTAMP() WHERE application_reference=:reference")
                    ->execute(array(':reference' => $reference));
            } else {
                $sentAll = false;
                $errors[] = $column;
            }
        }

        if ($sentAll) {
            $pdo->prepare("UPDATE school_eligibility_payment_plans SET notification_status='sent', notification_sent_at=UTC_TIMESTAMP(), notification_last_error=NULL, updated_at=UTC_TIMESTAMP() WHERE application_reference=:reference")
                ->execute(array(':reference' => $reference));
            elimuTsoPaymentReply(200, array('success' => true, 'data' => array('sent' => true, 'status' => 'sent')));
        }

        $error = 'Mail transport did not accept delivery to: ' . implode(', ', $errors);
        $pdo->prepare("UPDATE school_eligibility_payment_plans SET notification_status='partial', notification_last_error=:error, updated_at=UTC_TIMESTAMP() WHERE application_reference=:reference")
            ->execute(array(':error' => $error, ':reference' => $reference));
        elimuTsoPaymentReply(200, array('success' => true, 'data' => array('sent' => false, 'status' => 'partial', 'reason' => 'One or more team notifications require retry')));
    } catch (Exception $e) {
        error_log('ElimuHost TSO application notification failed: ' . $e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to send the TSO application notification');
    }
}


function elimuTsoExternalPaymentCreate($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    $applicationReference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    $amount = isset($params['amount_subunit']) ? (int)$params['amount_subunit'] : 0;
    $currency = isset($params['currency']) ? strtoupper((string)$params['currency']) : '';
    $method = isset($params['payment_method']) ? trim((string)$params['payment_method']) : '';
    if ($clientId <= 0 || !preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i', $reference) ||
        !preg_match('/^ELU-[A-F0-9]{16}$/', $applicationReference) || $amount <= 0 ||
        $currency !== 'KES' || !in_array($method, array('card','mobile_money'), true)) {
        elimuTsoPaymentFail(400, 'Invalid external TSO payment details');
    }
    $pdo = null;
    try {
        $pdo = getDatabaseConnection();
        $pdo->beginTransaction();
        $app = elimuEligibilityGetApp($pdo, $applicationReference, $clientId, true);
        $q = $pdo->prepare("SELECT package, payment_preference, installment_amount, currency, payment_status, payment_reference FROM school_eligibility_payment_plans WHERE application_reference=:app AND client_id=:client FOR UPDATE");
        $q->execute(array(':app'=>$applicationReference, ':client'=>$clientId));
        $plan = $q->fetch(PDO::FETCH_ASSOC);
        if (!$app || $app['status'] !== 'submitted' || !$plan ||
            $plan['payment_preference'] !== 'pay_now' || $plan['currency'] !== 'KES' ||
            (int)round((float)$plan['installment_amount'] * 100) !== $amount ||
            !in_array($plan['payment_status'], array('pending','initialized'), true)) {
            $pdo->rollBack();
            elimuTsoPaymentFail(409, 'The submitted TSO application is not eligible for this payment');
        }
        if (!empty($plan['payment_reference']) && $plan['payment_reference'] !== $reference) {
            $pdo->rollBack();
            elimuTsoPaymentFail(409, 'A payment attempt already exists for this application');
        }
        $existing = $pdo->prepare("SELECT reference, status, client_id, amount_subunit, currency, payment_type, invoice_id, order_id FROM paystack_payments WHERE reference=:reference FOR UPDATE");
        $existing->execute(array(':reference'=>$reference));
        $found = $existing->fetch(PDO::FETCH_ASSOC);
        if ($found) {
            $same = (int)$found['client_id'] === $clientId &&
                (int)$found['amount_subunit'] === $amount &&
                strtoupper($found['currency']) === 'KES' &&
                $found['payment_type'] === 'tso' &&
                $found['invoice_id'] === null && $found['order_id'] === null;
            if (!$same) {
                $pdo->rollBack();
                elimuTsoPaymentFail(409, 'Payment reference is already in use');
            }
        } else {
            $insert = $pdo->prepare("INSERT INTO paystack_payments
                (reference, invoice_id, order_id, payment_type, client_id, amount_subunit, currency,
                 authorization_url, status, created_at, updated_at)
                VALUES (:reference, NULL, NULL, 'tso', :client, :amount, 'KES', '', 'initialized', UTC_TIMESTAMP(), UTC_TIMESTAMP())");
            $insert->execute(array(':reference'=>$reference, ':client'=>$clientId, ':amount'=>$amount));
        }
        $update = $pdo->prepare("UPDATE school_eligibility_payment_plans
            SET payment_reference=:reference, payment_status='pending', invoice_id=NULL, updated_at=UTC_TIMESTAMP()
            WHERE application_reference=:app AND client_id=:client
              AND (payment_reference IS NULL OR payment_reference=:same_reference)");
        $update->execute(array(':reference'=>$reference, ':app'=>$applicationReference, ':client'=>$clientId, ':same_reference'=>$reference));
        if ($update->rowCount() !== 1) {
            $check = $pdo->prepare("SELECT payment_reference FROM school_eligibility_payment_plans WHERE application_reference=:app AND client_id=:client");
            $check->execute(array(':app'=>$applicationReference, ':client'=>$clientId));
            $saved = $check->fetch(PDO::FETCH_ASSOC);
            if (!$saved || $saved['payment_reference'] !== $reference) {
                $pdo->rollBack();
                elimuTsoPaymentFail(409, 'Could not attach the payment reference to the application');
            }
        }
        $pdo->commit();
        elimuTsoPaymentReply(200, array('success'=>true, 'data'=>array('created'=>true, 'reference'=>$reference, 'status'=>'initialized')));
    } catch (Exception $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        error_log('ElimuHost TSO payment ledger creation failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to save the TSO payment record');
    }
}

function elimuTsoExternalPaymentAttach($params) {
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    $url = isset($params['authorization_url']) ? trim((string)$params['authorization_url']) : '';
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i', $reference) ||
        !filter_var($url, FILTER_VALIDATE_URL) || strpos($url, 'https://') !== 0 ||
        strpos(parse_url($url, PHP_URL_HOST), 'paystack') === false) {
        elimuTsoPaymentFail(400, 'Invalid Paystack authorization URL');
    }
    try {
        $pdo = getDatabaseConnection();
        $q = $pdo->prepare("UPDATE paystack_payments SET authorization_url=:url, updated_at=UTC_TIMESTAMP()
            WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL
              AND status='initialized'");
        $q->execute(array(':url'=>$url, ':reference'=>$reference));
        $check = $pdo->prepare("SELECT authorization_url FROM paystack_payments WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL");
        $check->execute(array(':reference'=>$reference));
        $row = $check->fetch(PDO::FETCH_ASSOC);
        $ok = $row && $row['authorization_url'] === $url;
        elimuTsoPaymentReply($ok ? 200 : 409, array('success'=>$ok, 'data'=>array('attached'=>$ok)));
    } catch (Exception $e) {
        error_log('ElimuHost TSO authorization URL attachment failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to attach the Paystack authorization URL');
    }
}

function elimuTsoExternalPaymentGet($params) {
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i', $reference)) elimuTsoPaymentFail(400, 'Invalid TSO payment reference');
    try {
        $pdo = getDatabaseConnection();
        $q = $pdo->prepare("SELECT p.reference, sp.application_reference, p.client_id, p.amount_subunit, p.currency,
            sp.payment_method, p.authorization_url, p.status, p.paystack_transaction_id, p.verified_at, p.last_error
            FROM paystack_payments p
            JOIN school_eligibility_payment_plans sp ON sp.payment_reference=p.reference AND sp.client_id=p.client_id
            WHERE p.reference=:reference AND p.payment_type='tso' AND p.invoice_id IS NULL AND p.order_id IS NULL LIMIT 1");
        $q->execute(array(':reference'=>$reference));
        $row = $q->fetch(PDO::FETCH_ASSOC);
        if (!$row) elimuTsoPaymentFail(404, 'TSO payment not found');
        $row['client_id']=(int)$row['client_id']; $row['amount_subunit']=(int)$row['amount_subunit'];
        elimuTsoPaymentReply(200, array('success'=>true, 'data'=>$row));
    } catch (Exception $e) {
        error_log('ElimuHost TSO payment lookup failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to retrieve TSO payment');
    }
}

function elimuTsoExternalPaymentClaim($params) {
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i', $reference)) elimuTsoPaymentFail(400, 'Invalid TSO payment reference');
    try {
        $pdo = getDatabaseConnection();
        $q = $pdo->prepare("UPDATE paystack_payments SET status='processing', updated_at=UTC_TIMESTAMP()
            WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL AND status='initialized'");
        $q->execute(array(':reference'=>$reference));
        $check = $pdo->prepare("SELECT status FROM paystack_payments WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL");
        $check->execute(array(':reference'=>$reference)); $row=$check->fetch(PDO::FETCH_ASSOC);
        if (!$row) elimuTsoPaymentFail(404, 'TSO payment not found');
        elimuTsoPaymentReply(200, array('success'=>true, 'data'=>array('claimed'=>$q->rowCount()===1, 'status'=>$row['status'])));
    } catch (Exception $e) {
        error_log('ElimuHost TSO payment claim failed: '.$e->getMessage());
        elimuTsoPaymentFail(500, 'Unable to claim TSO payment');
    }
}

function elimuTsoExternalPaymentComplete($params) {
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    $transactionId = isset($params['transaction_id']) ? trim((string)$params['transaction_id']) : '';
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i', $reference) || !preg_match('/^[0-9]{1,64}$/', $transactionId)) elimuTsoPaymentFail(400, 'Invalid verified TSO payment');
    $pdo = null;
    try {
        $pdo=getDatabaseConnection(); $pdo->beginTransaction();
        $q=$pdo->prepare("SELECT reference, client_id, amount_subunit, currency, invoice_id, order_id, status, paystack_transaction_id
            FROM paystack_payments WHERE reference=:reference AND payment_type='tso' FOR UPDATE");
        $q->execute(array(':reference'=>$reference)); $payment=$q->fetch(PDO::FETCH_ASSOC);
        if (!$payment || $payment['invoice_id'] !== null || $payment['order_id'] !== null ||
            !in_array($payment['status'],array('processing','succeeded'),true) ||
            ($payment['paystack_transaction_id'] !== null && $payment['paystack_transaction_id'] !== $transactionId)) {
            $pdo->rollBack(); elimuTsoPaymentFail(409,'TSO payment ledger is not eligible for completion');
        }
        $plan=$pdo->prepare("SELECT application_reference, installment_amount, currency, payment_reference, payment_status
            FROM school_eligibility_payment_plans WHERE payment_reference=:reference AND client_id=:client FOR UPDATE");
        $plan->execute(array(':reference'=>$reference,':client'=>(int)$payment['client_id'])); $row=$plan->fetch(PDO::FETCH_ASSOC);
        if (!$row || $row['currency'] !== 'KES' || strtoupper($payment['currency']) !== 'KES' ||
            (int)round((float)$row['installment_amount']*100) !== (int)$payment['amount_subunit'] ||
            !in_array($row['payment_status'],array('pending','paid'),true)) {
            $pdo->rollBack(); elimuTsoPaymentFail(409,'Verified payment does not match the saved TSO application');
        }
        $u=$pdo->prepare("UPDATE paystack_payments SET status='succeeded', paystack_transaction_id=:txn,
            paystack_status='success', verified_at=COALESCE(verified_at,UTC_TIMESTAMP()), last_error=NULL, updated_at=UTC_TIMESTAMP()
            WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL
              AND status IN ('processing','succeeded') AND (paystack_transaction_id IS NULL OR paystack_transaction_id=:same)");
        $u->execute(array(':txn'=>$transactionId,':reference'=>$reference,':same'=>$transactionId));
        $p=$pdo->prepare("UPDATE school_eligibility_payment_plans SET payment_status='paid', updated_at=UTC_TIMESTAMP()
            WHERE application_reference=:app AND client_id=:client AND payment_reference=:reference");
        $p->execute(array(':app'=>$row['application_reference'],':client'=>(int)$payment['client_id'],':reference'=>$reference));
        if ($p->rowCount() !== 1 && $row['payment_status'] !== 'paid') {
            $pdo->rollBack(); elimuTsoPaymentFail(409,'Could not mark the verified TSO instalment paid');
        }
        $pdo->commit();
        elimuTsoPaymentReply(200,array('success'=>true,'data'=>array('completed'=>true,'status'=>'succeeded','application_reference'=>$row['application_reference'],'client_id'=>(int)$payment['client_id'])));
    } catch (Exception $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        error_log('ElimuHost verified TSO completion failed: '.$e->getMessage());
        elimuTsoPaymentFail(500,'Unable to complete verified TSO payment');
    }
}

function elimuTsoExternalPaymentReconcile($params) {
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    $error = isset($params['error']) ? substr(trim((string)$params['error']),0,500) : 'Payment requires reconciliation';
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i', $reference)) elimuTsoPaymentFail(400,'Invalid TSO payment reference');
    try {
        $pdo=getDatabaseConnection();
        $q=$pdo->prepare("UPDATE paystack_payments SET status='reconciliation_required', last_error=:error, updated_at=UTC_TIMESTAMP()
            WHERE reference=:reference AND payment_type='tso' AND status<>'succeeded'");
        $q->execute(array(':error'=>$error,':reference'=>$reference));
        elimuTsoPaymentReply(200,array('success'=>true,'data'=>array('flagged'=>$q->rowCount()===1,'status'=>'reconciliation_required')));
    } catch (Exception $e) {
        error_log('ElimuHost TSO reconciliation failed: '.$e->getMessage());
        elimuTsoPaymentFail(500,'Unable to flag TSO payment for reconciliation');
    }
}

function elimuTsoExternalPaymentNotify($params) {
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i', $reference)) elimuTsoPaymentFail(400,'Invalid verified payment reference');
    try {
        $pdo=getDatabaseConnection();
        $q=$pdo->prepare("SELECT p.reference,p.client_id,p.amount_subunit,p.currency,p.status AS payment_record_status,
            p.paystack_transaction_id,p.verified_at,sp.application_reference,sp.payment_method,sp.package,sp.payment_plan,
            sp.installment_amount,sp.payment_details,a.*
            FROM paystack_payments p
            JOIN school_eligibility_payment_plans sp ON sp.payment_reference=p.reference AND sp.client_id=p.client_id
            JOIN school_eligibility_applications a ON a.application_reference=sp.application_reference
            WHERE p.reference=:reference AND p.payment_type='tso' AND p.invoice_id IS NULL AND p.order_id IS NULL
              AND p.status='succeeded' LIMIT 1");
        $q->execute(array(':reference'=>$reference)); $row=$q->fetch(PDO::FETCH_ASSOC);
        if (!$row) elimuTsoPaymentFail(409,'Only verified TSO payments can be notified');
        $docsQ=$pdo->prepare('SELECT original_filename FROM school_eligibility_documents WHERE application_id=(SELECT id FROM school_eligibility_applications WHERE application_reference=:app LIMIT 1) ORDER BY id');
        $docsQ->execute(array(':app'=>$row['application_reference']));
        $documentNames=$docsQ->fetchAll(PDO::FETCH_COLUMN);
        // Serialize notification retries for this payment so two webhook/status
        // requests cannot both send the same recipient notification concurrently.
        $pdo->beginTransaction();
        $stateQ=$pdo->prepare("SELECT payment_notification_registrations_sent,payment_notification_other_services_sent FROM paystack_payments WHERE reference=:reference FOR UPDATE");
        $stateQ->execute(array(':reference'=>$reference)); $sentState=$stateQ->fetch(PDO::FETCH_ASSOC);
        if (!$sentState) { $pdo->rollBack(); elimuTsoPaymentFail(404,'TSO notification state not found'); }
        $recipients=array('registrations'=>'tso-registrations@elimu.co.ke','other_services'=>'tso-other-services@elimu.co.ke');
        $errors=array();
        $safe=function($v){return str_replace(array("\r","\n"),' ',(string)$v);};
        $escape=function($v){return htmlspecialchars((string)$v,ENT_QUOTES,'UTF-8');};
        $rows=array(
            'Application reference'=>$row['application_reference'],'Review status'=>$row['status'],'Domain requested'=>$row['domain'],
            'School name'=>$row['school_name'],'Registration / recognition number'=>$row['registration_number'],
            'Official school email'=>$row['school_email'],'School telephone'=>$row['school_phone'],'School category'=>$row['school_type'],
            'County'=>$row['county'],'Authorised contact'=>$row['contact_name'],'Contact role'=>$row['contact_role'],
            'TSO package'=>ucfirst($row['package']),'Payment schedule'=>ucfirst($row['payment_plan']),
            'Payment preference'=>'Pay first instalment now',
            'Instalment amount'=>'KES '.number_format(((int)$row['amount_subunit'])/100,2),
            'Payment status'=>'Verified / paid','Payment method'=>$row['payment_method'],
            'Paystack reference'=>$reference,'Paystack transaction ID'=>$row['paystack_transaction_id'],
            'Verified at'=>$row['verified_at'],'School payment instructions'=>$row['payment_details'] ?: 'None',
            'Supporting documents'=>count($documentNames) ? implode(', ',$documentNames) : 'None uploaded',
        );
        $htmlRows='';
        foreach($rows as $label=>$value){$htmlRows.='<tr><th align="left" style="padding:10px;border-bottom:1px solid #e8edf2;">'.$escape($label).'</th><td style="padding:10px;border-bottom:1px solid #e8edf2;">'.$escape($value).'</td></tr>';}
        $body='<!doctype html><html><body style="font-family:Arial,sans-serif;color:#172334"><h2>Verified Elimu TSO payment and school application</h2><table role="presentation" cellpadding="0" cellspacing="0" width="100%">'.$htmlRows.'</table><p>Payment has been verified by Paystack. Eligibility approval and .sc.ke registration remain subject to the separate TSO and KeNIC review process.</p></body></html>';
        $from=getenv('ELIMUHOST_TSO_FROM_EMAIL');
        if (!$from || !filter_var($from,FILTER_VALIDATE_EMAIL)) elimuTsoPaymentFail(500,'TSO notification sender is not configured');
        foreach($recipients as $key=>$recipient){
            $column='payment_notification_'.$key.'_sent';
            if ((int)$sentState[$column]===1) continue;
            $ok=mail($recipient,'Verified TSO payment: '.$row['application_reference'],$body,implode("\r\n",array('From: ElimuHost TSO <'.$safe($from).'>','Reply-To: '.$safe($from),'MIME-Version: 1.0','Content-Type: text/html; charset=UTF-8')));
            if($ok){$u=$pdo->prepare("UPDATE paystack_payments SET ".$column."=1,updated_at=UTC_TIMESTAMP() WHERE reference=:reference");$u->execute(array(':reference'=>$reference));}
            else {$errors[]=$key;}
        }
        $state=$pdo->prepare("SELECT payment_notification_registrations_sent,payment_notification_other_services_sent FROM paystack_payments WHERE reference=:reference");
        $state->execute(array(':reference'=>$reference));$final=$state->fetch(PDO::FETCH_ASSOC);
        $sent=(int)$final['payment_notification_registrations_sent']===1&&(int)$final['payment_notification_other_services_sent']===1;
        $pdo->prepare("UPDATE paystack_payments SET payment_notification_status=:status,payment_notification_last_error=:error,updated_at=UTC_TIMESTAMP() WHERE reference=:reference")->execute(array(':status'=>$sent?'sent':'partial',':error'=>$sent?null:implode(',',$errors),':reference'=>$reference));
        $pdo->commit();
        elimuTsoPaymentReply(200,array('success'=>true,'data'=>array('sent'=>$sent,'status'=>$sent?'sent':'partial')));
    } catch (Exception $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        error_log('ElimuHost verified TSO payment notification failed: '.$e->getMessage());
        elimuTsoPaymentFail(500,'Unable to send verified TSO payment notification');
    }
}

if ($action === 'CreateExternalTsoPaystackPayment') elimuTsoExternalPaymentCreate($params);
if ($action === 'AttachExternalTsoPaystackPayment') elimuTsoExternalPaymentAttach($params);
if ($action === 'GetExternalTsoPaystackPayment') elimuTsoExternalPaymentGet($params);
if ($action === 'ClaimExternalTsoPaystackPayment') elimuTsoExternalPaymentClaim($params);
if ($action === 'CompleteExternalTsoPaystackPayment') elimuTsoExternalPaymentComplete($params);
if ($action === 'ReconcileExternalTsoPaystackPayment') elimuTsoExternalPaymentReconcile($params);
if ($action === 'NotifyVerifiedTsoPaystackPayment') elimuTsoExternalPaymentNotify($params);
if ($action === 'SaveSchoolEligibilityPaymentPlan') {
    elimuTsoPaymentPlanSave($params);
}
if ($action === 'UpdateSchoolEligibilityApplication') {
    elimuTsoPaymentUpdateApplication($params);
}
if ($action === 'GetSchoolEligibilityPaymentPlan') {
    elimuTsoPaymentGetPlan($params);
}
if ($action === 'NotifySchoolEligibilityApplication') {
    elimuTsoPaymentNotify($params);
}
if ($action === 'AttachSchoolEligibilityPaymentInvoice') {
    elimuTsoPaymentAttachInvoice($params);
}
// Payment completion actions intentionally remain undispatched.
// TSO invoices may only be marked paid after the separate, verified
// Paystack-to-WHMCS settlement workflow has been completed and audited.
