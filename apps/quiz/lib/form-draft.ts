import type { QuizFormData } from "@/lib/schemas";

/**
 * The unfinished create form. sessionStorage, and not localStorage, because the
 * text is not encrypted yet: it is gone when the tab closes.
 */
const STORAGE_KEY = "quiz-draft";

export function readDraft(): QuizFormData | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as QuizFormData | null;
    return draft?.questions.length ? draft : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: QuizFormData) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Storage is blocked or full: the form still works
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored
  }
}
