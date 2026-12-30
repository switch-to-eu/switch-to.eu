import { accessOc, eventIterator, publicAccess, type } from "@switch-to-eu/rpc/contract";
import { z } from "zod";

import { MAX_QUESTIONS } from "@/lib/limits";
import type {
  ParticipantInfo,
  QuestionResponse,
  QuizGone,
  QuizResponse,
  QuizState,
  QuizStateUpdate,
} from "@/server/db/types";

const MAX_ENCRYPTED_DATA_SIZE = 65_536;
const MAX_ENCRYPTED_QUESTION_SIZE = 16_384;
const MAX_ENCRYPTED_ANSWER_SIZE = 4_096;

const quizIdSchema = z
  .string()
  .length(10)
  .regex(/^[A-Za-z0-9]+$/);
const sessionIdSchema = z
  .string()
  .length(8)
  .regex(/^[A-Za-z0-9]+$/);
const hostSchema = z.object({
  quizId: quizIdSchema,
  adminToken: z.string().min(1),
});
const questionSchema = z.object({
  encryptedQuestion: z.string().min(1).max(MAX_ENCRYPTED_QUESTION_SIZE),
  encryptedAnswerKey: z.string().max(MAX_ENCRYPTED_ANSWER_SIZE).optional(),
  timerOverride: z.number().int().min(5).max(120).optional(),
});

export const contract = {
  quiz: {
    create: accessOc
      .meta(publicAccess.write("Anyone can make a quiz.", "public"))
      .input(
        z.object({
          encryptedData: z.string().min(1).max(MAX_ENCRYPTED_DATA_SIZE),
          timerSeconds: z.number().int().min(0).max(120),
          expirationHours: z.number().int().min(0).max(168).optional(),
          scoringEnabled: z.boolean().optional(),
          leaderboardEnabled: z.boolean().optional(),
          questions: z.array(questionSchema).max(MAX_QUESTIONS).optional(),
        }),
      )
      .output(type<{ quiz: QuizResponse; adminToken: string }>()),

    addQuestion: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(
        hostSchema.extend(questionSchema.shape).extend({
          insertAfterIndex: z.number().int().min(0).optional(),
        }),
      )
      .output(type<{ index: number }>()),

    updateQuestion: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(
        hostSchema.extend(questionSchema.shape).extend({
          index: z.number().int().min(0),
        }),
      )
      .output(type<{ index: number }>()),

    removeQuestion: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema.extend({ index: z.number().int().min(0) }))
      .output(type<{ removed: number; newCount: number }>()),

    upsertQuestions: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(
        hostSchema.extend({
          questions: z
            .array(
              questionSchema.extend({
                index: z.number().int().min(0).optional(),
              }),
            )
            .min(1)
            .max(MAX_QUESTIONS),
        }),
      )
      .output(type<{ updatedCount: number; addedCount: number; totalCount: number }>()),

    saveQuestions: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(
        hostSchema.extend({
          baseVersion: z.number().int(),
          questions: z.array(questionSchema).min(1).max(MAX_QUESTIONS),
        }),
      )
      .output(type<{ version: number }>()),

    getQuestions: accessOc
      .meta(publicAccess.read("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ version: number; questions: QuestionResponse[] }>()),

    join: accessOc
      .meta(publicAccess.write("Anyone with the link can join.", "join"))
      .input(
        z.object({
          quizId: quizIdSchema,
          nickname: z.string().trim().min(1).max(30),
        }),
      )
      .output(type<{ sessionId: string; participantId: string; quiz: QuizResponse }>()),

    resume: accessOc
      .meta(publicAccess.read("The handler checks the session of the player.", "player"))
      .input(z.object({ quizId: quizIdSchema, sessionId: sessionIdSchema }))
      .output(
        type<{
          participantId: string;
          answer: { questionIndex: number; encryptedAnswer: string } | null;
        }>(),
      ),

    startQuiz: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ state: QuizState; currentQuestion: number }>()),

    showResults: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ state: QuizState; currentQuestion: number }>()),

    nextQuestion: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ state: QuizState; currentQuestion: number }>()),

    finishQuiz: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ state: QuizState; currentQuestion: number }>()),

    resetQuiz: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ state: QuizState }>()),

    openLobby: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ state: QuizState }>()),

    closeLobby: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ state: QuizState }>()),

    submitAnswer: accessOc
      .meta(publicAccess.write("The handler checks the session of the player.", "player"))
      .input(
        z.object({
          quizId: quizIdSchema,
          sessionId: sessionIdSchema,
          questionIndex: z.number().int().min(0),
          encryptedAnswer: z.string().min(1).max(MAX_ENCRYPTED_ANSWER_SIZE),
        }),
      )
      .output(type<{ position: number }>()),

    delete: accessOc
      .meta(publicAccess.write("The handler checks the admin token.", "host"))
      .input(hostSchema)
      .output(type<{ message: string }>()),

    get: accessOc
      .meta(publicAccess.read("Anyone with the link can follow a quiz.", "read"))
      .input(z.object({ quizId: quizIdSchema }))
      .output(type<QuizResponse>()),

    getParticipants: accessOc
      .meta(publicAccess.read("Anyone with the link can follow a quiz.", "read"))
      .input(z.object({ quizId: quizIdSchema }))
      .output(type<ParticipantInfo[]>()),

    health: accessOc
      .route({ method: "GET" })
      .meta(publicAccess.read("It says only if Redis answers.", "public"))
      .output(type<{ status: string; timestamp: string }>()),

    subscribe: accessOc
      .meta(publicAccess.read("Anyone with the link can follow a quiz.", "read"))
      .input(z.object({ quizId: quizIdSchema }))
      .output(eventIterator(type<QuizStateUpdate | QuizGone>())),
  },
};
