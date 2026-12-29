import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { randomInt } from "crypto";
import type { RedisClientType } from "@switch-to-eu/db/redis";

import {
  changeProcedure,
  createProcedure,
  createTRPCRouter,
  readProcedure,
} from "@/server/api/trpc";
import { getRedisSubscriber } from "@switch-to-eu/db/redis";
import { generateAdminToken, hashAdminToken, verifyAdminToken } from "@switch-to-eu/db/admin";
import { calculateTTLSeconds } from "@switch-to-eu/db/expiration";
import type {
  RedisPollHash,
  RedisVoteHash,
  PollResponse,
  VoteResponse,
  PollWithVotesResponse,
} from "@/server/db/types";
import { EXPIRY_STEPS } from "@/lib/expiry";

// --- Utility functions ---

function generatePollId(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from({ length: 10 }, () => chars[randomInt(chars.length)]!).join("");
}

/** Fetch and validate a poll exists and is not expired */
async function getValidPoll(
  redis: RedisClientType,
  id: string
): Promise<RedisPollHash> {
  const poll = (await redis.hGetAll(`poll:${id}`)) as unknown as RedisPollHash;

  if (!poll || !poll.encryptedData) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Poll not found" });
  }

  if (new Date(poll.expiresAt) < new Date()) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Poll has expired" });
  }

  return poll;
}

/** Fetch all vote entries for a poll */
async function getPollVotes(
  redis: RedisClientType,
  pollId: string
): Promise<VoteResponse[]> {
  const participantIds = await redis.sMembers(`poll:${pollId}:votes`);
  if (!participantIds.length) return [];

  const votes: VoteResponse[] = [];
  for (const pid of participantIds) {
    const vote = (await redis.hGetAll(
      `poll:${pollId}:vote:${pid}`
    )) as unknown as RedisVoteHash;
    if (vote && vote.encryptedVote) {
      votes.push({
        participantId: pid,
        encryptedVote: vote.encryptedVote,
        version: parseInt(vote.version, 10) || 1,
        updatedAt: vote.updatedAt,
      });
    }
  }
  return votes;
}

/** Publish an update notification to the poll's Pub/Sub channel */
async function publishPollUpdate(
  redis: RedisClientType,
  pollId: string
): Promise<void> {
  await redis.publish(`poll:channel:${pollId}`, "updated");
}

/** Set a new expiry date and refresh the TTL of the poll and all its votes */
async function setPollExpiry(
  redis: RedisClientType,
  pollId: string,
  expiresAt: string
): Promise<void> {
  const ttl = calculateTTLSeconds(expiresAt);
  await redis.hSet(`poll:${pollId}`, { expiresAt });
  await redis.expire(`poll:${pollId}`, ttl);

  const participantIds = await redis.sMembers(`poll:${pollId}:votes`);
  await redis.expire(`poll:${pollId}:votes`, ttl);
  for (const pid of participantIds) {
    await redis.expire(`poll:${pollId}:vote:${pid}`, ttl);
  }
}

function requireAdmin(adminToken: string, poll: RedisPollHash): void {
  if (!verifyAdminToken(adminToken, poll.adminToken)) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Poll not found or invalid admin token",
    });
  }
}

// --- Constants ---

const DAY_MS = 24 * 60 * 60 * 1000;

const MAX_ENCRYPTED_DATA_SIZE = 65_536; // 64 KB
const MAX_ENCRYPTED_VOTE_SIZE = 16_384; // 16 KB
const MAX_PARTICIPANTS_PER_POLL = 500;

// --- Input validation schemas ---

const pollIdSchema = z
  .string()
  .length(10, "Poll ID must be 10 characters")
  .regex(/^[A-Za-z0-9]+$/, "Invalid poll ID format");

// Only coarse steps, because an exact date would tell the server when the event is.
const expiryDaysSchema = z.literal(EXPIRY_STEPS);

const createPollInput = z.object({
  encryptedData: z.string().min(1, "Encrypted data is required").max(MAX_ENCRYPTED_DATA_SIZE),
  expiryDays: expiryDaysSchema.optional(),
  // Sent by pages that were open before expiryDays existed
  expiresAt: z.date().optional(),
});

const getPollInput = z.object({
  id: pollIdSchema,
});

const updatePollInput = z.object({
  id: pollIdSchema,
  adminToken: z.string().min(1, "Admin token is required"),
  encryptedData: z.string().min(1, "Encrypted data is required").max(MAX_ENCRYPTED_DATA_SIZE),
  expectedVersion: z.number().int().optional(),
  // Counted from the creation of the poll. It can only extend the poll.
  expiryDays: expiryDaysSchema.optional(),
});

const verifyAdminInput = z.object({
  id: pollIdSchema,
  adminToken: z.string().min(1, "Admin token is required"),
});

const deletePollInput = z.object({
  id: pollIdSchema,
  adminToken: z.string().min(1, "Admin token is required"),
});

const extendPollInput = z.object({
  id: pollIdSchema,
  adminToken: z.string().min(1, "Admin token is required"),
  days: z.number().min(1).max(365, "Cannot extend more than 365 days"),
});

const voteInput = z.object({
  id: pollIdSchema,
  participantId: z
    .string()
    .min(1, "Participant ID is required")
    .max(128)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid participant ID format"),
  encryptedVote: z.string().min(1, "Encrypted vote is required").max(MAX_ENCRYPTED_VOTE_SIZE),
  expectedVersion: z.number().int().optional(),
});

// --- Router ---

export const pollRouter = createTRPCRouter({
  create: createProcedure
    .input(createPollInput)
    .mutation(async ({ ctx, input }) => {
      const pollId = generatePollId();
      const adminToken = generateAdminToken();
      const createdAt = Date.now();
      const now = new Date(createdAt).toISOString();
      const expiresAt = (
        input.expiryDays === undefined && input.expiresAt
          ? input.expiresAt
          : new Date(createdAt + (input.expiryDays ?? 30) * DAY_MS)
      ).toISOString();

      try {
        await ctx.redis.hSet(`poll:${pollId}`, {
          encryptedData: input.encryptedData,
          adminToken: hashAdminToken(adminToken),
          createdAt: now,
          expiresAt,
          version: "1",
        } satisfies RedisPollHash);
        await ctx.redis.expireAt(
          `poll:${pollId}`,
          Math.floor(
            (new Date(expiresAt).getTime() + 7 * 24 * 60 * 60 * 1000) / 1000
          )
        );

        return {
          poll: {
            id: pollId,
            encryptedData: input.encryptedData,
            createdAt: now,
            expiresAt,
            version: 1,
          } satisfies PollResponse,
          adminToken,
        };
      } catch (error) {
        console.error("Failed to create poll:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create poll",
        });
      }
    }),

  get: readProcedure.input(getPollInput).query(async ({ ctx, input }) => {
    const poll = await getValidPoll(ctx.redis, input.id);
    const votes = await getPollVotes(ctx.redis, input.id);

    return {
      poll: {
        id: input.id,
        encryptedData: poll.encryptedData,
        createdAt: poll.createdAt,
        expiresAt: poll.expiresAt,
        version: parseInt(poll.version, 10) || 1,
      } satisfies PollResponse,
      votes,
    } satisfies PollWithVotesResponse;
  }),

  update: changeProcedure
    .input(updatePollInput)
    .mutation(async ({ ctx, input }) => {
      const poll = await getValidPoll(ctx.redis, input.id);

      requireAdmin(input.adminToken, poll);

      // Optimistic concurrency check
      const currentVersion = parseInt(poll.version, 10) || 1;
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== currentVersion
      ) {
        throw new TRPCError({
          code: "CONFLICT",
          message:
            "Poll has been modified by someone else. Please refresh and try again.",
        });
      }

      const newVersion = currentVersion + 1;

      await ctx.redis.hSet(`poll:${input.id}`, {
        encryptedData: input.encryptedData,
        version: String(newVersion),
      });

      let expiresAt = poll.expiresAt;
      if (input.expiryDays) {
        const wanted = new Date(poll.createdAt).getTime() + input.expiryDays * DAY_MS;
        if (wanted > new Date(poll.expiresAt).getTime()) {
          expiresAt = new Date(wanted).toISOString();
          await setPollExpiry(ctx.redis, input.id, expiresAt);
        }
      }

      await publishPollUpdate(ctx.redis, input.id);

      return {
        id: input.id,
        encryptedData: input.encryptedData,
        createdAt: poll.createdAt,
        expiresAt,
        version: newVersion,
      } satisfies PollResponse;
    }),

  // Changes nothing. It is a mutation because the input of a query goes into the
  // URL, and the admin token must not end up in server logs.
  verifyAdmin: changeProcedure
    .input(verifyAdminInput)
    .mutation(async ({ ctx, input }) => {
      requireAdmin(input.adminToken, await getValidPoll(ctx.redis, input.id));
      return { valid: true };
    }),

  vote: changeProcedure.input(voteInput).mutation(async ({ ctx, input }) => {
    const poll = await getValidPoll(ctx.redis, input.id);

    const voteKey = `poll:${input.id}:vote:${input.participantId}`;
    const existingVote = (await ctx.redis.hGetAll(
      voteKey
    )) as unknown as RedisVoteHash;

    // Check participant cap for new voters
    if (!existingVote?.encryptedVote) {
      const participantCount = await ctx.redis.sCard(`poll:${input.id}:votes`);
      if (participantCount >= MAX_PARTICIPANTS_PER_POLL) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This poll has reached the maximum number of participants.",
        });
      }
    }

    // Version check for existing votes
    if (existingVote && existingVote.encryptedVote) {
      const currentVoteVersion = parseInt(existingVote.version, 10) || 1;
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== currentVoteVersion
      ) {
        throw new TRPCError({
          code: "CONFLICT",
          message:
            "Vote has been modified. Please refresh and try again.",
        });
      }
    }

    const newVoteVersion = existingVote?.encryptedVote
      ? (parseInt(existingVote.version, 10) || 0) + 1
      : 1;
    const now = new Date().toISOString();

    const ttl = calculateTTLSeconds(poll.expiresAt);
    const votesSetKey = `poll:${input.id}:votes`;

    // Atomic write: bundle all vote mutations in a single MULTI/EXEC transaction
    const multi = ctx.redis.multi();
    multi.hSet(voteKey, {
      encryptedVote: input.encryptedVote,
      version: String(newVoteVersion),
      updatedAt: now,
    } satisfies RedisVoteHash);
    multi.expire(voteKey, ttl);
    multi.sAdd(votesSetKey, input.participantId);
    multi.expire(votesSetKey, ttl);
    await multi.exec();

    await publishPollUpdate(ctx.redis, input.id);

    return {
      participantId: input.participantId,
      encryptedVote: input.encryptedVote,
      version: newVoteVersion,
      updatedAt: now,
    } satisfies VoteResponse;
  }),

  delete: changeProcedure
    .input(deletePollInput)
    .mutation(async ({ ctx, input }) => {
      const poll = await getValidPoll(ctx.redis, input.id);

      requireAdmin(input.adminToken, poll);

      // Hard delete: remove poll + all vote keys
      const participantIds = await ctx.redis.sMembers(
        `poll:${input.id}:votes`
      );
      const keysToDelete = [
        `poll:${input.id}`,
        `poll:${input.id}:votes`,
        ...participantIds.map(
          (pid) => `poll:${input.id}:vote:${pid}`
        ),
      ];

      await ctx.redis.del(keysToDelete);
      await publishPollUpdate(ctx.redis, input.id);

      return { message: "Poll deleted successfully" };
    }),

  extend: changeProcedure
    .input(extendPollInput)
    .mutation(async ({ ctx, input }) => {
      const poll = await getValidPoll(ctx.redis, input.id);

      requireAdmin(input.adminToken, poll);

      const newExpiresAt = new Date();
      newExpiresAt.setDate(newExpiresAt.getDate() + input.days);
      const expiresAtStr = newExpiresAt.toISOString();
      await setPollExpiry(ctx.redis, input.id, expiresAtStr);

      return {
        id: input.id,
        expiresAt: expiresAtStr,
        message: `Poll extended by ${input.days} days`,
      };
    }),

  health: readProcedure.query(async ({ ctx }) => {
    try {
      await ctx.redis.ping();
      return {
        status: "healthy",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("Health check failed:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Service unavailable",
      });
    }
  }),

  subscribe: readProcedure
    .input(getPollInput)
    .subscription(async function* (opts) {
      const { ctx, input } = opts;

      const fetchFullState = async (): Promise<PollWithVotesResponse> => {
        const poll = await getValidPoll(ctx.redis, input.id);
        const votes = await getPollVotes(ctx.redis, input.id);
        return {
          poll: {
            id: input.id,
            encryptedData: poll.encryptedData,
            createdAt: poll.createdAt,
            expiresAt: poll.expiresAt,
            version: parseInt(poll.version, 10) || 1,
          },
          votes,
        };
      };

      // Listen first, so that no update gets lost after the initial state
      const subscriber = await getRedisSubscriber();
      const channel = `poll:channel:${input.id}`;

      // Create a promise-based message queue
      // eslint-disable-next-line no-unused-vars
      let resolveNext: ((value: string) => void) | null = null;
      const messageQueue: string[] = [];

      const listener = (message: string) => {
        if (resolveNext) {
          const resolve = resolveNext;
          resolveNext = null;
          resolve(message);
        } else {
          messageQueue.push(message);
        }
      };

      await subscriber.subscribe(channel, listener);

      const signal = opts.signal;

      // Handle abort signal
      const abortHandler = () => {
        void subscriber.unsubscribe(channel, listener);
      };
      signal?.addEventListener("abort", abortHandler);

      try {
        yield await fetchFullState();

        while (!signal?.aborted) {
          // Wait for next message
          await new Promise<string>((resolve) => {
            const queued = messageQueue.shift();
            if (queued) {
              resolve(queued);
            } else {
              resolveNext = resolve;
            }
          });

          if (signal?.aborted) break;

          // Debounce: wait briefly and drain any additional queued messages
          // so rapid-fire updates (e.g. many votes at once) trigger only one fetch
          await new Promise((r) => setTimeout(r, 150));
          messageQueue.length = 0;

          if (signal?.aborted) break;

          // Throws NOT_FOUND after a delete, so open pages learn that the poll is gone
          yield await fetchFullState();
        }
      } finally {
        signal?.removeEventListener("abort", abortHandler);
        await subscriber.unsubscribe(channel, listener);
      }
    }),
});
