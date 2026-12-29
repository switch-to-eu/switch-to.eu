import type { TimerPhase } from './types';
import { toLocalDate } from './timer-utils';

export interface Session {
  phase: TimerPhase;
  /** Moment the phase ends (ms since epoch), or null when the timer is not running. */
  endsAt: number | null;
  /** Seconds left in a paused phase, or null when the phase has not started. */
  remaining: number | null;
}

export interface DayCount {
  date: string;
  count: number;
  /** `endsAt` of the last counted session, so that two open tabs count it once. */
  lastEndsAt: number;
}

export const SESSION_STORAGE_KEY = 'keepfocus-session';
export const DAY_COUNT_STORAGE_KEY = 'keepfocus-day-count';

export const NEW_SESSION: Session = {
  phase: 'work',
  endsAt: null,
  remaining: null,
};

const PHASES: TimerPhase[] = ['work', 'shortBreak', 'longBreak'];
const MAX_PHASE_SECONDS = 60 * 60;

function read<T>(key: string): Partial<T> | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<T> | null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Failed to save ${key}:`, error);
  }
}

export function loadSession(): Session {
  const saved = read<Session>(SESSION_STORAGE_KEY);
  if (!saved?.phase || !PHASES.includes(saved.phase)) return NEW_SESSION;

  const { phase, endsAt, remaining } = saved;
  if (typeof endsAt === 'number') {
    // An end far in the future means that the clock of the device was changed
    const isPossible = endsAt <= Date.now() + MAX_PHASE_SECONDS * 1000;
    return isPossible ? { phase, endsAt, remaining: null } : NEW_SESSION;
  }

  const isValid =
    typeof remaining === 'number' &&
    remaining > 0 &&
    remaining <= MAX_PHASE_SECONDS;
  return { phase, endsAt: null, remaining: isValid ? remaining : null };
}

export function saveSession(session: Session): void {
  write(SESSION_STORAGE_KEY, session);
}

/** Number of work sessions completed today. */
export function loadTodayCount(): number {
  const saved = read<DayCount>(DAY_COUNT_STORAGE_KEY);
  const isToday = saved?.date === toLocalDate(Date.now());
  return isToday && typeof saved.count === 'number' ? saved.count : 0;
}

/** Counts the work session that ended at `endsAt` and returns the count of today. */
export function countSession(endsAt: number): number {
  const count = loadTodayCount();
  const today = toLocalDate(Date.now());
  // The device can sleep past midnight before the page sees the end
  if (toLocalDate(endsAt) !== today) return count;
  if (read<DayCount>(DAY_COUNT_STORAGE_KEY)?.lastEndsAt === endsAt) return count;

  const dayCount: DayCount = {
    date: today,
    count: count + 1,
    lastEndsAt: endsAt,
  };
  write(DAY_COUNT_STORAGE_KEY, dayCount);
  return dayCount.count;
}
