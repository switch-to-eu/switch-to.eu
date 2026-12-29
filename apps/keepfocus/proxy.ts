import { createSecureI18nProxy } from "@switch-to-eu/i18n/secure-proxy";

import { headerOptions } from "./config/security-headers";

export default createSecureI18nProxy(headerOptions);

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/trpc`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)",],
};
