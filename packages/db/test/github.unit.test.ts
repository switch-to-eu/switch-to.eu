import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { githubEnv } from "../src/env";
import { createIssueRouteHandler } from "../src/github";

const send = () =>
  createIssueRouteHandler("privnote")(
    new NextRequest("https://tool.test/api/github/issues", {
      method: "POST",
      headers: {
        host: "tool.test",
        origin: "https://tool.test",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        title: "A title for the test",
        description: "A description that is long enough for the test.",
        category: "feature",
      }),
    }),
  );

describe("the feedback form", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("does not accept a message when a GitHub key is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const key of Object.keys(githubEnv)) vi.stubEnv(key, "value");
    vi.stubEnv("GITHUB_APP_ID", "");

    expect((await send()).status).toBe(503);
  });
});
