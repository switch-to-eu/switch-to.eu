import { z } from "zod";
import { isComplete } from "@/lib/questions";

export type ValidationMessages = {
  required: string;
  maxLength: string;
};

const editableQuestionSchema = z.object({
  id: z.string(),
  text: z.string(),
  options: z.array(z.string()),
  correctIndex: z.number().int(),
  timerOverride: z.number().int().optional(),
});

export const createQuizFormSchema = (v: ValidationMessages) =>
  z.object({
    title: z.string().trim().min(1, v.required).max(200, v.maxLength),
    description: z.string().trim().max(500, v.maxLength),
    // The editor shows what is missing in each question
    questions: z.array(editableQuestionSchema.refine(isComplete)).min(1),
    timerSeconds: z.number().min(0).max(120),
    expirationHours: z.number().min(0).max(168),
    scoringEnabled: z.boolean(),
    leaderboardEnabled: z.boolean(),
  });

export type QuizFormData = z.infer<ReturnType<typeof createQuizFormSchema>>;
