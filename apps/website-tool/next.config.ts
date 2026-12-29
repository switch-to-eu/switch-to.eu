import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { headersWithoutProxy } from "@switch-to-eu/security-headers/next-app";

import { headerOptions } from "./config/security-headers";

const withNextIntl = createNextIntlPlugin();

// The proxy also runs for the result pages, which have a dot in the domain.
const PATHS_WITHOUT_PROXY =
  "/:path((?!domain/|[^/]+/domain/)(?:(?:api|trpc|_next|_vercel).*|.*\\..*))";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  output: "standalone",
  transpilePackages: [
    "@switch-to-eu/ui",
    "@switch-to-eu/trpc",
    "@switch-to-eu/db",
    "@switch-to-eu/i18n",
    "@switch-to-eu/blocks",
    "@switch-to-eu/env",
    "@switch-to-eu/security-headers",
  ],
  // The proxy sets the headers of the pages.
  headers() {
    return headersWithoutProxy(headerOptions, PATHS_WITHOUT_PROXY);
  },
};

export default withNextIntl(nextConfig);
