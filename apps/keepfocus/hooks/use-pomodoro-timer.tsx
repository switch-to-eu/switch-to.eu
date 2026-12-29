"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { PomodoroSettings, TimerPhase } from '../lib/types';
import { playChime, showNotification, unlockSound } from '../lib/alerts';
import {
  DAY_COUNT_STORAGE_KEY,
  NEW_SESSION,
  SESSION_STORAGE_KEY,
  countSession,
  loadSession,
  loadTodayCount,
  saveSession,
  type Session,
} from '../lib/timer-storage';
import { formatTime, getTimerDurations, toLocalDate } from '../lib/timer-utils';
import type { TimerMessage } from './timer-worker';

/** What just happened, shown until the next action. `completed` is null after a skip. */
export interface TimerNotice {
  completed: TimerPhase | null;
  next: TimerPhase;
}

interface UsePomodoroTimerProps {
  settings: PomodoroSettings;
  /** The saved settings are not loaded yet */
  isLoading?: boolean;
}

const secondsUntil = (timestamp: number) =>
  Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));

export const usePomodoroTimer = ({
  settings,
  isLoading = false,
}: UsePomodoroTimerProps) => {
  const t = useTranslations();
  const [session, setSession] = useState<Session>(NEW_SESSION);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [completedToday, setCompletedToday] = useState(0);
  const [notice, setNotice] = useState<TimerNotice | null>(null);
  const workerRef = useRef<Worker | null>(null);
  // Several ticks can arrive before the next render, so they read the ref
  const sessionRef = useRef(session);

  const durations = getTimerDurations(settings);
  const { phase } = session;
  const isRunning = session.endsAt !== null;
  const isStarted = isRunning || session.remaining !== null;
  const timeLeft = isRunning
    ? secondsLeft
    : (session.remaining ?? durations[phase]);

  const showSession = useCallback((next: Session) => {
    sessionRef.current = next;
    setSession(next);
    if (next.endsAt !== null) setSecondsLeft(secondsUntil(next.endsAt));
  }, []);

  const changeSession = (next: Session, nextNotice: TimerNotice | null = null) => {
    showSession(next);
    saveSession(next);
    setNotice(nextNotice);
  };

  const goToPhase = (
    next: TimerPhase,
    completed: TimerPhase | null,
    canAutoStart: boolean
  ) => {
    const autoStart =
      next === 'work' ? settings.autoStartWork : settings.autoStartBreaks;
    changeSession(
      {
        phase: next,
        endsAt:
          canAutoStart && autoStart
            ? Date.now() + durations[next] * 1000
            : null,
        remaining: null,
      },
      { completed, next }
    );
  };

  const completePhase = (endsAt: number, { isRestored }: { isRestored: boolean }) => {
    const completed = sessionRef.current.phase;
    let next: TimerPhase = 'work';

    if (completed === 'work') {
      const count = countSession(endsAt);
      setCompletedToday(count);
      next =
        count > 0 && count % settings.longBreakInterval === 0
          ? 'longBreak'
          : 'shortBreak';
    }

    goToPhase(next, completed, !isRestored);
    if (isRestored) return;

    if (settings.soundEnabled) void playChime();
    if (settings.desktopNotifications) {
      showNotification(
        t(`pomodoro.notifications.completed.${completed}`),
        t(`pomodoro.notifications.next.${next}`)
      );
    }
  };

  const handleTick = () => {
    const { endsAt } = sessionRef.current;
    if (endsAt === null) return;

    if (endsAt <= Date.now()) {
      completePhase(endsAt, { isRestored: false });
    } else {
      setSecondsLeft(secondsUntil(endsAt));
    }
  };

  const restore = () => {
    const saved = loadSession();
    setCompletedToday(loadTodayCount());
    showSession(saved);

    if (saved.endsAt === null || saved.endsAt > Date.now()) return;
    if (toLocalDate(saved.endsAt) === toLocalDate(Date.now())) {
      completePhase(saved.endsAt, { isRestored: true });
    } else {
      changeSession(NEW_SESSION);
    }
  };

  // Gives the effects below the functions of the last render
  const latest = useRef({ handleTick, restore });
  useEffect(() => {
    latest.current = { handleTick, restore };
  });

  useEffect(() => {
    const worker = new Worker(new URL('./timer-worker.ts', import.meta.url));
    worker.onmessage = () => latest.current.handleTick();
    workerRef.current = worker;

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isLoading) latest.current.restore();
  }, [isLoading]);

  useEffect(() => {
    const message: TimerMessage = isRunning ? 'start' : 'stop';
    workerRef.current?.postMessage(message);
  }, [isRunning]);

  // Follow the timer in another tab
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SESSION_STORAGE_KEY) {
        const previous = sessionRef.current;
        const next = loadSession();
        showSession(next);
        // The other tab can be the first to see the end of a session. This tab
        // then shows the same text, because the visitor can be looking at either.
        const hasEnded =
          previous.endsAt !== null &&
          previous.endsAt <= Date.now() &&
          previous.phase !== next.phase;
        const isSame =
          previous.phase === next.phase &&
          next.remaining === null &&
          (previous.endsAt === null) === (next.endsAt === null);
        if (hasEnded) setNotice({ completed: previous.phase, next: next.phase });
        else if (!isSame) setNotice(null);
      }
      if (event.key === DAY_COUNT_STORAGE_KEY) setCompletedToday(loadTodayCount());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [showSession]);

  // A page that stays open starts at zero again after midnight
  useEffect(() => {
    const refresh = () => setCompletedToday(loadTodayCount());
    const intervalId = setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  // After a reload nobody has pressed Start, so the first click or key unlocks the sound
  useEffect(() => {
    if (!isRunning || !settings.soundEnabled) return;
    document.addEventListener('click', unlockSound, { once: true });
    document.addEventListener('keydown', unlockSound, { once: true });
    return () => {
      document.removeEventListener('click', unlockSound);
      document.removeEventListener('keydown', unlockSound);
    };
  }, [isRunning, settings.soundEnabled]);

  const title = isRunning
    ? `${formatTime(timeLeft)} ${t(`pomodoro.timer.phases.${phase}`)} | KeepFocus`
    : t('layout.metadata.title');
  useEffect(() => {
    document.title = title;
  }, [title]);

  const start = () => {
    if (settings.soundEnabled) unlockSound();
    changeSession({
      phase,
      endsAt: Date.now() + timeLeft * 1000,
      remaining: null,
    });
  };

  const pause = () => {
    const { endsAt } = sessionRef.current;
    if (endsAt === null) return;
    // Pressed in the last moment, before the tick that completes the phase
    if (endsAt <= Date.now()) {
      handleTick();
      return;
    }
    changeSession({ phase, endsAt: null, remaining: secondsUntil(endsAt) });
  };

  const reset = () => {
    changeSession({ phase, endsAt: null, remaining: null });
  };

  /** Goes to the next phase. A skipped work session does not count. */
  const skip = () => {
    goToPhase(phase === 'work' ? 'shortBreak' : 'work', null, true);
  };

  return {
    session,
    phase,
    timeLeft,
    isRunning,
    isStarted,
    completedToday,
    notice,
    start,
    pause,
    reset,
    skip,
    /** Puts back a session that was reset or skipped */
    undo: (previous: Session) => changeSession(previous),
  };
};
