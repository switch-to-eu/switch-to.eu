import { accessOc, publicAccess, type } from "@switch-to-eu/rpc/contract";
import { routing } from "@switch-to-eu/i18n/routing";
import { z } from "zod";

import type { SearchResult } from "@/lib/types";

const TYPES = ["service", "guide", "category"] as const;

export const contract = {
  search: accessOc
    .meta(publicAccess.readWithoutLimit("The content of the website is public."))
    .input(
      z.object({
        query: z.string().trim().min(1).max(200),
        locale: z.enum(routing.locales),
        region: z.enum(["eu", "non-eu"]).optional(),
        types: z.array(z.enum(TYPES)).default([...TYPES]),
      }),
    )
    .output(type<SearchResult[]>()),
};
