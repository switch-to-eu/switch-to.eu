import { ORPCError } from "@switch-to-eu/rpc/server";
import { nanoid } from "nanoid";

import { os } from "@/server/api/rpc";

const EXPIRY_OPTIONS: Record<string, number> = {
  "5m": 5 * 60,
  "30m": 30 * 60,
  "1h": 60 * 60,
  "24h": 24 * 60 * 60,
  "7d": 7 * 24 * 60 * 60,
};

const NOTE_PREFIX = "privnote:note:";

export const noteRouter = os.note.router({
  create: os.note.create.handler(async ({ context, input }) => {
    const noteId = nanoid(12);
    const key = `${NOTE_PREFIX}${noteId}`;
    const ttlSeconds = EXPIRY_OPTIONS[input.expiry]!;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    await context.redis.hSet(key, {
      encryptedContent: input.encryptedContent,
      burnAfterReading: input.burnAfterReading ? "1" : "0",
      passwordHash: input.passwordHash ?? "",
      expiresAt,
      createdAt: new Date().toISOString(),
      ...(input.keyCheck && { keyCheck: input.keyCheck }),
      ...(input.passwordHash &&
        input.passwordVersion && {
          passwordVersion: String(input.passwordVersion),
        }),
    });

    await context.redis.expire(key, ttlSeconds);

    return {
      noteId,
      expiresAt,
      burnAfterReading: input.burnAfterReading,
    };
  }),

  exists: os.note.exists.handler(async ({ context, input }) => {
    const key = `${NOTE_PREFIX}${input.id}`;
    const note = await context.redis.hGetAll(key);

    if (!note || Object.keys(note).length === 0) {
      return {
        exists: false,
        hasPassword: false,
        passwordVersion: 1,
        burnAfterReading: false,
        expiresAt: null,
      };
    }

    return {
      exists: true,
      hasPassword: !!note.passwordHash && note.passwordHash.length > 0,
      passwordVersion: note.passwordVersion === "2" ? 2 : 1,
      burnAfterReading: note.burnAfterReading === "1",
      expiresAt: note.expiresAt ?? null,
    };
  }),

  read: os.note.read.handler(async ({ context, input }) => {
    const key = `${NOTE_PREFIX}${input.id}`;
    const note = await context.redis.hGetAll(key);

    if (!note || !note.encryptedContent) {
      throw new ORPCError("NOT_FOUND", {
        message: "Note not found. It may have already been read or expired.",
      });
    }

    // A damaged link must not delete the note. Older notes have no key check.
    if (note.keyCheck && input.keyCheck !== note.keyCheck) {
      throw new ORPCError("FORBIDDEN", {
        message: "The key in the link does not match this note.",
      });
    }

    // Check password if set
    if (note.passwordHash && note.passwordHash.length > 0) {
      if (!input.passwordHash || input.passwordHash !== note.passwordHash) {
        throw new ORPCError("UNAUTHORIZED", { message: "Incorrect password." });
      }
    }

    const encryptedContent = note.encryptedContent;
    const burnAfterReading = note.burnAfterReading === "1";

    // The delete decides who reads the note: with two readers at the same
    // moment, only the one whose delete succeeds gets the content.
    if (burnAfterReading && (await context.redis.del(key)) === 0) {
      throw new ORPCError("NOT_FOUND", {
        message: "Note not found. It may have already been read or expired.",
      });
    }

    return {
      encryptedContent,
      burnAfterReading,
      destroyed: burnAfterReading,
      expiresAt: note.expiresAt ?? null,
    };
  }),

  health: os.note.health.handler(async ({ context }) => {
    const pong = await context.redis.ping();
    return { status: "ok", redis: pong };
  }),
});
