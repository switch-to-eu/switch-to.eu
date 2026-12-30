/** Redis hash for quiz:{id} */
export interface RedisQuizHash {
  encryptedData: string;       // Encrypted JSON: { title, description }
  adminToken: string;          // SHA-256 hash
  state: QuizState;            // draft | lobby | active | results | finished
  currentQuestion: string;     // 0-based index as string
  questionStartedAt: string;   // ISO 8601 (empty when not active)
  timerSeconds: string;        // Default timer per question
  questionCount: string;       // Number of questions
  scoringEnabled: string;      // "1" or "0"
  leaderboardEnabled: string;  // "1" or "0"
  version: string;             // Monotonic counter
  createdAt: string;           // ISO 8601
  expiresAt: string;           // ISO 8601
}

/** Redis hash for quiz:{id}:q:{index} */
export interface RedisQuestionHash {
  encryptedQuestion: string;   // Encrypted JSON: { text, options }
  /**
   * Encrypted JSON: { correctIndex }. Players get it with the results only.
   * Empty in quizzes from before this field: there, encryptedQuestion also has correctIndex.
   */
  encryptedAnswerKey: string;
  timerOverride: string;       // Optional per-question timer (empty string if not set)
}

/** Redis hash for quiz:{id}:p:{sessionId} */
export interface RedisParticipantHash {
  nickname: string;            // Plaintext display name
  joinedAt: string;            // ISO 8601
}

/** Redis hash for quiz:{id}:a:{index}:{sessionId} */
export interface RedisAnswerHash {
  encryptedAnswer: string;     // Encrypted JSON: { selectedIndex: number }
  answeredAt: string;          // ISO 8601
}

/** Quiz states */
export type QuizState = "draft" | "lobby" | "active" | "results" | "finished";

/** tRPC response types */
export interface QuizResponse {
  id: string;
  state: QuizState;
  currentQuestion: number;
  questionStartedAt: string;
  timerSeconds: number;
  questionCount: number;
  scoringEnabled: boolean;
  leaderboardEnabled: boolean;
  version: number;
  encryptedData: string;
  createdAt: string;
  expiresAt: string;
}

export interface ParticipantInfo {
  /** Public id. Never the session id, which gives the right to answer for this player. */
  id: string;
  nickname: string;
  joinedAt: string;
}

/** A question with its answer key, for the host */
export interface QuestionResponse {
  index: number;
  encryptedQuestion: string;
  encryptedAnswerKey: string;
  timerOverride: number | null;
}

/** A played question with all answers, in the order that they arrived */
export interface PlayedQuestion {
  index: number;
  encryptedQuestion: string;
  encryptedAnswerKey: string;
  answers: Array<{ participantId: string; encryptedAnswer: string }>;
}

export interface QuizStateUpdate {
  quiz: QuizResponse;
  participants: ParticipantInfo[];
  /** Clock of the server, because the clock of a phone can be wrong */
  serverNow: number;
  /** In the active state */
  currentQuestion?: {
    index: number;
    encryptedQuestion: string;
    totalAnswers: number;
    timerSeconds: number;
    startedAt: string;
  };
  /** All questions so far, in the results and finished states */
  played?: PlayedQuestion[];
}

/** The quiz was deleted, has expired or never existed */
export interface QuizGone {
  gone: true;
}
