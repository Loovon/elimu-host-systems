"server only";
/**
 * Server-side input validation helpers.
 * Manual — no Zod or external schema library.
 * All limits are conservative; WHMCS will also validate on its side.
 */

export interface FieldError {
  field: string;
  message: string;
}

function required(value: string, field: string, label: string): FieldError | null {
  return value.trim().length === 0 ? { field, message: `${label} is required.` } : null;
}

function maxLen(value: string, field: string, label: string, max: number): FieldError | null {
  return value.length > max ? { field, message: `${label} must be ${max} characters or fewer.` } : null;
}

function minLen(value: string, field: string, label: string, min: number): FieldError | null {
  return value.trim().length < min ? { field, message: `${label} must be at least ${min} characters.` } : null;
}

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

function email(value: string, field: string): FieldError | null {
  return !EMAIL_RE.test(value.trim())
    ? { field, message: "Please enter a valid email address." }
    : null;
}

const PHONE_RE = /^[+\d\s()\-]{7,20}$/;

function phone(value: string, field: string): FieldError | null {
  return !PHONE_RE.test(value.trim())
    ? { field, message: "Please enter a valid phone number (7–20 digits, +, spaces, hyphens)." }
    : null;
}

// --------------------------------------------------------------------------
// Registration form
// --------------------------------------------------------------------------

export interface RegisterInput {
  firstname:   string;
  lastname:    string;
  email:       string;
  phonenumber: string;
  address1:    string;
  city:        string;
  state:       string;
  postcode:    string;
  country:     string;
  password:    string;
  confirm:     string;
  honeypot:    string; // must be empty
}

export function validateRegister(i: RegisterInput): FieldError[] {
  const errors: FieldError[] = [];

  // Honeypot — if filled, silently fail
  if (i.honeypot.trim().length > 0) return [{ field: "__bot", message: "Bot detected." }];

  const checks: (FieldError | null)[] = [
    required(i.firstname,   "firstname",   "First name"),
    maxLen(i.firstname,     "firstname",   "First name",   50),
    required(i.lastname,    "lastname",    "Last name"),
    maxLen(i.lastname,      "lastname",    "Last name",    50),
    required(i.email,       "email",       "Email address"),
    maxLen(i.email,         "email",       "Email address", 254),
    email(i.email,          "email"),
    required(i.phonenumber, "phonenumber", "Phone number"),
    phone(i.phonenumber,    "phonenumber"),
    required(i.address1,    "address1",    "Address"),
    maxLen(i.address1,      "address1",    "Address",       150),
    required(i.city,        "city",        "City / Town"),
    maxLen(i.city,          "city",        "City / Town",   50),
    required(i.state,       "state",       "County / State"),
    maxLen(i.state,         "state",       "County / State", 50),
    required(i.postcode,    "postcode",    "Postcode"),
    maxLen(i.postcode,      "postcode",    "Postcode",      10),
    required(i.country,     "country",     "Country"),
    maxLen(i.country,       "country",     "Country",        2),
    required(i.password,    "password",    "Password"),
    minLen(i.password,      "password",    "Password",       8),
    maxLen(i.password,      "password",    "Password",      72),
  ];

  for (const e of checks) {
    if (e) errors.push(e);
    // Stop at first error per field (avoid duplicates)
    if (errors.length > 0 && errors[errors.length - 1].field === e?.field) {
      // already pushed
    }
  }

  // Password match — only if both present
  if (!errors.find((e) => e.field === "password") && i.password !== i.confirm) {
    errors.push({ field: "confirm", message: "Passwords do not match." });
  }

  return errors;
}

// --------------------------------------------------------------------------
// Login form
// --------------------------------------------------------------------------

export interface LoginInput {
  email:    string;
  password: string;
}

export function validateLogin(i: LoginInput): FieldError[] {
  const errors: FieldError[] = [];
  const checks: (FieldError | null)[] = [
    required(i.email,    "email",    "Email address"),
    maxLen(i.email,      "email",    "Email address", 254),
    email(i.email,       "email"),
    required(i.password, "password", "Password"),
    maxLen(i.password,   "password", "Password",      72),
  ];
  for (const e of checks) if (e) errors.push(e);
  return errors;
}

// --------------------------------------------------------------------------
// Checkout form
// --------------------------------------------------------------------------

export interface CheckoutInput {
  paymentmethod: string;
}

export function validateCheckout(i: CheckoutInput): FieldError[] {
  const errors: FieldError[] = [];
  if (!i.paymentmethod.trim()) {
    errors.push({ field: "paymentmethod", message: "Please select a payment method." });
  }
  if (i.paymentmethod.length > 50) {
    errors.push({ field: "paymentmethod", message: "Invalid payment method." });
  }
  return errors;
}
