import { followChannel, ORPCError } from "@switch-to-eu/rpc/server";
import { createHmac, randomInt } from "crypto";
import type { RedisClientType } from "@switch-to-eu/db/redis";

import { os } from "@/server/api/rpc";
import { generateAdminToken, hashAdminToken, verifyAdminToken } from "@switch-to-eu/db/admin";
import { calculateTTLSeconds } from "@switch-to-eu/db/expiration";
import { isLateAnswer } from "@/lib/scoring";
import { MAX_PARTICIPANTS, MAX_QUESTIONS } from "@/lib/limits";
import type {
  RedisQuizHash,
  RedisQuestionHash,
  RedisParticipantHash,
  RedisAnswerHash,
  QuizState,
  QuizResponse,
  ParticipantInfo,
  PlayedQuestion,
  QuestionResponse,
  QuizStateUpdate,
  QuizGone,
} from "@/server/db/types";

// --- Utility functions ---

const ID_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function generateId(length: number): string {
  return Array.from({ length }, () => ID_CHARS[randomInt(ID_CHARS.length)]!).join("");
}

async function getValidQuiz(redis: RedisClientType, id: string): Promise<RedisQuizHash> {
  const quiz = (await redis.hGetAll(`quiz:${id}`)) as unknown as RedisQuizHash;

  if (!quiz || !quiz.encryptedData) {
    throw new ORPCError("NOT_FOUND", { message: "Quiz not found" });
  }

  if (quiz.expiresAt && new Date(quiz.expiresAt) < new Date()) {
    throw new ORPCError("NOT_FOUND", { message: "Quiz has expired" });
  }

  return quiz;
}

async function getQuizAsHost(
  redis: RedisClientType,
  input: { quizId: string; adminToken: string },
): Promise<RedisQuizHash> {
  const quiz = await getValidQuiz(redis, input.quizId);
  if (!verifyAdminToken(input.adminToken, quiz.adminToken)) {
    throw new ORPCError("FORBIDDEN", { message: "Invalid admin token" });
  }
  return quiz;
}

/** Seconds until the quiz expires, or null when it never does. */
function getTTL(quiz: Pick<RedisQuizHash, "expiresAt">): number | null {
  if (!quiz.expiresAt) return null;
  // No grace period: the privacy page says that the data goes when the quiz expires.
  return Math.max(1, calculateTTLSeconds(quiz.expiresAt, 0));
}

function getVersion(quiz: RedisQuizHash): number {
  return parseInt(quiz.version, 10) || 1;
}

function getQuestionCount(quiz: RedisQuizHash): number {
  return parseInt(quiz.questionCount, 10) || 0;
}

function quizHashToResponse(id: string, quiz: RedisQuizHash): QuizResponse {
  return {
    id,
    state: quiz.state,
    currentQuestion: parseInt(quiz.currentQuestion, 10) || 0,
    questionStartedAt: quiz.questionStartedAt,
    timerSeconds: parseInt(quiz.timerSeconds, 10),
    questionCount: getQuestionCount(quiz),
    scoringEnabled: quiz.scoringEnabled !== "0",
    leaderboardEnabled: quiz.leaderboardEnabled !== "0",
    version: getVersion(quiz),
    encryptedData: quiz.encryptedData,
    createdAt: quiz.createdAt,
    expiresAt: quiz.expiresAt,
  };
}

/**
 * The id of a player that everyone may see. It comes from the session id and a
 * value that only the server has, so nobody can get the session id from it. It
 * is not stored, so it also works in quizzes that were already running.
 */
function getParticipantId(quiz: RedisQuizHash, sessionId: string): string {
  return createHmac("sha256", quiz.adminToken).update(sessionId).digest("hex").slice(0, 16);
}

async function getParticipants(
  redis: RedisClientType,
  quizId: string,
  quiz: RedisQuizHash,
): Promise<ParticipantInfo[]> {
  const sessionIds = await redis.sMembers(`quiz:${quizId}:participants`);
  const hashes = await Promise.all(
    sessionIds.map((sid) => redis.hGetAll(`quiz:${quizId}:p:${sid}`)),
  );

  return sessionIds
    .flatMap((sid, i) => {
      const p = hashes[i] as unknown as RedisParticipantHash;
      if (!p?.nickname) return [];
      return [{ id: getParticipantId(quiz, sid), nickname: p.nickname, joinedAt: p.joinedAt }];
    })
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.id.localeCompare(b.id));
}

function questionKey(quizId: string, index: number): string {
  return `quiz:${quizId}:q:${index}`;
}

/** All fields of a question hash, so that a write never leaves a field of another question. */
function toQuestionHash(question: {
  encryptedQuestion: string;
  encryptedAnswerKey?: string;
  timerOverride?: number | string;
}): Record<keyof RedisQuestionHash, string> {
  return {
    encryptedQuestion: question.encryptedQuestion,
    encryptedAnswerKey: question.encryptedAnswerKey ?? "",
    timerOverride: question.timerOverride ? String(question.timerOverride) : "",
  };
}

async function getQuestion(
  redis: RedisClientType,
  quizId: string,
  index: number,
): Promise<QuestionResponse | null> {
  const q = (await redis.hGetAll(questionKey(quizId, index))) as unknown as RedisQuestionHash;
  if (!q?.encryptedQuestion) return null;
  return {
    index,
    encryptedQuestion: q.encryptedQuestion,
    encryptedAnswerKey: q.encryptedAnswerKey ?? "",
    timerOverride: q.timerOverride ? parseInt(q.timerOverride, 10) : null,
  };
}

async function getAllQuestions(
  redis: RedisClientType,
  quizId: string,
  quiz: RedisQuizHash,
): Promise<QuestionResponse[]> {
  const questions = await Promise.all(
    Array.from({ length: getQuestionCount(quiz) }, (_, i) => getQuestion(redis, quizId, i)),
  );
  return questions.filter((q) => q !== null);
}

async function getPlayedQuestion(
  redis: RedisClientType,
  quizId: string,
  quiz: RedisQuizHash,
  index: number,
): Promise<PlayedQuestion | null> {
  const [question, order] = await Promise.all([
    getQuestion(redis, quizId, index),
    redis.lRange(`quiz:${quizId}:order:${index}`, 0, -1),
  ]);
  if (!question) return null;

  const hashes = await Promise.all(
    order.map((sid) => redis.hGetAll(`quiz:${quizId}:a:${index}:${sid}`)),
  );
  return {
    index,
    encryptedQuestion: question.encryptedQuestion,
    encryptedAnswerKey: question.encryptedAnswerKey,
    answers: order.flatMap((sid, i) => {
      const { encryptedAnswer } = hashes[i] as unknown as RedisAnswerHash;
      return encryptedAnswer
        ? [{ participantId: getParticipantId(quiz, sid), encryptedAnswer }]
        : [];
    }),
  };
}

async function publishQuizUpdate(redis: RedisClientType, quizId: string): Promise<void> {
  await redis.publish(`quiz:channel:${quizId}`, "updated");
}

/** Write quiz fields with a new version, together with the commands already in `multi`. */
async function updateQuiz(
  redis: RedisClientType,
  quizId: string,
  quiz: RedisQuizHash,
  fields: Partial<RedisQuizHash>,
  multi = redis.multi(),
): Promise<number> {
  const version = getVersion(quiz) + 1;
  const ttl = getTTL(quiz);
  multi.hSet(`quiz:${quizId}`, { ...fields, version: String(version) });
  if (ttl) multi.expire(`quiz:${quizId}`, ttl);
  await multi.exec();
  await publishQuizUpdate(redis, quizId);
  return version;
}

/** Replace all questions, from the first to the last. */
function writeQuestions(
  multi: ReturnType<RedisClientType["multi"]>,
  quizId: string,
  questions: Parameters<typeof toQuestionHash>[0][],
  ttl: number | null,
) {
  questions.forEach((question, index) => {
    multi.hSet(questionKey(quizId, index), toQuestionHash(question));
    if (ttl) multi.expire(questionKey(quizId, index), ttl);
  });
}

function assertDraft(quiz: RedisQuizHash, action: string) {
  if (quiz.state !== "draft") {
    throw new ORPCError("BAD_REQUEST", { message: `Can only ${action} questions in draft state` });
  }
}

const VALID_TRANSITIONS: Record<QuizState, QuizState[]> = {
  draft: ["lobby"],
  lobby: ["active", "draft"],
  active: ["results"],
  results: ["active", "finished"],
  finished: ["draft"],
};

function isValidTransition(from: QuizState, to: QuizState): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

function normalizeNickname(nickname: string): string {
  return nickname.normalize("NFKC").toLowerCase();
}

// --- Constants ---

const DEFAULT_EXPIRATION_HOURS = 168;

// --- Router ---

export const quizRouter = os.quiz.router({
  create: os.quiz.create.handler(async ({ context, input }) => {
    const quizId = generateId(10);
    const adminToken = generateAdminToken();
    const now = new Date();
    const hours = input.expirationHours ?? DEFAULT_EXPIRATION_HOURS;
    const questions = input.questions ?? [];

    const quizHash: RedisQuizHash = {
      encryptedData: input.encryptedData,
      adminToken: hashAdminToken(adminToken),
      state: "draft",
      currentQuestion: "0",
      questionStartedAt: "",
      timerSeconds: String(input.timerSeconds),
      questionCount: String(questions.length),
      scoringEnabled: (input.scoringEnabled ?? true) ? "1" : "0",
      leaderboardEnabled: (input.leaderboardEnabled ?? true) ? "1" : "0",
      version: "1",
      createdAt: now.toISOString(),
      expiresAt: hours > 0 ? new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString() : "",
    };
    const ttl = getTTL(quizHash);

    const multi = context.redis.multi();
    multi.hSet(`quiz:${quizId}`, quizHash as unknown as Record<string, string>);
    if (ttl) multi.expire(`quiz:${quizId}`, ttl);
    writeQuestions(multi, quizId, questions, ttl);
    await multi.exec();

    return {
      quiz: quizHashToResponse(quizId, quizHash),
      adminToken,
    };
  }),

  addQuestion: os.quiz.addQuestion.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);
    assertDraft(quiz, "add");

    const currentCount = getQuestionCount(quiz);
    if (currentCount >= MAX_QUESTIONS) {
      throw new ORPCError("BAD_REQUEST", { message: `Maximum ${MAX_QUESTIONS} questions allowed` });
    }

    const ttl = getTTL(quiz);
    const multi = context.redis.multi();
    const setQuestion = (index: number, question: Parameters<typeof toQuestionHash>[0]) => {
      multi.hSet(questionKey(input.quizId, index), toQuestionHash(question));
      if (ttl) multi.expire(questionKey(input.quizId, index), ttl);
    };

    // Determine insert position
    const insertAt =
      input.insertAfterIndex != null && input.insertAfterIndex < currentCount
        ? input.insertAfterIndex + 1
        : currentCount;

    // Shift questions up to make room
    for (let i = insertAt; i < currentCount; i++) {
      const q = (await context.redis.hGetAll(
        questionKey(input.quizId, i),
      )) as unknown as RedisQuestionHash;
      setQuestion(i + 1, q);
    }
    setQuestion(insertAt, input);

    await updateQuiz(
      context.redis,
      input.quizId,
      quiz,
      { questionCount: String(currentCount + 1) },
      multi,
    );

    return { index: insertAt };
  }),

  updateQuestion: os.quiz.updateQuestion.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);
    assertDraft(quiz, "update");

    if (input.index >= getQuestionCount(quiz)) {
      throw new ORPCError("NOT_FOUND", { message: "Question not found" });
    }

    const multi = context.redis.multi();
    multi.hSet(questionKey(input.quizId, input.index), toQuestionHash(input));
    await updateQuiz(context.redis, input.quizId, quiz, {}, multi);

    return { index: input.index };
  }),

  removeQuestion: os.quiz.removeQuestion.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);
    assertDraft(quiz, "remove");

    const questionCount = getQuestionCount(quiz);
    if (input.index >= questionCount) {
      throw new ORPCError("NOT_FOUND", { message: "Question not found" });
    }

    // Shift questions down to fill the gap
    const multi = context.redis.multi();
    for (let i = input.index; i < questionCount - 1; i++) {
      const next = (await context.redis.hGetAll(
        questionKey(input.quizId, i + 1),
      )) as unknown as RedisQuestionHash;
      multi.hSet(questionKey(input.quizId, i), toQuestionHash(next));
    }
    multi.del(questionKey(input.quizId, questionCount - 1));

    await updateQuiz(
      context.redis,
      input.quizId,
      quiz,
      { questionCount: String(questionCount - 1) },
      multi,
    );

    return { removed: input.index, newCount: questionCount - 1 };
  }),

  upsertQuestions: os.quiz.upsertQuestions.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);
    assertDraft(quiz, "upsert");

    let currentCount = getQuestionCount(quiz);
    const ttl = getTTL(quiz);

    // Split into updates (existing index) and adds (new questions)
    const updates: typeof input.questions = [];
    const adds: typeof input.questions = [];

    for (const q of input.questions) {
      if (q.index !== undefined && q.index < currentCount) {
        updates.push(q);
      } else {
        adds.push(q);
      }
    }

    if (currentCount + adds.length > MAX_QUESTIONS) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Maximum ${MAX_QUESTIONS} questions allowed (currently ${currentCount}, adding ${adds.length})`,
      });
    }

    const multi = context.redis.multi();

    for (const q of updates) {
      multi.hSet(questionKey(input.quizId, q.index!), toQuestionHash(q));
    }
    for (const q of adds) {
      const key = questionKey(input.quizId, currentCount++);
      multi.hSet(key, toQuestionHash(q));
      if (ttl) multi.expire(key, ttl);
    }

    await updateQuiz(
      context.redis,
      input.quizId,
      quiz,
      { questionCount: String(currentCount) },
      multi,
    );

    return { updatedCount: updates.length, addedCount: adds.length, totalCount: currentCount };
  }),

  /**
   * Replace the whole list, for the editor on the host page. `baseVersion` is the
   * version that the host started from: a change from somewhere else is not overwritten.
   */
  saveQuestions: os.quiz.saveQuestions.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);
    assertDraft(quiz, "save");

    if (input.baseVersion !== getVersion(quiz)) {
      throw new ORPCError("CONFLICT", { message: "The questions were changed somewhere else" });
    }

    const multi = context.redis.multi();
    writeQuestions(multi, input.quizId, input.questions, getTTL(quiz));
    for (let i = input.questions.length; i < getQuestionCount(quiz); i++) {
      multi.del(questionKey(input.quizId, i));
    }

    const version = await updateQuiz(
      context.redis,
      input.quizId,
      quiz,
      { questionCount: String(input.questions.length) },
      multi,
    );

    return { version };
  }),

  /** All questions with the correct answers. A mutation, so that the token is not in the URL. */
  getQuestions: os.quiz.getQuestions.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);
    return {
      version: getVersion(quiz),
      questions: await getAllQuestions(context.redis, input.quizId, quiz),
    };
  }),

  join: os.quiz.join.handler(async ({ context, input }) => {
    const quiz = await getValidQuiz(context.redis, input.quizId);

    if (quiz.state !== "lobby") {
      throw new ORPCError("PRECONDITION_FAILED", {
        message: "Can only join while quiz is in lobby",
      });
    }

    const participants = await getParticipants(context.redis, input.quizId, quiz);
    if (participants.length >= MAX_PARTICIPANTS) {
      throw new ORPCError("FORBIDDEN", {
        message: `Maximum ${MAX_PARTICIPANTS} participants allowed`,
      });
    }

    const nickname = normalizeNickname(input.nickname);
    if (participants.some((p) => normalizeNickname(p.nickname) === nickname)) {
      throw new ORPCError("CONFLICT", { message: "Nickname is already in use" });
    }

    const sessionId = generateId(8);
    const ttl = getTTL(quiz);

    const participantHash: RedisParticipantHash = {
      nickname: input.nickname,
      joinedAt: new Date().toISOString(),
    };

    const multi = context.redis.multi();
    multi.hSet(
      `quiz:${input.quizId}:p:${sessionId}`,
      participantHash as unknown as Record<string, string>,
    );
    if (ttl) multi.expire(`quiz:${input.quizId}:p:${sessionId}`, ttl);
    multi.sAdd(`quiz:${input.quizId}:participants`, sessionId);
    if (ttl) multi.expire(`quiz:${input.quizId}:participants`, ttl);
    await multi.exec();

    await publishQuizUpdate(context.redis, input.quizId);

    return {
      sessionId,
      participantId: getParticipantId(quiz, sessionId),
      quiz: quizHashToResponse(input.quizId, quiz),
    };
  }),

  /**
   * Continue as the same player after a reload. Returns the player's own answer
   * to the current question. A mutation, so that the session id is not in the URL.
   */
  resume: os.quiz.resume.handler(async ({ context, input }) => {
    const quiz = await getValidQuiz(context.redis, input.quizId);

    if (!(await context.redis.sIsMember(`quiz:${input.quizId}:participants`, input.sessionId))) {
      throw new ORPCError("FORBIDDEN", { message: "Not a participant of this quiz" });
    }

    const questionIndex = parseInt(quiz.currentQuestion, 10) || 0;
    const answer = (await context.redis.hGetAll(
      `quiz:${input.quizId}:a:${questionIndex}:${input.sessionId}`,
    )) as unknown as RedisAnswerHash;

    return {
      participantId: getParticipantId(quiz, input.sessionId),
      answer: answer.encryptedAnswer
        ? { questionIndex, encryptedAnswer: answer.encryptedAnswer }
        : null,
    };
  }),

  startQuiz: os.quiz.startQuiz.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);

    if (!isValidTransition(quiz.state, "active")) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Cannot start quiz from state: ${quiz.state}`,
      });
    }

    if (getQuestionCount(quiz) === 0) {
      throw new ORPCError("BAD_REQUEST", { message: "Need at least 1 question to start" });
    }

    const participantCount = await context.redis.sCard(`quiz:${input.quizId}:participants`);
    if (participantCount === 0) {
      throw new ORPCError("BAD_REQUEST", { message: "Need at least 1 participant to start" });
    }

    await updateQuiz(context.redis, input.quizId, quiz, {
      state: "active",
      currentQuestion: "0",
      questionStartedAt: new Date().toISOString(),
    });

    return { state: "active" as QuizState, currentQuestion: 0 };
  }),

  showResults: os.quiz.showResults.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);

    if (!isValidTransition(quiz.state, "results")) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Cannot show results from state: ${quiz.state}`,
      });
    }

    await updateQuiz(context.redis, input.quizId, quiz, {
      state: "results",
      questionStartedAt: "",
    });

    return {
      state: "results" as QuizState,
      currentQuestion: parseInt(quiz.currentQuestion, 10) || 0,
    };
  }),

  nextQuestion: os.quiz.nextQuestion.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);

    if (!isValidTransition(quiz.state, "active")) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Cannot go to next question from state: ${quiz.state}`,
      });
    }

    const nextQ = (parseInt(quiz.currentQuestion, 10) || 0) + 1;
    if (nextQ >= getQuestionCount(quiz)) {
      throw new ORPCError("BAD_REQUEST", { message: "No more questions. Use finishQuiz instead." });
    }

    await updateQuiz(context.redis, input.quizId, quiz, {
      state: "active",
      currentQuestion: String(nextQ),
      questionStartedAt: new Date().toISOString(),
    });

    return { state: "active" as QuizState, currentQuestion: nextQ };
  }),

  finishQuiz: os.quiz.finishQuiz.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);

    if (!isValidTransition(quiz.state, "finished")) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Cannot finish quiz from state: ${quiz.state}`,
      });
    }

    await updateQuiz(context.redis, input.quizId, quiz, {
      state: "finished",
      questionStartedAt: "",
    });

    return {
      state: "finished" as QuizState,
      currentQuestion: parseInt(quiz.currentQuestion, 10) || 0,
    };
  }),

  resetQuiz: os.quiz.resetQuiz.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);

    if (!isValidTransition(quiz.state, "draft")) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Cannot reset quiz from state: ${quiz.state}`,
      });
    }

    const sessionIds = await context.redis.sMembers(`quiz:${input.quizId}:participants`);

    // Delete all answer, order, and participant keys
    const keysToDelete = [`quiz:${input.quizId}:participants`];
    for (let i = 0; i < getQuestionCount(quiz); i++) {
      keysToDelete.push(`quiz:${input.quizId}:order:${i}`);
      for (const sid of sessionIds) {
        keysToDelete.push(`quiz:${input.quizId}:a:${i}:${sid}`);
      }
    }
    for (const sid of sessionIds) {
      keysToDelete.push(`quiz:${input.quizId}:p:${sid}`);
    }
    await context.redis.del(keysToDelete);

    await updateQuiz(context.redis, input.quizId, quiz, {
      state: "draft",
      currentQuestion: "0",
      questionStartedAt: "",
    });

    return { state: "draft" as QuizState };
  }),

  openLobby: os.quiz.openLobby.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);

    if (!isValidTransition(quiz.state, "lobby")) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Cannot open lobby from state: ${quiz.state}`,
      });
    }

    if (getQuestionCount(quiz) === 0) {
      throw new ORPCError("BAD_REQUEST", { message: "Need at least 1 question to open lobby" });
    }

    await updateQuiz(context.redis, input.quizId, quiz, { state: "lobby" });

    return { state: "lobby" as QuizState };
  }),

  closeLobby: os.quiz.closeLobby.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);

    if (!isValidTransition(quiz.state, "draft")) {
      throw new ORPCError("BAD_REQUEST", {
        message: `Cannot close lobby from state: ${quiz.state}`,
      });
    }

    // Clear all participants
    const sessionIds = await context.redis.sMembers(`quiz:${input.quizId}:participants`);
    await context.redis.del([
      `quiz:${input.quizId}:participants`,
      ...sessionIds.map((sid) => `quiz:${input.quizId}:p:${sid}`),
    ]);

    await updateQuiz(context.redis, input.quizId, quiz, { state: "draft" });

    return { state: "draft" as QuizState };
  }),

  submitAnswer: os.quiz.submitAnswer.handler(async ({ context, input }) => {
    const quiz = await getValidQuiz(context.redis, input.quizId);

    if (quiz.state !== "active") {
      throw new ORPCError("PRECONDITION_FAILED", { message: "Quiz is not in active state" });
    }

    const currentQ = parseInt(quiz.currentQuestion, 10) || 0;
    if (input.questionIndex !== currentQ) {
      throw new ORPCError("PRECONDITION_FAILED", { message: "Not the current question" });
    }

    // Verify participant exists
    const isMember = await context.redis.sIsMember(
      `quiz:${input.quizId}:participants`,
      input.sessionId,
    );
    if (!isMember) {
      throw new ORPCError("FORBIDDEN", { message: "Not a participant of this quiz" });
    }

    const now = new Date().toISOString();
    const question = await getQuestion(context.redis, input.quizId, currentQ);
    const timerSeconds = question?.timerOverride ?? parseInt(quiz.timerSeconds, 10);
    if (isLateAnswer(now, quiz.questionStartedAt, timerSeconds)) {
      throw new ORPCError("PRECONDITION_FAILED", { message: "Time is up for this question" });
    }

    // Atomically check for duplicate and store answer using Lua script
    // This prevents a TOCTOU race where two concurrent requests both pass a non-atomic duplicate check
    const answerKey = `quiz:${input.quizId}:a:${input.questionIndex}:${input.sessionId}`;
    const orderKey = `quiz:${input.quizId}:order:${input.questionIndex}`;
    const position = (await context.redis.eval(
      `if redis.call('HEXISTS', KEYS[1], 'encryptedAnswer') == 1 then
          return -1
        end
        redis.call('HSET', KEYS[1], 'encryptedAnswer', ARGV[1], 'answeredAt', ARGV[2])
        if tonumber(ARGV[3]) > 0 then
          redis.call('EXPIRE', KEYS[1], ARGV[3])
        end
        redis.call('RPUSH', KEYS[2], ARGV[4])
        if tonumber(ARGV[3]) > 0 then
          redis.call('EXPIRE', KEYS[2], ARGV[3])
        end
        return redis.call('LLEN', KEYS[2])`,
      {
        keys: [answerKey, orderKey],
        arguments: [input.encryptedAnswer, now, String(getTTL(quiz) ?? 0), input.sessionId],
      },
    )) as number;

    if (position === -1) {
      throw new ORPCError("CONFLICT", { message: "Already answered this question" });
    }

    await publishQuizUpdate(context.redis, input.quizId);

    return { position };
  }),

  delete: os.quiz.delete.handler(async ({ context, input }) => {
    const quiz = await getQuizAsHost(context.redis, input);
    const sessionIds = await context.redis.sMembers(`quiz:${input.quizId}:participants`);

    const keysToDelete = [`quiz:${input.quizId}`, `quiz:${input.quizId}:participants`];

    // Question keys
    for (let i = 0; i < getQuestionCount(quiz); i++) {
      keysToDelete.push(questionKey(input.quizId, i));
      keysToDelete.push(`quiz:${input.quizId}:order:${i}`);
      // Answer keys for each participant
      for (const sid of sessionIds) {
        keysToDelete.push(`quiz:${input.quizId}:a:${i}:${sid}`);
      }
    }

    // Participant keys
    for (const sid of sessionIds) {
      keysToDelete.push(`quiz:${input.quizId}:p:${sid}`);
    }

    await context.redis.del(keysToDelete);
    await publishQuizUpdate(context.redis, input.quizId);

    return { message: "Quiz deleted successfully" };
  }),

  // --- Queries ---

  get: os.quiz.get.handler(async ({ context, input }) => {
    const quiz = await getValidQuiz(context.redis, input.quizId);
    return quizHashToResponse(input.quizId, quiz);
  }),

  getParticipants: os.quiz.getParticipants.handler(async ({ context, input }) => {
    const quiz = await getValidQuiz(context.redis, input.quizId);
    return getParticipants(context.redis, input.quizId, quiz);
  }),

  health: os.quiz.health.handler(async ({ context }) => {
    try {
      await context.redis.ping();
      return { status: "healthy", timestamp: new Date().toISOString() };
    } catch (error) {
      console.error("Health check failed:", error);
      throw new ORPCError("INTERNAL_SERVER_ERROR", { message: "Service unavailable" });
    }
  }),

  // --- Subscription ---

  subscribe: os.quiz.subscribe.handler(async function* ({
    context,
    input,
    signal,
  }): AsyncGenerator<QuizStateUpdate | QuizGone> {
    // Answers can't change after the results, so this connection reads each earlier question once.
    const earlierQuestions = new Map<number, PlayedQuestion>();

    const getPlayed = async (quiz: RedisQuizHash, currentQ: number) => {
      const played = await Promise.all(
        Array.from({ length: currentQ + 1 }, async (_, index) => {
          const known = earlierQuestions.get(index);
          if (known) return known;
          const question = await getPlayedQuestion(context.redis, input.quizId, quiz, index);
          if (question && index < currentQ) earlierQuestions.set(index, question);
          return question;
        }),
      );
      return played.filter((q) => q !== null);
    };

    const fetchUpdate = async (): Promise<QuizStateUpdate | QuizGone> => {
      let quiz: RedisQuizHash;
      try {
        quiz = await getValidQuiz(context.redis, input.quizId);
      } catch (error) {
        if (error instanceof ORPCError && error.code === "NOT_FOUND") return { gone: true };
        throw error;
      }

      const update: QuizStateUpdate = {
        quiz: quizHashToResponse(input.quizId, quiz),
        participants: await getParticipants(context.redis, input.quizId, quiz),
        serverNow: Date.now(),
      };
      const currentQ = update.quiz.currentQuestion;

      if (quiz.state === "draft" || quiz.state === "lobby") {
        earlierQuestions.clear();
      }

      if (quiz.state === "active") {
        const question = await getQuestion(context.redis, input.quizId, currentQ);
        if (question) {
          update.currentQuestion = {
            index: currentQ,
            encryptedQuestion: question.encryptedQuestion,
            totalAnswers: await context.redis.lLen(`quiz:${input.quizId}:order:${currentQ}`),
            timerSeconds: question.timerOverride ?? update.quiz.timerSeconds,
            startedAt: quiz.questionStartedAt,
          };
        }
      }

      if (quiz.state === "results" || quiz.state === "finished") {
        update.played = await getPlayed(quiz, currentQ);
      }

      return update;
    };

    yield* followChannel({
      channel: `quiz:channel:${input.quizId}`,
      signal,
      load: fetchUpdate,
      isLast: (update) => "gone" in update,
    });
  }),
});
