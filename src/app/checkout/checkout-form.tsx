
"use client";

import { useActionState, useId } from "react";
import {
  checkoutAction,
  type CheckoutState,
} from "@/app/actions/order";

interface Props {
  plan: {
    pid: number;
    name: string;
    price: string;
  };
  billingCycles: string[];
}

const initial: CheckoutState = {
  errors: [],
  general: null,
};

export function CheckoutForm({
  plan,
  billingCycles,
}: Props) {
  const [state, action, pending] = useActionState(
    checkoutAction,
    initial
  );

  const cycleId = useId();

  return (
    <form action={action} noValidate>
      {/* Hidden values are revalidated by the server */}
      <input
        type="hidden"
        name="pid"
        value={plan.pid}
      />

      {state.general && (
        <div
          role="alert"
          style={{
            marginBottom: "1.25rem",
            padding: "0.875rem 1rem",
            borderRadius: "var(--radius-sm)",
            border: "1px solid #C0392B",
            backgroundColor: "rgba(192,57,43,0.06)",
            fontSize: "var(--text-sm)",
            color: "#C0392B",
          }}
        >
          {state.general}
        </div>
      )}

      {/* Order summary */}
      <div
        className="card"
        style={{ marginBottom: "1.5rem" }}
      >
        <p
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 600,
            marginBottom: "0.25rem",
          }}
        >
          {plan.name}
        </p>

        <p
          style={{
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
            marginBottom: 0,
          }}
        >
          {plan.price}
        </p>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "1rem",
        }}
      >
        {/* Billing cycle */}
        {billingCycles.length > 1 && (
          <div>
            <label
              htmlFor={cycleId}
              className="form-label"
            >
              Billing cycle{" "}
              <span
                className="required-mark"
                aria-hidden="true"
              >
                *
              </span>
            </label>

            <select
              id={cycleId}
              name="billingcycle"
              className="form-select"
              defaultValue={
                billingCycles.includes("monthly")
                  ? "monthly"
                  : billingCycles[0]
              }
            >
              {billingCycles.map((cycle) => (
                <option key={cycle} value={cycle}>
                  {cycle.charAt(0).toUpperCase() +
                    cycle.slice(1)}
                </option>
              ))}
            </select>
          </div>
        )}

        {billingCycles.length <= 1 && (
          <input
            type="hidden"
            name="billingcycle"
            value={billingCycles[0] ?? "monthly"}
          />
        )}

        {/* Paystack payment information */}
        <div
          className="card"
          style={{
            padding: "1rem",
            border: "1px solid var(--color-border)",
          }}
        >
          <p
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 600,
              marginBottom: "0.5rem",
            }}
          >
            Secure payment with Paystack
          </p>

          <p
            style={{
              fontSize: "var(--text-sm)",
              color: "var(--color-muted)",
              marginBottom: "0.75rem",
            }}
          >
            Complete your payment securely using the
            available payment options.
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
              marginBottom: "0.75rem",
            }}
          >
            <span className="badge">
              M-PESA
            </span>

            <span className="badge">
              Debit cards
            </span>

            <span className="badge">
              Credit cards
            </span>
          </div>

          <p
            style={{
              fontSize: "var(--text-xs)",
              color: "var(--color-muted)",
              marginBottom: 0,
            }}
          >
            M-PESA is available for supported KES
            payments. Card availability depends on
            your account currency and Paystack settings.
            You will be redirected to Paystack&apos;s secure
            checkout to complete payment.
          </p>
        </div>

        <p
          style={{
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
            marginBottom: 0,
          }}
        >
          Your hosting order and invoice will be created
          before payment. Your service will only proceed
          after payment has been successfully verified.
        </p>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={pending}
          aria-disabled={pending}
        >
          {pending
            ? "Preparing secure payment..."
            : "Continue to secure payment"}
        </button>
      </div>
    </form>
  );
}
