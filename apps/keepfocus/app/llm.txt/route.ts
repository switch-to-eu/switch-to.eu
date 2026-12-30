export function GET() {
  const markdown = `# KeepFocus

> Pomodoro timer and task list by switch-to.eu. No account needed, no tasks or sessions stored on servers.

KeepFocus runs the Pomodoro Technique: 25-minute work sessions followed by 5-minute breaks. Tasks, settings and the timer stay in the browser.

- **URL**: https://focus.switch-to.eu
- **Part of**: [switch-to.eu](https://www.switch-to.eu) — European alternatives to Big Tech
- **Privacy**: No account and no analytics. Tasks, settings and sessions are stored in the browser only.
- **Locales**: English (en), Dutch (nl), European Portuguese (pt)

## Features

- Pomodoro timer: 25 minutes of work, 5 minutes of break, 15 minutes of break after four sessions. All times can be changed
- The timer continues after a reload
- Task list with reordering and undo
- Count of the pomodoros completed today
- Sound and optional browser notification at the end of a session
- Keyboard shortcuts for start, pause, reset and skip

## Pages

- \`/\` — Home: start a focus session
- \`/privacy\` — Privacy policy`;

  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
