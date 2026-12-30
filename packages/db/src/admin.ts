import { randomBytes, timingSafeEqual, createHash } from "crypto";

/** Generate a cryptographically random admin token */
export function generateAdminToken(): string {
  return randomBytes(48).toString("base64url");
}

/** Hash an admin token for storage (never store plain text) */
export function hashAdminToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time comparison of admin tokens */
export function verifyAdminToken(inputToken: string, storedHash: string): boolean {
  const inputHash = hashAdminToken(inputToken);
  if (inputHash.length !== storedHash.length) return false;
  return timingSafeEqual(Buffer.from(inputHash), Buffer.from(storedHash));
}
