"use client";

import { useActionState, useId } from "react";
import { checkoutAction, type CheckoutState } from "@/app/actions/order";
import type { WhmcsPaymentMethod } from "@/lib/whmcs/actions";

interface Props {
  plan:           { pid: number; name: string; price: string };
  paymentMethods: WhmcsPaymentMethod[];
  billingCycles:  string[];
}

const initial: CheckoutState = { errors: [], general: null };

export function CheckoutForm({ plan, paymentMethods, billingCycles }: Props) {
  const [state, action, pending] = useActionState(checkoutAction, initial);
  const pmId      = useId();
  const cycleId   = useId();
  const pmErrId   = `${pmId}-err`;
  const pmError   = state.errors.find((e) => e.field === "paymentmethod")?.message;

  return (
    <form action={action} noValidate>
      {/* Hidden — server re-validates these; client values are only for UX */}
      <input type="hidden" name="pid" value={plan.pid} />

      {state.general && (
        <div role="alert" style={{ marginBottom: "1.25rem", padding: "0.875rem 1rem", borderRadius: "var(--radius-sm)", border: "1px solid #C0392B", backgroundColor: "rgba(192,57,43,0.06)", fontSize: "var(--text-sm)", color: "#C0392B" }}>
          {state.general}
        </div>
      )}

      {/* Order summary */}
      <div className="card" style={{ marginBottom: "1.5rem" }}>
        <p style={{ fontFamily: "var(--font-display)", fontWeight: 600, marginBottom: "0.25rem" }}>
          {plan.name}
        </p>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: 0 }}>
          {plan.price}
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {/* Billing cycle */}
        {billingCycles.length > 1 && (
          <div>
            <label htmlFor={cycleId} className="form-label">
              Billing cycle <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <select id={cycleId} name="billingcycle" className="form-select" defaultValue="monthly">
              {billingCycles.map((c) => (
                <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
              ))}
            </select>
          </div>
        )}
        {billingCycles.length <= 1 && (
          <input type="hidden" name="billingcycle" value={billingCycles[0] ?? "monthly"} />
        )}

        {/* Payment method */}
        <div>
          <label htmlFor={pmId} className="form-label">
            Payment method <span className="required-mark" aria-hidden="true">*</span>
          </label>
          {paymentMethods.length > 0 ? (
            <select
              id={pmId} name="paymentmethod"
              className="form-select"
              aria-invalid={pmError ? "true" : undefined}
              aria-describedby={pmError ? pmErrId : undefined}
            >
              <option value="">Select payment method</option>
              {paymentMethods.map((m) => (
                <option key={m.module} value={m.module}>{m.displayname}</option>
              ))}
            </select>
          ) : (
            <>
              <input
                id={pmId} name="paymentmethod" type="text"
                className="form-input"
                placeholder="e.g. bank_transfer"
                aria-invalid={pmError ? "true" : undefined}
                aria-describedby={pmError ? pmErrId : undefined}
              />
              <p style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", marginTop: "0.25rem" }}>
                Payment methods could not be loaded. Please enter the method name as provided by support.
              </p>
            </>
          )}
          {pmError && <p id={pmErrId} className="form-error">{pmError}</p>}
        </div>

        <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: 0 }}>
          Placing this order creates a WHMCS invoice. You will be directed to the secure customer portal to complete payment. No payment is taken on this page.
        </p>

        <button type="submit" className="btn btn-primary" disabled={pending} aria-disabled={pending}>
          {pending ? "Placing order…" : "Place order"}
        </button>
      </div>
    </form>
  );
}
