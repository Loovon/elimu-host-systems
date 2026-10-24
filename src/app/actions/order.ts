"use server";

import { redirect }         from "next/navigation";
import { addOrder }         from "@/lib/whmcs/actions";
import { getSession }       from "@/lib/whmcs/session";
import { validateCheckout } from "@/lib/whmcs/validate";
import type { FieldError }  from "@/lib/whmcs/validate";

export interface CheckoutState {
  errors:  FieldError[];
  general: string | null;
}

export async function checkoutAction(
  _prev: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  // Auth guard — client ID comes from the session only, never from input
  const session = await getSession();
  if (!session) {
    redirect("/login?next=/checkout");
  }

  const paymentmethod = String(formData.get("paymentmethod") ?? "");
  const pidRaw        = String(formData.get("pid")           ?? "");
  const billingcycle  = String(formData.get("billingcycle")  ?? "monthly");

  // Validate payment method input
  const errors = validateCheckout({ paymentmethod });
  if (errors.length > 0) return { errors, general: null };

  // Parse and validate product ID — must be a positive integer
  const pid = parseInt(pidRaw, 10);
  if (!pid || pid <= 0 || !Number.isFinite(pid)) {
    return { errors: [], general: "Invalid product selection. Please return to the hosting page." };
  }

  const result = await addOrder({
    clientid:      session.clientId,
    paymentmethod,
    pids:          [pid],
    billingcycle,
  });

  if (!result.success) {
    return { errors: [], general: result.userMessage };
  }

  // Success — redirect to confirmation with order/invoice numbers only
  redirect(`/checkout/confirmed?order=${result.data.orderid}&invoice=${result.data.invoiceid}`);
}
