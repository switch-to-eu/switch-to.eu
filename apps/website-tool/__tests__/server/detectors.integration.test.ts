/**
 * Integration tests — run actual detector functions against real domains.
 * These hit real DNS, WHOIS, and HTTP endpoints so they are slower and
 * depend on network availability. They are included in the normal test
 * suite but have generous timeouts.
 */
import { describe, it, expect } from "vitest";
import {
  detectCdn,
  detectDomainRegistrar,
  detectEmailProvider,
  detectThirdPartyServices,
} from "@/server/lib/detectors";
import { findZone, hostExists } from "@/server/lib/dns";

describe("detectors (integration)", () => {
  it("finds a domain and a subdomain", async () => {
    expect(await hostExists("google.com")).toBe(true);
    expect(await hostExists("docs.python.org")).toBe(true);
  }, 15_000);

  it("does not find a domain that does not exist", async () => {
    expect(await hostExists("surely-nonexistent-domain-xyz.invalid")).toBe(false);
  }, 15_000);

  it("finds the registered domain of a subdomain", async () => {
    expect(await findZone("docs.python.org")).toBe("python.org");
    expect(await findZone("bbc.co.uk")).toBe("bbc.co.uk");
  }, 15_000);

  it("detects the email provider of google.com", async () => {
    expect(await detectEmailProvider("google.com")).toEqual({
      details: "Google Workspace",
      isEU: false,
      euFriendly: false,
    });
  }, 15_000);

  it("detects services of switch-to.eu", async () => {
    const { details, reason } = await detectThirdPartyServices("switch-to.eu");
    expect(Array.isArray(details) || reason === "none").toBe(true);
  }, 15_000);

  it("detects the registrar of hetzner.com", async () => {
    expect((await detectDomainRegistrar("hetzner.com")).details).toBeTruthy();
  }, 15_000);

  it("does not present the host as a CDN", async () => {
    expect((await detectCdn("hetzner.com")).reason).toBe("none");
  }, 15_000);
});
