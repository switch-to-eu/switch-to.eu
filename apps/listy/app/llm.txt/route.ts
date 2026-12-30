export function GET() {
  const markdown = `# Listy

> Private shared lists by switch-to.eu. No account needed, end-to-end encrypted.

Listy lets you create and share lists: checklists, shopping lists and potlucks. The text of a list is encrypted in the browser, so the server cannot read it.

- **URL**: https://list.switch-to.eu
- **Part of**: [switch-to.eu](https://www.switch-to.eu), European alternatives to Big Tech
- **Privacy**: End-to-end encrypted. Encryption key stays in the URL fragment (never sent to the server). No accounts, no tracking.
- **Data storage**: Redis. The user picks 1 day to 3 months, and the list is deleted on that date.
- **Not encrypted**: list type, which items are ticked, and dates.
- **Locales**: English (en), Dutch (nl), European Portuguese (pt)

## Features

- Create shared lists (plain, shopping, or potluck)
- Real-time collaboration via server-sent events
- Potluck lists with claim/unclaim functionality
- Undo after removing items
- Owner link for settings and deletion
- End-to-end encryption (key in URL fragment)
- Automatic expiration

## Pages

- \`/\`: Home: create a new list
- \`/create\`: List creation form
- \`/list/[id]\`: View and edit a shared list
- \`/list/[id]/admin\`: Admin panel for list owner
- \`/privacy\`: Privacy policy`;

  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
