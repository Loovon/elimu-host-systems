import { NextResponse } from "next/server";
import { getSession } from "@/lib/whmcs/session";

/**
 * Fail-closed boundary for the school eligibility submission workflow.
 *
 * The private DigitalOcean document-storage/review contract is being added
 * separately. Do not accept files into Next.js memory or public Vercel storage.
 * Replace this response only when the authenticated bridge upload contract,
 * private storage and application record are deployed and verified.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: "Please sign in before submitting school documents." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      success: false,
      message: "Secure school-document submission is not yet connected to the private ElimuHost review service. No documents were stored or submitted. Please try again after the service is enabled.",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}
