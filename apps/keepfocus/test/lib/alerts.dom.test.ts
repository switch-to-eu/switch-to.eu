import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getNotificationStatus,
  requestNotifications,
  showNotification,
} from "../../lib/alerts";

function setPermission(permission: NotificationPermission) {
  Object.defineProperty(Notification, "permission", {
    value: permission,
    writable: true,
    configurable: true,
  });
}

class FakeAudioContext {
  static canResume = true;
  static oscillators: { start: number; stop: number }[] = [];
  state = "suspended";
  currentTime = 0;
  destination = {};

  resume() {
    // A browser that blocks sound leaves this promise pending
    if (!FakeAudioContext.canResume) return new Promise<void>(() => undefined);
    this.state = "running";
    return Promise.resolve();
  }

  createOscillator() {
    const times = { start: 0, stop: 0 };
    FakeAudioContext.oscillators.push(times);
    return {
      type: "sine",
      frequency: { value: 0 },
      connect: (node: unknown) => node,
      start: (time: number) => (times.start = time),
      stop: (time: number) => (times.stop = time),
    };
  }

  createGain() {
    return {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: (node: unknown) => node,
    };
  }
}

describe("notifications", () => {
  beforeEach(() => setPermission("default"));

  it("asks for permission and returns the answer", async () => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- the mock is configured here and not called.
    vi.mocked(Notification.requestPermission).mockResolvedValue("denied");
    expect(await requestNotifications()).toBe("denied");
  });

  it("reports a browser whose Notification constructor throws", async () => {
    vi.mocked(Notification).mockImplementationOnce(function () {
      throw new TypeError("Illegal constructor");
    });

    expect(await requestNotifications()).toBe("unsupported");
    // eslint-disable-next-line @typescript-eslint/unbound-method -- the assertion reads the mock and does not call it.
    expect(Notification.requestPermission).not.toHaveBeenCalled();
  });

  it("reports a browser without notifications", () => {
    const original = window.Notification;
    // @ts-expect-error - intentionally removing for test
    delete (window as Record<string, unknown>).Notification;

    expect(getNotificationStatus()).toBe("unsupported");

    Object.defineProperty(window, "Notification", {
      value: original,
      writable: true,
      configurable: true,
    });
  });

  it("shows a notification only with permission", () => {
    showNotification("Title", "Body");
    expect(Notification).not.toHaveBeenCalled();

    setPermission("granted");
    showNotification("Title", "Body");
    expect(Notification).toHaveBeenCalledWith(
      "Title",
      expect.objectContaining({ body: "Body", icon: "/icon-192.png" }),
    );
  });
});

describe("playChime", () => {
  beforeEach(() => {
    vi.resetModules();
    FakeAudioContext.oscillators = [];
    FakeAudioContext.canResume = true;
    vi.stubGlobal("AudioContext", FakeAudioContext);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("plays a chime of one to two seconds", async () => {
    const { playChime } = await import("../../lib/alerts");

    expect(await playChime()).toBe(true);
    const end = Math.max(...FakeAudioContext.oscillators.map((o) => o.stop));
    expect(end).toBeGreaterThan(1);
    expect(end).toBeLessThan(2);
  });

  it("returns false when the browser blocks the sound", async () => {
    FakeAudioContext.canResume = false;
    const { playChime } = await import("../../lib/alerts");

    expect(await playChime()).toBe(false);
    expect(FakeAudioContext.oscillators).toHaveLength(0);
  });
});
