import { describe, it, expect } from "vitest";
import { generateEncryptionKey } from "@switch-to-eu/db/crypto";
import {
  deriveKeyCheck,
  hashPassword,
  hashPasswordV1,
  normalizeKey,
} from "@/lib/crypto";
import { createNoteSchema } from "@/lib/schemas";

const KEY = "+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/v7+/s=";

describe("normalizeKey", () => {
  it("accepts a key without padding or in base64url form", async () => {
    expect(normalizeKey(KEY)).toBe(KEY);
    expect(normalizeKey(KEY.replace("=", ""))).toBe(KEY);
    expect(
      normalizeKey(KEY.replaceAll("+", "-").replaceAll("/", "_")),
    ).toBe(KEY);

    const key = await generateEncryptionKey();
    expect(normalizeKey(key)).toBe(key);
  });

  it("refuses a missing or shortened key", () => {
    expect(normalizeKey(undefined)).toBeNull();
    expect(normalizeKey("")).toBeNull();
    expect(normalizeKey(KEY.slice(0, 30))).toBeNull();
    expect(normalizeKey("not a key")).toBeNull();
  });
});

describe("derived values", () => {
  it("gives a check value that is not the key or a password hash", async () => {
    const check = await deriveKeyCheck(KEY);
    expect(check).toMatch(/^[0-9a-f]{64}$/);
    expect(check).not.toBe(await hashPasswordV1(KEY));
    expect(check).not.toBe(await hashPassword("", KEY));
    expect(check).toBe(await deriveKeyCheck(KEY));
  });

  it("keeps the password hash of older notes", async () => {
    expect(await hashPasswordV1("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("createNoteSchema", () => {
  const schema = createNoteSchema({
    required: "required",
    maxLength: "maxLength",
    termsRequired: "terms",
  });
  const note = { expiry: "24h", burnAfterReading: true, termsAccepted: true };

  it("refuses a note with only spaces and keeps leading spaces", () => {
    expect(schema.safeParse({ ...note, content: " \n " }).success).toBe(false);
    expect(schema.parse({ ...note, content: "  a\n b " }).content).toBe(
      "  a\n b ",
    );
  });
});
