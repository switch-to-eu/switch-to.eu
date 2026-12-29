import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { MockRedis } from "@switch-to-eu/db/mock-redis";
import { hashAdminToken } from "@switch-to-eu/db/admin";

import type { QuizStateUpdate } from "@/server/db/types";

/** The mock with the pub/sub of a real subscriber */
class PubSubRedis extends MockRedis {
  private listeners = new Set<() => void>();

  subscribe(_channel: string, listener: () => void) {
    this.listeners.add(listener);
    return Promise.resolve();
  }

  unsubscribe(_channel: string, listener: () => void) {
    this.listeners.delete(listener);
    return Promise.resolve();
  }

  override publish() {
    this.listeners.forEach((listener) => listener());
    return Promise.resolve(this.listeners.size);
  }
}

const mockRedis = new PubSubRedis();

vi.mock("@switch-to-eu/db/redis", () => ({
  getRedis: () => Promise.resolve(mockRedis),
  getRedisSubscriber: () => Promise.resolve(mockRedis),
}));

const { createCaller } = await import("@/server/api/root");

function getCaller(ip?: string) {
  const headers = new Headers();
  if (ip) headers.set("x-forwarded-for", ip);
  return createCaller({ redis: mockRedis as never, headers });
}

/** What a client sees right after it connects */
async function getFirstUpdate(quizId: string): Promise<QuizStateUpdate> {
  for await (const update of await getCaller().quiz.subscribe({ quizId })) {
    if ("gone" in update) break;
    return update;
  }
  throw new Error("The quiz is gone");
}

/** Seed a quiz directly in mock Redis */
async function seedQuiz(
  id: string,
  opts: {
    adminToken?: string;
    expired?: boolean;
    state?: string;
    questionCount?: number;
    currentQuestion?: number;
  } = {},
) {
  const adminToken = opts.adminToken ?? "test-admin-token";
  const expiresAt = opts.expired
    ? new Date(Date.now() - 86_400_000).toISOString()
    : new Date(Date.now() + 7 * 86_400_000).toISOString();

  await mockRedis.hSet(`quiz:${id}`, {
    encryptedData: "encrypted-quiz-data",
    adminToken: hashAdminToken(adminToken),
    state: opts.state ?? "draft",
    currentQuestion: String(opts.currentQuestion ?? 0),
    questionStartedAt: "",
    timerSeconds: "20",
    questionCount: String(opts.questionCount ?? 0),
    version: "1",
    createdAt: new Date().toISOString(),
    expiresAt,
  });

  return { adminToken };
}

/** Add a question to a seeded quiz */
async function seedQuestion(quizId: string, index: number) {
  await mockRedis.hSet(`quiz:${quizId}:q:${index}`, {
    encryptedQuestion: `encrypted-question-${index}`,
    timerOverride: "",
  });
}

/** Add a participant to a seeded quiz */
async function seedParticipant(quizId: string, sessionId: string, nickname: string) {
  await mockRedis.hSet(`quiz:${quizId}:p:${sessionId}`, {
    nickname,
    joinedAt: new Date().toISOString(),
  });
  await mockRedis.sAdd(`quiz:${quizId}:participants`, sessionId);
}

describe("quiz router", () => {
  beforeEach(() => {
    mockRedis._clear();
  });

  // --- create ---

  describe("create", () => {
    it("creates a quiz and returns id and admin token", async () => {
      const caller = getCaller();
      const result = await caller.quiz.create({
        encryptedData: "test-encrypted-data",
        timerSeconds: 20,
      });

      expect(result.quiz.id).toHaveLength(10);
      expect(result.quiz.encryptedData).toBe("test-encrypted-data");
      expect(result.quiz.state).toBe("draft");
      expect(result.quiz.timerSeconds).toBe(20);
      expect(result.quiz.questionCount).toBe(0);
      expect(result.quiz.version).toBe(1);
      expect(result.adminToken).toBeDefined();
      expect(result.adminToken.length).toBeGreaterThan(0);
    });

    it("stores hashed admin token, not plaintext", async () => {
      const caller = getCaller();
      const result = await caller.quiz.create({
        encryptedData: "test-data",
        timerSeconds: 20,
      });

      const stored = mockRedis._getHash(`quiz:${result.quiz.id}`);
      expect(stored!.adminToken).not.toBe(result.adminToken);
      expect(stored!.adminToken).toBe(hashAdminToken(result.adminToken));
    });

    it("uses custom expiration hours", async () => {
      const caller = getCaller();
      const before = Date.now();
      const result = await caller.quiz.create({
        encryptedData: "test-data",
        timerSeconds: 20,
        expirationHours: 1,
      });

      const expiresAt = new Date(result.quiz.expiresAt).getTime();
      // Should expire ~1 hour from now
      expect(expiresAt - before).toBeLessThan(1.1 * 60 * 60 * 1000);
      expect(expiresAt - before).toBeGreaterThan(0.9 * 60 * 60 * 1000);
    });

    it("creates a quiz with no timer (timerSeconds=0)", async () => {
      const caller = getCaller();
      const result = await caller.quiz.create({
        encryptedData: "test-data",
        timerSeconds: 0,
      });

      expect(result.quiz.timerSeconds).toBe(0);
      const stored = mockRedis._getHash(`quiz:${result.quiz.id}`);
      expect(stored!.timerSeconds).toBe("0");
    });
  });

  describe("create with questions", () => {
    it("stores all questions in one request", async () => {
      const { quiz } = await getCaller().quiz.create({
        encryptedData: "test-data",
        timerSeconds: 0,
        questions: Array.from({ length: 50 }, (_, i) => ({
          encryptedQuestion: `q${i}`,
          encryptedAnswerKey: `a${i}`,
        })),
      });

      expect(quiz.questionCount).toBe(50);
      expect(mockRedis._getHash(`quiz:${quiz.id}:q:49`)).toEqual({
        encryptedQuestion: "q49",
        encryptedAnswerKey: "a49",
        timerOverride: "",
      });
    });

    it("expires after 7 days by default, without extra days in Redis", async () => {
      const { quiz } = await getCaller().quiz.create({
        encryptedData: "x",
        timerSeconds: 0,
        questions: [{ encryptedQuestion: "q" }],
      });
      const week = 7 * 86_400;
      for (const key of [`quiz:${quiz.id}`, `quiz:${quiz.id}:q:0`]) {
        expect(mockRedis._getTtl(key)).toBeGreaterThan(week - 10);
        expect(mockRedis._getTtl(key)).toBeLessThanOrEqual(week);
      }
    });

    it("keeps a quiz without an expiry", async () => {
      const { quiz } = await getCaller().quiz.create({
        encryptedData: "x", timerSeconds: 0, expirationHours: 0,
      });
      expect(quiz.expiresAt).toBe("");
      expect(mockRedis._getTtl(`quiz:${quiz.id}`)).toBeUndefined();
    });
  });

  // --- addQuestion ---

  describe("addQuestion", () => {
    it("adds a question and increments question count", async () => {
      const id = "testquiz01";
      const { adminToken } = await seedQuiz(id);
      const caller = getCaller();

      const result = await caller.quiz.addQuestion({
        quizId: id,
        adminToken,
        encryptedQuestion: "encrypted-q-data",
      });

      expect(result.index).toBe(0);

      const quiz = mockRedis._getHash(`quiz:${id}`);
      expect(quiz!.questionCount).toBe("1");

      const question = mockRedis._getHash(`quiz:${id}:q:0`);
      expect(question!.encryptedQuestion).toBe("encrypted-q-data");
    });

    it("rejects with invalid admin token", async () => {
      const id = "testquiz02";
      await seedQuiz(id);
      const caller = getCaller();

      await expect(
        caller.quiz.addQuestion({
          quizId: id,
          adminToken: "wrong-token",
          encryptedQuestion: "data",
        })
      ).rejects.toThrow();
    });

    it("rejects when quiz is not in draft state", async () => {
      const id = "testquiz03";
      const { adminToken } = await seedQuiz(id, { state: "active" });
      const caller = getCaller();

      await expect(
        caller.quiz.addQuestion({
          quizId: id,
          adminToken,
          encryptedQuestion: "data",
        })
      ).rejects.toThrow("draft");
    });

    it("inserts after specified index and shifts subsequent questions", async () => {
      const caller = getCaller();

      const quiz = await caller.quiz.create({
        encryptedData: "test-data",
        timerSeconds: 20,
      });
      const quizId = quiz.quiz.id;
      const adminToken = quiz.adminToken;

      // Add 3 questions: A(0), B(1), C(2)
      await caller.quiz.addQuestion({ quizId, adminToken, encryptedQuestion: "enc-A" });
      await caller.quiz.addQuestion({ quizId, adminToken, encryptedQuestion: "enc-B" });
      await caller.quiz.addQuestion({ quizId, adminToken, encryptedQuestion: "enc-C" });

      // Duplicate B (index 1) — should insert copy at index 2, shifting C to index 3
      const result = await caller.quiz.addQuestion({
        quizId,
        adminToken,
        encryptedQuestion: "enc-B-copy",
        insertAfterIndex: 1,
      });

      expect(result.index).toBe(2);

      // Question count should be 4
      const quizState = await caller.quiz.get({ quizId });
      expect(quizState.questionCount).toBe(4);

      // Verify order: A, B, B-copy, C
      expect(mockRedis._getHash(`quiz:${quizId}:q:0`)!.encryptedQuestion).toBe("enc-A");
      expect(mockRedis._getHash(`quiz:${quizId}:q:1`)!.encryptedQuestion).toBe("enc-B");
      expect(mockRedis._getHash(`quiz:${quizId}:q:2`)!.encryptedQuestion).toBe("enc-B-copy");
      expect(mockRedis._getHash(`quiz:${quizId}:q:3`)!.encryptedQuestion).toBe("enc-C");
    });
  });

  // --- join ---

  describe("join", () => {
    it("adds a participant and returns session id", async () => {
      const id = "testquiz04";
      await seedQuiz(id, { state: "lobby" });
      const caller = getCaller();

      const result = await caller.quiz.join({
        quizId: id,
        nickname: "Alice",
      });

      expect(result.sessionId).toHaveLength(8);
      expect(result.quiz.id).toBe(id);

      const participants = await mockRedis.sMembers(`quiz:${id}:participants`);
      expect(participants).toContain(result.sessionId);

      const pHash = mockRedis._getHash(`quiz:${id}:p:${result.sessionId}`);
      expect(pHash!.nickname).toBe("Alice");
    });

    it("rejects when quiz is finished", async () => {
      const id = "testquiz05";
      await seedQuiz(id, { state: "finished" });
      const caller = getCaller();

      await expect(
        caller.quiz.join({ quizId: id, nickname: "Bob" })
      ).rejects.toThrow("lobby");
    });

    it("rejects when quiz is active", async () => {
      const id = "testqz05ac";
      await seedQuiz(id, { state: "active" });
      const caller = getCaller();

      await expect(
        caller.quiz.join({ quizId: id, nickname: "Bob" })
      ).rejects.toThrow("lobby");
    });
  });

  describe("join errors", () => {
    it("rejects a nickname that is in use, ignoring case", async () => {
      await seedQuiz("testquiz40", { state: "lobby" });
      const caller = getCaller();
      await caller.quiz.join({ quizId: "testquiz40", nickname: "Ana" });
      await expect(
        caller.quiz.join({ quizId: "testquiz40", nickname: " ANA " }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("has different codes for a full quiz and a closed lobby", async () => {
      await seedQuiz("testquiz41", { state: "lobby" });
      for (let i = 0; i < 50; i++) await seedParticipant("testquiz41", `sess${1000 + i}`, `P${i}`);
      await expect(
        getCaller().quiz.join({ quizId: "testquiz41", nickname: "Late" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await seedQuiz("testquiz42", { state: "active" });
      await expect(
        getCaller().quiz.join({ quizId: "testquiz42", nickname: "Late" }),
      ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    });
  });

  // --- startQuiz ---

  describe("startQuiz", () => {
    it("transitions from lobby to active", async () => {
      const id = "testquiz07";
      const { adminToken } = await seedQuiz(id, { state: "lobby", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0001", "Alice");
      const caller = getCaller();

      const result = await caller.quiz.startQuiz({
        quizId: id,
        adminToken,
      });

      expect(result.state).toBe("active");
      expect(result.currentQuestion).toBe(0);

      const quiz = mockRedis._getHash(`quiz:${id}`);
      expect(quiz!.state).toBe("active");
      expect(quiz!.questionStartedAt).toBeTruthy();
    });

    it("rejects when no questions exist", async () => {
      const id = "testquiz08";
      const { adminToken } = await seedQuiz(id, { state: "lobby" });
      await seedParticipant(id, "sess0002", "Bob");
      const caller = getCaller();

      await expect(
        caller.quiz.startQuiz({ quizId: id, adminToken })
      ).rejects.toThrow("question");
    });

    it("rejects when no participants exist", async () => {
      const id = "testquiz09";
      const { adminToken } = await seedQuiz(id, { state: "lobby", questionCount: 1 });
      await seedQuestion(id, 0);
      const caller = getCaller();

      await expect(
        caller.quiz.startQuiz({ quizId: id, adminToken })
      ).rejects.toThrow("participant");
    });

    it("rejects from non-lobby state", async () => {
      const id = "testquiz10";
      const { adminToken } = await seedQuiz(id, { state: "active", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0003", "Charlie");
      const caller = getCaller();

      await expect(
        caller.quiz.startQuiz({ quizId: id, adminToken })
      ).rejects.toThrow();
    });
  });

  // --- submitAnswer ---

  describe("submitAnswer", () => {
    it("stores an encrypted answer and returns position", async () => {
      const id = "testquiz11";
      await seedQuiz(id, { state: "active", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0010", "Alice");

      // Set questionStartedAt so the quiz looks active
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();
      const result = await caller.quiz.submitAnswer({
        quizId: id,
        sessionId: "sess0010",
        questionIndex: 0,
        encryptedAnswer: "encrypted-answer-data",
      });

      expect(result.position).toBe(1);

      // Check answer stored
      const answer = mockRedis._getHash(`quiz:${id}:a:0:sess0010`);
      expect(answer!.encryptedAnswer).toBe("encrypted-answer-data");

      // Check order list
      const order = mockRedis._getList(`quiz:${id}:order:0`);
      expect(order).toEqual(["sess0010"]);
    });

    it("assigns correct positions based on answer order", async () => {
      const id = "testquiz12";
      await seedQuiz(id, { state: "active", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0020", "Alice");
      await seedParticipant(id, "sess0021", "Bob");
      await seedParticipant(id, "sess0022", "Charlie");
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();

      const r1 = await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0020", questionIndex: 0, encryptedAnswer: "a1",
      });
      const r2 = await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0021", questionIndex: 0, encryptedAnswer: "a2",
      });
      const r3 = await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0022", questionIndex: 0, encryptedAnswer: "a3",
      });

      expect(r1.position).toBe(1);
      expect(r2.position).toBe(2);
      expect(r3.position).toBe(3);
    });

    it("rejects duplicate answers", async () => {
      const id = "testquiz13";
      await seedQuiz(id, { state: "active", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0030", "Alice");
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();
      await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0030", questionIndex: 0, encryptedAnswer: "a1",
      });

      await expect(
        caller.quiz.submitAnswer({
          quizId: id, sessionId: "sess0030", questionIndex: 0, encryptedAnswer: "a2",
        })
      ).rejects.toThrow("Already answered");
    });

    it("rejects when quiz is not active", async () => {
      const id = "testquiz14";
      await seedQuiz(id, { state: "lobby", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0040", "Alice");

      const caller = getCaller();
      await expect(
        caller.quiz.submitAnswer({
          quizId: id, sessionId: "sess0040", questionIndex: 0, encryptedAnswer: "a1",
        })
      ).rejects.toThrow("not in active");
    });

    it("rejects non-participants", async () => {
      const id = "testquiz15";
      await seedQuiz(id, { state: "active", questionCount: 1 });
      await seedQuestion(id, 0);
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();
      await expect(
        caller.quiz.submitAnswer({
          quizId: id, sessionId: "fake0001", questionIndex: 0, encryptedAnswer: "a1",
        })
      ).rejects.toThrow("Not a participant");
    });
  });

  describe("late answers", () => {
    async function seedStarted(id: string, secondsAgo: number, timerOverride = "") {
      await seedQuiz(id, { state: "active", questionCount: 1 });
      await mockRedis.hSet(`quiz:${id}`, {
        questionStartedAt: new Date(Date.now() - secondsAgo * 1000).toISOString(),
      });
      await mockRedis.hSet(`quiz:${id}:q:0`, { encryptedQuestion: "q", timerOverride });
      await seedParticipant(id, "sess0001", "Ana");
      return getCaller().quiz.submitAnswer({
        quizId: id, sessionId: "sess0001", questionIndex: 0, encryptedAnswer: "enc",
      });
    }

    it("rejects an answer after the timer", async () => {
      await expect(seedStarted("testquiz43", 30)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    });

    it("uses the timer of the question when it has one", async () => {
      await expect(seedStarted("testquiz44", 30, "60")).resolves.toEqual({ position: 1 });
      await expect(seedStarted("testquiz45", 15, "10")).rejects.toThrow("Time is up");
    });
  });

  // --- submitAnswer edge cases ---

  describe("submitAnswer edge cases", () => {
    it("rejects answer after results are shown (state is results)", async () => {
      const id = "testquiz30";
      await seedQuiz(id, { state: "active", questionCount: 2 });
      await seedQuestion(id, 0);
      await seedQuestion(id, 1);
      await seedParticipant(id, "sess0100", "Alice");
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();

      // Answer during active state — succeeds
      await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0100", questionIndex: 0, encryptedAnswer: "a1",
      });

      // Admin shows results
      await seedQuiz(id, { state: "active", questionCount: 2 });
      await mockRedis.hSet(`quiz:${id}`, { state: "results" });

      // Attempt to answer again — should reject because state is "results"
      await expect(
        caller.quiz.submitAnswer({
          quizId: id, sessionId: "sess0100", questionIndex: 0, encryptedAnswer: "a2",
        })
      ).rejects.toThrow("not in active");
    });

    it("rejects answer for wrong question index", async () => {
      const id = "testquiz31";
      await seedQuiz(id, { state: "active", questionCount: 2, currentQuestion: 1 });
      await seedQuestion(id, 0);
      await seedQuestion(id, 1);
      await seedParticipant(id, "sess0110", "Alice");
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();

      // Try to answer question 0 when current question is 1
      await expect(
        caller.quiz.submitAnswer({
          quizId: id, sessionId: "sess0110", questionIndex: 0, encryptedAnswer: "a1",
        })
      ).rejects.toThrow("Not the current question");
    });

    it("allows answering a new question after answering previous one", async () => {
      const id = "testquiz32";
      const { adminToken } = await seedQuiz(id, { state: "active", questionCount: 2 });
      await seedQuestion(id, 0);
      await seedQuestion(id, 1);
      await seedParticipant(id, "sess0120", "Alice");
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();

      // Answer question 0
      const r1 = await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0120", questionIndex: 0, encryptedAnswer: "a1",
      });
      expect(r1.position).toBe(1);

      // Transition: active -> results -> active (next question)
      await caller.quiz.showResults({ quizId: id, adminToken });
      await caller.quiz.nextQuestion({ quizId: id, adminToken });

      // Answer question 1 — should succeed
      const r2 = await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0120", questionIndex: 1, encryptedAnswer: "a2",
      });
      expect(r2.position).toBe(1);
    });

    it("still rejects duplicate on same question after state round-trip", async () => {
      const id = "testquiz33";
      await seedQuiz(id, { state: "active", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0130", "Alice");
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();

      // Answer question 0
      await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0130", questionIndex: 0, encryptedAnswer: "a1",
      });

      // Even if we set state back to active (simulating a re-send), duplicate should be rejected
      await mockRedis.hSet(`quiz:${id}`, { state: "active" });

      await expect(
        caller.quiz.submitAnswer({
          quizId: id, sessionId: "sess0130", questionIndex: 0, encryptedAnswer: "a2",
        })
      ).rejects.toThrow("Already answered");
    });
  });

  // --- full quiz flow ---

  describe("full quiz flow", () => {
    it("runs a complete quiz: create, add questions, join, play, finish", async () => {
      const caller = getCaller();

      // 1. Create quiz
      const quiz = await caller.quiz.create({
        encryptedData: "encrypted-title",
        timerSeconds: 20,
      });
      const quizId = quiz.quiz.id;
      const adminToken = quiz.adminToken;

      // 2. Add 2 questions
      await caller.quiz.addQuestion({
        quizId, adminToken, encryptedQuestion: "enc-q1",
      });
      await caller.quiz.addQuestion({
        quizId, adminToken, encryptedQuestion: "enc-q2",
      });

      // Verify question count
      const quizState = await caller.quiz.get({ quizId });
      expect(quizState.questionCount).toBe(2);

      // 2b. Open lobby
      await caller.quiz.openLobby({ quizId, adminToken });

      // 3. Two participants join
      const alice = await caller.quiz.join({ quizId, nickname: "Alice" });
      const bob = await caller.quiz.join({ quizId, nickname: "Bob" });
      expect(alice.sessionId).toHaveLength(8);
      expect(bob.sessionId).toHaveLength(8);

      const participants = await caller.quiz.getParticipants({ quizId });
      expect(participants).toHaveLength(2);

      // 4. Start quiz
      const started = await caller.quiz.startQuiz({ quizId, adminToken });
      expect(started.state).toBe("active");
      expect(started.currentQuestion).toBe(0);

      // 5. Both answer question 0
      const a1 = await caller.quiz.submitAnswer({
        quizId, sessionId: alice.sessionId, questionIndex: 0, encryptedAnswer: "enc-alice-0",
      });
      const b1 = await caller.quiz.submitAnswer({
        quizId, sessionId: bob.sessionId, questionIndex: 0, encryptedAnswer: "enc-bob-0",
      });
      expect(a1.position).toBe(1);
      expect(b1.position).toBe(2);

      // 6. Duplicate answer rejected
      await expect(
        caller.quiz.submitAnswer({
          quizId, sessionId: alice.sessionId, questionIndex: 0, encryptedAnswer: "enc-alice-retry",
        })
      ).rejects.toThrow("Already answered");

      // 7. Show results
      const results = await caller.quiz.showResults({ quizId, adminToken });
      expect(results.state).toBe("results");

      // 8. Can't answer during results
      await expect(
        caller.quiz.submitAnswer({
          quizId, sessionId: alice.sessionId, questionIndex: 0, encryptedAnswer: "enc-nope",
        })
      ).rejects.toThrow("not in active");

      // 9. The results have both answers for question 0
      const update = await getFirstUpdate(quizId);
      expect(update.played).toHaveLength(1);
      expect(update.played![0]!.answers).toHaveLength(2);

      // 10. Next question
      const next = await caller.quiz.nextQuestion({ quizId, adminToken });
      expect(next.state).toBe("active");
      expect(next.currentQuestion).toBe(1);

      // 11. Answer question 1
      await caller.quiz.submitAnswer({
        quizId, sessionId: bob.sessionId, questionIndex: 1, encryptedAnswer: "enc-bob-1",
      });
      await caller.quiz.submitAnswer({
        quizId, sessionId: alice.sessionId, questionIndex: 1, encryptedAnswer: "enc-alice-1",
      });

      // 12. Show results for question 1
      await caller.quiz.showResults({ quizId, adminToken });

      // 13. Finish quiz
      const finished = await caller.quiz.finishQuiz({ quizId, adminToken });
      expect(finished.state).toBe("finished");

      // 14. Can't answer on finished quiz
      await expect(
        caller.quiz.submitAnswer({
          quizId, sessionId: alice.sessionId, questionIndex: 1, encryptedAnswer: "enc-nope",
        })
      ).rejects.toThrow("not in active");
    });
  });

  // --- showResults ---

  describe("showResults", () => {
    it("transitions from active to results", async () => {
      const id = "testquiz16";
      const { adminToken } = await seedQuiz(id, { state: "active", questionCount: 1 });
      const caller = getCaller();

      const result = await caller.quiz.showResults({
        quizId: id,
        adminToken,
      });

      expect(result.state).toBe("results");
      const quiz = mockRedis._getHash(`quiz:${id}`);
      expect(quiz!.state).toBe("results");
    });
  });

  // --- nextQuestion ---

  describe("nextQuestion", () => {
    it("transitions from results to active with next question", async () => {
      const id = "testquiz17";
      const { adminToken } = await seedQuiz(id, { state: "results", questionCount: 3, currentQuestion: 0 });
      await seedQuestion(id, 0);
      await seedQuestion(id, 1);
      await seedQuestion(id, 2);
      const caller = getCaller();

      const result = await caller.quiz.nextQuestion({
        quizId: id,
        adminToken,
      });

      expect(result.state).toBe("active");
      expect(result.currentQuestion).toBe(1);
    });

    it("rejects when on last question", async () => {
      const id = "testquiz18";
      const { adminToken } = await seedQuiz(id, { state: "results", questionCount: 1, currentQuestion: 0 });
      await seedQuestion(id, 0);
      const caller = getCaller();

      await expect(
        caller.quiz.nextQuestion({ quizId: id, adminToken })
      ).rejects.toThrow("No more questions");
    });
  });

  // --- finishQuiz ---

  describe("finishQuiz", () => {
    it("transitions from results to finished", async () => {
      const id = "testquiz19";
      const { adminToken } = await seedQuiz(id, { state: "results", questionCount: 1 });
      const caller = getCaller();

      const result = await caller.quiz.finishQuiz({
        quizId: id,
        adminToken,
      });

      expect(result.state).toBe("finished");
    });
  });

  // --- subscribe ---

  describe("subscribe", () => {
    async function seedGame(id: string, state: string) {
      await seedQuiz(id, { state, questionCount: 2, currentQuestion: 0 });
      await mockRedis.hSet(`quiz:${id}:q:0`, {
        encryptedQuestion: "enc-question",
        encryptedAnswerKey: "enc-answer-key",
        timerOverride: "",
      });
      await seedQuestion(id, 1);
      for (const [sessionId, nickname] of [["sess0050", "Ana"], ["sess0051", "Bo"]] as const) {
        await seedParticipant(id, sessionId, nickname);
        await mockRedis.rPush(`quiz:${id}:order:0`, sessionId);
        await mockRedis.hSet(`quiz:${id}:a:0:${sessionId}`, {
          encryptedAnswer: `enc-${nickname}`,
          answeredAt: new Date().toISOString(),
        });
      }
    }

    it("does not send the correct answer while a question is active", async () => {
      await seedGame("testquiz50", "active");
      const update = await getFirstUpdate("testquiz50");

      expect(update.currentQuestion).toMatchObject({
        index: 0,
        encryptedQuestion: "enc-question",
        totalAnswers: 2,
        timerSeconds: 20,
      });
      expect(update.serverNow).toBeGreaterThan(0);
      expect(JSON.stringify(update)).not.toContain("enc-answer-key");
    });

    it("sends no questions in the lobby", async () => {
      await seedGame("testquiz51", "lobby");
      const update = await getFirstUpdate("testquiz51");

      expect(update.currentQuestion).toBeUndefined();
      expect(update.played).toBeUndefined();
    });

    it("sends the played questions with their answers in order", async () => {
      await seedGame("testquiz52", "results");
      const { played, participants } = await getFirstUpdate("testquiz52");

      expect(played).toHaveLength(1);
      expect(played![0]!.encryptedAnswerKey).toBe("enc-answer-key");
      expect(played![0]!.answers.map((a) => a.encryptedAnswer)).toEqual(["enc-Ana", "enc-Bo"]);
      const ana = participants.find((p) => p.nickname === "Ana")!;
      expect(played![0]!.answers[0]!.participantId).toBe(ana.id);
    });

    it("never sends a session id", async () => {
      await seedGame("testquiz53", "results");
      expect(JSON.stringify(await getFirstUpdate("testquiz53"))).not.toContain("sess005");
    });

    it("reports a quiz that does not exist, and ends", async () => {
      const updates = [];
      for await (const update of await getCaller().quiz.subscribe({ quizId: "nosuchquiz" })) {
        updates.push(update);
      }
      expect(updates).toEqual([{ gone: true }]);
    });

    it("reports a deleted quiz to connected players", async () => {
      const id = "testquiz54";
      const { adminToken } = await seedQuiz(id, { state: "lobby" });
      const updates = (await getCaller().quiz.subscribe({ quizId: id }))[Symbol.asyncIterator]();

      expect((await updates.next()).value).toMatchObject({ quiz: { state: "lobby" } });
      const next = updates.next();
      await getCaller().quiz.delete({ quizId: id, adminToken });
      expect((await next).value).toEqual({ gone: true });
    });
  });

  // --- resume ---

  describe("resume", () => {
    it("returns the same public id and the player's own answer", async () => {
      const id = "testquiz55";
      await seedQuiz(id, { state: "lobby", questionCount: 1 });
      await seedQuestion(id, 0);
      const caller = getCaller();
      const { sessionId, participantId } = await caller.quiz.join({ quizId: id, nickname: "Ana" });

      expect(await caller.quiz.resume({ quizId: id, sessionId })).toEqual({ participantId, answer: null });

      await mockRedis.hSet(`quiz:${id}`, { state: "active", questionStartedAt: new Date().toISOString() });
      await caller.quiz.submitAnswer({ quizId: id, sessionId, questionIndex: 0, encryptedAnswer: "enc" });

      expect(await caller.quiz.resume({ quizId: id, sessionId })).toEqual({
        participantId,
        answer: { questionIndex: 0, encryptedAnswer: "enc" },
      });
    });

    it("rejects a session that is not in the quiz", async () => {
      await seedQuiz("testquiz56", { state: "active" });
      await expect(
        getCaller().quiz.resume({ quizId: "testquiz56", sessionId: "sess0099" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("does not accept a public id as a session id", async () => {
      const id = "testquiz57";
      await seedQuiz(id, { state: "lobby" });
      const caller = getCaller();
      const { participantId } = await caller.quiz.join({ quizId: id, nickname: "Ana" });
      await expect(
        caller.quiz.resume({ quizId: id, sessionId: participantId.slice(0, 8) }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });
  });

  // --- getQuestions and saveQuestions ---

  describe("saveQuestions", () => {
    const question = (n: number) => ({
      encryptedQuestion: `new-question-${n}`,
      encryptedAnswerKey: `new-key-${n}`,
    });

    it("replaces the whole list and removes the rest", async () => {
      const id = "testquiz60";
      const { adminToken } = await seedQuiz(id, { questionCount: 3 });
      for (const i of [0, 1, 2]) await seedQuestion(id, i);
      const caller = getCaller();

      const { version } = await caller.quiz.saveQuestions({
        quizId: id, adminToken, baseVersion: 1, questions: [question(0), question(1)],
      });

      expect(await caller.quiz.getQuestions({ quizId: id, adminToken })).toEqual({
        version,
        questions: [0, 1].map((index) => ({ index, ...question(index), timerOverride: null })),
      });
      expect(mockRedis._getHash(`quiz:${id}:q:2`)).toBeUndefined();
    });

    it("does not overwrite a change from somewhere else", async () => {
      const id = "testquiz61";
      const { adminToken } = await seedQuiz(id, { questionCount: 1 });
      await seedQuestion(id, 0);
      const caller = getCaller();
      await caller.quiz.updateQuestion({ quizId: id, adminToken, index: 0, encryptedQuestion: "from-mcp" });

      await expect(
        caller.quiz.saveQuestions({ quizId: id, adminToken, baseVersion: 1, questions: [question(0)] }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(mockRedis._getHash(`quiz:${id}:q:0`)!.encryptedQuestion).toBe("from-mcp");
    });

    it("needs the admin token to read or save", async () => {
      const id = "testquiz62";
      await seedQuiz(id, { questionCount: 1 });
      const input = { quizId: id, adminToken: "wrong" };
      await expect(getCaller().quiz.getQuestions(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(
        getCaller().quiz.saveQuestions({ ...input, baseVersion: 1, questions: [question(0)] }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("reads questions from before the separate answer key", async () => {
      const id = "testquiz63";
      const { adminToken } = await seedQuiz(id, { questionCount: 1 });
      await seedQuestion(id, 0);
      const { questions } = await getCaller().quiz.getQuestions({ quizId: id, adminToken });
      expect(questions[0]).toMatchObject({ encryptedQuestion: "encrypted-question-0", encryptedAnswerKey: "" });
    });
  });

  // --- rate limits ---

  describe("rate limits", () => {
    beforeEach(() => vi.stubEnv("NODE_ENV", "production"));
    afterEach(() => vi.unstubAllEnvs());

    it("lets 40 players on one network join and answer", async () => {
      const id = "testquiz70";
      await seedQuiz(id, { state: "lobby", questionCount: 1 });
      await seedQuestion(id, 0);
      const caller = getCaller("198.51.100.7");

      const players = [];
      for (let i = 0; i < 40; i++) {
        players.push(await caller.quiz.join({ quizId: id, nickname: `Player ${i}` }));
      }
      await mockRedis.hSet(`quiz:${id}`, { state: "active", questionStartedAt: new Date().toISOString() });
      for (const { sessionId } of players) {
        await caller.quiz.submitAnswer({ quizId: id, sessionId, questionIndex: 0, encryptedAnswer: "enc" });
      }
      expect(await mockRedis.lLen(`quiz:${id}:order:0`)).toBe(40);
    });

    it("stops the 21st create in a minute from one address", async () => {
      const caller = getCaller("198.51.100.8");
      const create = () => caller.quiz.create({ encryptedData: "x", timerSeconds: 0 });
      for (let i = 0; i < 20; i++) await create();
      await expect(create()).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    });

    it("limits one player without stopping the others", async () => {
      const id = "testquiz71";
      await seedQuiz(id, { state: "active" });
      await seedParticipant(id, "sess0001", "Ana");
      await seedParticipant(id, "sess0002", "Bo");
      const caller = getCaller("198.51.100.9");
      for (let i = 0; i < 60; i++) await caller.quiz.resume({ quizId: id, sessionId: "sess0001" });
      await expect(
        caller.quiz.resume({ quizId: id, sessionId: "sess0001" }),
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      await expect(caller.quiz.resume({ quizId: id, sessionId: "sess0002" })).resolves.toBeDefined();
    });
  });

  // --- delete ---

  describe("delete", () => {
    it("removes all quiz data", async () => {
      const id = "testquiz21";
      const { adminToken } = await seedQuiz(id, { questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0060", "Alice");
      await mockRedis.hSet(`quiz:${id}:a:0:sess0060`, {
        encryptedAnswer: "enc-a",
        answeredAt: new Date().toISOString(),
      });
      await mockRedis.rPush(`quiz:${id}:order:0`, "sess0060");

      const caller = getCaller();
      const result = await caller.quiz.delete({ quizId: id, adminToken });

      expect(result.message).toContain("deleted");

      // Verify all keys are gone
      expect(mockRedis._getHash(`quiz:${id}`)).toBeUndefined();
      expect(mockRedis._getHash(`quiz:${id}:q:0`)).toBeUndefined();
      expect(mockRedis._getHash(`quiz:${id}:p:sess0060`)).toBeUndefined();
      expect(mockRedis._getHash(`quiz:${id}:a:0:sess0060`)).toBeUndefined();
    });
  });

  // --- resetQuiz ---

  describe("resetQuiz", () => {
    it("clears participants, answers, and order keys on reset", async () => {
      const id = "testreset1";
      const { adminToken } = await seedQuiz(id, { state: "active", questionCount: 2 });
      await seedQuestion(id, 0);
      await seedQuestion(id, 1);
      await seedParticipant(id, "sess0200", "Alice");
      await mockRedis.hSet(`quiz:${id}`, { questionStartedAt: new Date().toISOString() });

      const caller = getCaller();

      // Answer question 0
      await caller.quiz.submitAnswer({
        quizId: id, sessionId: "sess0200", questionIndex: 0, encryptedAnswer: "a1",
      });

      // Transition to finished
      await caller.quiz.showResults({ quizId: id, adminToken });
      await caller.quiz.finishQuiz({ quizId: id, adminToken });

      // Reset
      await caller.quiz.resetQuiz({ quizId: id, adminToken });

      // Participants should be gone
      const participants = await caller.quiz.getParticipants({ quizId: id });
      expect(participants).toHaveLength(0);

      // Answer keys should be gone
      expect(mockRedis._getHash(`quiz:${id}:a:0:sess0200`)).toBeUndefined();

      // Order keys should be gone (del removes the key entirely)
      expect(mockRedis._getList(`quiz:${id}:order:0`) ?? []).toEqual([]);
    });

    it("allows new participants to join and play after reset", async () => {
      const caller = getCaller();

      // Create quiz with 1 question
      const quiz = await caller.quiz.create({
        encryptedData: "encrypted-title",
        timerSeconds: 20,
      });
      const quizId = quiz.quiz.id;
      const adminToken = quiz.adminToken;

      await caller.quiz.addQuestion({ quizId, adminToken, encryptedQuestion: "enc-q1" });

      // Open lobby for first round
      await caller.quiz.openLobby({ quizId, adminToken });

      // First round: Alice joins, plays, finishes
      const alice1 = await caller.quiz.join({ quizId, nickname: "Alice" });
      await caller.quiz.startQuiz({ quizId, adminToken });
      await caller.quiz.submitAnswer({
        quizId, sessionId: alice1.sessionId, questionIndex: 0, encryptedAnswer: "a1",
      });
      await caller.quiz.showResults({ quizId, adminToken });
      await caller.quiz.finishQuiz({ quizId, adminToken });

      // Reset
      const reset = await caller.quiz.resetQuiz({ quizId, adminToken });
      expect(reset.state).toBe("draft");

      // Open lobby for new round
      await caller.quiz.openLobby({ quizId, adminToken });

      // New round: Bob joins (new group)
      const bob = await caller.quiz.join({ quizId, nickname: "Bob" });
      expect(bob.sessionId).toHaveLength(8);

      const participants = await caller.quiz.getParticipants({ quizId });
      expect(participants).toHaveLength(1);
      expect(participants[0]!.nickname).toBe("Bob");

      // Start and Bob can answer
      await caller.quiz.startQuiz({ quizId, adminToken });
      const r1 = await caller.quiz.submitAnswer({
        quizId, sessionId: bob.sessionId, questionIndex: 0, encryptedAnswer: "b1",
      });
      expect(r1.position).toBe(1);
    });
  });

  // --- openLobby ---

  describe("openLobby", () => {
    it("transitions from draft to lobby", async () => {
      const id = "testopenl1";
      const { adminToken } = await seedQuiz(id, { state: "draft", questionCount: 1 });
      await seedQuestion(id, 0);
      const caller = getCaller();

      const result = await caller.quiz.openLobby({ quizId: id, adminToken });
      expect(result.state).toBe("lobby");

      const quiz = mockRedis._getHash(`quiz:${id}`);
      expect(quiz!.state).toBe("lobby");
    });

    it("rejects when no questions exist", async () => {
      const id = "testopenl2";
      const { adminToken } = await seedQuiz(id, { state: "draft", questionCount: 0 });
      const caller = getCaller();

      await expect(
        caller.quiz.openLobby({ quizId: id, adminToken })
      ).rejects.toThrow("question");
    });

    it("rejects from non-draft state", async () => {
      const id = "testopenl3";
      const { adminToken } = await seedQuiz(id, { state: "lobby", questionCount: 1 });
      await seedQuestion(id, 0);
      const caller = getCaller();

      await expect(
        caller.quiz.openLobby({ quizId: id, adminToken })
      ).rejects.toThrow();
    });
  });

  // --- closeLobby ---

  describe("closeLobby", () => {
    it("transitions from lobby to draft and clears participants", async () => {
      const id = "testclose1";
      const { adminToken } = await seedQuiz(id, { state: "lobby", questionCount: 1 });
      await seedQuestion(id, 0);
      await seedParticipant(id, "sess0300", "Alice");
      await seedParticipant(id, "sess0301", "Bob");
      const caller = getCaller();

      const result = await caller.quiz.closeLobby({ quizId: id, adminToken });
      expect(result.state).toBe("draft");

      const quiz = mockRedis._getHash(`quiz:${id}`);
      expect(quiz!.state).toBe("draft");

      // Participants should be cleared
      const participants = await caller.quiz.getParticipants({ quizId: id });
      expect(participants).toHaveLength(0);
      expect(mockRedis._getHash(`quiz:${id}:p:sess0300`)).toBeUndefined();
      expect(mockRedis._getHash(`quiz:${id}:p:sess0301`)).toBeUndefined();
    });

    it("rejects from non-lobby state", async () => {
      const id = "testclose2";
      const { adminToken } = await seedQuiz(id, { state: "active", questionCount: 1 });
      const caller = getCaller();

      await expect(
        caller.quiz.closeLobby({ quizId: id, adminToken })
      ).rejects.toThrow();
    });
  });

  // --- health ---

  describe("health", () => {
    it("returns healthy status", async () => {
      const caller = getCaller();
      const result = await caller.quiz.health();
      expect(result.status).toBe("healthy");
    });
  });

  // --- get ---

  describe("get", () => {
    it("returns quiz metadata", async () => {
      const id = "testquiz22";
      await seedQuiz(id, { questionCount: 2 });

      const caller = getCaller();
      const result = await caller.quiz.get({ quizId: id });

      expect(result.id).toBe(id);
      expect(result.state).toBe("draft");
      expect(result.questionCount).toBe(2);
    });

    it("throws for non-existent quiz", async () => {
      const caller = getCaller();
      await expect(
        caller.quiz.get({ quizId: "nonexist01" })
      ).rejects.toThrow("not found");
    });

    it("throws for expired quiz", async () => {
      const id = "testquiz23";
      await seedQuiz(id, { expired: true });
      const caller = getCaller();

      await expect(
        caller.quiz.get({ quizId: id })
      ).rejects.toThrow("expired");
    });
  });

  // --- getParticipants ---

  describe("getParticipants", () => {
    it("returns all participants", async () => {
      const id = "testquiz24";
      await seedQuiz(id, { state: "lobby" });
      await seedParticipant(id, "sess0070", "Alice");
      await seedParticipant(id, "sess0071", "Bob");

      const caller = getCaller();
      const result = await caller.quiz.getParticipants({ quizId: id });

      expect(result).toHaveLength(2);
      const nicknames = result.map((p) => p.nickname).sort();
      expect(nicknames).toEqual(["Alice", "Bob"]);
    });
  });
});
