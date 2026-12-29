/** Standard base64 of the 256-bit key in a link, or null when it is missing or damaged. */
export function normalizeKey(value: string | undefined): string | null {
  if (!value) return null;
  try {
    // Accept a key without padding and in base64url form: chat apps change links.
    const bytes = atob(value.replaceAll("-", "+").replaceAll("_", "/"));
    return bytes.length === 32 ? btoa(bytes) : null;
  } catch {
    return null;
  }
}

async function sha256Hex(text: string): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Proof that a reader has the right key, so that the server does not delete a
 * note for a damaged link. One-way: the key is 256 random bits, so the server
 * cannot find it from this value. Pass a key from `normalizeKey`.
 */
export function deriveKeyCheck(key: string): Promise<string> {
  return sha256Hex(`privnote:key-check:v1:${key}`);
}

/**
 * Hash of a note password. The note key goes into the hash, so the server
 * cannot guess the password from the value that it stores.
 */
export function hashPassword(password: string, key: string): Promise<string> {
  return sha256Hex(`privnote:password:v2:${key}:${password}`);
}

/** Hash for notes made before `passwordVersion` existed. Only for reading them. */
export function hashPasswordV1(password: string): Promise<string> {
  return sha256Hex(password);
}
