import { whoisDomain } from "whoiser";

import {
  EU_COUNTRIES,
  EU_FRIENDLY_COUNTRIES,
  getCountryEUStatus,
} from "@/lib/countries";
import type { AnalysisStep, StepReason } from "@/lib/types";
import { combineOrigins } from "@/lib/verdict";
import {
  findZone,
  getAddress,
  getAliases,
  getMailServers,
} from "@/server/lib/dns";
import { lookupNetwork, type Network } from "@/server/lib/network";
import {
  CDN_ALIASES,
  CDN_NETWORKS,
  EMAIL_PROVIDERS,
  findCdnInHeaders,
  findNetworkOrigin,
  findRegistrarOrigin,
  findServices,
  type Origin,
} from "@/server/lib/providers";
import { fetchPublicUrl } from "@/server/lib/public-fetch";

export type DetectorResult = Pick<
  AnalysisStep,
  "details" | "isEU" | "euFriendly" | "reason" | "serverCountry"
>;

const REQUEST_INIT = {
  headers: { "User-Agent": "Mozilla/5.0 (compatible; EU-Scan/1.0)" },
  cache: "no-store",
} as const;
const PAGE_TIMEOUT_MS = 8000;

function found(name: string, { isEU, euFriendly }: Origin): DetectorResult {
  return { details: name, isEU, euFriendly };
}

function notFound(
  reason: StepReason,
  details: string | null = null,
): DetectorResult {
  return { details, isEU: null, euFriendly: null, reason };
}

/*
 * Each detector throws when a lookup fails. The router then marks the check as
 * failed, so a failure never looks like a result.
 */

export async function detectEmailProvider(
  domain: string,
): Promise<DetectorResult> {
  const servers = await getMailServers(domain);
  const first = servers[0];
  if (!first) return notFound("none");

  const provider = EMAIL_PROVIDERS.find(({ pattern }) =>
    servers.some((server) => pattern.test(server)),
  );
  // The ending of a host name does not prove where a company is based.
  return provider ? found(provider.name, provider) : notFound("unknown", first);
}

const countryNames = new Intl.DisplayNames("en", { type: "region" });
const COUNTRY_CODES = new Map(
  [...EU_COUNTRIES, ...EU_FRIENDLY_COUNTRIES, "US", "CA"].map((code) => [
    countryNames.of(code)?.toLowerCase(),
    code,
  ]),
);

type WhoisData = Awaited<ReturnType<typeof whoisDomain>>;

/** Name and country of the registrar. Expects data with `__raw`. */
export function parseRegistrar(
  data: WhoisData,
): { name: string; country?: string } | null {
  let error: string | null = null;

  for (const answer of Object.values(data) as Record<string, unknown>[]) {
    // Some registries, such as .nl and .eu, put the registrar in a block with
    // its address below the label. The parser joins those lines into one.
    const raw = answer["__raw"];
    const block =
      typeof raw === "string"
        ? /^[ \t]*Registrar:[ \t]*\r?\n((?:[ \t]+\S.*(?:\r?\n|$))+)/im.exec(raw)
        : null;
    if (block?.[1]) {
      const lines = block[1].split(/\r?\n/).map((line) => line.trim());
      const name = lines[0]?.replace(/^name:\s*/i, "");
      if (name) {
        const country = lines
          .map((line) => COUNTRY_CODES.get(line.toLowerCase()))
          .find(Boolean);
        return { name, country };
      }
    }

    const value = answer["Registrar"] ?? answer["Registrar Name"];
    const name: unknown = Array.isArray(value) ? value[0] : value;
    if (typeof name === "string" && name.trim()) {
      const country = answer["registrar country"];
      return {
        name: name.trim(),
        country: typeof country === "string" ? country : undefined,
      };
    }

    const message = answer["error"] ?? answer["Error"];
    if (typeof message === "string") error = message;
  }

  if (error) throw new Error(`WHOIS failed: ${error}`);
  return null;
}

export async function detectDomainRegistrar(
  domain: string,
): Promise<DetectorResult> {
  const zone = await findZone(domain);
  let registrar: ReturnType<typeof parseRegistrar>;
  try {
    registrar = parseRegistrar(await whoisDomain(zone, { raw: true }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    // A subdomain can have its own name servers, such as cs.vu.nl.
    if (/subdomains? .*not supported/i.test(message)) {
      return detectDomainRegistrar(zone.slice(zone.indexOf(".") + 1));
    }
    // Some registries have no WHOIS server. A new attempt does not help then.
    if (/^TLD .*not supported/i.test(message)) return notFound("unknown");
    throw error;
  }

  if (!registrar) return notFound("unknown");

  const origin =
    findRegistrarOrigin(registrar.name) ??
    (registrar.country ? getCountryEUStatus(registrar.country) : undefined);
  return origin
    ? found(registrar.name, origin)
    : notFound("unknown", registrar.name);
}

export async function detectHostingProvider(
  domain: string,
): Promise<DetectorResult> {
  const address = await getAddress(domain);
  if (!address) return notFound("none");

  const { operator, owner, ownerCountry, serverCountry } =
    await lookupNetwork(address);

  for (const name of [operator, owner]) {
    const origin = name && findNetworkOrigin(name);
    if (origin) return { ...found(name, origin), serverCountry };
  }
  if (owner && ownerCountry) {
    return { ...found(owner, getCountryEUStatus(ownerCountry)), serverCountry };
  }
  return { ...notFound("unknown", operator ?? owner ?? null), serverCountry };
}

export async function detectThirdPartyServices(
  domain: string,
): Promise<DetectorResult> {
  const response = await fetchPublicUrl(`https://${domain}`, {
    ...REQUEST_INIT,
    signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`The page returned ${response.status}`);

  const services = findServices(await response.text());
  if (services.length === 0) return notFound("none");
  return { details: services, ...combineOrigins(services) };
}

export async function detectCdn(domain: string): Promise<DetectorResult> {
  const aliases = await getAliases(domain);
  const byAlias = CDN_ALIASES.find(({ pattern }) =>
    aliases.some((alias) => pattern.test(alias)),
  );
  if (byAlias) return found(byAlias.name, byAlias);

  const [headers, network] = await Promise.allSettled([
    fetchPublicUrl(`https://${domain}`, {
      ...REQUEST_INIT,
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
    }).then((response) => {
      void response.body?.cancel().catch(() => {});
      return response.headers;
    }),
    getAddress(domain).then(
      (address): Promise<Network> | Network =>
        address ? lookupNetwork(address) : {},
    ),
  ]);

  const byHeader =
    headers.status === "fulfilled" ? findCdnInHeaders(headers.value) : undefined;
  if (byHeader) return found(byHeader.name, byHeader);

  if (network.status === "fulfilled") {
    const names = `${network.value.operator ?? ""} ${network.value.owner ?? ""}`;
    const byNetwork = CDN_NETWORKS.find(({ pattern }) => pattern.test(names));
    if (byNetwork) return found(byNetwork.name, byNetwork);
  }

  // Without the headers, "no CDN" is a guess.
  if (headers.status === "rejected") throw headers.reason;
  return notFound("none");
}
