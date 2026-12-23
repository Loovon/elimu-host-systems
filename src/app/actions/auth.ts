"use server";

import { redirect }        from "next/navigation";
import { addClient, validateLogin as whmcsValidateLogin, getClientsDetailsByEmail } from "@/lib/whmcs/actions";
import { createSession, clearSession }                    from "@/lib/whmcs/session";
import { validateRegister, validateLogin, type RegisterInput, type FieldError } from "@/lib/whmcs/validate";

// ---------------------------------------------------------------------------
// Register
// ---------------------------------------------------------------------------

export interface RegisterState {
  errors:  FieldError[];
  general: string | null;
}

export async function registerAction(
  _prev: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const get = (k: string) => String(formData.get(k) ?? "");
  const requestedNext = get("next");
  const nextPath = requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\") ? requestedNext : "/client-area";

  const input: RegisterInput = {
    firstname:   get("firstname"),
    lastname:    get("lastname"),
    email:       get("email"),
    phonenumber: get("phonenumber"),
    address1:    get("address1"),
    city:        get("city"),
    state:       get("state"),
    postcode:    get("postcode"),
    country:     get("country"),
    password:    get("password"),
    confirm:     get("confirm"),
    honeypot:    get("website"), // hidden honeypot field named "website"
  };

  const errors = validateRegister(input);
  if (errors.length > 0) {
    // Bot hit — return identical-looking success to fool bots; real users
    // never hit __bot because the field is CSS-hidden and has no label.
    if (errors[0].field === "__bot") return { errors: [], general: null };
    return { errors, general: null };
  }

  // Do not inherit WHMCS's USD base currency for Kenyan registrations.
  const kesCurrencyId = Number(process.env.WHMCS_KES_CURRENCY_ID);
  if (!Number.isSafeInteger(kesCurrencyId) || kesCurrencyId <= 0) {
    console.error("[Auth] WHMCS_KES_CURRENCY_ID is missing or invalid");
    return { errors: [], general: "Account registration is temporarily unavailable. Please contact ElimuHost support." };
  }

  const result = await addClient({
    firstname:   input.firstname.trim(),
    lastname:    input.lastname.trim(),
    email:       input.email.trim().toLowerCase(),
    address1:    input.address1.trim(),
    city:        input.city.trim(),
    state:       input.state.trim(),
    postcode:    input.postcode.trim(),
    country:     input.country.trim().toUpperCase(),
    skipvalidation: true,
    phonenumber: input.phonenumber.trim(),
    currency:    kesCurrencyId,
    password2:   input.password,
  });

  if (!result.success) {
    // "email already exists" is safe to surface (not enumeration — user
    // supplied the email themselves)
    return { errors: [], general: result.userMessage };
  }

  const ok = await createSession(result.data.clientid);
  if (!ok) {
    return { errors: [], general: "Account created. Please log in to continue." };
  }

  redirect(nextPath);
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

export interface LoginState {
  errors:          FieldError[];
  general:         string | null;
  twoFactorNeeded: boolean;
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const requestedNext = String(formData.get("next") ?? "");
  const nextPath = requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\") ? requestedNext : "/client-area";
  const email    = String(formData.get("email")    ?? "");
  const password = String(formData.get("password") ?? "");

  const errors = validateLogin({ email, password });
  if (errors.length > 0) return { errors, general: null, twoFactorNeeded: false };

  const result = await whmcsValidateLogin(email.trim().toLowerCase(), password);

  if (!result.success) {
    if (result.userMessage === "TWO_FACTOR_REQUIRED") {
      return { errors: [], general: null, twoFactorNeeded: true };
    }
    return { errors: [], general: result.userMessage, twoFactorNeeded: false };
  }

  // WHMCS ValidateLogin returns a user ID. The client-area session must
  // contain the owning client ID used by GetClientsDetails and invoice APIs.
  const clientResult = await getClientsDetailsByEmail(email.trim().toLowerCase());
  const client = clientResult.success ? clientResult.data.client : null;
  if (!client || !Number.isSafeInteger(Number(client.id)) || Number(client.id) <= 0 ||
      String(client.email ?? "").trim().toLowerCase() !== email.trim().toLowerCase()) {
    console.error("[Auth] Login validated but WHMCS client could not be resolved by primary email", {
      lookupSucceeded: clientResult.success,
      returnedClientId: client ? Number.isSafeInteger(Number(client.id)) && Number(client.id) > 0 : false,
      emailMatched: client ? String(client.email ?? "").trim().toLowerCase() === email.trim().toLowerCase() : false,
    });
    return {
      errors: [],
      general: "Your login was accepted, but we could not load your WHMCS client account. Please try again or contact support.",
      twoFactorNeeded: false,
    };
  }

  const ok = await createSession(Number(client.id));
  if (!ok) {
    return {
      errors: [],
      general: "Login succeeded but we could not start your session. Please try again.",
      twoFactorNeeded: false,
    };
  }

  redirect(nextPath);
}

// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/");
}
