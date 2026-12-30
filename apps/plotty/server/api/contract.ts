import { accessOc, eventIterator, publicAccess, type } from "@switch-to-eu/rpc/contract";
import { z } from "zod";

import { EXPIRY_STEPS } from "@/lib/expiry";
import type { PollResponse, PollWithVotesResponse, VoteResponse } from "@/server/db/types";

const MAX_ENCRYPTED_DATA_SIZE = 65_536; // 64 KB
const MAX_ENCRYPTED_VOTE_SIZE = 16_384; // 16 KB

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

export const contract = {
  poll: {
    create: accessOc
      .meta(publicAccess.write("Anyone can make a poll.", "create"))
      .input(createPollInput)
      .output(type<{ poll: PollResponse; adminToken: string }>()),

    get: accessOc
      .meta(publicAccess.read("Anyone with the link can read a poll.", "read"))
      .input(getPollInput)
      .output(type<PollWithVotesResponse>()),

    update: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "change"))
      .input(updatePollInput)
      .output(type<PollResponse>()),

    verifyAdmin: accessOc
      .meta(publicAccess.read("The handler checks the admin token.", "change"))
      .input(verifyAdminInput)
      .output(type<{ valid: boolean }>()),

    vote: accessOc
      .meta(publicAccess.write("Anyone with the link can vote.", "change"))
      .input(voteInput)
      .output(type<VoteResponse>()),

    delete: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "change"))
      .input(deletePollInput)
      .output(type<{ message: string }>()),

    extend: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "change"))
      .input(extendPollInput)
      .output(type<{ id: string; expiresAt: string; message: string }>()),

    health: accessOc
      .route({ method: "GET" })
      .meta(publicAccess.read("It says only if Redis answers.", "read"))
      .output(type<{ status: string; timestamp: string }>()),

    subscribe: accessOc
      .meta(publicAccess.read("Anyone with the link can read a poll.", "read"))
      .input(getPollInput)
      .output(eventIterator(type<PollWithVotesResponse>())),
  },
};
