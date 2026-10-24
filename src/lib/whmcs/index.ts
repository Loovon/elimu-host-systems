"server only";
/**
 * Barrel — re-exports all server-side WHMCS utilities.
 * Import from "@/lib/whmcs" in server components and server actions only.
 */

export * from "./client";
export * from "./actions";
export * from "./session";
export * from "./catalogue";
// validate exports validateRegister / validateLogin / validateCheckout
// (validateLogin does not clash — actions.ts exports whmcs API wrappers only)
export {
  validateRegister,
  validateLogin,
  validateCheckout,
  type RegisterInput,
  type LoginInput,
  type CheckoutInput,
  type FieldError,
} from "./validate";
