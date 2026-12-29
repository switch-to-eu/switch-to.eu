import { z } from "zod";

export const EXPIRY_OPTIONS = ["5m", "30m", "1h", "24h", "7d"] as const;

export const MAX_NOTE_LENGTH = 50_000;

export type ValidationMessages = {
  required: string;
  maxLength: string;
  termsRequired: string;
};

export const createNoteSchema = (v: ValidationMessages) =>
  z.object({
    content: z
      .string()
      .max(MAX_NOTE_LENGTH, v.maxLength)
      .refine((val) => val.trim().length > 0, v.required),
    expiry: z.enum(EXPIRY_OPTIONS),
    burnAfterReading: z.boolean(),
    password: z.string().optional().or(z.literal("")),
    termsAccepted: z.boolean().refine((val) => val === true, {
      message: v.termsRequired,
    }),
  });

export type CreateNoteFormData = z.infer<ReturnType<typeof createNoteSchema>>;
