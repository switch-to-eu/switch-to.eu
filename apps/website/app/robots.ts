import type { MetadataRoute } from "next";

import { isNonProductionDeploy } from "@/lib/indexing";
import { env } from "@/src/env";

export default function robots(): MetadataRoute.Robots {
  if (isNonProductionDeploy) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  const baseUrl = env.NEXT_PUBLIC_URL;
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/llm/", "/api/media/"],
      disallow: ["/api/", "/admin", "/admin/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
