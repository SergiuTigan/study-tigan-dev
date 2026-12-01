// Signed session token for the `study_session` cookie — replaces the
// previous hardcoded "authenticated" value (forgeable by anyone who set
// that exact cookie by hand, no exploit needed). Same shape as alfred-api's
// own `wtk.<expiry>.<hmac>` session tokens: `<expiryEpochMs>.<hmacHex>`,
// HMAC-SHA256 over the expiry with a server-side secret, timing-safe
// verify. Login credential check itself is unchanged — this only fixes the
// session cookie's forgeability.
import { createHmac, timingSafeEqual } from "node:crypto";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days, matches the cookie's own maxAge

function secret(): string {
  const s = process.env.STUDY_SESSION_SECRET ?? import.meta.env.STUDY_SESSION_SECRET;
  if (!s) throw new Error("STUDY_SESSION_SECRET is not set");
  return s;
}

function hmac(expiresAt: number): string {
  return createHmac("sha256", secret()).update(String(expiresAt)).digest("hex");
}

export function signSession(): string {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  return `${expiresAt}.${hmac(expiresAt)}`;
}

export function verifySession(value: string | undefined): boolean {
  if (!value) return false;
  const dot = value.indexOf(".");
  if (dot < 0) return false;
  const expiresAtStr = value.slice(0, dot);
  const givenHmac = value.slice(dot + 1);
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;

  const expectedHmac = hmac(expiresAt);
  const a = Buffer.from(givenHmac, "hex");
  const b = Buffer.from(expectedHmac, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
