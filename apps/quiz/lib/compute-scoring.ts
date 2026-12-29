import { decryptData } from "@switch-to-eu/db/crypto";
import { decryptQuestion } from "@/lib/question-crypto";
import { calculateScore, rankPlayers } from "@/lib/scoring";
import type { DecryptedAnswer, LeaderboardEntry, QuestionResult } from "@/lib/interfaces";
import type { ParticipantInfo, PlayedQuestion } from "@/server/db/types";

export interface ScoringResult {
  leaderboard: LeaderboardEntry[];
  questionResults: QuestionResult[];
}

async function getQuestionResult(
  played: PlayedQuestion,
  encryptionKey: string,
): Promise<QuestionResult> {
  const question = await decryptQuestion(played, encryptionKey);
  const answers = await Promise.all(
    played.answers.map(async ({ participantId, encryptedAnswer }) => {
      try {
        const { selectedIndex } = await decryptData<DecryptedAnswer>(encryptedAnswer, encryptionKey);
        return { participantId, selectedIndex };
      } catch {
        // One broken answer must not hide the results of everyone else
        return null;
      }
    }),
  );

  const distribution = question.options.map(() => 0);
  let correctCount = 0;

  const entries = answers
    .filter((answer) => answer !== null)
    .map(({ participantId, selectedIndex }) => {
      if (distribution[selectedIndex] !== undefined) distribution[selectedIndex]++;
      const correct = selectedIndex === question.correctIndex;
      if (correct) correctCount++;
      return { participantId, selectedIndex, correct, score: calculateScore(correct, correctCount) };
    });

  return { questionIndex: played.index, question, distribution, entries };
}

/** Decrypt and compute scores for all played questions */
export async function computeScoring({
  encryptionKey,
  participants,
  played,
}: {
  encryptionKey: string;
  participants: ParticipantInfo[];
  played: PlayedQuestion[];
}): Promise<ScoringResult> {
  const questionResults = await Promise.all(
    played.map((question) => getQuestionResult(question, encryptionKey)),
  );

  const totals = new Map<string, number>();
  for (const { entries } of questionResults) {
    for (const { participantId, score } of entries) {
      totals.set(participantId, (totals.get(participantId) ?? 0) + score);
    }
  }

  const leaderboard = rankPlayers(
    participants.map(({ id, nickname }) => ({
      participantId: id,
      nickname,
      totalScore: totals.get(id) ?? 0,
    })),
  );

  return { leaderboard, questionResults };
}
