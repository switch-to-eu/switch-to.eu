import { createSecureI18nProxy } from "@switch-to-eu/i18n/secure-proxy";

import { headerOptions } from "./config/security-headers";

export default createSecureI18nProxy(headerOptions);

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/rpc`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  // Result pages have a dot in the scanned domain, so they are listed here.
  // Name the locales: `/rpc/domain/…` must not match.
  matcher: ["/((?!api|rpc|_next|_vercel|.*\\..*).*)", "/domain/:path*", "/:locale(en|nl|pt)/domain/:path*"],
};
