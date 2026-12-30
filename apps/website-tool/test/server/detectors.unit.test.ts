import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dns = vi.hoisted(() => ({
  resolve4: vi.fn(),
  resolve6: vi.fn(),
  resolveMx: vi.fn(),
  resolveNs: vi.fn(),
  resolveCname: vi.fn(),
}));
const whois = vi.hoisted(() => ({ whoisDomain: vi.fn(), whoisIp: vi.fn() }));
const fetchPublicUrl = vi.hoisted(() => vi.fn());

vi.mock("node:dns/promises", () => {
  class Resolver {
    constructor() {
      Object.assign(this, dns);
    }
  }
  return { Resolver, default: { Resolver } };
});
vi.mock("whoiser", () => whois);
vi.mock("@/server/lib/public-fetch", () => ({
  fetchPublicUrl,
  isPrivateAddress: () => false,
}));

const {
  detectCdn,
  detectDomainRegistrar,
  detectEmailProvider,
  detectHostingProvider,
  detectThirdPartyServices,
} = await import("@/server/lib/detectors");
const { findZone, hostExists } = await import("@/server/lib/dns");

const noRecords = Object.assign(new Error("none"), { code: "ENODATA" });
const noAnswer = Object.assign(new Error("timeout"), { code: "ETIMEOUT" });

const page = (html: string, headers?: HeadersInit) =>
  new Response(html, { headers });

beforeEach(() => {
  vi.resetAllMocks();
  for (const lookup of Object.values(dns)) lookup.mockRejectedValue(noRecords);
  dns.resolveNs.mockImplementation((name: string) =>
    name === "example.com"
      ? Promise.resolve(["ns1.example.com"])
      : Promise.reject(noRecords),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("DNS", () => {
  it("finds a subdomain without name servers", async () => {
    dns.resolveNs.mockRejectedValue(noRecords);
    dns.resolve4.mockResolvedValue(["192.0.2.1"]);
    expect(await hostExists("docs.example.com")).toBe(true);
  });

  it("keeps apart a missing domain and a lookup that fails", async () => {
    expect(await hostExists("missing.org")).toBe(false);
    dns.resolve4.mockRejectedValue(noAnswer);
    await expect(hostExists("missing.org")).rejects.toThrow("timeout");
  });

  it("walks up to the registered domain and skips aliases", async () => {
    dns.resolveCname.mockImplementation((name: string) =>
      name === "www.example.com"
        ? Promise.resolve(["example.com"])
        : Promise.reject(noRecords),
    );
    dns.resolveNs.mockResolvedValue(["ns1.example.com"]);
    expect(await findZone("www.example.com")).toBe("example.com");
  });
});

describe("detectEmailProvider", () => {
  it("uses the mail server of the registered domain for a subdomain", async () => {
    dns.resolveMx.mockImplementation((name: string) =>
      name === "example.com"
        ? Promise.resolve([{ exchange: "aspmx.l.google.com", priority: 1 }])
        : Promise.reject(noRecords),
    );
    expect(await detectEmailProvider("www.example.com")).toMatchObject({
      details: "Google Workspace",
      isEU: false,
    });
  });

  it.each(["mx1.hornetsecurity.com", "mail.example.nl"])(
    "does not judge %s by its ending",
    async (exchange) => {
      dns.resolveMx.mockResolvedValue([{ exchange, priority: 1 }]);
      expect(await detectEmailProvider("example.com")).toEqual({
        details: exchange,
        isEU: null,
        euFriendly: null,
        reason: "unknown",
      });
    },
  );

  it("knows Tuta, which the page recommends", async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: "mail.tutanota.de", priority: 0 }]);
    expect(await detectEmailProvider("example.com")).toMatchObject({
      details: "Tuta",
      isEU: true,
    });
  });

  it("finds nothing when the domain accepts no email", async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: "", priority: 0 }]);
    expect((await detectEmailProvider("example.com")).reason).toBe("none");
  });
});

describe("detectDomainRegistrar", () => {
  const answer = (data: object) =>
    whois.whoisDomain.mockResolvedValue({ "whois.example": data });

  it("asks for the registered domain", async () => {
    answer({ Registrar: "Gandi SAS" });
    expect(await detectDomainRegistrar("www.example.com")).toMatchObject({
      details: "Gandi SAS",
      isEU: true,
    });
    expect(whois.whoisDomain).toHaveBeenCalledWith("example.com", { raw: true });
  });

  it("reads the name and the country from a .nl block", async () => {
    answer({
      Registrar: "Rijksoverheid Buitenhof 34 2513AH Den Haag Netherlands SIDN BV",
      __raw:
        "Domain name: overheid.nl\r\nRegistrar:\r\n   Rijksoverheid\r\n   Buitenhof 34\r\n   Netherlands\r\n\r\nAbuse Contact:\r\n",
    });
    expect(await detectDomainRegistrar("example.com")).toEqual({
      details: "Rijksoverheid",
      isEU: true,
      euFriendly: false,
    });
  });

  it("reads the name from a .eu block", async () => {
    answer({ __raw: "Registrar:\n        Name: GANDI\n        Website: https://www.gandi.net\n" });
    expect((await detectDomainRegistrar("example.com")).details).toBe("GANDI");
  });

  it("marks known US registrars as non-EU and others as unknown", async () => {
    answer({ Registrar: "MarkMonitor Inc." });
    expect(await detectDomainRegistrar("example.com")).toMatchObject({
      isEU: false,
      euFriendly: false,
    });
    answer({ Registrar: "Some Registrar Ltd" });
    expect(await detectDomainRegistrar("example.com")).toMatchObject({
      details: "Some Registrar Ltd",
      isEU: null,
      reason: "unknown",
    });
    answer({ Registrar: "Sacramento Domains" });
    expect((await detectDomainRegistrar("example.com")).isEU).toBeNull();
  });

  it("knows that Ascio is a branch of a US company", async () => {
    answer({ Registrar: "Ascio Technologies, Inc. Danmark - Filial af Ascio technologies, Inc. USA" });
    expect((await detectDomainRegistrar("example.com")).isEU).toBe(false);
  });

  it("asks for the parent when the registry refuses a subdomain", async () => {
    dns.resolveNs.mockResolvedValue(["ns1.example.com"]);
    whois.whoisDomain
      .mockResolvedValueOnce({
        "whois.example": { Error: "subdomains such as cs.example.com are not supported" },
      })
      .mockResolvedValueOnce({ "whois.example": { Registrar: "Gandi SAS" } });
    expect((await detectDomainRegistrar("cs.example.com")).details).toBe("Gandi SAS");
    expect(whois.whoisDomain).toHaveBeenLastCalledWith("example.com", { raw: true });
  });

  it("is unknown when the registry has no WHOIS server", async () => {
    whois.whoisDomain.mockRejectedValue(new Error('TLD for "example.com" not supported'));
    expect((await detectDomainRegistrar("example.com")).reason).toBe("unknown");
  });

  it("is unknown when the registry gives no registrar", async () => {
    answer({ "Domain Status": ["connect"] });
    expect(await detectDomainRegistrar("example.com")).toEqual({
      details: null,
      isEU: null,
      euFriendly: null,
      reason: "unknown",
    });
  });

  it("throws when the registry gives an error", async () => {
    answer({ Error: "ratelimit exceeded" });
    await expect(detectDomainRegistrar("example.com")).rejects.toThrow("ratelimit");
  });
});

describe("detectHostingProvider", () => {
  const ipinfo = (info: object) => {
    vi.stubEnv("IP_INFO_TOKEN", "test");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(info)));
  };

  beforeEach(() => {
    dns.resolve4.mockResolvedValue(["192.0.2.1"]);
    whois.whoisIp.mockResolvedValue({});
  });

  it("does not judge the host by the ending of the domain", async () => {
    expect(await detectHostingProvider("example.de")).toMatchObject({
      details: null,
      isEU: null,
      reason: "unknown",
    });
  });

  it("marks a US provider with a server in the EU as non-EU", async () => {
    ipinfo({ as_name: "Amazon.com, Inc.", country_code: "DE" });
    expect(await detectHostingProvider("example.com")).toEqual({
      details: "Amazon.com, Inc.",
      isEU: false,
      euFriendly: false,
      serverCountry: "DE",
    });
  });

  it("does not take the server country for the provider country", async () => {
    ipinfo({ as_name: "Some Network", country_code: "DE" });
    expect(await detectHostingProvider("example.com")).toMatchObject({
      details: "Some Network",
      isEU: null,
      reason: "unknown",
      serverCountry: "DE",
    });
  });

  it("uses the country of the owner in the address registry", async () => {
    whois.whoisIp.mockResolvedValue({
      organisation: { "org-name": "Proton AG", country: "CH" },
    });
    expect(await detectHostingProvider("example.com")).toMatchObject({
      details: "Proton AG",
      euFriendly: true,
    });
  });

  it.each([
    "whois.ripe.net",
    "whois://whois.ripe.net",
    "whois://whois.ripe.net:43",
  ])("asks the European registry when the American one refers to %s", async (server) => {
    whois.whoisIp
      .mockResolvedValueOnce({
        ReferralServer: server,
        organisation: { OrgName: "RIPE Network Coordination Centre", Country: "NL" },
      })
      .mockResolvedValueOnce({
        organisation: { "org-name": "Logius", country: "NL" },
      });
    expect((await detectHostingProvider("example.com")).details).toBe("Logius");
  });

  it("does not follow a referral to a host that only contains the name", async () => {
    whois.whoisIp.mockResolvedValue({
      ReferralServer: "whois://whois.ripe.net.example.com",
      organisation: { OrgName: "Some Owner", Country: "US" },
    });
    expect((await detectHostingProvider("example.com")).details).toBe("Some Owner");
    expect(whois.whoisIp).toHaveBeenCalledTimes(1);
  });

  it("throws when the lookup fails", async () => {
    whois.whoisIp.mockRejectedValue(new Error("Timeout"));
    await expect(detectHostingProvider("example.com")).rejects.toThrow("Timeout");
  });
});

describe("detectThirdPartyServices", () => {
  it("is non-EU with a US service next to Matomo", async () => {
    fetchPublicUrl.mockResolvedValue(
      page('<script src="/matomo.js"></script><script src="https://snap.licdn.com/a.js"></script>'),
    );
    expect(await detectThirdPartyServices("example.com")).toEqual({
      details: [
        { name: "LinkedIn Ads", isEU: false, euFriendly: false },
        { name: "Matomo", isEU: false, euFriendly: true },
      ],
      isEU: false,
      euFriendly: false,
    });
  });

  it("ignores links to social profiles in structured data", async () => {
    fetchPublicUrl.mockResolvedValue(
      page('<script type="application/ld+json">{"sameAs":"https://snapchat.com/x"}</script>'),
    );
    expect((await detectThirdPartyServices("example.com")).reason).toBe("none");
  });

  it("needs the code of a service, not only its name", async () => {
    fetchPublicUrl.mockResolvedValue(
      page('<script>{"links":["https://snapchat.com/add/x"],"text":"HubSpot"}</script>'),
    );
    expect((await detectThirdPartyServices("example.com")).reason).toBe("none");

    fetchPublicUrl.mockResolvedValue(
      page('<script src="https://js-eu1.hs-scripts.com/1.js"></script><script>snaptr("init")</script>'),
    );
    expect(await detectThirdPartyServices("example.com")).toMatchObject({
      details: [{ name: "HubSpot" }, { name: "Snapchat Pixel" }],
    });
  });

  it("throws when the page does not open", async () => {
    fetchPublicUrl.mockResolvedValue(new Response("", { status: 403 }));
    await expect(detectThirdPartyServices("example.com")).rejects.toThrow("403");
  });
});

describe("detectCdn", () => {
  it.each([
    ["www.example.com.edgekey.net", "Akamai"],
    ["zone.b-cdn.net", "BunnyCDN"],
    ["zone-1.kxcdn.com", "KeyCDN"],
  ])("knows the alias %s", async (alias, name) => {
    dns.resolveCname.mockResolvedValueOnce([alias]);
    expect((await detectCdn("www.example.com")).details).toBe(name);
  });

  it("does not present the owner of the network as a CDN", async () => {
    dns.resolve4.mockResolvedValue(["192.0.2.1"]);
    whois.whoisIp.mockResolvedValue({
      organisation: { OrgName: "Amazon Technologies Inc.", Country: "US" },
    });
    fetchPublicUrl.mockResolvedValue(page("ok"));
    expect((await detectCdn("example.com")).reason).toBe("none");
  });

  it("throws, not 'no CDN', when the site does not answer", async () => {
    fetchPublicUrl.mockRejectedValue(new Error("Timeout"));
    await expect(detectCdn("example.com")).rejects.toThrow("Timeout");
  });
});
