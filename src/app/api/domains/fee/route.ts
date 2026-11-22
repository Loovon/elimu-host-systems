
import { NextResponse } from "next/server";
import {
  ALLOWED_EXTENSIONS,
  validateDomain,
  type AllowedExtension,
} from "@/lib/domain-validation";
import { bridgePost } from "@/lib/whmcs/client";
import {
  calculateDomainPrice,
  MIN_PERIOD_YEARS,
  MAX_PERIOD_YEARS,
} from "@/lib/domain-pricing";

interface DomainFeeData {
  success: boolean;
  domain: string;
  available: boolean;
  currency: string;
  registry_fee: string | null;
  period_years: number;
  epp_code: string;
  message: string;
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid request." },
        { status: 400 }
      );
    }

    const input = body as Record<string, unknown>;

    if (
      typeof input.domain !== "string" ||
      typeof input.period_years !== "number" ||
      !Number.isInteger(input.period_years) ||
      input.period_years < MIN_PERIOD_YEARS ||
      input.period_years > MAX_PERIOD_YEARS
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid domain or registration period." },
        { status: 400 }
      );
    }

    const domainInput = input.domain;

    const extension = ALLOWED_EXTENSIONS.find((ext) =>
      domainInput.toLowerCase().trim().endsWith(ext)
    );

    if (!extension) {
      return NextResponse.json(
        { success: false, error: "Unsupported domain extension." },
        { status: 400 }
      );
    }

    const validation = validateDomain(
      domainInput,
      extension as AllowedExtension
    );

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const result = await bridgePost<DomainFeeData>(
      "EppDomainCreateFee",
      {
        domain: validation.normalised,
        period_years: input.period_years,
      }
    );

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: "We could not retrieve the live registration price. Please try again.",
        },
        { status: 502 }
      );
    }

    if (
      result.data.success !== true ||
      result.data.available !== true ||
      result.data.registry_fee === null ||
      result.data.currency !== "KES"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "This domain cannot currently be quoted for registration.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          domain: result.data.domain,
          registry_fee: result.data.registry_fee,
          customer_price: calculateDomainPrice(
            result.data.registry_fee,
            result.data.period_years,
            result.data.domain
          ).customerPrice,
          currency: result.data.currency,
          period_years: result.data.period_years,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to retrieve the registration price." },
      { status: 500 }
    );
  }
}
