import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { nanoid } from "nanoid";
import {
  createTRPCRouter,
  publicProcedure,
  readProcedure,
} from "@/server/api/trpc";

const EXPIRY_OPTIONS: Record<string, number> = {
  "5m": 5 * 60,
  "30m": 30 * 60,
  "1h": 60 * 60,
  "24h": 24 * 60 * 60,
  "7d": 7 * 24 * 60 * 60,
};

const NOTE_PREFIX = "privnote:note:";

// 50,000 characters take at most 150 KB in UTF-8, which is 200,000 in base64.
// The rest is room for the JSON escapes of quotes and line breaks.
const MAX_ENCRYPTED_LENGTH = 270_000;

/** SHA-256 in hex, see deriveKeyCheck in lib/crypto.ts */
const keyCheckSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const noteRouter = createTRPCRouter({
  create: publicProcedure
    .input(
      z.object({
        encryptedContent: z.string().min(1).max(MAX_ENCRYPTED_LENGTH),
        expiry: z.enum(["5m", "30m", "1h", "24h", "7d"]),
        burnAfterReading: z.boolean().default(true),
        passwordHash: z.string().max(200).optional(),
        /** 2: the hash includes the note key. Absent: plain SHA-256. */
        passwordVersion: z.literal(2).optional(),
        keyCheck: keyCheckSchema.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const noteId = nanoid(12);
      const key = `${NOTE_PREFIX}${noteId}`;
      const ttlSeconds = EXPIRY_OPTIONS[input.expiry]!;
      const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

      await ctx.redis.hSet(key, {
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

      await ctx.redis.expire(key, ttlSeconds);

      return {
        noteId,
        expiresAt,
        burnAfterReading: input.burnAfterReading,
      };
    }),

  exists: publicProcedure
    .input(
      z.object({
        id: z.string().min(1).max(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      const key = `${NOTE_PREFIX}${input.id}`;
      const note = await ctx.redis.hGetAll(key);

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

  read: readProcedure
    .input(
      z.object({
        id: z.string().min(1).max(20),
        passwordHash: z.string().max(200).optional(),
        keyCheck: keyCheckSchema.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const key = `${NOTE_PREFIX}${input.id}`;
      const note = await ctx.redis.hGetAll(key);

      if (!note || !note.encryptedContent) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Note not found. It may have already been read or expired.",
        });
      }

      // A damaged link must not delete the note. Older notes have no key check.
      if (note.keyCheck && input.keyCheck !== note.keyCheck) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "The key in the link does not match this note.",
        });
      }

      // Check password if set
      if (note.passwordHash && note.passwordHash.length > 0) {
        if (!input.passwordHash || input.passwordHash !== note.passwordHash) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Incorrect password.",
          });
        }
      }

      const encryptedContent = note.encryptedContent;
      const burnAfterReading = note.burnAfterReading === "1";

      // The delete decides who reads the note: with two readers at the same
      // moment, only the one whose delete succeeds gets the content.
      if (burnAfterReading && (await ctx.redis.del(key)) === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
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

  health: publicProcedure.query(async ({ ctx }) => {
    const pong = await ctx.redis.ping();
    return { status: "ok", redis: pong };
  }),
});
