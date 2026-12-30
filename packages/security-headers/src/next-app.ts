import {
  securityHeaders,
  type SecurityHeaderOptions,
  type SecurityHeaderRule,
} from "./headers";

/** The part of the app environment that decides the headers of a run. */
interface HeaderEnv {
  NODE_ENV: string;
  /** Vercel sets this to "1". */
  VERCEL?: string;
}

/**
 * The header options of this run.
 *
 * Only Vercel is certain to use HTTPS. A local production build runs on
 * http://localhost, so it gets no HSTS and no upgrade-insecure-requests. Do not
 * use VERCEL_ENV here: the `prod` script of the website sets it on localhost.
 */
export function runHeaderOptions(
  env: HeaderEnv,
  sources: SecurityHeaderOptions = {},
): SecurityHeaderOptions {
  return {
    ...sources,
    scriptSrc: [
      ...(sources.scriptSrc ?? []),
      // React uses eval for its error messages in development.
      ...(env.NODE_ENV === "development" ? ["'unsafe-eval'"] : []),
    ],
    production: env.VERCEL === "1",
  };
}

/** The paths that the proxy matcher of the tools skips: API, build files and files with a dot. */
export const PATHS_WITHOUT_PROXY =
  "/:path((?:api|trpc|_next|_vercel).*|.*\\..*)";

/**
 * The headers for the paths that the proxy skips. Such a response has no nonce,
 * so the inline scripts of a static "not found" page need 'unsafe-inline'.
 *
 * Do not let `source` match a path of the proxy. On Vercel, a CSP from the Next
 * config removes the nonce of the proxy.
 */
export function headersWithoutProxy(
  options: SecurityHeaderOptions,
  source = PATHS_WITHOUT_PROXY,
): SecurityHeaderRule[] {
  return securityHeaders({
    ...options,
    source,
    scriptSrc: [...(options.scriptSrc ?? []), "'unsafe-inline'"],
  });
}
