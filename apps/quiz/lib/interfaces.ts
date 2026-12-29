/** Decrypted quiz metadata (client-side only) */
export interface DecryptedQuizData {
  title: string;
  description: string;
}

/** What players see while a question is active */
export interface QuestionContent {
  text: string;
  options: string[];
}

/** Decrypted question data. `correctIndex` is NO_ANSWER_KEY when the host did not choose yet. */
export interface DecryptedQuestion extends QuestionContent {
  correctIndex: number;
}

export const NO_ANSWER_KEY = -1;

/** A question in the editor. `id` is for React and drag and drop, and is not saved. */
export interface EditableQuestion extends DecryptedQuestion {
  id: string;
  /** Set through MCP. The editor keeps it. */
  timerOverride?: number;
}

/** Decrypted answer data (client-side only) */
export interface DecryptedAnswer {
  selectedIndex: number;
}

/** Client-side leaderboard entry (computed from decrypted data) */
export interface LeaderboardEntry {
  participantId: string;
  nickname: string;
  totalScore: number;
  rank: number;
}

/** Client-side per-question result (computed from decrypted data) */
export interface QuestionResult {
  questionIndex: number;
  question: DecryptedQuestion;
  distribution: number[];
  entries: Array<{
    participantId: string;
    selectedIndex: number;
    correct: boolean;
    score: number;
  }>;
}
