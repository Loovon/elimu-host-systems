import { NextResponse } from "next/server";
import { bridgePost } from "@/lib/whmcs/client";
import { validateDomain } from "@/lib/domain-validation";
import { getSession } from "@/lib/whmcs/session";
import { randomUUID } from "node:crypto";
import {
  createInvoice,
  getInvoice,
  getClientsDetails,
  createPaystackPayment,
} from "@/lib/whmcs/actions";
import { initializePaystackTransaction } from "@/lib/paystack";
import { TSO_PACKAGES, isTsoPackage, isTsoPaymentPlan, type TsoPaymentPlan } from "@/lib/tso-packages";


// Vercel's function ingress and the bridge's default PHP request limit are
// smaller than the private storage handler's 10 MiB per-file ceiling.
// Keep this transport-safe until direct-to-bridge uploads are implemented.
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MAX_TOTAL_BYTES = 3 * 1024 * 1024;
const MAX_FILES = 5;
const ALLOWED_MIME = new Set(["application/pdf", "image/jpeg", "image/png"]);

type CreateApplicationData = {
  application_reference: string;
  status: string;
  existing?: boolean;
};

type UploadDocumentData = { stored: boolean };

type FinalizeApplicationData = {
  application_reference: string;
  status: string;
};

function installmentAmount(pkg: keyof typeof TSO_PACKAGES, plan: TsoPaymentPlan): number {
  const annual = TSO_PACKAGES[pkg].annual;
  return plan === "annual" ? annual : Math.round((annual / (plan === "termly" ? 3 : 12)) * 100) / 100;
}

function subunits(value: unknown): number {
  const amount = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(amount) ? Math.round(amount * 100) : -1;
}

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function field(form: FormData, name: string, max: number): string | null {
  const value = form.get(name);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !Number.isSafeInteger(session.clientId) || session.clientId <= 0) {
    return reply(401, {
      success: false,
      message: "Please sign in before submitting school documents.",
    });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply(400, { success: false, message: "The submitted form could not be read." });
  }

  const schoolName = field(form, "school_name", 180);
  const registrationNumber = field(form, "registration_number", 100);
  const schoolEmail = field(form, "school_email", 180);
  const schoolPhone = field(form, "school_phone", 40);
  const schoolType = field(form, "school_type", 30);
  const schoolPackage = field(form, "package", 20);
  const county = field(form, "county", 80);
  const contactName = field(form, "contact_name", 120);
  const contactRole = field(form, "contact_role", 100);
  const rawDomain = field(form, "domain", 253);
  const paymentPlan = field(form, "payment_plan", 20);
  const paymentPreferenceRaw = field(form, "payment_preference", 20);

  if (
    !schoolName || !registrationNumber || !schoolEmail || !schoolPhone ||
    !schoolType || !county || !contactName || !contactRole || !rawDomain ||
    !isTsoPackage(schoolPackage) || !isTsoPaymentPlan(paymentPlan) ||
    !["pay_now", "arrange_later"].includes(paymentPreferenceRaw ?? "")
  ) {
    return reply(400, {
      success: false,
      message: "Please complete all school and authorised-contact fields.",
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolEmail)) {
    return reply(400, { success: false, message: "Enter a valid school email address." });
  }

  if (!["public", "private", "faith_based", "other"].includes(schoolType)) {
    return reply(400, { success: false, message: "Select a valid school category." });
  }

  const domainResult = validateDomain(rawDomain, ".sc.ke");
  if (!domainResult.valid) {
    return reply(400, {
      success: false,
      message: domainResult.error ?? "Enter a valid .sc.ke domain.",
    });
  }

  const paymentPreference = paymentPreferenceRaw as "pay_now" | "arrange_later";

  const documents = form.getAll("documents");
  if (
    documents.length > MAX_FILES ||
    documents.some((item) => !(item instanceof File))
  ) {
    return reply(400, {
      success: false,
      message: "Please check your files and try again.",
    });
  }

  const files = documents.filter((item): item is File => item instanceof File && item.size > 0);
  let totalBytes = 0;
  for (const file of files) {
    if (file.size < 1 || file.size > MAX_FILE_BYTES) {
      return reply(413, {
        success: false,
        message: "For now, each document must be no larger than 3 MiB so it can be transferred securely.",
      });
    }
    if (!ALLOWED_MIME.has(file.type.toLowerCase())) {
      return reply(415, {
        success: false,
        message: "Only PDF, JPG and PNG documents are accepted.",
      });
    }
    totalBytes += file.size;
  }

  if (totalBytes > MAX_TOTAL_BYTES) {
    return reply(413, {
      success: false,
      message: "For now, the combined upload cannot exceed 3 MiB so it can be transferred securely.",
    });
  }

  const created = await bridgePost<CreateApplicationData>(
    "CreateSchoolEligibilityApplication",
    {
      client_id: session.clientId,
      domain: domainResult.normalised,
      school_name: schoolName,
      registration_number: registrationNumber,
      school_email: schoolEmail,
      school_phone: schoolPhone,
      school_type: schoolType,
      package: schoolPackage,
      county,
      contact_name: contactName,
      contact_role: contactRole,
    }
  );

  if (!created.success || !created.data.application_reference) {
    return reply(502, {
      success: false,
      message: "We could not create your secure eligibility application. No documents were submitted. Please try again.",
    });
  }

  const applicationReference = created.data.application_reference;

  // A previously submitted application for this client/domain must never
  // receive another upload attempt. Send the customer straight to its tracker.
  if (
    created.data.status === "submitted" ||
    created.data.status === "approved" ||
    created.data.status === "rejected" ||
    created.data.status === "more_information_required"
  ) {
    return reply(200, {
      success: true,
      message: "This school domain already has an application. Its review status is shown in your pending area.",
      data: {
        application_reference: applicationReference,
        status: created.data.status,
        already_submitted: true,
      },
    });
  }

  for (const file of files) {
    try {
      const bytes = Buffer.from(await file.arrayBuffer());
      const uploaded = await bridgePost<UploadDocumentData>(
        "UploadSchoolEligibilityDocument",
        {
          client_id: session.clientId,
          application_reference: applicationReference,
          original_filename: file.name.slice(0, 180) || "document",
          declared_mime: file.type.toLowerCase(),
          file_base64: bytes.toString("base64"),
        }
      );

      if (!uploaded.success || uploaded.data.stored !== true) {
        return reply(502, {
          success: false,
          message: "Your application is saved as a draft, but one or more documents could not be stored. It has not been submitted for review. Please retry.",
          data: { application_reference: applicationReference, status: "draft" },
        });
      }
    } catch {
      return reply(502, {
        success: false,
        message: "Your application is saved as a draft, but a document upload failed. It has not been submitted for review. Please retry.",
        data: { application_reference: applicationReference, status: "draft" },
      });
    }
  }

  const planAmount = installmentAmount(schoolPackage, paymentPlan);
  const savedPlan = await bridgePost<{ saved: boolean }>(
    "SaveSchoolEligibilityPaymentPlan",
    {
      client_id: session.clientId,
      application_reference: applicationReference,
      package: schoolPackage,
      payment_plan: paymentPlan,
      payment_preference: paymentPreference,
      installment_amount: planAmount,
      currency: "KES",
    }
  );

  if (!savedPlan.success || savedPlan.data.saved !== true) {
    return reply(502, {
      success: false,
      message: "Your school application is saved, but we could not securely save its payment preference. It has not been submitted for review. Please retry.",
      data: { application_reference: applicationReference, status: "draft" },
    });
  }

  // An application without uploaded files is still a valid submission.
  // Any evidence can be requested by the review team during assessment.
  const finalised = await bridgePost<FinalizeApplicationData>(
    "FinalizeSchoolEligibilityApplication",
    {
      client_id: session.clientId,
      application_reference: applicationReference,
    }
  );

  if (!finalised.success || finalised.data.status !== "submitted") {
    return reply(502, {
      success: false,
      message: "Your documents were stored securely, but the application could not be submitted for review. Please contact ElimuHost support with your application reference.",
      data: { application_reference: applicationReference, status: "draft" },
    });
  }

  let authorizationUrl: string | null = null;
  let paymentStatus = paymentPreference === "pay_now" ? "pending" : "arrange_later";

  if (paymentPreference === "pay_now") {
    const clientResult = await getClientsDetails(session.clientId);
    if (!clientResult.success || !clientResult.data.client.email ||
        clientResult.data.client.currency_code !== "KES") {
      return reply(502, {
        success: false,
        message: "Your application is submitted, but online TSO payment requires a valid account email and a KES WHMCS account. Please contact ElimuHost support before paying.",
        data: { application_reference: applicationReference, status: "submitted", payment_status: "pending" },
      });
    }

    const invoiceResult = await createInvoice({
      userid: session.clientId,
      itemdescription: `Elimu TSO ${TSO_PACKAGES[schoolPackage].name} package — ${paymentPlan} instalment (${applicationReference})`,
      itemamount: planAmount,
      paymentmethod: "banktransfer",
    });
    if (!invoiceResult.success) {
      return reply(502, {
        success: false,
        message: "Your application is submitted, but we could not create its WHMCS invoice. Please contact ElimuHost support with the application reference.",
        data: { application_reference: applicationReference, status: "submitted", payment_status: "pending" },
      });
    }

    const invoiceId = Number(invoiceResult.data.invoiceid);
    const invoiceCheck = Number.isSafeInteger(invoiceId) && invoiceId > 0
      ? await getInvoice(invoiceId) : null;
    if (!invoiceCheck || !invoiceCheck.success ||
        Number(invoiceCheck.data.userid) !== session.clientId ||
        Number(invoiceCheck.data.invoiceid) !== invoiceId ||
        !["Unpaid", "Overdue"].includes(invoiceCheck.data.status) ||
        subunits(invoiceCheck.data.balance) <= 0) {
      return reply(502, {
        success: false,
        message: "Your application is submitted, but the invoice could not be verified safely. Please contact ElimuHost support before paying.",
        data: { application_reference: applicationReference, status: "submitted", payment_status: "pending" },
      });
    }

    const amountSubunit = subunits(invoiceCheck.data.balance);
    const reference = `EH-${invoiceId}-${randomUUID()}`;
    try {
      const initialized = await initializePaystackTransaction({
        email: clientResult.data.client.email,
        amount: amountSubunit,
        currency: "KES",
        reference,
        metadata: {
          invoiceId,
          orderId: null,
          clientId: session.clientId,
          applicationReference,
          paymentType: "tso",
          package: schoolPackage,
          paymentPlan,
        },
      });
      if (initialized.reference !== reference) throw new Error("Paystack reference mismatch");
      const ledger = await createPaystackPayment({
        reference,
        invoice_id: invoiceId,
        order_id: null,
        payment_type: "tso",
        client_id: session.clientId,
        amount_subunit: amountSubunit,
        currency: "KES",
        authorization_url: initialized.authorizationUrl,
      });
      if (!ledger.success || !ledger.data.created) throw new Error("Payment ledger insert failed");

      const attached = await bridgePost<{ updated: boolean }>(
        "AttachSchoolEligibilityPaymentInvoice",
        {
          client_id: session.clientId,
          application_reference: applicationReference,
          invoice_id: invoiceId,
          payment_reference: reference,
        }
      );
      if (!attached.success || attached.data.updated !== true) {
        throw new Error("Unable to attach WHMCS invoice to school application");
      }

      authorizationUrl = initialized.authorizationUrl;
      paymentStatus = "pending";
    } catch (error) {
      console.error("[TSO onboarding] Paystack initialization/ledger failure:", error);
      return reply(502, {
        success: false,
        message: "Your application is submitted and its invoice exists, but online payment could not be safely prepared. Do not pay from another link; contact ElimuHost support with the application reference.",
        data: { application_reference: applicationReference, status: "submitted", payment_status: "pending" },
      });
    }
  }

  const notification = await bridgePost<{ sent: boolean; status: string }>(
    "NotifySchoolEligibilityApplication",
    {
      client_id: session.clientId,
      application_reference: applicationReference,
      payment_status: paymentStatus,
    }
  );

  return reply(201, {
    success: true,
    message: authorizationUrl
      ? "Your school application has been submitted. Continue to Paystack to complete your first instalment."
      : "Your school eligibility application and payment preference have been submitted for review.",
    data: {
      application_reference: applicationReference,
      status: finalised.data.status,
      payment_status: paymentStatus,
      notification_status: notification.success && notification.data.sent ? "sent" : "pending",
      ...(authorizationUrl ? { authorization_url: authorizationUrl } : {}),
    },
  });
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !Number.isSafeInteger(session.clientId) || session.clientId <= 0) {
    return reply(401, { success: false, message: "Please sign in to view this application." });
  }

  const reference = new URL(request.url).searchParams.get("reference")?.trim() ?? "";
  if (!/^ELU-[A-F0-9]{16}$/.test(reference)) {
    return reply(400, { success: false, message: "A valid application reference is required." });
  }

  const result = await bridgePost<{
    application_reference: string;
    domain: string;
    status: string;
    review_notes: string | null;
    school_name: string;
    registration_number: string;
    school_email: string;
    school_phone: string;
    school_type: string;
    county: string;
    contact_name: string;
    contact_role: string;
    documents: Array<{ original_filename: string; mime_type: string; file_size: number; uploaded_at: string }>;
  }>("GetSchoolEligibilityApplication", {
    client_id: session.clientId,
    application_reference: reference,
  });

  if (!result.success) {
    return reply(502, { success: false, message: "We couldn't retrieve the application status. Please try again." });
  }

  const plan = await bridgePost<{
    package: string;
    payment_plan: string;
    payment_preference: string;
    installment_amount: number;
    currency: string;
    payment_status: string;
    invoice_id: number | null;
    payment_reference: string | null;
    notification_status: string;
  }>("GetSchoolEligibilityPaymentPlan", {
    client_id: session.clientId,
    application_reference: reference,
  });

  return reply(200, {
    success: true,
    data: {
      ...result.data,
      payment_plan: plan.success ? plan.data : null,
    },
  });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session || !Number.isSafeInteger(session.clientId) || session.clientId <= 0) {
    return reply(401, { success: false, message: "Please sign in to edit this application." });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return reply(400, { success: false, message: "Invalid application update." });
  }

  const reference = typeof body.application_reference === "string" ? body.application_reference.trim() : "";
  if (!/^ELU-[A-F0-9]{16}$/.test(reference)) {
    return reply(400, { success: false, message: "A valid application reference is required." });
  }

  const fields = ["school_name","registration_number","school_email","school_phone","school_type","county","contact_name","contact_role"] as const;
  const values: Record<string, string | number> = { client_id: session.clientId, application_reference: reference };
  for (const key of fields) {
    const value = typeof body[key] === "string" ? body[key].trim() : "";
    if (!value || value.length > ({ school_name:180, registration_number:100, school_email:180, school_phone:40, school_type:30, county:80, contact_name:120, contact_role:100 }[key])) {
      return reply(400, { success: false, message: "Please complete all school and authorised-contact fields." });
    }
    values[key] = value;
  }
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(values.school_email)) ||
      !["public","private","faith_based","other"].includes(String(values.school_type))) {
    return reply(400, { success: false, message: "Check the school email and category." });
  }

  const updated = await bridgePost<{ updated: boolean }>("UpdateSchoolEligibilityApplication", values);
  if (!updated.success || updated.data.updated !== true) {
    return reply(409, { success: false, message: "This application cannot be edited in its current state. Only drafts and applications requiring more information can be changed." });
  }
  return reply(200, { success: true, data: { updated: true } });
}
