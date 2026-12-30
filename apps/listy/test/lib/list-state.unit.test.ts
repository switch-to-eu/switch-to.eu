import { describe, it, expect } from "vitest";
import {
  applyChange,
  confirmItems,
  mergeSnapshot,
  putItems,
  type DecryptedItem,
  type DecryptedList,
  type OpenChange,
} from "@/lib/list-state";

function item(id: string, extra: Partial<DecryptedItem> = {}): DecryptedItem {
  return {
    id,
    text: id,
    encryptedItem: `encrypted-${id}`,
    completed: false,
    version: 1,
    createdAt: "2027-01-01T10:00:00.000Z",
    updatedAt: "2027-01-01T10:00:00.000Z",
    ...extra,
  };
}

function list(items: DecryptedItem[], extra: Partial<DecryptedList> = {}): DecryptedList {
  return {
    id: "ABCDEFGH12",
    title: "Test",
    preset: "plain",
    createdAt: "2027-01-01T10:00:00.000Z",
    expiresAt: "2027-02-01T10:00:00.000Z",
    version: 1,
    items,
    ...extra,
  };
}

describe("open changes on top of the server state", () => {
  it("shows the winner of a claim when the change of the loser is dropped", () => {
    const claim = {
      type: "patch",
      itemId: "salad",
      patch: { claimedBy: "Tom" },
    } as const;
    const before = list([item("salad")]);
    expect(applyChange(before, claim).items[0]!.claimedBy).toBe("Tom");

    // Emma's claim comes in while Tom's is on its way, and then Tom's fails
    const server = mergeSnapshot(
      before,
      list([item("salad", { claimedBy: "Emma", version: 2, updatedAt: "2027-01-01T10:01:00.000Z" })]),
    );
    expect(server.items[0]!.claimedBy).toBe("Emma");
  });

  it("does not show an added item twice when the server sends it before the answer", () => {
    const added = item("milk", { encryptedItem: "" });
    const result = applyChange(list([item("bread"), item("milk")]), { type: "put", items: [added] });
    expect(result.items.map((i) => i.id)).toEqual(["bread", "milk"]);
  });

  it("keeps an item hidden when the server still sends it", () => {
    const change: OpenChange = { type: "remove", itemIds: ["bread"] };
    const snapshot = mergeSnapshot(list([item("bread"), item("milk")]), list([item("bread"), item("milk")]));
    expect(applyChange(snapshot, change).items.map((i) => i.id)).toEqual(["milk"]);
  });

  it("puts a restored item back in its old place", () => {
    const first = item("first", { createdAt: "2027-01-01T09:00:00.000Z" });
    const result = putItems(list([item("second")]), [first]);
    expect(result.items.map((i) => i.id)).toEqual(["first", "second"]);
  });
});

describe("confirmItems", () => {
  it("keeps a newer change by somebody else when the answer to an add comes late", () => {
    const toggled = item("milk", { completed: true, updatedAt: "2027-01-01T10:00:01.000Z" });
    const result = confirmItems(list([toggled]), [item("milk")]);
    expect(result.items).toEqual([toggled]);
  });

  it("takes over a new item and a newer version", () => {
    const newer = item("milk", { text: "oat milk", updatedAt: "2027-01-01T10:00:01.000Z" });
    const result = confirmItems(list([item("milk")]), [newer, item("bread")]);
    expect(result.items).toEqual([newer, item("bread")]);
  });
});

describe("mergeSnapshot", () => {
  it("keeps an item that is newer than the one from the server", () => {
    const mine = item("milk", { completed: true, updatedAt: "2027-01-01T10:05:00.000Z" });
    const result = mergeSnapshot(list([mine]), list([item("milk")]));
    expect(result.items[0]!.completed).toBe(true);
  });

  it("takes over the list data and removed items from the server", () => {
    const result = mergeSnapshot(list([item("milk"), item("bread")]), list([item("milk")], { title: "New" }));
    expect(result.title).toBe("New");
    expect(result.items).toHaveLength(1);
  });
});
