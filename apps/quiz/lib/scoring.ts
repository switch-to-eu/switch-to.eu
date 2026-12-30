/**
 * Calculate score for a quiz answer based on position.
 *
 * Scoring: first correct = 1000pts, second = 975, third = 950, etc.
 * Minimum for a correct answer: 100pts. Wrong answer: 0pts.
 *
 * @param correct - Whether the answer was correct
 * @param position - 1-based position among the correct answers
 * @returns Points awarded
 */
export function calculateScore(correct: boolean, position: number): number {
  if (!correct) return 0;
  return Math.max(100, 1000 - (position - 1) * 25);
}

/** An answer sent in the last second still has to travel to the server. */
const LATE_GRACE_MS = 2000;

/**
 * Check if an answer arrived after the timer expired.
 *
 * @param answeredAt - ISO 8601 timestamp of answer submission
 * @param questionStartedAt - ISO 8601 timestamp of when the question started
 * @param timerSeconds - Timer duration in seconds
 * @returns true if the answer was late
 */
export function isLateAnswer(
  answeredAt: string,
  questionStartedAt: string,
  timerSeconds: number,
): boolean {
  if (timerSeconds === 0) return false; // No timer = never late
  const answered = new Date(answeredAt).getTime();
  const started = new Date(questionStartedAt).getTime();
  const deadline = started + timerSeconds * 1000 + LATE_GRACE_MS;
  return answered > deadline;
}

/** Same score, same rank. With two winners, the next player is third. */
export function rankPlayers<T extends { totalScore: number }>(
  players: T[],
): Array<T & { rank: number }> {
  return [...players]
    .sort((a, b) => b.totalScore - a.totalScore)
    .map((player, _i, sorted) => ({
      ...player,
      rank: sorted.findIndex((p) => p.totalScore === player.totalScore) + 1,
    }));
}
