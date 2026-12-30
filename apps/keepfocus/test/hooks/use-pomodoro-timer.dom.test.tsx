import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePomodoroTimer } from "../../hooks/use-pomodoro-timer";
import { playChime, showNotification, unlockSound } from "../../lib/alerts";
import { DEFAULT_SETTINGS, type PomodoroSettings } from "../../lib/types";

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock("../../lib/alerts", () => ({
  playChime: vi.fn().mockResolvedValue(true),
  showNotification: vi.fn(),
  unlockSound: vi.fn(),
}));

const NOW = new Date(2026, 0, 5, 12, 0, 0);
const SESSION_KEY = "keepfocus-session";
const DAY_COUNT_KEY = "keepfocus-day-count";

/** Ticks like the real worker, on the fake timers. */
class FakeWorker {
  onmessage: (() => void) | null = null;
  intervalId?: ReturnType<typeof setInterval>;

  postMessage(message: string) {
    clearInterval(this.intervalId);
    if (message === "start") {
      this.intervalId = setInterval(() => this.onmessage?.(), 250);
    }
  }

  terminate() {
    clearInterval(this.intervalId);
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal("Worker", FakeWorker);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function renderTimer(changes: Partial<PomodoroSettings> = {}) {
  return renderHook(
    (settings: PomodoroSettings) => usePomodoroTimer({ settings }),
    { initialProps: { ...DEFAULT_SETTINGS, ...changes } },
  );
}

function wait(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

describe("usePomodoroTimer", () => {
  it("starts with a full work session", () => {
    const { result } = renderTimer();

    expect(result.current).toMatchObject({
      phase: "work",
      timeLeft: 1500,
      isRunning: false,
      isStarted: false,
      completedToday: 0,
      notice: null,
    });
  });

  it("counts down at once after start, and unlocks the sound", () => {
    const { result } = renderTimer();
    act(() => result.current.start());

    expect(result.current.isRunning).toBe(true);
    expect(unlockSound).toHaveBeenCalled();
    wait(10);
    expect(result.current.timeLeft).toBe(1490);
  });

  it("keeps the time during a pause and continues from it", () => {
    const { result } = renderTimer();
    act(() => result.current.start());
    wait(100);
    act(() => result.current.pause());
    wait(500);
    expect(result.current.timeLeft).toBe(1400);

    act(() => result.current.start());
    wait(10);
    expect(result.current.timeLeft).toBe(1390);
  });

  it("reset gives the full time back", () => {
    const { result } = renderTimer();
    act(() => result.current.start());
    wait(100);
    act(() => result.current.reset());

    expect(result.current.isRunning).toBe(false);
    expect(result.current.timeLeft).toBe(1500);
  });

  it("shows the time and the phase in the page title while it runs", () => {
    const { result } = renderTimer();
    act(() => result.current.start());
    wait(1);
    expect(document.title).toBe(
      "24:59 pomodoro.timer.phases.work | KeepFocus",
    );

    act(() => result.current.pause());
    expect(document.title).toBe("layout.metadata.title");
  });

  describe("end of a phase", () => {
    it("goes to a short break, counts the session and alerts", () => {
      const { result } = renderTimer({ desktopNotifications: true });
      act(() => result.current.start());
      wait(1500);

      expect(result.current).toMatchObject({
        phase: "shortBreak",
        timeLeft: 300,
        isRunning: false,
        completedToday: 1,
        notice: { completed: "work", next: "shortBreak" },
      });
      expect(playChime).toHaveBeenCalledTimes(1);
      expect(showNotification).toHaveBeenCalledTimes(1);
    });

    it("goes back to work after a break, without counting it", () => {
      const { result } = renderTimer();
      act(() => result.current.skip());
      act(() => result.current.start());
      wait(300);

      expect(result.current.phase).toBe("work");
      expect(result.current.completedToday).toBe(0);
    });

    it("gives a long break after the set number of sessions", () => {
      const { result } = renderTimer({
        longBreakInterval: 2,
        autoStartBreaks: true,
        autoStartWork: true,
      });
      act(() => result.current.start());
      wait(1500);
      expect(result.current.phase).toBe("shortBreak");
      wait(300 + 1500 + 1);
      expect(result.current.phase).toBe("longBreak");
    });

    it("counts down after an automatic start", () => {
      const { result } = renderTimer({ autoStartBreaks: true });
      act(() => result.current.start());
      wait(1500);
      expect(result.current).toMatchObject({
        phase: "shortBreak",
        isRunning: true,
        timeLeft: 300,
      });

      wait(6);
      expect(result.current.timeLeft).toBe(294);
    });

    it("stays silent when sound and notifications are off", () => {
      const { result } = renderTimer({ soundEnabled: false });
      act(() => result.current.start());
      wait(1500);

      expect(playChime).not.toHaveBeenCalled();
      expect(showNotification).not.toHaveBeenCalled();
    });
  });

  describe("skip", () => {
    it("ends a work session without counting it, and a break", () => {
      const { result } = renderTimer();
      act(() => result.current.start());
      wait(100);
      act(() => result.current.skip());
      expect(result.current).toMatchObject({
        phase: "shortBreak",
        isRunning: false,
        completedToday: 0,
        notice: { completed: null, next: "shortBreak" },
      });

      act(() => result.current.skip());
      expect(result.current.phase).toBe("work");
      expect(playChime).not.toHaveBeenCalled();
    });

    it("can be undone, and the session has continued", () => {
      const { result } = renderTimer();
      act(() => result.current.start());
      wait(100);
      const { session } = result.current;
      act(() => result.current.skip());
      wait(5);
      act(() => result.current.undo(session));
      wait(1);

      expect(result.current).toMatchObject({
        phase: "work",
        isRunning: true,
        timeLeft: 1394,
      });
    });
  });

  describe("new durations", () => {
    it("apply at once to a session that has not started", () => {
      const { result, rerender } = renderTimer();
      rerender({ ...DEFAULT_SETTINGS, workDuration: 50 });
      expect(result.current.timeLeft).toBe(3000);
    });

    it("do not change a paused session", () => {
      const { result, rerender } = renderTimer();
      act(() => result.current.start());
      wait(100);
      act(() => result.current.pause());
      rerender({ ...DEFAULT_SETTINGS, workDuration: 50 });

      expect(result.current.timeLeft).toBe(1400);
      act(() => result.current.reset());
      expect(result.current.timeLeft).toBe(3000);
    });
  });

  describe("reload", () => {
    it("continues a running session, with the time that passed", () => {
      const first = renderTimer();
      act(() => first.result.current.start());
      wait(100);
      first.unmount();
      wait(60);

      const { result } = renderTimer();
      expect(result.current).toMatchObject({ isRunning: true, timeLeft: 1340 });
      wait(1);
      expect(result.current.timeLeft).toBe(1339);
    });

    it("keeps a paused session", () => {
      const first = renderTimer();
      act(() => first.result.current.start());
      wait(100);
      act(() => first.result.current.pause());
      first.unmount();
      wait(60);

      const { result } = renderTimer();
      expect(result.current).toMatchObject({
        isRunning: false,
        timeLeft: 1400,
      });
    });

    it("completes a session that ended in the meantime, without sound or auto start", () => {
      const first = renderTimer();
      act(() => first.result.current.start());
      first.unmount();
      wait(2000);

      const { result } = renderTimer({ autoStartBreaks: true });
      expect(result.current).toMatchObject({
        phase: "shortBreak",
        isRunning: false,
        completedToday: 1,
      });
      expect(playChime).not.toHaveBeenCalled();
    });

    it("drops a session that ended yesterday", () => {
      const first = renderTimer();
      act(() => first.result.current.start());
      first.unmount();
      wait(24 * 3600);

      const { result } = renderTimer();
      expect(result.current).toMatchObject({
        phase: "work",
        timeLeft: 1500,
        completedToday: 0,
        notice: null,
      });
    });

    it.each(["{{broken", "null", '{"phase":"lunch"}', '{"phase":"work","remaining":-5}'])(
      "ignores invalid saved data: %s",
      (saved) => {
        localStorage.setItem(SESSION_KEY, saved);
        const { result } = renderTimer();
        expect(result.current).toMatchObject({ phase: "work", timeLeft: 1500 });
      },
    );
  });

  describe("count of today", () => {
    it("survives a reload and starts at zero after midnight", () => {
      const first = renderTimer();
      act(() => first.result.current.start());
      wait(1500);
      first.unmount();

      const { result } = renderTimer();
      expect(result.current.completedToday).toBe(1);
      wait(12 * 3600);
      expect(result.current.completedToday).toBe(0);
    });

    it("counts a session once when it is open in two tabs", () => {
      const tabA = renderTimer();
      act(() => tabA.result.current.start());
      const tabB = renderTimer();
      expect(tabB.result.current.isRunning).toBe(true);
      wait(1500);

      expect(tabA.result.current.completedToday).toBe(1);
      expect(tabB.result.current.completedToday).toBe(1);
      expect(localStorage.getItem(DAY_COUNT_KEY)).toContain('"count":1');
    });
  });

  it("follows a pause in another tab", () => {
    const { result } = renderTimer();
    act(() => result.current.start());
    wait(100);

    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ phase: "work", endsAt: null, remaining: 1400 }),
    );
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
    });

    expect(result.current).toMatchObject({ isRunning: false, timeLeft: 1400 });
  });

  it("shows the end of a session that another tab completed first", () => {
    const { result } = renderTimer();
    const receive = (session: object) => {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      act(() => {
        window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
      });
    };
    const nextSession = { phase: "shortBreak", endsAt: null, remaining: null };
    const notice = { completed: "work", next: "shortBreak" };

    receive({ phase: "work", endsAt: Date.now() + 100, remaining: null });
    vi.setSystemTime(Date.now() + 100); // No tick yet in this tab
    receive(nextSession);
    expect(result.current.notice).toEqual(notice);

    // The same message after this tab completed the session itself
    receive(nextSession);
    expect(result.current.notice).toEqual(notice);

    receive({ phase: "shortBreak", endsAt: Date.now() + 300_000, remaining: null });
    expect(result.current.notice).toBeNull();
  });
});
