import { NextRequest } from "next/server";
import { nonceSecurityHeaders } from "@switch-to-eu/security-headers/nonce";
import type { SecurityHeaderOptions } from "@switch-to-eu/security-headers";

import { createI18nMiddleware } from "./proxy";

/**
 * The locale proxy with the security headers of the app. Each response gets a
 * new nonce. Next reads it from the request headers for its own scripts, so
 * each page of the app must render dynamically.
 */
export function createSecureI18nProxy(headerOptions: SecurityHeaderOptions) {
  const handleLocale = createI18nMiddleware();

  return function proxy(request: NextRequest) {
    const { requestHeaders, headers } = nonceSecurityHeaders(
      request,
      headerOptions,
    );
    // next-intl forwards the headers of the request that it gets.
    const response = handleLocale(
      new NextRequest(request, { headers: requestHeaders }),
    );
    headers.forEach((value, key) => response.headers.set(key, value));
    return response;
  };
}
