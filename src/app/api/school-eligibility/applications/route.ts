import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/whmcs/session";
import { bridgePost } from "@/lib/whmcs/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const DOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.sc\.ke$/i;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

function field(form: FormData, name: string, max: number): string {
  return String(form.get(name) ?? "").trim().slice(0, max);
}

function safeFilename(name: string): string {
  return name.replace(/[\\/\u0000-\u001f\u007f]/g, "_").slice(0, 180) || "document";
}

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, message },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return jsonError("Please sign in before submitting school documents.", 401);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("The submitted form could not be read. Please try again.", 400);
  }

  const domain = field(form, "domain", 253).toLowerCase();
  const schoolName = field(form, "school_name", 180);
  const registrationNumber = field(form, "registration_number", 100);
  const schoolEmail = field(form, "school_email", 180).toLowerCase();
  const schoolPhone = field(form, "school_phone", 40);
  const schoolType = field(form, "school_type", 30);
  const county = field(form, "county", 80);
  const contactName = field(form, "contact_name", 120);
  const contactRole = field(form, "contact_role", 100);

  if (!DOMAIN_RE.test(domain)) return jsonError("A valid .sc.ke domain is required.", 400);
  if (schoolName.length < 2 || registrationNumber.length < 2 ||
      !EMAIL_RE.test(schoolEmail) || schoolPhone.length < 7 ||
      !["public", "private", "faith_based", "other"].includes(schoolType) ||
      county.length < 2 || contactName.length < 2 || contactRole.length < 2) {
    return jsonError("Complete all required school and authorised-contact details.", 400);
  }

  const documents = form.getAll("documents");
  if (documents.length < 1 || documents.length > 5 ||
      documents.some(item => !(item instanceof File))) {
    return jsonError("Attach between 1 and 5 supporting documents.", 400);
  }

  const files = documents as File[];
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_TOTAL_BYTES || files.some(file =>
    file.size < 1 || file.size > MAX_FILE_BYTES || !ALLOWED_TYPES.has(file.type)
  )) {
    return jsonError("Use PDF, JPG or PNG files, up to 10 MB each and 25 MB total.", 400);
  }

  // The bridge re-checks actual file MIME using finfo and enforces private storage.
  const created = await bridgePost<{ application_reference: string }>(
    "CreateSchoolEligibilityApplication",
    {
      client_id: session.clientId,
      domain,
      school_name: schoolName,
      registration_number: registrationNumber,
      school_email: schoolEmail,
      school_phone: schoolPhone,
      school_type: schoolType,
      county,
      contact_name: contactName,
      contact_role: contactRole,
    }
  );

  if (!created.success || !created.data.application_reference) {
    return jsonError(created.success ? "The application could not be created." : created.userMessage, 502);
  }

  const reference = created.data.application_reference;
  for (const file of files) {
    const bytes = Buffer.from(await file.arrayBuffer());
    const uploaded = await bridgePost<{ stored: boolean }>(
      "UploadSchoolEligibilityDocument",
      {
        client_id: session.clientId,
        application_reference: reference,
        original_filename: safeFilename(file.name),
        declared_mime: file.type,
        file_base64: bytes.toString("base64"),
      }
    );

    if (!uploaded.success || uploaded.data.stored !== true) {
      // Leave the application unapproved; an incomplete upload can never pass
      // the bridge's approval check. Reviewer must see it as incomplete.
      return jsonError(
        `Application ${reference} was created, but a document could not be uploaded. Please contact ElimuHost support and quote this reference. No payment or registration was initiated.`,
        502
      );
    }
  }

  return NextResponse.json(
    {
      success: true,
      data: { application_reference: reference, status: "submitted" },
      message: "Your documents have been submitted securely for review.",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
