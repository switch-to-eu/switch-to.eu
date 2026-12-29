import { DEFAULT_SETTINGS, type PomodoroSettings } from './types';

export const SETTING_LIMITS = {
  workDuration: { min: 1, max: 60 },
  shortBreakDuration: { min: 1, max: 30 },
  longBreakDuration: { min: 1, max: 60 },
  longBreakInterval: { min: 2, max: 10 },
} as const;

export type NumberSetting = keyof typeof SETTING_LIMITS;
export const NUMBER_SETTINGS = Object.keys(SETTING_LIMITS) as NumberSetting[];

/** A whole number inside the limits of the setting, or `fallback` if `value` is not a number. */
export function clampSetting(
  key: NumberSetting,
  value: number,
  fallback: number
): number {
  if (!Number.isFinite(value)) return fallback;
  const { min, max } = SETTING_LIMITS[key];
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Fills missing settings with the defaults and corrects numbers outside the limits. */
export function normalizeSettings(
  saved: Partial<PomodoroSettings>
): PomodoroSettings {
  const settings = { ...DEFAULT_SETTINGS, ...saved };
  for (const key of NUMBER_SETTINGS) {
    settings[key] = clampSetting(key, settings[key], DEFAULT_SETTINGS[key]);
  }
  return settings;
}
