import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { headers } from "next/headers";
import { generateEncryptionKey, encryptData } from "@switch-to-eu/db/crypto";
import { buildKeyLink } from "@switch-to-eu/blocks/lib/fragment";
import { routing } from "@switch-to-eu/i18n/routing";
import { deriveKeyCheck, hashPassword } from "@/lib/crypto";
import { EXPIRY_OPTIONS, MAX_NOTE_LENGTH } from "@/lib/schemas";
import { createCaller } from "@/server/api/root";
import { createTRPCContext } from "@/server/api/trpc";
import { getMcpBaseUrl } from "@switch-to-eu/trpc/mcp-base-url";

// The handler does not look at the path. This folder gives the public URL /api/mcp/mcp.
const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "create_privnote",
      {
        description:
          "Create a self-destructing private note. Returns a share URL " +
          "containing the decryption key. The PrivNote server receives the text " +
          "and the password, encrypts the note with AES-256-GCM and stores only " +
          "the encrypted version. This is not end-to-end encryption: for that, " +
          "the user must write the note in the browser. " +
          "IMPORTANT: The returned URL contains the encryption key and should be " +
          "shared securely with the intended recipient only.",
        inputSchema: z.object({
          content: z
            .string()
            .min(1)
            .max(MAX_NOTE_LENGTH)
            .describe("The plaintext note content to encrypt and store."),
          expiry: z
            .enum(EXPIRY_OPTIONS)
            .default("24h")
            .describe(
              "How long until the note expires. Options: 5m, 30m, 1h, 24h (default), 7d.",
            ),
          burnAfterReading: z
            .boolean()
            .default(true)
            .describe(
              "If true (default), the note is permanently deleted after being read once.",
            ),
          password: z
            .string()
            .optional()
            .describe(
              "Optional password. The recipient must enter this password to view the note.",
            ),
          language: z
            .enum(routing.locales)
            .default(routing.defaultLocale)
            .describe(
              "Language of the page that the recipient opens: en (default), nl or pt.",
            ),
        }),
      },
      async ({ content, expiry, burnAfterReading, password, language }) => {
        try {
          // The text arrives here in plain form, so the server encrypts it
          const encryptionKey = await generateEncryptionKey();
          const encryptedContent = await encryptData(content, encryptionKey);

          // Hash password if provided
          const passwordHash = password
            ? await hashPassword(password, encryptionKey)
            : undefined;

          // Call the tRPC router directly — no HTTP round-trip
          const reqHeaders = await headers();
          const ctx = await createTRPCContext({ headers: reqHeaders });

          const caller = createCaller(ctx);
          const result = await caller.note.create({
            encryptedContent,
            expiry,
            burnAfterReading,
            passwordHash,
            passwordVersion: password ? 2 : undefined,
            keyCheck: await deriveKeyCheck(encryptionKey),
          });

          // Build the share URL with encryption key in fragment
          const baseUrl = await getMcpBaseUrl(5016);
          const shareUrl = buildKeyLink(
            `${baseUrl}/${language}/note/${result.noteId}`,
            { key: encryptionKey },
          );

          const lines = [
            `Private note created successfully.`,
            ``,
            `Share URL: ${shareUrl}`,
            ``,
            `Details:`,
            `- Note ID: ${result.noteId}`,
            `- Expires at: ${result.expiresAt}`,
            `- Burn after reading: ${result.burnAfterReading ? "Yes" : "No"}`,
            `- Password protected: ${password ? "Yes" : "No"}`,
            ``,
            `SECURITY: The URL above contains the decryption key in the fragment (#key=...). ` +
              `Share it only with the intended recipient through a secure channel.`,
          ];

          if (password) {
            lines.push(
              ``,
              `The recipient will also need the password you specified to access the note.`,
            );
          }

          return {
            content: [{ type: "text" as const, text: lines.join("\n") }],
          };
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Unknown error";
          return {
            content: [
              {
                type: "text" as const,
                text: `Failed to create private note: ${message}`,
              },
            ],
            isError: true,
          };
        }
      },
    );
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

export { handler as GET, handler as POST, handler as DELETE };
