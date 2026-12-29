"use client";

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Volume2 } from 'lucide-react';
import { Button } from '@switch-to-eu/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@switch-to-eu/ui/components/dialog';
import { Label } from '@switch-to-eu/ui/components/label';
import { Input } from '@switch-to-eu/ui/components/input';
import { Switch } from '@switch-to-eu/ui/components/switch';
import { usePomodoroSettings } from '../hooks/use-pomodoro-settings';
import {
  getNotificationStatus,
  playChime,
  requestNotifications,
  unlockSound,
  type NotificationStatus,
} from '../lib/alerts';
import { NUMBER_SETTINGS, SETTING_LIMITS, clampSetting, type NumberSetting } from '../lib/settings';
import { PomodoroSettings, DEFAULT_SETTINGS } from '../lib/types';

interface SettingsDialogProps {
  trigger: React.ReactNode;
  /** The current session is running or paused, so it keeps its duration */
  isTimerStarted: boolean;
}

type NumberTexts = Record<NumberSetting, string>;
type SwitchSetting = Exclude<keyof PomodoroSettings, NumberSetting>;

const toTexts = (settings: PomodoroSettings) =>
  Object.fromEntries(
    NUMBER_SETTINGS.map((key) => [key, String(settings[key])])
  ) as NumberTexts;

export function SettingsDialog({ trigger, isTimerStarted }: SettingsDialogProps) {
  const t = useTranslations('pomodoro.settings');
  const tChrome = useTranslations('chrome');
  const { settings, updateSettings } = usePomodoroSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<PomodoroSettings>(settings);
  // The fields keep the raw text, so that a visitor can empty one and type again
  const [texts, setTexts] = useState<NumberTexts>(() => toTexts(settings));
  const [notificationStatus, setNotificationStatus] = useState<NotificationStatus>('default');
  const [isSoundBlocked, setIsSoundBlocked] = useState(false);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      const status = getNotificationStatus();
      setForm({
        ...settings,
        desktopNotifications: settings.desktopNotifications && status === 'granted',
      });
      setTexts(toTexts(settings));
      // Explain a block only to a visitor who turned notifications on
      setNotificationStatus(settings.desktopNotifications ? status : 'default');
      setIsSoundBlocked(false);
    }
    setIsOpen(open);
  };

  const readNumber = (key: NumberSetting) =>
    clampSetting(key, parseFloat(texts[key]), settings[key]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    // The dialog is in a portal, but React events still bubble to its parents
    event.stopPropagation();
    if (form.soundEnabled) unlockSound();
    updateSettings({
      ...form,
      ...Object.fromEntries(NUMBER_SETTINGS.map((key) => [key, readNumber(key)])),
    });
    setIsOpen(false);
  };

  const setSwitch = (key: SwitchSetting, checked: boolean) => {
    setForm((prev) => ({ ...prev, [key]: checked }));
  };

  const handleNotificationsChange = async (checked: boolean) => {
    if (!checked) {
      setSwitch('desktopNotifications', false);
      return;
    }
    const status = await requestNotifications();
    setNotificationStatus(status);
    setSwitch('desktopNotifications', status === 'granted');
  };

  const handleTestSound = async () => {
    setIsSoundBlocked(!(await playChime()));
  };

  const handleRestoreDefaults = () => {
    setForm(DEFAULT_SETTINGS);
    setTexts(toTexts(DEFAULT_SETTINGS));
  };

  const renderSwitch = (
    key: SwitchSetting,
    onChange = (checked: boolean) => setSwitch(key, checked),
    describedBy?: string
  ) => (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={key} className="flex-1 leading-snug">
        {t(key === 'soundEnabled' ? 'sound' : key)}
      </Label>
      <Switch
        id={key}
        checked={form[key]}
        onCheckedChange={onChange}
        aria-describedby={describedBy}
      />
    </div>
  );

  const notificationMessage =
    notificationStatus === 'denied'
      ? t('notificationsDenied')
      : notificationStatus === 'unsupported'
        ? t('notificationsUnsupported')
        : null;

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        closeLabel={tChrome('close')}
        className="max-h-[90dvh] overflow-y-auto rounded-3xl bg-card sm:max-w-2xl"
      >
        <DialogHeader className="pe-8 text-start">
          <DialogTitle className="font-heading text-2xl uppercase text-tool-primary">
            {t('title')}
          </DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid gap-8 py-4 md:grid-cols-2">
            <fieldset className="space-y-4">
              <legend className="mb-4 font-semibold text-tool-primary">{t('durations')}</legend>
              {isTimerStarted && <p className="text-sm">{t('appliesNext')}</p>}
              {NUMBER_SETTINGS.map((key) => {
                const { min, max } = SETTING_LIMITS[key];
                return (
                  <div key={key} className="space-y-1.5">
                    <Label htmlFor={key}>{t(key)}</Label>
                    <div className="flex items-center gap-3">
                      <Input
                        id={key}
                        type="number"
                        inputMode="numeric"
                        min={min}
                        max={max}
                        value={texts[key]}
                        onChange={(e) => setTexts((prev) => ({ ...prev, [key]: e.target.value }))}
                        onBlur={() => setTexts((prev) => ({ ...prev, [key]: String(readNumber(key)) }))}
                        aria-describedby={`${key}-range`}
                        className="w-24"
                      />
                      <p id={`${key}-range`} className="text-sm text-muted-foreground">
                        {t('range', { min, max })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </fieldset>

            <div className="space-y-8">
              <fieldset className="space-y-5">
                <legend className="mb-4 font-semibold text-tool-primary">{t('autoStart')}</legend>
                {renderSwitch('autoStartBreaks')}
                {renderSwitch('autoStartWork')}
              </fieldset>

              <fieldset className="space-y-5">
                <legend className="mb-4 font-semibold text-tool-primary">{t('alerts')}</legend>
                {renderSwitch('soundEnabled')}
                <div>
                  <Button type="button" variant="secondary" onClick={() => void handleTestSound()}>
                    <Volume2 />
                    {t('testSound')}
                  </Button>
                  <div role="status">
                    {isSoundBlocked && (
                      <p className="mt-2 text-sm text-destructive">{t('soundBlocked')}</p>
                    )}
                  </div>
                </div>
                <div>
                  {renderSwitch(
                    'desktopNotifications',
                    (checked) => void handleNotificationsChange(checked),
                    'notification-status'
                  )}
                  <div id="notification-status" role="status">
                    {notificationMessage && (
                      <p className="mt-2 text-sm text-destructive">{notificationMessage}</p>
                    )}
                  </div>
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-4 font-semibold text-tool-primary">{t('keyboard')}</legend>
                {renderSwitch('keyboardShortcuts')}
              </fieldset>
            </div>
          </div>

          <div className="mt-2 flex flex-col-reverse gap-3 border-t border-black/10 pt-6 sm:flex-row sm:justify-between">
            <Button type="button" variant="ghost" onClick={handleRestoreDefaults} className="text-tool-primary">
              {t('reset')}
            </Button>
            <div className="flex gap-3">
              <Button type="button" variant="secondary" onClick={() => setIsOpen(false)} className="flex-1">
                {t('cancel')}
              </Button>
              <Button type="submit" className="flex-1">
                {t('save')}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
