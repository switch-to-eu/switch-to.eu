import { createRobots } from "@switch-to-eu/i18n/seo";
import { env } from "../src/env";

const baseUrl = env.NEXT_PUBLIC_URL;

export default function robots() {
  return createRobots(baseUrl, ["/*/domain/"]);
}
