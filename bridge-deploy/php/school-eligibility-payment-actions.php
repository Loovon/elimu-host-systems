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
            "SELECT sp.package, sp.payment_plan, sp.payment_preference, sp.installment_amount,
                    sp.currency, sp.payment_status, sp.payment_method, sp.payment_details,
                    sp.invoice_id, sp.payment_reference,
                    sp.notification_status, sp.notification_sent_at,
                    sp.notification_registrations_sent, sp.notification_other_services_sent,
                    p.status AS ledger_status, p.paystack_transaction_id, p.verified_at
             FROM school_eligibility_payment_plans sp
             LEFT JOIN paystack_payments p ON p.reference=sp.payment_reference AND p.client_id=sp.client_id AND p.payment_type='tso'
             WHERE sp.application_reference = :reference AND sp.client_id = :client_id LIMIT 1"
        );
        $query->execute(array(':reference' => $reference, ':client_id' => $clientId));
        $plan = $query->fetch(PDO::FETCH_ASSOC);
        if (!$plan) elimuTsoPaymentFail(404, 'Saved TSO payment plan was not found');

        if ($plan['payment_preference'] === 'pay_now' &&
            ($plan['payment_status'] !== 'paid' || $plan['ledger_status'] !== 'succeeded' || empty($plan['paystack_transaction_id']))) {
            elimuTsoPaymentFail(409, 'Pay Now notifications can only be sent after Paystack verification');
        }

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
            'Billing invoice' => $plan['payment_preference'] === 'pay_now' ? 'Not required for direct TSO Paystack payment' : 'Not created',
            'Paystack reference' => $plan['payment_reference'] ? $plan['payment_reference'] : 'Not initialized',
            'Paystack transaction ID' => !empty($plan['paystack_transaction_id']) ? $plan['paystack_transaction_id'] : 'Not yet verified',
            'Paystack verified at' => !empty($plan['verified_at']) ? $plan['verified_at'] : 'Not yet verified',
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
            'Bcc: jarenbee@gmail.com',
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


/**
 * TSO-specific validation around the EXISTING Paystack payment ledger.
 * These handlers intercept the standard Paystack action names only for
 * payment_type=tso. Hosting and domain payments fall through unchanged to
 * the existing bridge handlers in index.php.
 */
function elimuTsoCreateLedgerPayment($params) {
    $clientId = isset($params['client_id']) ? (int)$params['client_id'] : 0;
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    $applicationReference = isset($params['application_reference']) ? trim((string)$params['application_reference']) : '';
    $amount = isset($params['amount_subunit']) ? (int)$params['amount_subunit'] : 0;
    $currency = isset($params['currency']) ? strtoupper((string)$params['currency']) : '';
    $invoiceId = array_key_exists('invoice_id', $params) && $params['invoice_id'] !== null ? (int)$params['invoice_id'] : null;
    $orderId = array_key_exists('order_id', $params) && $params['order_id'] !== null ? (int)$params['order_id'] : null;
    if ($clientId <= 0 || !preg_match('/^EH-TSO-' . $clientId . '-[0-9a-f-]{36}$/i', $reference) ||
        !preg_match('/^ELU-[A-F0-9]{16}$/', $applicationReference) || $amount <= 0 ||
        $currency !== 'KES' || $invoiceId !== null || $orderId !== null ||
        (isset($params['payment_type']) && $params['payment_type'] !== 'tso')) {
        elimuTsoPaymentFail(400, 'Invalid TSO Paystack ledger details');
    }
    $pdo = null;
    try {
        $pdo = getDatabaseConnection();
        $pdo->beginTransaction();
        $app = elimuEligibilityGetApp($pdo, $applicationReference, $clientId, true);
        $planQuery = $pdo->prepare("SELECT installment_amount,currency,payment_preference,payment_status,payment_reference
            FROM school_eligibility_payment_plans WHERE application_reference=:app AND client_id=:client FOR UPDATE");
        $planQuery->execute(array(':app'=>$applicationReference, ':client'=>$clientId));
        $plan = $planQuery->fetch(PDO::FETCH_ASSOC);
        if (!$app || $app['status'] !== 'submitted' || !$plan ||
            $plan['payment_preference'] !== 'pay_now' || strtoupper($plan['currency']) !== 'KES' ||
            (int)round((float)$plan['installment_amount'] * 100) !== $amount ||
            !in_array($plan['payment_status'], array('pending','initialized'), true)) {
            $pdo->rollBack();
            elimuTsoPaymentFail(409, 'The submitted TSO application is not eligible for this payment');
        }
        if (!empty($plan['payment_reference']) && $plan['payment_reference'] !== $reference) {
            $pdo->rollBack();
            elimuTsoPaymentFail(409, 'A payment attempt already exists for this application');
        }
        $existing = $pdo->prepare("SELECT reference,client_id,amount_subunit,currency,payment_type,invoice_id,order_id,status
            FROM paystack_payments WHERE reference=:reference FOR UPDATE");
        $existing->execute(array(':reference'=>$reference));
        $row = $existing->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $same = (int)$row['client_id'] === $clientId &&
                (int)$row['amount_subunit'] === $amount &&
                strtoupper($row['currency']) === 'KES' && $row['payment_type'] === 'tso' &&
                $row['invoice_id'] === null && $row['order_id'] === null;
            if (!$same) {
                $pdo->rollBack();
                elimuTsoPaymentFail(409, 'Payment reference is already in use');
            }
        } else {
            $insert = $pdo->prepare("INSERT INTO paystack_payments
                (reference,invoice_id,order_id,payment_type,client_id,amount_subunit,currency,
                 authorization_url,status,created_at,updated_at)
                VALUES (:reference,NULL,NULL,'tso',:client,:amount,'KES','', 'initialized',UTC_TIMESTAMP(),UTC_TIMESTAMP())");
            $insert->execute(array(':reference'=>$reference, ':client'=>$clientId, ':amount'=>$amount));
        }
        $attach = $pdo->prepare("UPDATE school_eligibility_payment_plans
            SET payment_reference=:reference,payment_status='pending',invoice_id=NULL,updated_at=UTC_TIMESTAMP()
            WHERE application_reference=:app AND client_id=:client
              AND (payment_reference IS NULL OR payment_reference=:same_reference)");
        $attach->execute(array(':reference'=>$reference, ':app'=>$applicationReference, ':client'=>$clientId, ':same_reference'=>$reference));
        if ($attach->rowCount() !== 1) {
            $check = $pdo->prepare("SELECT payment_reference FROM school_eligibility_payment_plans
                WHERE application_reference=:app AND client_id=:client");
            $check->execute(array(':app'=>$applicationReference, ':client'=>$clientId));
            $saved = $check->fetch(PDO::FETCH_ASSOC);
            if (!$saved || $saved['payment_reference'] !== $reference) {
                $pdo->rollBack();
                elimuTsoPaymentFail(409, 'Could not attach the payment reference to the saved TSO application');
            }
        }
        $pdo->commit();
        elimuTsoPaymentReply(200,array('success'=>true,'data'=>array('created'=>true,'reference'=>$reference,'status'=>'initialized')));
    } catch (Exception $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        error_log('ElimuHost TSO ledger create failed: '.$e->getMessage());
        elimuTsoPaymentFail(500,'Unable to create the TSO payment ledger record');
    }
}

function elimuTsoAttachLedgerAuthorization($params) {
    $reference = isset($params['reference']) ? trim((string)$params['reference']) : '';
    $url = isset($params['authorization_url']) ? trim((string)$params['authorization_url']) : '';
    $host = parse_url($url, PHP_URL_HOST);
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i',$reference) ||
        !filter_var($url,FILTER_VALIDATE_URL) || parse_url($url,PHP_URL_SCHEME) !== 'https' ||
        !is_string($host) || strtolower($host) !== 'checkout.paystack.com') {
        elimuTsoPaymentFail(400,'Invalid Paystack authorization URL');
    }
    try {
        $pdo=getDatabaseConnection();
        $q=$pdo->prepare("UPDATE paystack_payments SET authorization_url=:url,updated_at=UTC_TIMESTAMP()
            WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL AND status='initialized'");
        $q->execute(array(':url'=>$url,':reference'=>$reference));
        $check=$pdo->prepare("SELECT authorization_url FROM paystack_payments
            WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL");
        $check->execute(array(':reference'=>$reference)); $row=$check->fetch(PDO::FETCH_ASSOC);
        $ok=$row && $row['authorization_url']===$url;
        elimuTsoPaymentReply($ok?200:409,array('success'=>$ok,'data'=>array('attached'=>$ok)));
    } catch (Exception $e) {
        error_log('ElimuHost TSO Paystack URL attach failed: '.$e->getMessage());
        elimuTsoPaymentFail(500,'Unable to attach the Paystack authorization URL');
    }
}

function elimuTsoGetLedgerPayment($params) {
    $reference=isset($params['reference'])?trim((string)$params['reference']):'';
    if ($reference==='') elimuTsoPaymentFail(400,'Invalid payment reference');
    try {
        $pdo=getDatabaseConnection();
        $q=$pdo->prepare("SELECT p.reference,p.invoice_id,p.order_id,p.payment_type,p.client_id,p.amount_subunit,p.currency,
            p.authorization_url,p.status,p.paystack_transaction_id,p.paystack_status,p.verified_at,p.whmcs_recorded_at,
            p.last_error,sp.application_reference
            FROM paystack_payments p
            LEFT JOIN school_eligibility_payment_plans sp ON sp.payment_reference=p.reference AND sp.client_id=p.client_id
            WHERE p.reference=:reference AND p.payment_type='tso' LIMIT 1");
        $q->execute(array(':reference'=>$reference)); $row=$q->fetch(PDO::FETCH_ASSOC);
        if (!$row) return;
        $row['invoice_id']=$row['invoice_id']===null?null:(int)$row['invoice_id'];
        $row['order_id']=$row['order_id']===null?null:(int)$row['order_id'];
        $row['client_id']=(int)$row['client_id']; $row['amount_subunit']=(int)$row['amount_subunit'];
        elimuTsoPaymentReply(200,array('success'=>true,'data'=>$row));
    } catch (Exception $e) {
        error_log('ElimuHost TSO ledger lookup failed: '.$e->getMessage());
        elimuTsoPaymentFail(500,'Unable to retrieve the TSO payment record');
    }
}

function elimuTsoCompleteLedgerPayment($params) {
    $reference=isset($params['reference'])?trim((string)$params['reference']):'';
    $transactionId=isset($params['transaction_id'])?trim((string)$params['transaction_id']):'';
    if (strpos($reference, 'EH-TSO-') !== 0) return;
    if (!preg_match('/^EH-TSO-[0-9]+-[0-9a-f-]{36}$/i',$reference) || !preg_match('/^[0-9]{1,64}$/',$transactionId)) {
        elimuTsoPaymentFail(400,'Invalid verified TSO payment details');
    }
    $pdo=null;
    try {
        $pdo=getDatabaseConnection(); $pdo->beginTransaction();
        $q=$pdo->prepare("SELECT reference,client_id,amount_subunit,currency,invoice_id,order_id,status,paystack_transaction_id
            FROM paystack_payments WHERE reference=:reference AND payment_type='tso' FOR UPDATE");
        $q->execute(array(':reference'=>$reference)); $payment=$q->fetch(PDO::FETCH_ASSOC);
        if (!$payment) { $pdo->rollBack(); return; }
        if ($payment['invoice_id']!==null || $payment['order_id']!==null ||
            !in_array($payment['status'],array('processing','succeeded'),true) ||
            strtoupper($payment['currency'])!=='KES' ||
            ($payment['paystack_transaction_id']!==null && $payment['paystack_transaction_id']!==$transactionId)) {
            $pdo->rollBack(); elimuTsoPaymentFail(409,'TSO ledger payment is not eligible for completion');
        }
        $planQ=$pdo->prepare("SELECT application_reference,payment_status,payment_reference,installment_amount,currency
            FROM school_eligibility_payment_plans WHERE payment_reference=:reference AND client_id=:client FOR UPDATE");
        $planQ->execute(array(':reference'=>$reference,':client'=>(int)$payment['client_id']));
        $plan=$planQ->fetch(PDO::FETCH_ASSOC);
        if (!$plan || strtoupper($plan['currency'])!=='KES' ||
            (int)round((float)$plan['installment_amount']*100)!==(int)$payment['amount_subunit'] ||
            !in_array($plan['payment_status'],array('pending','paid'),true)) {
            $pdo->rollBack(); elimuTsoPaymentFail(409,'Verified payment does not match the saved TSO instalment');
        }
        $update=$pdo->prepare("UPDATE paystack_payments SET status='succeeded',paystack_transaction_id=:transaction_id,
            paystack_status='success',verified_at=COALESCE(verified_at,UTC_TIMESTAMP()),last_error=NULL,updated_at=UTC_TIMESTAMP()
            WHERE reference=:reference AND payment_type='tso' AND invoice_id IS NULL AND order_id IS NULL
              AND status IN ('processing','succeeded') AND (paystack_transaction_id IS NULL OR paystack_transaction_id=:same_transaction)");
        $update->execute(array(':transaction_id'=>$transactionId,':reference'=>$reference,':same_transaction'=>$transactionId));
        $updatePlan=$pdo->prepare("UPDATE school_eligibility_payment_plans
            SET payment_status='paid', notification_status='pending', notification_sent_at=NULL,
                notification_registrations_sent=0, notification_other_services_sent=0,
                notification_last_error=NULL, updated_at=UTC_TIMESTAMP()
            WHERE application_reference=:app AND client_id=:client AND payment_reference=:reference");
        $updatePlan->execute(array(':app'=>$plan['application_reference'],':client'=>(int)$payment['client_id'],':reference'=>$reference));
        if ($update->rowCount()!==1 && $payment['status']!=='succeeded') {
            $pdo->rollBack(); elimuTsoPaymentFail(409,'Could not complete the verified TSO payment');
        }
        $pdo->commit();
        elimuTsoPaymentReply(200,array('success'=>true,'data'=>array('completed'=>true,'status'=>'succeeded')));
    } catch (Exception $e) {
        if ($pdo && $pdo->inTransaction()) $pdo->rollBack();
        error_log('ElimuHost TSO ledger completion failed: '.$e->getMessage());
        elimuTsoPaymentFail(500,'Unable to complete the verified TSO payment');
    }
}

/* Standard ledger action interception. Non-TSO actions fall through to index.php. */
if ($action === 'CreatePaystackPayment' && isset($params['payment_type']) && $params['payment_type'] === 'tso') {
    elimuTsoCreateLedgerPayment($params);
}
if ($action === 'AttachPaystackAuthorizationUrl' &&
    isset($params['reference']) && strpos((string)$params['reference'], 'EH-TSO-') === 0) {
    elimuTsoAttachLedgerAuthorization($params);
}
if ($action === 'GetPaystackPayment') {
    elimuTsoGetLedgerPayment($params);
}
if ($action === 'CompletePaystackPayment' &&
    isset($params['reference']) && strpos((string)$params['reference'], 'EH-TSO-') === 0) {
    elimuTsoCompleteLedgerPayment($params);
}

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
