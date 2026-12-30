"use client";

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Play, Pause, RotateCcw, Settings, SkipForward } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@switch-to-eu/ui/components/button';
import { cn } from '@switch-to-eu/ui/lib/utils';
import { usePomodoroTimer } from '../hooks/use-pomodoro-timer';
import { usePomodoroSettings } from '../hooks/use-pomodoro-settings';
import { formatTime } from '../lib/timer-utils';
import { SettingsDialog } from './settings-dialog';

const QUIET_BUTTON_CLASS = 'text-current hover:bg-current/10';

/** True if the key press belongs to the focused element, such as a text field. */
function isKeyUsedBy(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable], [role="dialog"], [role="menu"]')) {
    return true;
  }
  return key === ' ' && target.closest('button, a, summary, [role="button"]') !== null;
}

export function PomodoroTimer() {
  const t = useTranslations('pomodoro');
  const { settings, isLoading } = usePomodoroSettings();
  const {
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
    undo,
  } = usePomodoroTimer({ settings, isLoading });

  // Reset and Skip throw away a started session, so both can be undone
  const discardSession = (discard: () => void, message: string) => {
    discard();
    if (isStarted) {
      toast(message, {
        id: 'timer',
        action: { label: t('timer.undo'), onClick: () => undo(session) },
      });
    }
  };
  const toggle = isRunning ? pause : start;
  const handleReset = () => discardSession(reset, t('timer.resetDone'));
  const handleSkip = () =>
    discardSession(skip, t('timer.skipDone', { phase: t(`timer.phases.${phase}`) }));

  // After a click on Reset or Skip the focus goes to Start. Otherwise Space, the
  // shortcut for Start, would press the clicked button again.
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const handleClick = (event: React.MouseEvent, action: () => void) => {
    action();
    const isPointerClick = event.detail > 0;
    if (isPointerClick) startButtonRef.current?.focus({ preventScroll: true });
  };

  const shortcuts: Record<string, () => void> = {
    ' ': toggle,
    r: handleReset,
    s: handleSkip,
  };
  const latestShortcuts = useRef(shortcuts);
  useEffect(() => {
    latestShortcuts.current = shortcuts;
  });

  useEffect(() => {
    if (!settings.keyboardShortcuts) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const { key, target, defaultPrevented, repeat, metaKey, ctrlKey, altKey } = event;
      if (defaultPrevented || repeat || metaKey || ctrlKey || altKey) return;

      const run = latestShortcuts.current[key.toLowerCase()];
      if (!run || isKeyUsedBy(target, key)) return;
      event.preventDefault();
      run();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [settings.keyboardShortcuts]);

  const isWork = phase === 'work';
  const keyShortcut = (keys: string) => (settings.keyboardShortcuts ? keys : undefined);

  return (
    <section
      aria-label={t(`timer.phases.${phase}`)}
      className={cn(
        "relative flex w-full flex-col items-center self-start rounded-3xl px-4 pt-6 pb-8 text-center transition-colors duration-200 sm:px-10 sm:pt-10 sm:pb-10",
        isWork ? "bg-tool-primary text-tool-primary-foreground" : "bg-brand-sage text-tool-surface-foreground"
      )}
    >
      <SettingsDialog
        isTimerStarted={isStarted}
        trigger={
          <Button
            variant="ghost"
            size="icon"
            className={cn("absolute end-3 [inset-block-start:0.75rem] size-11", QUIET_BUTTON_CLASS)}
            aria-label={t('settings.open')}
            title={t('settings.open')}
          >
            <Settings className="size-5" />
          </Button>
        }
      />

      <h2 className="px-10 font-heading text-3xl uppercase sm:text-4xl">
        {t(`timer.phases.${phase}`)}
      </h2>
      <p className="mt-1 text-sm">
        {t('timer.completedToday', { count: completedToday })}
      </p>

      <div
        role="timer"
        aria-label={t('timer.timeLeft')}
        className="my-6 font-bold text-[clamp(4.5rem,24vw,8rem)] leading-none tabular-nums sm:my-8"
      >
        {formatTime(timeLeft)}
      </div>

      <Button
        ref={startButtonRef}
        size="lg"
        onClick={toggle}
        aria-keyshortcuts={keyShortcut('Space')}
        className={cn(
          "h-14 min-w-44 px-10 text-lg",
          isWork && "bg-brand-yellow text-tool-accent-foreground hover:bg-brand-yellow/90"
        )}
      >
        {isRunning ? <Pause className="size-5" /> : <Play className="size-5" />}
        {isRunning ? t('timer.pause') : t('timer.start')}
      </Button>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button
          variant="ghost"
          onClick={(event) => handleClick(event, handleReset)}
          aria-keyshortcuts={keyShortcut('R')}
          className={QUIET_BUTTON_CLASS}
        >
          <RotateCcw />
          {t('timer.reset')}
        </Button>
        <Button
          variant="ghost"
          onClick={(event) => handleClick(event, handleSkip)}
          aria-keyshortcuts={keyShortcut('S')}
          className={QUIET_BUTTON_CLASS}
        >
          <SkipForward />
          {t('timer.skip')}
        </Button>
      </div>

      {/* Below the buttons, so that they stay in place when the text appears */}
      <div role="status">
        {notice && (
          <p className="mt-4 text-balance">
            {notice.completed && (
              <strong>{t(`notifications.completed.${notice.completed}`)}. </strong>
            )}
            {t(`notifications.next.${notice.next}`)}
          </p>
        )}
      </div>

      {settings.keyboardShortcuts && (
        <ul
          aria-label={t('timer.shortcuts.label')}
          className="mt-5 hidden flex-wrap justify-center gap-x-4 gap-y-2 text-sm [@media(hover:hover)_and_(pointer:fine)]:flex"
        >
          {([
            [t('timer.shortcuts.space'), t('timer.shortcuts.startPause')],
            ['R', t('timer.shortcuts.reset')],
            ['S', t('timer.shortcuts.skip')],
          ] as const).map(([key, action]) => (
            <li key={key} className="flex items-center gap-1.5">
              <kbd className="rounded-md border border-current/50 px-1.5 py-0.5 font-sans text-xs">
                {key}
              </kbd>
              {action}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
