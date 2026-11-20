
import { NextResponse } from "next/server";
import {
  ALLOWED_EXTENSIONS,
  validateDomain,
  type AllowedExtension,
} from "@/lib/domain-validation";
import { bridgePost } from "@/lib/whmcs/client";



interface DomainCheckData {
  domain: string;
  available: boolean;
  reason: string | null;
  epp_code: string;
  message: string;
  client_transaction_id?: string;
  server_transaction_id?: string;
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { success: false, error: "Invalid request." },
      { status: 400 }
    );
  }

  const input = body as Record<string, unknown>;

  if (
    typeof input.domain !== "string" ||
    typeof input.extension !== "string" ||
    !ALLOWED_EXTENSIONS.includes(
      input.extension as AllowedExtension
    )
  ) {
    return NextResponse.json(
      { success: false, error: "Please provide a valid domain and extension." },
      { status: 400 }
    );
  }

  const validation = validateDomain(
    input.domain,
    input.extension as AllowedExtension
  );

  if (!validation.valid) {
    return NextResponse.json(
      { success: false, error: validation.error },
      { status: 400 }
    );
  }

  const result = await bridgePost<DomainCheckData>(
    "EppDomainCheck",
    { domain: validation.normalised }
  );

  if (!result.success) {
    return NextResponse.json(
      {
        success: false,
        error: "We couldn't check this domain right now. Please try again shortly.",
      },
      { status: 502 }
    );
  }

  if (typeof result.data.available !== "boolean") {
    console.error("[DomainCheck] Registry returned an invalid availability result.");

    return NextResponse.json(
      {
        success: false,
        error: "The registry returned an unexpected response. Please try again.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      data: {
        domain: validation.normalised,
        available: result.data.available,
        reason: result.data.reason ?? null,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
