import type { Service } from "@/lib/types";

export type Origin = Pick<Service, "isEU" | "euFriendly">;

export const EU: Origin = { isEU: true, euFriendly: false };
export const EU_FRIENDLY: Origin = { isEU: false, euFriendly: true };
export const NON_EU: Origin = { isEU: false, euFriendly: false };

type Provider = Origin & { name: string; pattern: RegExp };

function findOrigin(
  list: { pattern: RegExp; origin: Origin }[],
  name: string,
): Origin | undefined {
  return list.find(({ pattern }) => pattern.test(name))?.origin;
}

/** Mail providers, by the host name of the mail server. */
export const EMAIL_PROVIDERS: Provider[] = [
  { pattern: /google|gmail/, name: "Google Workspace", ...NON_EU },
  { pattern: /outlook|hotmail|microsoft/, name: "Microsoft 365", ...NON_EU },
  { pattern: /zoho/, name: "Zoho Mail", ...NON_EU },
  { pattern: /infomaniak/, name: "Infomaniak", ...EU_FRIENDLY },
  { pattern: /(^|\.)mailbox\.org\.?$/, name: "Mailbox.org", ...EU },
  { pattern: /proton/, name: "Proton Mail", ...EU_FRIENDLY },
  { pattern: /(^|\.)tutanota\.de\.?$/, name: "Tuta", ...EU },
  { pattern: /ovh/, name: "OVH", ...EU },
  { pattern: /cloudflare/, name: "Cloudflare", ...NON_EU },
  { pattern: /ionos/, name: "IONOS", ...EU },
  { pattern: /hetzner/, name: "Hetzner", ...EU },
  { pattern: /gandi/, name: "Gandi", ...EU },
  { pattern: /nameweb/, name: "Nameweb", ...EU },
];

/**
 * Registrars, by the name in the registration data. A registrar that is not in
 * this list is unknown, not non-EU.
 */
const REGISTRARS = [
  {
    pattern:
      /\b(gandi|ovh|registrar\.eu|inwx|one\.com|ionos|pcextreme|transip|nameweb|openprovider|netim|eurodns|nomeo|hostinger|amen|rrpproxy|key-systems|loopia|combell|hetzner|mediahuis|belnet)\b/i,
    origin: EU,
  },
  { pattern: /\binfomaniak\b/i, origin: EU_FRIENDLY },
  // "Danmark - Filial af Ascio technologies, Inc. USA" in its own registration data
  { pattern: /\bascio\b/i, origin: NON_EU },
  {
    pattern:
      /\b(markmonitor|godaddy|wild west domains|namecheap|namesilo|name\.com|network solutions|enom|tucows|cloudflare|amazon|google|squarespace|porkbun|dynadot|csc corporate domains)\b/i,
    origin: NON_EU,
  },
];

export function findRegistrarOrigin(name: string): Origin | undefined {
  return findOrigin(REGISTRARS, name);
}

/**
 * Network owners. US companies also hold addresses through European
 * subsidiaries, so the name goes before the country in the address registry.
 */
const NETWORKS = [
  {
    pattern:
      /\b(amazon|aws|google|microsoft|cloudflare|fastly|akamai|digitalocean|vercel|linode|oracle|automattic|github|godaddy|squarespace)\b/i,
    origin: NON_EU,
  },
  { pattern: /\b(hetzner|ovh|ionos|gandi|nameweb|bunnyway)\b/i, origin: EU },
  { pattern: /\binfomaniak\b/i, origin: EU_FRIENDLY },
];

export function findNetworkOrigin(name: string): Origin | undefined {
  return findOrigin(NETWORKS, name);
}

const CLOUDFLARE = { name: "Cloudflare", ...NON_EU };
const CLOUDFRONT = { name: "Amazon CloudFront", ...NON_EU };
const AKAMAI = { name: "Akamai", ...NON_EU };
const FASTLY = { name: "Fastly", ...NON_EU };
const BUNNY = { name: "BunnyCDN", ...EU };
// Proinity LLC, Ermatingen, Switzerland: https://www.keycdn.com/about
const KEYCDN = { name: "KeyCDN", ...EU_FRIENDLY };

/** CDNs, by the name that the host is an alias of. */
export const CDN_ALIASES: Provider[] = [
  { pattern: /(^|\.)cloudfront\.net\.?$/, ...CLOUDFRONT },
  { pattern: /(^|\.)cloudflare\.(com|net)\.?$/, ...CLOUDFLARE },
  {
    pattern: /akamai|(^|\.)(edgekey|edgesuite)\.net\.?$/,
    ...AKAMAI,
  },
  { pattern: /(^|\.)fastly\.net\.?$/, ...FASTLY },
  { pattern: /edgecast/, name: "Edgecast", ...NON_EU },
  { pattern: /(^|\.)(bunnycdn\.com|b-cdn\.net)\.?$/, ...BUNNY },
  { pattern: /(^|\.)(keycdn|kxcdn)\.com\.?$/, ...KEYCDN },
  {
    pattern: /(^|\.)workers\.dev\.?$/,
    name: "Cloudflare Workers",
    ...NON_EU,
  },
];

/** CDNs, by the owner of the network that the address is in. */
export const CDN_NETWORKS: Provider[] = [
  { pattern: /cloudflare/i, ...CLOUDFLARE },
  { pattern: /akamai/i, ...AKAMAI },
  { pattern: /fastly/i, ...FASTLY },
  { pattern: /bunny/i, ...BUNNY },
];

export function findCdnInHeaders(headers: Headers) {
  const server = headers.get("server")?.toLowerCase() ?? "";
  if (
    headers.has("cf-ray") ||
    headers.has("cf-cache-status") ||
    server.includes("cloudflare")
  ) {
    return CLOUDFLARE;
  }
  if (headers.has("x-amz-cf-id")) return CLOUDFRONT;
  if (headers.has("x-akamai-transformed") || headers.has("x-akamai-request-id")) {
    return AKAMAI;
  }
  if (headers.get("x-served-by")?.includes("fastly")) return FASTLY;
  if (server.includes("bunnycdn") || headers.get("x-cdn")?.includes("bunny")) {
    return BUNNY;
  }
  return undefined;
}

/** Services, by the code that loads them. A name alone can be text on the page. */
const SERVICES: Provider[] = [
  { pattern: /google-analytics\.com|gtag|\bUA-\d+-\d+/i, name: "Google Analytics", ...NON_EU },
  { pattern: /googletagmanager\.com|gtm\.js|GTM-/i, name: "Google Tag Manager", ...NON_EU },
  { pattern: /facebook\.net|fbevents\.js|fbq\(/i, name: "Facebook Pixel", ...NON_EU },
  { pattern: /ads\.linkedin\.com|linkedin\.com\/insight/i, name: "LinkedIn Insight", ...NON_EU },
  { pattern: /connect\.facebook\.net/i, name: "Facebook SDK", ...NON_EU },
  { pattern: /hotjar\.com/i, name: "Hotjar", ...NON_EU },
  { pattern: /hs-scripts\.com|hs-analytics|hsforms\.net|js[\w-]*\.hubspot\.com/i, name: "HubSpot", ...NON_EU },
  { pattern: /script\.crazyegg\.com/i, name: "Crazy Egg", ...NON_EU },
  { pattern: /googleadservices\.com|google_conversion/i, name: "Google Ads", ...NON_EU },
  { pattern: /snap\.licdn\.com/i, name: "LinkedIn Ads", ...NON_EU },
  { pattern: /sc-static\.net|\bsnaptr\(/i, name: "Snapchat Pixel", ...NON_EU },
  { pattern: /analytics\.tiktok\.com|tiktok pixel/i, name: "TikTok Pixel", ...NON_EU },
  { pattern: /cdn\.amplitude\.com/i, name: "Amplitude", ...NON_EU },
  { pattern: /js\.intercomcdn\.com/i, name: "Intercom", ...NON_EU },
  { pattern: /cdn\.heapanalytics\.com/i, name: "Heap Analytics", ...NON_EU },
  { pattern: /static\.klaviyo\.com/i, name: "Klaviyo", ...NON_EU },
  { pattern: /cdn\.mouseflow\.com/i, name: "Mouseflow", ...NON_EU },
  { pattern: /cdn\.adroll\.com/i, name: "AdRoll", ...NON_EU },
  { pattern: /plausible\.io/i, name: "Plausible Analytics", ...EU },
  { pattern: /simpleanalytics\.(io|com)/i, name: "Simple Analytics", ...EU },
  { pattern: /matomo\.(cloud|js|php)/i, name: "Matomo", ...EU_FRIENDLY },
  { pattern: /pirsch\.io/i, name: "Pirsch Analytics", ...EU },
  { pattern: /counter\.dev/i, name: "Counter", ...EU },
  { pattern: /getrewardful\.com/i, name: "Rewardful", ...NON_EU },
  { pattern: /cdn\.statically\.io/i, name: "Statically", ...NON_EU },
  { pattern: /cookiebot\.com/i, name: "Cookiebot", ...EU },
  { pattern: /usercentrics\.eu/i, name: "Usercentrics", ...EU },
];

export function findServices(html: string): Service[] {
  const scripts = (
    html.match(/<script\b[^>]*>[\s\S]*?<\/script[^>]*>/gi) ?? []
  )
    // Structured data has links to social profiles, but loads no service.
    .filter((tag) => !/^<script\b[^>]*application\/ld\+json/i.test(tag));
  const links = html.match(/<link\b[^>]*>/gi) ?? [];
  const images = html.match(/<img\b[^>]*>/gi) ?? [];

  const findIn = (code: string) =>
    SERVICES.filter(({ pattern }) => pattern.test(code)).map(
      ({ name, isEU, euFriendly }) => ({ name, isEU, euFriendly }),
    );

  const services = findIn([...scripts, ...links].join(" "));
  return services.length > 0 ? services : findIn(images.join(" "));
}
