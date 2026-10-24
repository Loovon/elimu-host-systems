/**
 * TEMPORARY audit route — Phase 1 only.
 * DELETE this file and its directory after reading the audit output.
 *
 * Reads WHMCS_URL, WHMCS_API_IDENTIFIER, WHMCS_API_SECRET from the
 * server-side environment only. Never logs credentials. Never returns
 * customer payloads. Returns structural status only.
 *
 * Access: GET /api/__audit
 * Protect: add a one-time token check so only the developer can call it.
 */

import type { NextRequest } from "next/server";

const AUDIT_TOKEN = process.env.AUDIT_TOKEN ?? "";

async function whmcsCall(
  base: string,
  identifier: string,
  secret: string,
  action: string,
  extra: Record<string, string | number> = {}
): Promise<{ ok: boolean; data: unknown; status: number }> {
  const body = new URLSearchParams({
    identifier,
    secret,
    action,
    responsetype: "json",
    ...Object.fromEntries(
      Object.entries(extra).map(([k, v]) => [k, String(v)])
    ),
  });

  try {
    const res = await fetch(`${base}/includes/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(10_000),
    });
    const data: unknown = await res.json();
    return { ok: res.ok, data, status: res.status };
  } catch (err: unknown) {
    return {
      ok: false,
      data: { _fetchError: err instanceof Error ? err.message : String(err) },
      status: 0,
    };
  }
}

function safe(data: unknown): unknown {
  // Strip any field that might accidentally carry PII in a structural call.
  if (typeof data !== "object" || data === null) return data;
  const ALLOW = new Set([
    "result", "message", "version", "total", "numresults",
    "products", "product", "paymentmethods", "paymentmethod",
    "pid", "name", "type", "paytype", "billingcycles", "module",
    "currency", "pricingtype", "pricing",
    "action", "errornum", "_fetchError",
  ]);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
    if (ALLOW.has(k)) {
      out[k] = typeof v === "object" && v !== null ? safe(v) : v;
    }
  }
  return out;
}

export async function GET(req: NextRequest) {
  // One-time developer token guard — prevents accidental public exposure.
  const provided = req.headers.get("x-audit-token") ?? req.nextUrl.searchParams.get("tok") ?? "";
  if (!AUDIT_TOKEN || provided !== AUDIT_TOKEN) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const base       = process.env.WHMCS_URL ?? "";
  const identifier = process.env.WHMCS_API_IDENTIFIER ?? "";
  const secret     = process.env.WHMCS_API_SECRET ?? "";

  if (!base || !identifier || !secret) {
    return Response.json(
      {
        credentialsPresent: {
          WHMCS_URL: !!base,
          WHMCS_API_IDENTIFIER: !!identifier,
          WHMCS_API_SECRET: !!secret,
        },
        error: "One or more required server-side environment variables are missing. Set WHMCS_URL, WHMCS_API_IDENTIFIER, WHMCS_API_SECRET in .env.local (never in .env or committed files).",
      },
      { status: 500 }
    );
  }

  const [whmcsDetails, products, paymentMethods] = await Promise.all([
    whmcsCall(base, identifier, secret, "WhmcsDetails"),
    whmcsCall(base, identifier, secret, "GetProducts"),
    whmcsCall(base, identifier, secret, "GetPaymentMethods"),
  ]);

  return Response.json(
    {
      credentialsPresent: { WHMCS_URL: true, WHMCS_API_IDENTIFIER: true, WHMCS_API_SECRET: true },
      whmcsDetails:    { httpStatus: whmcsDetails.status,    data: safe(whmcsDetails.data) },
      products:        { httpStatus: products.status,        data: safe(products.data) },
      paymentMethods:  { httpStatus: paymentMethods.status,  data: safe(paymentMethods.data) },
      documentation: {
        AddClient: {
          action: "AddClient",
          requiredFields: ["firstname","lastname","email","address1","city","state","postcode","country","phonenumber","password2"],
          countryNote: "Use ISO 2-letter code, e.g. 'KE' for Kenya",
          returns: "clientid on success",
        },
        ValidateLogin: {
          action: "ValidateLogin",
          requiredFields: ["email","password2"],
          note: "Returns userid and passwordhash on success. Never log password2.",
          twoFactor: "If 2FA is enabled on the account WHMCS returns result=error with a message; redirect customer to WHMCS login.",
        },
        CreateSsoToken: {
          action: "CreateSsoToken",
          requiredFields: ["client_id","destination"],
          destinations: ["clientarea:home","clientarea:invoices","clientarea:invoice&invoiceid={id}","clientarea:services"],
          note: "Token is single-use and short-lived. Append as ?ssotoken= to the WHMCS URL.",
        },
        AddOrder: {
          action: "AddOrder",
          requiredFields: ["clientid","paymentmethod","pid[]"],
          optionalFields: ["billingcycle","domain","domaintype"],
          returns: "orderid, invoiceid on success",
        },
        GetClientsDetails: {
          action: "GetClientsDetails",
          requiredFields: ["clientid OR email"],
          returns: "Structural client record — firstname, lastname, email, status, etc.",
        },
        GetClientsProducts: {
          action: "GetClientsProducts",
          requiredFields: ["clientid"],
          returns: "Array of active/suspended products: id, name, status, regdate, nextduedate",
        },
        GetInvoices: {
          action: "GetInvoices",
          requiredFields: ["userid"],
          returns: "Array of invoices: id, total, status, duedate",
        },
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
