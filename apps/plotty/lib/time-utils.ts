/** Add a duration to a start time: ("09:30", 1.5) gives "09:30-11:00". Past midnight it starts again at 00:00. */
export function formatTimeSlotRange(
  startTime: string,
  durationHours: number,
): string {
  const [hour = 0, minute = 0] = startTime.split(":").map(Number);
  const end = Math.round(hour * 60 + minute + durationHours * 60) % 1440;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${startTime}-${pad(Math.floor(end / 60))}:${pad(end % 60)}`;
}

/** 1.5 gives "1.5" in English and "1,5" in Dutch and Portuguese. */
export function formatHours(hours: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(hours);
}
