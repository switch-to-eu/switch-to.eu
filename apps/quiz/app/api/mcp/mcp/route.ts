import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { headers } from "next/headers";
import {
  generateEncryptionKey,
  encryptData,
  decryptData,
} from "@switch-to-eu/db/crypto";
import { buildKeyLink, parseFragment } from "@switch-to-eu/blocks/lib/fragment";
import { createCaller } from "@/server/api/root";
import { createTRPCContext } from "@/server/api/trpc";
import { getMcpBaseUrl } from "@switch-to-eu/trpc/mcp-base-url";
import type { DecryptedQuizData } from "@/lib/interfaces";
import { MAX_OPTIONS, MAX_QUESTIONS, MIN_OPTIONS } from "@/lib/limits";
import { decryptQuestion, encryptQuestion } from "@/lib/question-crypto";
import { getOptionLabel } from "@/lib/questions";

/**
 * Parse an admin URL to extract quizId, adminToken, and encryptionKey.
 * Format: https://host/en/quiz/{quizId}/admin#token={token}&key={key}
 */
function parseAdminUrl(adminUrl: string): {
  quizId: string;
  adminToken: string;
  encryptionKey: string;
} {
  const quizId = adminUrl.match(/\/quiz\/([A-Za-z0-9]+)\/admin/)?.[1];
  if (!quizId) {
    throw new Error(
      "Invalid admin URL format. Expected: https://host/{locale}/quiz/{quizId}/admin#token=...&key=...",
    );
  }

  const { token, key } = parseFragment(adminUrl.split("#")[1] ?? "");
  if (!token) throw new Error("Admin URL missing token in fragment");
  if (!key) throw new Error("Admin URL missing key in fragment");

  return { quizId, adminToken: token, encryptionKey: key };
}

async function getCaller() {
  const reqHeaders = await headers();
  const ctx = await createTRPCContext({ headers: reqHeaders });
  return createCaller(ctx);
}

/** Run a tool and return its lines as text, or the error message. */
async function respond(action: string, getLines: () => Promise<Array<string | null>>) {
  try {
    const lines = await getLines();
    const text = lines.filter((line) => line !== null).join("\n");
    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      content: [{ type: "text" as const, text: `Failed to ${action}: ${message}` }],
      isError: true,
    };
  }
}

// --- Input fields ---

const adminUrlField = z
  .string()
  .describe(
    "The admin URL returned when the quiz was created. " +
      "Format: https://host/{locale}/quiz/{id}/admin#token=...&key=...",
  );

const indexField = z.number().int().min(0).describe("0-based index of the question.");

const questionFields = {
  text: z.string().min(1).max(500).describe("The question text."),
  options: z
    .array(z.string().min(1).max(200))
    .min(MIN_OPTIONS)
    .max(MAX_OPTIONS)
    .describe(`${MIN_OPTIONS} to ${MAX_OPTIONS} answer options.`),
  correctIndex: z
    .number()
    .int()
    .min(0)
    .describe("0-based index of the correct answer in the options array."),
  timerOverride: z
    .number()
    .int()
    .min(5)
    .max(120)
    .optional()
    .describe("Optional timer for this question in seconds (5 to 120). Overrides the quiz default."),
};

interface QuestionInput {
  text: string;
  options: string[];
  correctIndex: number;
  timerOverride?: number;
}

async function encryptInput({ timerOverride, ...question }: QuestionInput, encryptionKey: string) {
  if (question.correctIndex >= question.options.length) {
    throw new Error(
      `correctIndex ${question.correctIndex} does not exist in "${question.text}", which has ${question.options.length} options`,
    );
  }
  return { ...(await encryptQuestion(question, encryptionKey)), timerOverride };
}

const ENCRYPTION_NOTE =
  "This server reads the quiz and its key, encrypts the quiz, and then stores it. " +
  "A quiz that is created in the browser is end-to-end encrypted, a quiz created with this tool is not.";

// The handler does not look at the path. This folder gives the public URL /api/mcp/mcp.
const handler = createMcpHandler(
  (server) => {
    // --- create_quiz ---
    server.registerTool(
      "create_quiz",
      {
        description:
          "Create a new quiz with questions. Returns an admin URL that contains " +
          "the admin token and encryption key. Save this URL to manage the quiz later. " +
          "Also returns a participant URL to share with players. " +
          "The quiz starts in draft state. Open the admin URL in a browser to open the lobby. " +
          ENCRYPTION_NOTE,
        inputSchema: z.object({
          title: z.string().min(1).max(200).describe("The quiz title."),
          description: z
            .string()
            .max(500)
            .default("")
            .describe("Optional notes for the host."),
          questions: z
            .array(z.object(questionFields))
            .min(1)
            .max(MAX_QUESTIONS)
            .describe(`Array of questions (1 to ${MAX_QUESTIONS}).`),
          timerSeconds: z
            .number()
            .int()
            .min(0)
            .max(120)
            .default(0)
            .describe("Default timer per question in seconds. Default: 0 (no timer)."),
          expirationHours: z
            .number()
            .int()
            .min(0)
            .max(168)
            .default(168)
            .describe(
              "Hours until the quiz is deleted (1 to 168). Default: 168. " +
                "0 = never, the quiz stays until the host deletes it.",
            ),
          scoringEnabled: z
            .boolean()
            .default(true)
            .describe("Whether to show scores (points per question) to participants. Default: true."),
          leaderboardEnabled: z
            .boolean()
            .default(true)
            .describe(
              "Whether to show the leaderboard and podium to participants. Needs scoring. Default: true.",
            ),
        }),
      },
      ({
        title,
        description,
        questions,
        timerSeconds,
        expirationHours,
        scoringEnabled,
        leaderboardEnabled,
      }) =>
        respond("create quiz", async () => {
          const encryptionKey = await generateEncryptionKey();
          const caller = await getCaller();
          const metadata: DecryptedQuizData = { title, description };

          const { quiz, adminToken } = await caller.quiz.create({
            encryptedData: await encryptData(metadata, encryptionKey),
            timerSeconds,
            expirationHours,
            scoringEnabled,
            leaderboardEnabled: scoringEnabled && leaderboardEnabled,
            questions: await Promise.all(questions.map((q) => encryptInput(q, encryptionKey))),
          });

          const quizUrl = `${await getMcpBaseUrl(5018)}/en/quiz/${quiz.id}`;

          return [
            `Quiz created successfully!`,
            ``,
            `Admin URL (save this!): ${buildKeyLink(`${quizUrl}/admin`, { key: encryptionKey, token: adminToken })}`,
            `Participant URL (share this with players!): ${buildKeyLink(quizUrl, { key: encryptionKey })}`,
            ``,
            `Details:`,
            `- Title: ${title}`,
            `- Questions: ${questions.length}`,
            `- Timer: ${timerSeconds === 0 ? "No timer" : `${timerSeconds}s per question`}`,
            `- Scoring: ${quiz.scoringEnabled ? "Enabled" : "Disabled"}`,
            `- Leaderboard: ${quiz.leaderboardEnabled ? "Enabled" : "Disabled"}`,
            `- Expires: ${quiz.expiresAt || "Never"}`,
            ``,
            `IMPORTANT: The admin URL above contains the encryption key and admin ` +
              `token. Save it to manage this quiz later. Without it, you cannot ` +
              `edit or control the quiz.`,
          ];
        }),
    );

    // --- get_quiz ---
    server.registerTool(
      "get_quiz",
      {
        description:
          "Get the full details of a quiz including all decrypted questions. " +
          "Requires the admin URL returned during creation.",
        inputSchema: z.object({ adminUrl: adminUrlField }),
      },
      ({ adminUrl }) =>
        respond("get quiz", async () => {
          const { quizId, adminToken, encryptionKey } = parseAdminUrl(adminUrl);
          const caller = await getCaller();

          const [quiz, participants, { questions: encryptedQuestions }] = await Promise.all([
            caller.quiz.get({ quizId }),
            caller.quiz.getParticipants({ quizId }),
            caller.quiz.getQuestions({ quizId, adminToken }),
          ]);
          const [metadata, questions] = await Promise.all([
            decryptData<DecryptedQuizData>(quiz.encryptedData, encryptionKey),
            Promise.all(
              encryptedQuestions.map(async (q) => ({
                ...(await decryptQuestion(q, encryptionKey)),
                index: q.index,
                timerOverride: q.timerOverride,
              })),
            ),
          ]);

          const participantUrl = buildKeyLink(`${await getMcpBaseUrl(5018)}/en/quiz/${quizId}`, {
            key: encryptionKey,
          });

          return [
            `Quiz: ${metadata.title}`,
            metadata.description ? `Description: ${metadata.description}` : null,
            ``,
            `State: ${quiz.state}`,
            `Participant URL: ${participantUrl}`,
            `Admin URL: ${adminUrl}`,
            `Timer: ${quiz.timerSeconds === 0 ? "No timer" : `${quiz.timerSeconds}s`}`,
            `Scoring: ${quiz.scoringEnabled ? "Enabled" : "Disabled"}`,
            `Leaderboard: ${quiz.leaderboardEnabled ? "Enabled" : "Disabled"}`,
            `Participants: ${participants.length}`,
            participants.length > 0
              ? `  ${participants.map((p) => p.nickname).join(", ")}`
              : null,
            `Expires: ${quiz.expiresAt || "Never"}`,
            ``,
            `Questions (${questions.length}):`,
            ...questions.flatMap((q) => [
              ``,
              `  ${q.index + 1}. ${q.text}${q.timerOverride ? ` (timer: ${q.timerOverride}s)` : ""}`,
              ...q.options.map(
                (option, i) =>
                  `     ${i === q.correctIndex ? "✓" : " "} ${getOptionLabel(i)}) ${option}`,
              ),
            ]),
          ];
        }),
    );

    // --- add_question ---
    server.registerTool(
      "add_question",
      {
        description:
          "Add a single new question to an existing quiz (must be in draft state). " +
          "For adding or editing 2+ questions at once, use upsert_questions instead. " +
          "Requires the admin URL.",
        inputSchema: z.object({ adminUrl: adminUrlField, ...questionFields }),
      },
      ({ adminUrl, ...question }) =>
        respond("add question", async () => {
          const { quizId, adminToken, encryptionKey } = parseAdminUrl(adminUrl);
          const caller = await getCaller();
          const { index } = await caller.quiz.addQuestion({
            quizId,
            adminToken,
            ...(await encryptInput(question, encryptionKey)),
          });
          return [
            `Question added at index ${index} (question #${index + 1}).`,
            ``,
            `Admin URL: ${adminUrl}`,
          ];
        }),
    );

    // --- update_question ---
    server.registerTool(
      "update_question",
      {
        description:
          "Update a single existing question in a quiz (must be in draft state). " +
          "For adding or editing 2+ questions at once, use upsert_questions instead. " +
          "Requires the admin URL.",
        inputSchema: z.object({ adminUrl: adminUrlField, index: indexField, ...questionFields }),
      },
      ({ adminUrl, index, ...question }) =>
        respond("update question", async () => {
          const { quizId, adminToken, encryptionKey } = parseAdminUrl(adminUrl);
          const caller = await getCaller();
          await caller.quiz.updateQuestion({
            quizId,
            adminToken,
            index,
            ...(await encryptInput(question, encryptionKey)),
          });
          return [`Question #${index + 1} updated successfully.`, ``, `Admin URL: ${adminUrl}`];
        }),
    );

    // --- remove_question ---
    server.registerTool(
      "remove_question",
      {
        description:
          "Remove a question from a quiz (must be in draft state). " +
          "Remaining questions are re-indexed. Requires the admin URL.",
        inputSchema: z.object({ adminUrl: adminUrlField, index: indexField }),
      },
      ({ adminUrl, index }) =>
        respond("remove question", async () => {
          const { quizId, adminToken } = parseAdminUrl(adminUrl);
          const caller = await getCaller();
          const { newCount } = await caller.quiz.removeQuestion({ quizId, adminToken, index });
          return [
            `Question #${index + 1} removed. Quiz now has ${newCount} question(s).`,
            ``,
            `Admin URL: ${adminUrl}`,
          ];
        }),
    );

    // --- upsert_questions ---
    server.registerTool(
      "upsert_questions",
      {
        description:
          "Bulk add and/or update multiple questions in a single operation. " +
          "Use this when adding or editing more than 1 question. " +
          "Questions with an index are updates. Questions without an index are appended as new. " +
          "Requires the admin URL.",
        inputSchema: z.object({
          adminUrl: adminUrlField,
          questions: z
            .array(
              z.object({
                index: indexField
                  .optional()
                  .describe(
                    "0-based index of an existing question to update. " +
                      "Omit to append as a new question.",
                  ),
                ...questionFields,
              }),
            )
            .min(1)
            .max(MAX_QUESTIONS)
            .describe(
              "Array of questions to add or update. " +
                "Include 'index' to update an existing question, omit it to append a new one.",
            ),
        }),
      },
      ({ adminUrl, questions }) =>
        respond("upsert questions", async () => {
          const { quizId, adminToken, encryptionKey } = parseAdminUrl(adminUrl);
          const caller = await getCaller();
          const result = await caller.quiz.upsertQuestions({
            quizId,
            adminToken,
            questions: await Promise.all(
              questions.map(async ({ index, ...question }) => ({
                index,
                ...(await encryptInput(question, encryptionKey)),
              })),
            ),
          });
          return [
            `Upserted ${questions.length} question(s):`,
            `- Updated: ${result.updatedCount}`,
            `- Added: ${result.addedCount}`,
            `- Total questions: ${result.totalCount}`,
            ``,
            `Admin URL: ${adminUrl}`,
          ];
        }),
    );

    // --- delete_quiz ---
    server.registerTool(
      "delete_quiz",
      {
        description:
          "Permanently delete a quiz and all its data. This cannot be undone. " +
          "Requires the admin URL.",
        inputSchema: z.object({ adminUrl: adminUrlField }),
      },
      ({ adminUrl }) =>
        respond("delete quiz", async () => {
          const { quizId, adminToken } = parseAdminUrl(adminUrl);
          const caller = await getCaller();
          await caller.quiz.delete({ quizId, adminToken });
          return [`Quiz deleted successfully. All data has been permanently removed.`];
        }),
    );
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

export { handler as GET, handler as POST, handler as DELETE };
