// Browsers slow down the timers of a page in the background, but not those of a
// worker. So the worker sends the ticks, and the page compares the clock with
// the end of the session.

export type TimerMessage = 'start' | 'stop';

const TICK_INTERVAL = 250;

let intervalId: ReturnType<typeof setInterval> | null = null;

self.addEventListener('message', (event: MessageEvent<TimerMessage>) => {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
  if (event.data === 'start') {
    intervalId = setInterval(() => self.postMessage('tick'), TICK_INTERVAL);
  }
});
