"use client";

import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { PomodoroSettings, DEFAULT_SETTINGS } from '../lib/types';
import { normalizeSettings } from '../lib/settings';

interface SettingsContextType {
  settings: PomodoroSettings;
  // eslint-disable-next-line no-unused-vars
  updateSettings: (newSettings: Partial<PomodoroSettings>) => void;
  isLoading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const SETTINGS_STORAGE_KEY = 'keepfocus-pomodoro-settings';

function loadSettings(): PomodoroSettings {
  try {
    return normalizeSettings(
      JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}') as Partial<PomodoroSettings>
    );
  } catch (error) {
    console.error('Failed to parse saved pomodoro settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export const PomodoroSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<PomodoroSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  // As they came from storage, so there is no need to save them again
  const loadedSettings = useRef<PomodoroSettings | null>(null);

  // Load settings on mount, and again when another tab changes them. The tabs
  // show the same timer, so they need the same durations.
  useEffect(() => {
    const load = () => {
      loadedSettings.current = loadSettings();
      setSettings(loadedSettings.current);
    };
    load();
    setIsLoading(false);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SETTINGS_STORAGE_KEY) load();
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Save settings to localStorage when they change
  useEffect(() => {
    if (!isLoading && settings !== loadedSettings.current) {
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      } catch (error) {
        console.error('Failed to save pomodoro settings:', error);
      }
    }
  }, [settings, isLoading]);

  const updateSettings = (newSettings: Partial<PomodoroSettings>) => {
    setSettings(prev => normalizeSettings({ ...prev, ...newSettings }));
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, isLoading }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const usePomodoroSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('usePomodoroSettings must be used within a PomodoroSettingsProvider');
  }
  return context;
};
