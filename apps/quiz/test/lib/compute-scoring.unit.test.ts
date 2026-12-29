import { describe, it, expect } from "vitest";
import { encryptData, generateEncryptionKey } from "@switch-to-eu/db/crypto";
import { computeScoring } from "@/lib/compute-scoring";
import { decryptQuestion, encryptQuestion } from "@/lib/question-crypto";

const QUESTION = { text: "1 + 1?", options: ["1", "2", "3"], correctIndex: 1 };
const participants = ["Ana", "Bo", "Cas"].map((nickname, i) => ({
  id: `id-${nickname}`,
  nickname,
  joinedAt: `2026-01-01T12:00:0${i}.000Z`,
}));

async function play(key: string, choices: Array<[string, number]>) {
  return {
    index: 0,
    ...(await encryptQuestion(QUESTION, key)),
    answers: await Promise.all(
      choices.map(async ([name, selectedIndex]) => ({
        participantId: `id-${name}`,
        encryptedAnswer: await encryptData({ selectedIndex }, key),
      })),
    ),
  };
}

describe("question encryption", () => {
  it("keeps the correct answer out of the question", async () => {
    const key = await generateEncryptionKey();
    const { encryptedQuestion, encryptedAnswerKey } = await encryptQuestion(QUESTION, key);

    expect(await decryptQuestion({ encryptedQuestion, encryptedAnswerKey }, key)).toEqual(QUESTION);
    expect(await decryptQuestion({ encryptedQuestion, encryptedAnswerKey: "" }, key)).toEqual({
      ...QUESTION,
      correctIndex: -1,
    });
  });

  it("reads a question from before the separate answer key", async () => {
    const key = await generateEncryptionKey();
    const encryptedQuestion = await encryptData(QUESTION, key);
    expect(await decryptQuestion({ encryptedQuestion, encryptedAnswerKey: "" }, key)).toEqual(QUESTION);
  });
});

describe("computeScoring", () => {
  it("counts positions among the correct answers only", async () => {
    const encryptionKey = await generateEncryptionKey();
    const { leaderboard, questionResults } = await computeScoring({
      encryptionKey,
      participants,
      played: [await play(encryptionKey, [["Ana", 0], ["Bo", 1], ["Cas", 1]])],
    });

    expect(leaderboard.map((e) => [e.nickname, e.totalScore, e.rank])).toEqual([
      ["Bo", 1000, 1],
      ["Cas", 975, 2],
      ["Ana", 0, 3],
    ]);
    expect(questionResults[0]!.distribution).toEqual([1, 2, 0]);
  });

  it("skips an answer that can't be decrypted", async () => {
    const encryptionKey = await generateEncryptionKey();
    const played = await play(encryptionKey, [["Bo", 1]]);
    played.answers.unshift({ participantId: "id-Ana", encryptedAnswer: "broken" });

    const { leaderboard } = await computeScoring({ encryptionKey, participants, played: [played] });
    expect(leaderboard[0]).toMatchObject({ nickname: "Bo", totalScore: 1000 });
  });
});
