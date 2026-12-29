import { isIP } from "node:net";
import { whoisIp } from "whoiser";

import { isPrivateAddress } from "@/server/lib/public-fetch";
import { readEnv } from "@switch-to-eu/env";
import { networkEnv } from "../../src/env-network";

export type Network = {
  /** Who runs the network, from IPinfo */
  operator?: string;
  /** Where the server is, from IPinfo */
  serverCountry?: string;
  /** Who holds the addresses, from the address registry */
  owner?: string;
  /** Where the owner is registered. Not where the server is. */
  ownerCountry?: string;
};

type WhoisData = Awaited<ReturnType<typeof whoisIp>>;

function firstLine(value: unknown): string | undefined {
  return typeof value === "string"
    ? value.split("\n")[0]?.trim() || undefined
    : undefined;
}

export function parseOwner(
  data: WhoisData,
): Pick<Network, "owner" | "ownerCountry"> {
  const organisation = (data.organisation ?? {}) as Record<string, unknown>;
  const owner = firstLine(organisation["org-name"] ?? organisation["OrgName"]);
  // The registry itself is not the owner, it only says who to ask.
  if (!owner || /network (coordination|information) cent/i.test(owner)) {
    return {};
  }
  const country = firstLine(organisation["country"] ?? organisation["Country"]);
  return {
    owner,
    ownerCountry: /^[A-Z]{2}$/i.test(country ?? "")
      ? country?.toUpperCase()
      : undefined,
  };
}

/** The host in a ReferralServer value, such as "whois://whois.ripe.net:43". */
function referralHost(value: unknown): string | undefined {
  return firstLine(value)
    ?.match(/^(?:r?whois:\/\/)?([a-z0-9.-]+)(?::\d+)?\/?$/i)?.[1]
    ?.toLowerCase();
}

async function lookupOwner(ip: string) {
  const options = { timeout: 4000 };
  const data = await whoisIp(ip, options);
  // Some address blocks moved between the European and the American registry.
  if (firstLine(data["netname"])?.startsWith("NON-RIPE")) {
    return parseOwner(await whoisIp(ip, { ...options, host: "whois.arin.net" }));
  }
  if (referralHost(data["ReferralServer"]) === "whois.ripe.net") {
    return parseOwner(await whoisIp(ip, { ...options, host: "whois.ripe.net" }));
  }
  return parseOwner(data);
}

async function lookupOperator(
  ip: string,
): Promise<Pick<Network, "operator" | "serverCountry">> {
  const { IP_INFO_TOKEN: token } = readEnv(networkEnv);
  if (!token) return {};
  const response = await fetch(
    `https://api.ipinfo.io/lite/${ip}?token=${token}`,
    { signal: AbortSignal.timeout(4000) },
  );
  if (!response.ok) throw new Error(`IPinfo returned ${response.status}`);
  const info = (await response.json()) as {
    as_name?: string;
    country_code?: string;
  };
  return {
    operator: info.as_name || undefined,
    serverCountry: info.country_code || undefined,
  };
}

/** Throws when there is no name because a lookup failed. */
export async function lookupNetwork(ip: string): Promise<Network> {
  if (isIP(ip) === 0 || isPrivateAddress(ip)) return {};

  const [operator, owner] = await Promise.allSettled([
    lookupOperator(ip),
    lookupOwner(ip),
  ]);
  const network: Network = {
    ...(operator.status === "fulfilled" && operator.value),
    ...(owner.status === "fulfilled" && owner.value),
  };
  if (!network.operator && !network.owner) {
    const failure = [operator, owner].find((l) => l.status === "rejected");
    if (failure) throw failure.reason;
  }
  return network;
}
