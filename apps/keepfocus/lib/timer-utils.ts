import type { PomodoroSettings, TimerPhase } from './types';

export const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

/** Phase durations in seconds. */
export const getTimerDurations = (
  settings: Pick<
    PomodoroSettings,
    'workDuration' | 'shortBreakDuration' | 'longBreakDuration'
  >
): Record<TimerPhase, number> => ({
  work: settings.workDuration * 60,
  shortBreak: settings.shortBreakDuration * 60,
  longBreak: settings.longBreakDuration * 60,
});

/** YYYY-MM-DD in the time zone of the visitor. */
export const toLocalDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};
