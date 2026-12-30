import { accessOc, publicAccess, type } from "@switch-to-eu/rpc/contract";
import { z } from "zod";

// 50,000 characters take at most 150 KB in UTF-8, which is 200,000 in base64.
// The rest is room for the JSON escapes of quotes and line breaks.
const MAX_ENCRYPTED_LENGTH = 270_000;

const noteId = z.string().min(1).max(20);

/** SHA-256 in hex, see deriveKeyCheck in lib/crypto.ts */
const keyCheck = z.string().regex(/^[0-9a-f]{64}$/);

export const contract = {
  note: {
    create: accessOc
      .meta(publicAccess.write("Anyone can write a note.", "public"))
      .input(
        z.object({
          encryptedContent: z.string().min(1).max(MAX_ENCRYPTED_LENGTH),
          expiry: z.enum(["5m", "30m", "1h", "24h", "7d"]),
          burnAfterReading: z.boolean().default(true),
          passwordHash: z.string().max(200).optional(),
          /** 2: the hash includes the note key. Absent: plain SHA-256. */
          passwordVersion: z.literal(2).optional(),
          keyCheck: keyCheck.optional(),
        }),
      )
      .output(type<{ noteId: string; expiresAt: string; burnAfterReading: boolean }>()),

    exists: accessOc
      .meta(publicAccess.read("Anyone with the link can open a note.", "public"))
      .input(z.object({ id: noteId }))
      .output(
        type<{
          exists: boolean;
          hasPassword: boolean;
          passwordVersion: 1 | 2;
          burnAfterReading: boolean;
          expiresAt: string | null;
        }>(),
      ),

    read: accessOc
      .meta(
        publicAccess.write(
          "Anyone with the link can read a note. The handler checks the key and the password.",
          "read",
        ),
      )
      .input(
        z.object({
          id: noteId,
          passwordHash: z.string().max(200).optional(),
          keyCheck: keyCheck.optional(),
        }),
      )
      .output(
        type<{
          encryptedContent: string;
          burnAfterReading: boolean;
          destroyed: boolean;
          expiresAt: string | null;
        }>(),
      ),

    health: accessOc
      .route({ method: "GET" })
      .meta(publicAccess.read("It says only if Redis answers.", "public"))
      .output(type<{ status: string; redis: string }>()),
  },
};
