/**
 * The session id gives the right to answer as this player. It is in localStorage,
 * so the player can close the tab and open the link again.
 */
const storageKey = (quizId: string) => `quiz-session-${quizId}`;

export function readSessionId(quizId: string): string | null {
  try {
    // Older versions used sessionStorage
    return (
      localStorage.getItem(storageKey(quizId)) ??
      sessionStorage.getItem(storageKey(quizId))
    );
  } catch {
    return null;
  }
}

export function saveSessionId(quizId: string, sessionId: string) {
  try {
    localStorage.setItem(storageKey(quizId), sessionId);
  } catch {
    // Storage is blocked: the player stays in the quiz until a reload
  }
}

export function removeSessionId(quizId: string) {
  try {
    localStorage.removeItem(storageKey(quizId));
    sessionStorage.removeItem(storageKey(quizId));
  } catch {
    // Storage is blocked, so there is nothing to remove
  }
}
