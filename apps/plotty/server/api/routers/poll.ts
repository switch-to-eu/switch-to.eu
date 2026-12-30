import { followChannel, ORPCError } from "@switch-to-eu/rpc/server";
import { randomInt } from "crypto";
import type { RedisClientType } from "@switch-to-eu/db/redis";

import { os } from "@/server/api/rpc";
import { generateAdminToken, hashAdminToken, verifyAdminToken } from "@switch-to-eu/db/admin";
import { calculateTTLSeconds } from "@switch-to-eu/db/expiration";
import type {
  RedisPollHash,
  RedisVoteHash,
  PollResponse,
  VoteResponse,
  PollWithVotesResponse,
} from "@/server/db/types";

// --- Utility functions ---

function generatePollId(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  return Array.from({ length: 10 }, () => chars[randomInt(chars.length)]!).join("");
}

/** Fetch and validate a poll exists and is not expired */
async function getValidPoll(redis: RedisClientType, id: string): Promise<RedisPollHash> {
  const poll = (await redis.hGetAll(`poll:${id}`)) as unknown as RedisPollHash;

  if (!poll || !poll.encryptedData) {
    throw new ORPCError("NOT_FOUND", { message: "Poll not found" });
  }

  if (new Date(poll.expiresAt) < new Date()) {
    throw new ORPCError("BAD_REQUEST", { message: "Poll has expired" });
  }

  return poll;
}

/** Fetch all vote entries for a poll */
async function getPollVotes(redis: RedisClientType, pollId: string): Promise<VoteResponse[]> {
  const participantIds = await redis.sMembers(`poll:${pollId}:votes`);
  if (!participantIds.length) return [];

  const votes: VoteResponse[] = [];
  for (const pid of participantIds) {
    const vote = (await redis.hGetAll(`poll:${pollId}:vote:${pid}`)) as unknown as RedisVoteHash;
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

/** The poll with all its votes */
async function getPollState(redis: RedisClientType, id: string): Promise<PollWithVotesResponse> {
  const poll = await getValidPoll(redis, id);
  return {
    poll: {
      id,
      encryptedData: poll.encryptedData,
      createdAt: poll.createdAt,
      expiresAt: poll.expiresAt,
      version: parseInt(poll.version, 10) || 1,
    },
    votes: await getPollVotes(redis, id),
  };
}

/** Publish an update notification to the poll's Pub/Sub channel */
async function publishPollUpdate(redis: RedisClientType, pollId: string): Promise<void> {
  await redis.publish(`poll:channel:${pollId}`, "updated");
}

/** Set a new expiry date and refresh the TTL of the poll and all its votes */
async function setPollExpiry(
  redis: RedisClientType,
  pollId: string,
  expiresAt: string,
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
    throw new ORPCError("NOT_FOUND", { message: "Poll not found or invalid admin token" });
  }
}

// --- Constants ---

const DAY_MS = 24 * 60 * 60 * 1000;

const MAX_PARTICIPANTS_PER_POLL = 500;

// --- Router ---

export const pollRouter = os.poll.router({
  create: os.poll.create.handler(async ({ context, input }) => {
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
      await context.redis.hSet(`poll:${pollId}`, {
        encryptedData: input.encryptedData,
        adminToken: hashAdminToken(adminToken),
        createdAt: now,
        expiresAt,
        version: "1",
      } satisfies RedisPollHash);
      await context.redis.expireAt(
        `poll:${pollId}`,
        Math.floor((new Date(expiresAt).getTime() + 7 * 24 * 60 * 60 * 1000) / 1000),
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
      throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Failed to create poll" });
    }
  }),

  get: os.poll.get.handler(({ context, input }) => getPollState(context.redis, input.id)),

  update: os.poll.update.handler(async ({ context, input }) => {
    const poll = await getValidPoll(context.redis, input.id);

    requireAdmin(input.adminToken, poll);

    // Optimistic concurrency check
    const currentVersion = parseInt(poll.version, 10) || 1;
    if (input.expectedVersion !== undefined && input.expectedVersion !== currentVersion) {
      throw new ORPCError("CONFLICT", {
        message: "Poll has been modified by someone else. Please refresh and try again.",
      });
    }

    const newVersion = currentVersion + 1;

    await context.redis.hSet(`poll:${input.id}`, {
      encryptedData: input.encryptedData,
      version: String(newVersion),
    });

    let expiresAt = poll.expiresAt;
    if (input.expiryDays) {
      const wanted = new Date(poll.createdAt).getTime() + input.expiryDays * DAY_MS;
      if (wanted > new Date(poll.expiresAt).getTime()) {
        expiresAt = new Date(wanted).toISOString();
        await setPollExpiry(context.redis, input.id, expiresAt);
      }
    }

    await publishPollUpdate(context.redis, input.id);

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
  verifyAdmin: os.poll.verifyAdmin.handler(async ({ context, input }) => {
    requireAdmin(input.adminToken, await getValidPoll(context.redis, input.id));
    return { valid: true };
  }),

  vote: os.poll.vote.handler(async ({ context, input }) => {
    const poll = await getValidPoll(context.redis, input.id);

    const voteKey = `poll:${input.id}:vote:${input.participantId}`;
    const existingVote = (await context.redis.hGetAll(voteKey)) as unknown as RedisVoteHash;

    // Check participant cap for new voters
    if (!existingVote?.encryptedVote) {
      const participantCount = await context.redis.sCard(`poll:${input.id}:votes`);
      if (participantCount >= MAX_PARTICIPANTS_PER_POLL) {
        throw new ORPCError("BAD_REQUEST", {
          message: "This poll has reached the maximum number of participants.",
        });
      }
    }

    // Version check for existing votes
    if (existingVote && existingVote.encryptedVote) {
      const currentVoteVersion = parseInt(existingVote.version, 10) || 1;
      if (input.expectedVersion !== undefined && input.expectedVersion !== currentVoteVersion) {
        throw new ORPCError("CONFLICT", {
          message: "Vote has been modified. Please refresh and try again.",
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
    const multi = context.redis.multi();
    multi.hSet(voteKey, {
      encryptedVote: input.encryptedVote,
      version: String(newVoteVersion),
      updatedAt: now,
    } satisfies RedisVoteHash);
    multi.expire(voteKey, ttl);
    multi.sAdd(votesSetKey, input.participantId);
    multi.expire(votesSetKey, ttl);
    await multi.exec();

    await publishPollUpdate(context.redis, input.id);

    return {
      participantId: input.participantId,
      encryptedVote: input.encryptedVote,
      version: newVoteVersion,
      updatedAt: now,
    } satisfies VoteResponse;
  }),

  delete: os.poll.delete.handler(async ({ context, input }) => {
    const poll = await getValidPoll(context.redis, input.id);

    requireAdmin(input.adminToken, poll);

    // Hard delete: remove poll + all vote keys
    const participantIds = await context.redis.sMembers(`poll:${input.id}:votes`);
    const keysToDelete = [
      `poll:${input.id}`,
      `poll:${input.id}:votes`,
      ...participantIds.map((pid) => `poll:${input.id}:vote:${pid}`),
    ];

    await context.redis.del(keysToDelete);
    await publishPollUpdate(context.redis, input.id);

    return { message: "Poll deleted successfully" };
  }),

  extend: os.poll.extend.handler(async ({ context, input }) => {
    const poll = await getValidPoll(context.redis, input.id);

    requireAdmin(input.adminToken, poll);

    const newExpiresAt = new Date();
    newExpiresAt.setDate(newExpiresAt.getDate() + input.days);
    const expiresAtStr = newExpiresAt.toISOString();
    await setPollExpiry(context.redis, input.id, expiresAtStr);

    return {
      id: input.id,
      expiresAt: expiresAtStr,
      message: `Poll extended by ${input.days} days`,
    };
  }),

  health: os.poll.health.handler(async ({ context }) => {
    try {
      await context.redis.ping();
      return {
        status: "healthy",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("Health check failed:", error);
      throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Service unavailable" });
    }
  }),

  // After a delete, `load` throws NOT_FOUND, so open pages learn that the poll is gone.
  subscribe: os.poll.subscribe.handler(({ context, input, signal }) =>
    followChannel({
      channel: `poll:channel:${input.id}`,
      signal,
      load: () => getPollState(context.redis, input.id),
    }),
  ),
});
