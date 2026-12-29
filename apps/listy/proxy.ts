import { createSecureI18nProxy } from "@switch-to-eu/i18n/secure-proxy";

import { headerOptions } from "./config/security-headers";

export default createSecureI18nProxy(headerOptions);

export const config = {
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)",],
};
