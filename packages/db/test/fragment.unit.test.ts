import { describe, it, expect } from "vitest";
// The blocks package has no test setup of its own.
import { buildKeyLink, parseFragment } from "../../blocks/src/lib/fragment";
import { generateAdminToken } from "../src/admin";
import { decryptData, encryptData, generateEncryptionKey } from "../src/crypto";

const KEY = "ab+/EFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop0=";

describe("parseFragment", () => {
  it.each([
    ["encoded key", `#key=${encodeURIComponent(KEY)}`],
    ["key with a plain +", `#key=${KEY}`],
    ["raw key", `#${KEY}`],
    ["raw key that a chat app encoded", `#${encodeURIComponent(KEY)}`],
    ["raw key without the padding", `#${KEY.slice(0, -1)}`],
  ])("reads the %s", (name, hash) => {
    const expected = name.includes("padding") ? KEY.slice(0, -1) : KEY;
    expect(parseFragment(hash)).toEqual({ key: expected });
  });

  it("reads the key and the token of an admin link", () => {
    expect(
      parseFragment(`#token=abc-_1&key=${encodeURIComponent(KEY)}`),
    ).toEqual({ token: "abc-_1", key: KEY });
  });

  it("returns nothing for an empty or cut-off fragment", () => {
    expect(parseFragment("")).toEqual({});
    expect(parseFragment("#")).toEqual({});
    expect(parseFragment(`#${KEY.slice(0, 20)}`).key).toBeUndefined();
    expect(parseFragment("#key=%E0%A4%A").key).toBeDefined();
  });
});

describe("buildKeyLink", () => {
  it("writes the encoded form", () => {
    expect(buildKeyLink("/en/poll/1", { key: "a+b/c=" })).toBe(
      "/en/poll/1#key=a%2Bb%2Fc%3D",
    );
    expect(buildKeyLink("/en/poll/1/admin", { key: "k", token: "t+t" })).toBe(
      "/en/poll/1/admin#token=t%2Bt&key=k",
    );
  });

  it("replaces a fragment that is already there", () => {
    expect(buildKeyLink("https://x.test/en/list/1#token=secret&key=k", { key: "k" })).toBe(
      "https://x.test/en/list/1#key=k",
    );
  });

  it("gives a link that decrypts", async () => {
    const key = await generateEncryptionKey();
    const token = generateAdminToken();
    const encrypted = await encryptData("hello", key);
    const url = new URL(buildKeyLink("https://x.test/en/note/1", { key, token }));
    const params = parseFragment(url.hash);
    expect(params.token).toBe(token);
    expect(await decryptData(encrypted, params.key)).toBe("hello");
  });
});
