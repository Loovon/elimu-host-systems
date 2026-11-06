 import "server-only";
/**
 * Typed WHMCS action wrappers.
 * Each function calls whmcsPost with the correct params and returns a
 * narrowly-typed WhmcsResult. No business logic here — just API shape.
 */

import { whmcsPost, type WhmcsResult } from "./client";
import { cacheLife, cacheTag } from "next/cache";

// --------------------------------------------------------------------------
// Response shapes (manual — no Zod)
// --------------------------------------------------------------------------

export interface WhmcsProduct {
  pid:           number;
  name:          string;
  description:   string;
  type:          string;
  paytype:       string;
  module:        string;
  pricing:       Record<string, { monthly?: string; annually?: string; biennially?: string; triennially?: string }>;
}

interface GetProductsResponse {
  result:     "success";
  numresults: number;
  products:   { product: WhmcsProduct[] };
  [key: string]: unknown;
}

export interface WhmcsPaymentMethod {
  module:      string;
  displayname: string;
}

interface GetPaymentMethodsResponse {
  result:         "success";
  paymentmethods: { paymentmethod: WhmcsPaymentMethod[] };
  [key: string]: unknown;
}

export interface WhmcsClientDetails {
  id:            number;
  firstname:     string;
  lastname:      string;
  email:         string;
  status:        string;
  currency_code: string;
  [key: string]: unknown;
}

interface GetClientsDetailsResponse {
  result: "success";
  client: WhmcsClientDetails;
  [key: string]: unknown;
}

export interface WhmcsClientProduct {
  id:          number;
  name:        string;
  status:      string;
  regdate:     string;
  nextduedate: string;
  domain:      string;
}

interface GetClientsProductsResponse {
  result:     "success";
  numresults: number;
  products:   { product: WhmcsClientProduct[] };
  [key: string]: unknown;
}

export interface WhmcsInvoice {
  id:              number;
  userid:          number;
  total:           string;
  status:          string;
  duedate:         string;
  currencycode:    string;
  currencyprefix?: string;
  currencysuffix?: string;
}

interface GetInvoicesResponse {
  result:     "success";
  numresults: number;
  invoices:   { invoice: WhmcsInvoice[] };
  [key: string]: unknown;
}

interface AddClientResponse {
  result:   "success";
  clientid: number;
  [key: string]: unknown;
}

interface ValidateLoginResponse {
  result:       "success";
  userid:       number;
  passwordhash: string;
  [key: string]: unknown;
}

interface AddOrderResponse {
  result:    "success";
  orderid:   number;
  invoiceid: number;
  [key: string]: unknown;
}

interface CreateSsoTokenResponse {
  result:      "success";
  access_token: string;
  redirect_url: string;
  [key: string]: unknown;
}

// --------------------------------------------------------------------------
// Catalogue (shared, cacheable — no user data)
// --------------------------------------------------------------------------

export async function getProducts(): Promise<WhmcsResult<GetProductsResponse>> {
  "use cache";
  cacheLife({ revalidate: 300, stale: 600, expire: 3600 }); // 5-min revalidate
  cacheTag("whmcs-products");
  return whmcsPost<GetProductsResponse>("GetProducts");
}

export async function getPaymentMethods(): Promise<WhmcsResult<GetPaymentMethodsResponse>> {
  "use cache";
  cacheLife({ revalidate: 300, stale: 600, expire: 3600 });
  cacheTag("whmcs-payment-methods");
  return whmcsPost<GetPaymentMethodsResponse>("GetPaymentMethods");
}

// --------------------------------------------------------------------------
// Client registration & auth (never cached)
// --------------------------------------------------------------------------

export interface AddClientInput {
  firstname:   string;
  lastname:    string;
  email:       string;
  address1:    string;
  city:        string;
  state:       string;
  postcode:    string;
  country:     string;   // ISO-2, e.g. "KE"
  phonenumber: string;
  password2:   string;   // plain — transmitted over HTTPS to WHMCS; never stored here
}

export async function addClient(
  input: AddClientInput
): Promise<WhmcsResult<AddClientResponse>> {
  return whmcsPost<AddClientResponse>("AddClient", { ...input });
}

export async function validateLogin(
  email: string,
  password: string
): Promise<WhmcsResult<ValidateLoginResponse>> {
  return whmcsPost<ValidateLoginResponse>("ValidateLogin", {
    email,
    password2: password, // WHMCS field name
  });
}

// --------------------------------------------------------------------------
// Orders (never cached)
// --------------------------------------------------------------------------

export interface AddOrderInput {
  clientid:      number;
  paymentmethod: string;
  pids:          number[];   // product IDs
  billingcycle?: string;
}

export async function addOrder(
  input: AddOrderInput
): Promise<WhmcsResult<AddOrderResponse>> {
  return whmcsPost<AddOrderResponse>("AddOrder", {
    clientid:      input.clientid,
    paymentmethod: input.paymentmethod,
    "pid[]":       input.pids.map(String),
    ...(input.billingcycle ? { billingcycle: input.billingcycle } : {}),
  });
}

// --------------------------------------------------------------------------
// Client-area reads (user-specific — never cached)
// --------------------------------------------------------------------------

export async function getClientsDetails(
  clientid: number
): Promise<WhmcsResult<GetClientsDetailsResponse>> {
  return whmcsPost<GetClientsDetailsResponse>("GetClientsDetails", { clientid });
}

export async function getClientsProducts(
  clientid: number
): Promise<WhmcsResult<GetClientsProductsResponse>> {
  return whmcsPost<GetClientsProductsResponse>("GetClientsProducts", { clientid });
}


// --------------------------------------------------------------------------
// Single invoice lookup (user-specific — never cached)
// --------------------------------------------------------------------------

export interface WhmcsInvoiceDetails {
  invoiceid: number;
  userid: number;
  total: string;
  balance: string;
  status: string;
  paymentmethod: string;
  [key: string]: unknown;
}

interface GetInvoiceResponse extends WhmcsInvoiceDetails {
  result: "success";
}

export async function getInvoice(
  invoiceid: number
): Promise<WhmcsResult<GetInvoiceResponse>> {
  return whmcsPost<GetInvoiceResponse>("GetInvoice", {
    invoiceid,
  });
}


export async function getInvoices(
  userid: number
): Promise<WhmcsResult<GetInvoicesResponse>> {
  return whmcsPost<GetInvoicesResponse>("GetInvoices", { userid });
}

// --------------------------------------------------------------------------
// SSO token (user-specific — never cached)
// --------------------------------------------------------------------------

export type SsoDestination =
  | "clientarea:home"
  | "clientarea:invoices"
  | `clientarea:invoice&invoiceid=${number}`
  | "clientarea:services";

export async function createSsoToken(
  clientId: number,
  destination: SsoDestination
): Promise<WhmcsResult<CreateSsoTokenResponse>> {
  return whmcsPost<CreateSsoTokenResponse>("CreateSsoToken", {
    client_id:   clientId,
    destination,
  });
}




// ── Paystack payment recording ──────────────────────────────────

export interface AddInvoicePaymentInput {
  invoiceid: number;
  transid:   string;
  gateway:   string;
  date:      string;
  amount?:   number;
  fees?:     number;
  noemail?:  boolean;
}

interface AddInvoicePaymentResponse {
  result: "success";
  [key: string]: unknown;
}

export async function addInvoicePayment(
  input: AddInvoicePaymentInput
): Promise<WhmcsResult<AddInvoicePaymentResponse>> {
  return whmcsPost<AddInvoicePaymentResponse>("AddInvoicePayment", {
    invoiceid: input.invoiceid,
    transid:   input.transid,
    gateway:   input.gateway,
    date:      input.date,
    ...(input.amount !== undefined ? { amount: input.amount } : {}),
    ...(input.fees   !== undefined ? { fees:   input.fees }   : {}),
    noemail: (input.noemail ?? true) ? 1 : 0,
  });
}

// ── Order acceptance after verified payment ─────────────────────

export interface AcceptOrderInput {
  orderid:    number;
  autosetup?: boolean;
  sendemail?: boolean;
}

interface AcceptOrderResponse {
  result: "success";
  [key: string]: unknown;
}

export async function acceptOrder(
  input: AcceptOrderInput
): Promise<WhmcsResult<AcceptOrderResponse>> {
  return whmcsPost<AcceptOrderResponse>("AcceptOrder", {
    orderid:   input.orderid,
    autosetup: (input.autosetup ?? false) ? 1 : 0,
    sendemail: (input.sendemail ?? false) ? 1 : 0,
  });
}
