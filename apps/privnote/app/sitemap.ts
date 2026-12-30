import { createSitemap } from "@switch-to-eu/i18n/seo";
import { env } from "../src/env";

const baseUrl = env.NEXT_PUBLIC_URL;

export default function sitemap() {
  return createSitemap(baseUrl, ["", "/create", "/mcp", "/privacy"]);
}
