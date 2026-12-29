/** Values we put in the URL fragment. Browsers do not send the fragment to a server. */
export type FragmentParams = Record<string, string>;

// A 256-bit key in base64 (or base64url), with or without the padding.
const RAW_KEY = /^[A-Za-z0-9+/_-]{43}=?$/;

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Read a URL fragment. Links in these forms are already shared, so all must keep working:
 * - `#key=<encoded>&token=<encoded>`
 * - `#key=<key with a plain "+">`
 * - `#<key>`
 */
export function parseFragment(hash: string): FragmentParams {
  const fragment = hash.replace(/^#/, "");

  const raw = decode(fragment);
  if (RAW_KEY.test(raw)) return { key: raw };

  // URLSearchParams reads "+" as a space, which breaks a base64 key.
  return Object.fromEntries(
    new URLSearchParams(fragment.replaceAll("+", "%2B")),
  );
}

/**
 * Add the encryption key, and for an admin link the token, to a URL or path.
 * This is the one place that writes such links.
 */
export function buildKeyLink(
  url: string,
  { key, token }: { key: string; token?: string },
): string {
  const parts = [`key=${encodeURIComponent(key)}`];
  if (token) parts.unshift(`token=${encodeURIComponent(token)}`);
  return `${url.split("#")[0]}#${parts.join("&")}`;
}
