/**
 * Runs one task at a time. A second call while the first one runs gets the
 * result of the first: a double click or a double Enter arrives before the
 * button is disabled, and would otherwise save everything twice.
 */
export function createSingleFlight() {
  let running: Promise<unknown> | null = null;

  return function run<T>(task: () => Promise<T>): Promise<T> {
    if (running) return running as Promise<T>;
    const current = task().finally(() => {
      running = null;
    });
    running = current;
    return current;
  };
}
