import { Resolver } from "node:dns/promises";

const MAX_CNAMES = 5;

const resolver = new Resolver({ timeout: 1500, tries: 2 });

/** Records of a name. Empty when there are none, throws when the lookup fails. */
async function records<T>(lookup: Promise<T[]>): Promise<T[]> {
  try {
    return await lookup;
  } catch (error) {
    const { code } = error as { code?: string };
    if (code === "ENOTFOUND" || code === "ENODATA") return [];
    throw error;
  }
}

async function hasRecords(lookup: Promise<unknown[]>): Promise<boolean> {
  return (await records(lookup)).length > 0;
}

/** False only when the DNS says so. Throws when no server gives an answer. */
export async function hostExists(host: string): Promise<boolean> {
  const lookups = await Promise.allSettled([
    hasRecords(resolver.resolve4(host)),
    hasRecords(resolver.resolve6(host)),
    hasRecords(resolver.resolveMx(host)),
    hasRecords(resolver.resolveNs(host)),
  ]);
  if (lookups.some((l) => l.status === "fulfilled" && l.value)) {
    return true;
  }
  const failure = lookups.find((l) => l.status === "rejected");
  if (failure) throw failure.reason;
  return false;
}

/**
 * The registered domain of a host, for example `python.org` for
 * `docs.python.org`: the nearest name with its own name servers.
 */
export async function findZone(host: string): Promise<string> {
  const labels = host.split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const name = labels.slice(i).join(".");
    // An alias gives the name servers of its target, so it is not a zone.
    const alias = await records(resolver.resolveCname(name));
    if (alias.length > 0) continue;
    const nameServers = await records(resolver.resolveNs(name));
    if (nameServers.length > 0) return name;
  }
  return host;
}

/** Mail servers of the host, or else of its registered domain, best first. */
export async function getMailServers(host: string): Promise<string[]> {
  for (const name of new Set([host, await findZone(host)])) {
    const servers = (await records(resolver.resolveMx(name)))
      // An empty exchange means that the domain accepts no email (RFC 7505).
      .filter(({ exchange }) => exchange !== "" && exchange !== ".")
      .sort((a, b) => a.priority - b.priority)
      .map(({ exchange }) => exchange.toLowerCase());
    if (servers.length > 0) return servers;
  }
  return [];
}

/** The names that the host is an alias of. */
export async function getAliases(host: string): Promise<string[]> {
  const aliases: string[] = [];
  let name: string | undefined = host;
  while (name && aliases.length < MAX_CNAMES) {
    const [target]: string[] = await records(resolver.resolveCname(name));
    if (target) aliases.push(target.toLowerCase());
    name = target;
  }
  return aliases;
}

export async function getAddress(host: string): Promise<string | undefined> {
  const [address] = await records(resolver.resolve4(host));
  return address ?? (await records(resolver.resolve6(host)))[0];
}
