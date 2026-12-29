let audioContext: AudioContext | null = null;

/** Browsers allow sound only after a click or key press, so call this from one. */
export function unlockSound(): void {
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state !== 'running') {
      audioContext.resume().catch(() => undefined);
    }
  } catch {
    // No Web Audio in this browser: playChime() then returns false
  }
}

// Rising C major chord: [frequency in Hz, start in seconds]
const CHIME_NOTES = [
  [523.25, 0],
  [659.25, 0.22],
  [783.99, 0.44],
] as const;
const NOTE_LENGTH = 1.2;

/** Plays a chime of 1.6 seconds. Resolves to false if the browser blocks the sound. */
export async function playChime(): Promise<boolean> {
  unlockSound();
  const context = audioContext;
  if (!context) return false;

  // resume() can stay pending for as long as the browser blocks the sound
  if (context.state !== 'running') {
    await Promise.race([
      context.resume().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 500)),
    ]);
  }
  if (context.state !== 'running') return false;

  for (const [frequency, start] of CHIME_NOTES) {
    const startsAt = context.currentTime + start;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, startsAt);
    gain.gain.exponentialRampToValueAtTime(0.25, startsAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startsAt + NOTE_LENGTH);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(startsAt);
    oscillator.stop(startsAt + NOTE_LENGTH);
  }
  return true;
}

export type NotificationStatus = NotificationPermission | 'unsupported';

export function getNotificationStatus(): NotificationStatus {
  return 'Notification' in window ? Notification.permission : 'unsupported';
}

export async function requestNotifications(): Promise<NotificationStatus> {
  const status = getNotificationStatus();
  if (status === 'unsupported' || status === 'granted') return status;

  try {
    // Chrome on Android has the API, but its constructor throws. Without
    // permission this shows nothing in other browsers.
    new Notification('');
  } catch {
    return 'unsupported';
  }

  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function showNotification(title: string, body: string): void {
  if (getNotificationStatus() !== 'granted') return;

  try {
    const notification = new Notification(title, {
      body,
      icon: '/icon-192.png',
      tag: 'keepfocus-timer', // Replaces the previous one
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch (error) {
    console.error('Failed to show a notification:', error);
  }
}
