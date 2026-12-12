import { createHmac, timingSafeEqual } from "node:crypto";

const PREFIX = "sha256=";

/** Computes the value Meta sends in X-Hub-Signature-256 for a raw body. */
export function computeSignature(rawBody: string, appSecret: string): string {
  return PREFIX + createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
}

/**
 * Checks X-Hub-Signature-256 ("sha256=<hex HMAC of the raw body>") in constant time.
 * Must run on the exact raw body, before any JSON parsing.
 */
export function isValidSignature(
  rawBody: string,
  header: string | null,
  appSecret: string,
): boolean {
  if (!header || !header.startsWith(PREFIX) || !appSecret) return false;
  const expected = Buffer.from(computeSignature(rawBody, appSecret), "utf8");
  const received = Buffer.from(header, "utf8");
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}
