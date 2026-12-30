export interface Task {
  id: string;
  description: string;
  completed: boolean;
  createdAt: Date;
}

export const MAX_TASK_LENGTH = 200;

export type TimerPhase = 'work' | 'shortBreak' | 'longBreak';

export interface PomodoroSettings {
  workDuration: number; // in minutes
  shortBreakDuration: number; // in minutes
  longBreakDuration: number; // in minutes
  longBreakInterval: number; // number of work sessions
  autoStartBreaks: boolean;
  autoStartWork: boolean;
  soundEnabled: boolean;
  desktopNotifications: boolean;
  keyboardShortcuts: boolean;
}

export const DEFAULT_SETTINGS: PomodoroSettings = {
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartWork: false,
  soundEnabled: true,
  desktopNotifications: false,
  keyboardShortcuts: true,
};
