import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TimerMessage } from "../../hooks/timer-worker";

const postMessage = vi.fn();
// eslint-disable-next-line no-unused-vars
let send: (message: TimerMessage) => void;

beforeEach(async () => {
  vi.useFakeTimers();
  postMessage.mockClear();
  vi.stubGlobal("self", {
    postMessage,
    addEventListener: (
      _type: string,
      // eslint-disable-next-line no-unused-vars
      handler: (event: { data: TimerMessage }) => void,
    ) => {
      send = (message) => handler({ data: message });
    },
  });
  vi.resetModules();
  await import("../../hooks/timer-worker");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("timer-worker", () => {
  it("sends no ticks before start", () => {
    vi.advanceTimersByTime(2000);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("sends four ticks a second after start", () => {
    send("start");
    vi.advanceTimersByTime(1000);
    expect(postMessage).toHaveBeenCalledTimes(4);
  });

  it("stops after stop", () => {
    send("start");
    send("stop");
    vi.advanceTimersByTime(2000);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("does not tick twice as fast after a second start", () => {
    send("start");
    send("start");
    vi.advanceTimersByTime(1000);
    expect(postMessage).toHaveBeenCalledTimes(4);
  });
});
