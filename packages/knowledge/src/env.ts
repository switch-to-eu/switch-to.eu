import { z } from "zod";

/** The environment of the knowledge command. All keys are optional. */
export const knowledgeEnv = {
  KNOWLEDGE_TODAY: z.string().optional(),
  KNOWLEDGE_EMBED: z.string().optional(),
  KNOWLEDGE_EMBED_MODEL: z.string().optional(),
  KNOWLEDGE_EMBED_URL: z.string().optional(),
  MISTRAL_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
};

export type KnowledgeEnv = Partial<Record<keyof typeof knowledgeEnv, string>>;
