// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { AsyncIteratorClass, ORPCError } from "@orpc/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useLive } from "../src/use-live";

type Step = string | Error;

/** A stream that gives the steps, throws an error, or stays open at "WAIT". */
function stream(steps: Step[]) {
  const queue = [...steps];
  return new AsyncIteratorClass<string, unknown>(
    () => {
      const step = queue.shift();
      if (step === "WAIT") return new Promise(() => {});
      if (step instanceof Error) return Promise.reject(step);
      return Promise.resolve(
        step === undefined ? { done: true, value: undefined } : { done: false, value: step },
      );
    },
    () => Promise.resolve(),
  );
}

function follow(...streams: (Step[] | Error)[]) {
  const signals: AbortSignal[] = [];
  const open = vi.fn(({ signal }: { signal: AbortSignal }) => {
    signals.push(signal);
    const next = streams.shift() ?? ["WAIT"];
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(stream(next));
  });
  const hook = renderHook(
    ({ key }) => useLive({ key, enabled: true, open, isLast: (data) => data === "last" }),
    { initialProps: { key: "a" } },
  );
  return { ...hook, open, signals };
}

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useLive", () => {
  it("connects again after a broken connection, and keeps the data", async () => {
    const { result, open } = follow(["one", new TypeError("network")], new TypeError("network"), [
      "two",
      "WAIT",
    ]);
    await run(0);
    expect(result.current).toMatchObject({ status: "connecting", data: "one" });
    expect(result.current.error).toBeInstanceOf(TypeError);

    await run(10_000);
    expect(open).toHaveBeenCalledTimes(3);
    expect(result.current).toMatchObject({
      status: "open",
      data: "two",
      error: null,
    });
  });

  it("connects again when a connection gets no answer", async () => {
    let calls = 0;
    const open = ({ signal }: { signal: AbortSignal }) => {
      calls += 1;
      if (calls > 1) return Promise.resolve(stream(["one", "WAIT"]));
      return new Promise<never>((_resolve, reject) => {
        signal.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    };
    const { result } = renderHook(() => useLive({ key: "a", enabled: true, open }));
    await run(9000);
    expect(calls).toBe(1);
    await run(4000);
    expect(result.current).toMatchObject({ status: "open", data: "one" });

    // An open stream has no such limit.
    await run(60_000);
    expect(calls).toBe(2);
  });

  it("connects again when the host ends the stream", async () => {
    const { result, open } = follow(["one"], ["two", "WAIT"]);
    await run(2000);
    expect(open).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ status: "open", data: "two" });
  });

  it("stops after a refusal of the server, until the reset", async () => {
    const { result, open } = follow([new ORPCError("NOT_FOUND")], ["one", "WAIT"]);
    await run(60_000);
    expect(open).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("error");

    act(() => {
      result.current.reset();
    });
    await run(0);
    expect(result.current).toMatchObject({ status: "open", data: "one" });
  });

  it("stays closed after the last message", async () => {
    const { result, open } = follow(["one", "last"]);
    await run(60_000);
    expect(open).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ status: "closed", data: "last" });
  });

  it("ends the old stream and drops its data for another key", async () => {
    const { result, rerender, signals } = follow(["one", "WAIT"], ["WAIT"]);
    await run(0);
    rerender({ key: "b" });
    expect(signals[0]?.aborted).toBe(true);
    expect(result.current.data).toBeUndefined();
  });
});
