import { describe, expect, it } from "vitest";

import { createAnalysisTemplate } from "@/server/lib/detectors";

describe("createAnalysisTemplate", () => {
  it("returns 5 pending steps with correct types", () => {
    const template = createAnalysisTemplate();
    expect(template).toHaveLength(5);

    const types = template.map((s) => s.type);
    expect(types).toEqual([
      "mx_records",
      "domain_registrar",
      "hosting",
      "services",
      "cdn",
    ]);

    for (const step of template) {
      expect(step.status).toBe("pending");
      expect(step.details).toBeNull();
      expect(step.isEU).toBeNull();
      expect(step.euFriendly).toBeNull();
    }
  });
});
