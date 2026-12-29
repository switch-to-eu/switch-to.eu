export function GET() {
  const markdown = `# PrivNote

> Self-destructing encrypted notes by switch-to.eu. No account needed, end-to-end encrypted.

PrivNote lets you send private notes that self-destruct after reading. The browser encrypts a note before it sends it, so the server cannot read it. Notes made through MCP are different: the server receives the text and encrypts it.

- **URL**: https://privnote.switch-to.eu
- **Part of**: [switch-to.eu](https://www.switch-to.eu), European alternatives to Big Tech
- **Privacy**: End-to-end encrypted when made in the browser. Encryption key stays in the URL fragment (never sent to the server). No accounts, no tracking.
- **Data storage**: Redis with configurable TTL (5 minutes to 7 days). The note text is stored encrypted.
- **Locales**: English (en), Dutch (nl), European Portuguese (pt)

## Features

- Burn-after-reading: the server deletes the note when someone opens it with the Show note button
- Configurable time-to-live (5 minutes to 7 days)
- Optional password protection (server-side gate)
- End-to-end encryption (key in URL fragment)
- Share page with copy and native share
- MCP (Model Context Protocol) integration for AI tools

## Pages

- \`/\`: Home
- \`/create\`: Note creation form
- \`/note/[id]\`: Read a note
- \`/note/[id]/share\`: Link to share
- \`/mcp\`: MCP integration info
- \`/privacy\`: Privacy policy`;

  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
