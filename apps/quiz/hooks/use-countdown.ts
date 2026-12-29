"use client";

import { useState, useEffect } from "react";

interface UseCountdownOptions {
  startedAt: string;
  timerSeconds: number;
  /** Clock of the server minus the clock of this device, in ms */
  clockOffset: number;
  enabled: boolean;
}

export function useCountdown({ startedAt, timerSeconds, clockOffset, enabled }: UseCountdownOptions) {
  const isRunning = enabled && timerSeconds > 0 && !!startedAt;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(interval);
  }, [isRunning]);

  const elapsed = (now + clockOffset - new Date(startedAt).getTime()) / 1000;
  const secondsLeft = isRunning
    ? Math.min(timerSeconds, Math.max(0, Math.ceil(timerSeconds - elapsed)))
    : timerSeconds;

  return {
    secondsLeft,
    isExpired: isRunning && secondsLeft === 0,
    progress: timerSeconds > 0 ? secondsLeft / timerSeconds : 0,
    noTimer: timerSeconds === 0,
  };
}
