import { describe, expect, it, vi } from "vitest";
import { createSingleFlight } from "@/lib/single-flight";

describe("createSingleFlight", () => {
  it("runs the task once when two calls come at the same time", async () => {
    const run = createSingleFlight();
    const task = vi.fn(() => Promise.resolve("saved"));
    const results = await Promise.all([run(task), run(task)]);
    expect(task).toHaveBeenCalledTimes(1);
    expect(results).toEqual(["saved", "saved"]);
  });

  it("can run again after a task that failed", async () => {
    const run = createSingleFlight();
    await expect(run(() => Promise.reject(new Error("offline")))).rejects.toThrow("offline");
    await expect(run(() => Promise.resolve("saved"))).resolves.toBe("saved");
  });
});
