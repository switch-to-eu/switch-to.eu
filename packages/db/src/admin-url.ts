// Browser code imports this file. Do not import Node modules here: ./admin does.

/** Generate an admin URL with token and encryption key in the hash fragment */
export function generateAdminUrl(
  basePath: string,
  id: string,
  token: string,
  encryptionKey: string,
): string {
  return `${basePath}/${id}/admin#token=${encodeURIComponent(token)}&key=${encodeURIComponent(encryptionKey)}`;
}

/** Parse admin token and encryption key from URL fragment (e.g. #token=xxx&key=yyy) */
export function parseAdminFragment(hash: string): {
  token: string;
  key: string;
} {
  const fragment = hash.startsWith("#") ? hash.substring(1) : hash;
  // URLSearchParams reads "+" as a space, which breaks a base64 key.
  const params = new URLSearchParams(fragment.replaceAll("+", "%2B"));
  return {
    token: params.get("token") ?? "",
    key: params.get("key") ?? "",
  };
}
