"server only";
/**
 * Session management — server-side only.
 *
 * Cookie holds ONLY:  { clientId: number, exp: number }
 * Signed with HMAC-SHA256 using SESSION_SECRET via Web Crypto.
 * httpOnly | Secure | SameSite=Lax | Max-Age 24 h
 *
 * No password, hash, personal data, or WHMCS credentials in the cookie.
 * Constant-time comparison prevents timing attacks on the signature.
 */

import { cookies } from "next/headers";

const COOKIE_NAME = "eh_session";
const MAX_AGE_S   = 60 * 60 * 24; // 24 hours

export interface SessionPayload {
  clientId: number;
  exp:      number; // Unix timestamp (ms)
}

// --------------------------------------------------------------------------
// Crypto helpers
// --------------------------------------------------------------------------

async function getKey(): Promise<CryptoKey | null> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) return null;
  const enc = new TextEncoder().encode(secret);
  return crypto.subtle.importKey("raw", enc, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function b64url(buf: ArrayBuffer | Uint8Array): string {
  const ab = buf instanceof Uint8Array ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf;
  return Buffer.from(ab as ArrayBuffer).toString("base64url");
}

function parseB64url(s: string): Uint8Array | null {
  try {
    const b = Buffer.from(s, "base64url");
    return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  } catch {
    return null;
  }
}

/** Constant-time comparison of two Uint8Arrays */
function safeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// --------------------------------------------------------------------------
// Sign / verify
// --------------------------------------------------------------------------

async function sign(payload: SessionPayload): Promise<string | null> {
  const key = await getKey();
  if (!key) return null;
  const json  = JSON.stringify(payload);
  const data  = new TextEncoder().encode(json);
  const sigAB = await crypto.subtle.sign("HMAC", key, data.buffer as ArrayBuffer);
  return `${b64url(data)}.${b64url(sigAB)}`;
}

async function verify(token: string): Promise<SessionPayload | null> {
  const key = await getKey();
  if (!key) return null;

  const dot = token.indexOf(".");
  if (dot === -1) return null;

  const dataPart = token.slice(0, dot);
  const sigPart  = token.slice(dot + 1);

  const data = parseB64url(dataPart);
  const sig  = parseB64url(sigPart);
  if (!data || !sig) return null;

  // Verify signature (constant-time via subtle.verify)
  const dataAB = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  const sigAB  = sig.buffer.slice(sig.byteOffset, sig.byteOffset + sig.byteLength) as ArrayBuffer;
  const valid  = await crypto.subtle.verify("HMAC", key, sigAB, dataAB);
  if (!valid) return null;

  // Double-check with a fresh signature (constant-time comparison of raw bytes)
  const freshSigAB = await crypto.subtle.sign("HMAC", key, dataAB);
  const freshSig   = new Uint8Array(freshSigAB);
  if (!safeEqual(freshSig, new Uint8Array(sigAB))) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(data));
  } catch {
    return null;
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    typeof (payload as SessionPayload).clientId !== "number" ||
    typeof (payload as SessionPayload).exp !== "number"
  ) {
    return null;
  }

  const p = payload as SessionPayload;
  if (Date.now() > p.exp) return null; // expired

  return p;
}

// --------------------------------------------------------------------------
// Public API
// --------------------------------------------------------------------------

/** Write a new session cookie for the given WHMCS client ID. */
export async function createSession(clientId: number): Promise<boolean> {
  const payload: SessionPayload = {
    clientId,
    exp: Date.now() + MAX_AGE_S * 1000,
  };
  const token = await sign(payload);
  if (!token) return false;

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge:   MAX_AGE_S,
    path:     "/",
  });
  return true;
}

/** Read and verify the session. Returns null if missing, expired, or invalid. */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const raw   = store.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  return verify(raw);
}

/** Destroy the session cookie. */
export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
