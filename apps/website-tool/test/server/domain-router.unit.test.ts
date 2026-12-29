import { beforeEach, describe, expect, it, vi } from "vitest";
import { MockRedis } from "@switch-to-eu/db/mock-redis";
import type { AnalysisStep, DomainScan } from "@/lib/types";

// Shared mock instance — reset between tests
const mockRedis = new MockRedis();

// Mock the redis module so getRedis() returns our mock
vi.mock("@switch-to-eu/db/redis", () => ({
  // eslint-disable-next-line @typescript-eslint/require-await -- the mock keeps the async signature of the real function.
  getRedis: async () => mockRedis,
  // eslint-disable-next-line @typescript-eslint/require-await -- the mock keeps the async signature of the real function.
  getRedisSubscriber: async () => mockRedis,
}));

// Mock detector functions to avoid real DNS/WHOIS/HTTP lookups
vi.mock("@/server/lib/dns", () => ({ hostExists: vi.fn() }));
vi.mock("@/server/lib/detectors", () => ({
  detectEmailProvider: vi.fn(),
  detectDomainRegistrar: vi.fn(),
  detectHostingProvider: vi.fn(),
  detectThirdPartyServices: vi.fn(),
  detectCdn: vi.fn(),
}));

// Import after mocks are set up
const { createCaller } = await import("@/server/api/root");
const detectors = await import("@/server/lib/detectors");
const { hostExists } = await import("@/server/lib/dns");

const caller = createCaller({ redis: mockRedis as never, headers: new Headers() });

type Message = { steps: AnalysisStep[]; scannedAt: string | null };

async function analyze(domain: string): Promise<Message[]> {
  const messages: Message[] = [];
  for await (const message of await caller.domain.analyze({ domain })) {
    // Clone each message because the router changes the steps in place
    messages.push(structuredClone(message));
  }
  return messages;
}

const neverResolves = () => new Promise<never>(() => {});

beforeEach(() => {
  mockRedis._clear();
  vi.mocked(hostExists).mockResolvedValue(true);
  vi.mocked(detectors.detectEmailProvider).mockResolvedValue({
    details: "Google Workspace",
    isEU: false,
    euFriendly: false,
  });
  for (const detector of [
    detectors.detectDomainRegistrar,
    detectors.detectHostingProvider,
    detectors.detectThirdPartyServices,
  ]) {
    vi.mocked(detector).mockResolvedValue({
      details: "Hetzner",
      isEU: true,
      euFriendly: false,
    });
  }
  vi.mocked(detectors.detectCdn).mockResolvedValue({
    details: null,
    isEU: null,
    euFriendly: null,
    reason: "none",
  });
});

describe("getCached", () => {
  it("returns null without a stored scan", async () => {
    expect(await caller.domain.getCached({ domain: "example.com" })).toBeNull();
  });

  it("ignores entries in the old format", async () => {
    await mockRedis.set("domain:example.com", "[]");
    expect(await caller.domain.getCached({ domain: "example.com" })).toBeNull();
  });

  it("requires a public host name", async () => {
    await expect(caller.domain.getCached({ domain: "" })).rejects.toThrow();
    await expect(
      caller.domain.getCached({ domain: "169.254.169.254" }),
    ).rejects.toThrow();
  });
});

describe("analyze", () => {
  it("sends progress, then the scan with its date, and stores it for 7 days", async () => {
    const messages = await analyze("test.com");
    const last = messages.at(-1)!;

    expect(messages.length).toBeGreaterThanOrEqual(2);
    expect(messages.slice(0, -1).every((m) => m.scannedAt === null)).toBe(true);
    expect(last.scannedAt).not.toBeNull();
    expect(last.steps.every((s) => s.status === "complete")).toBe(true);
    expect(last.steps.map((s) => s.type)).toEqual([
      "mx_records",
      "domain_registrar",
      "hosting",
      "services",
      "cdn",
    ]);
    expect(last.steps[0]).toMatchObject({ details: "Google Workspace", isEU: false });
    expect(last.steps[4]!.reason).toBe("none");

    const cached: DomainScan | null = await caller.domain.getCached({
      domain: "test.com",
    });
    expect(cached).toEqual(last);
    expect(mockRedis._getTtl("domain:v2:test.com")).toBe(604800);
  });

  it("keeps a subdomain", async () => {
    await analyze("docs.python.org");
    expect(detectors.detectCdn).toHaveBeenCalledWith("docs.python.org");
  });

  it("throws NOT_FOUND when the domain does not exist", async () => {
    vi.mocked(hostExists).mockResolvedValue(false);
    await expect(analyze("missing.org")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("stops after 5 seconds when the DNS does not answer", async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(hostExists).mockImplementation(neverResolves);
      const result = expect(analyze("slow.org")).rejects.toMatchObject({
        code: "TIMEOUT",
      });
      await vi.advanceTimersByTimeAsync(5000);
      await result;
    } finally {
      vi.useRealTimers();
    }
  });

  it("marks a check that throws as failed and stores the scan for 10 minutes", async () => {
    vi.mocked(detectors.detectCdn).mockRejectedValue(new Error("no answer"));
    const last = (await analyze("broken.com")).at(-1)!;
    expect(last.steps[4]).toMatchObject({
      status: "complete",
      reason: "failed",
      isEU: null,
    });
    expect(last.steps[0]!.details).toBe("Google Workspace");
    expect(mockRedis._getTtl("domain:v2:broken.com")).toBe(600);
  });

  it("marks a check that does not finish as failed", async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(detectors.detectCdn).mockImplementation(neverResolves);
      const result = analyze("slow.com");
      await vi.advanceTimersByTimeAsync(15_000);
      expect((await result).at(-1)!.steps[4]!.reason).toBe("failed");
    } finally {
      vi.useRealTimers();
    }
  });
});
