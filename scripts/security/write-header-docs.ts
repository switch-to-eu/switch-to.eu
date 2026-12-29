/** Write docs/security-headers/<app>.json for each app. Run: pnpm headers:docs */
import { writeSecurityHeaderDocs } from "../../packages/security-headers/src/docs";
import { productionHeaderOptions as keepfocus } from "../../apps/keepfocus/config/security-headers";
import { productionHeaderOptions as listy } from "../../apps/listy/config/security-headers";
import { productionHeaderOptions as plotty } from "../../apps/plotty/config/security-headers";
import { productionHeaderOptions as privnote } from "../../apps/privnote/config/security-headers";
import { productionHeaderOptions as quiz } from "../../apps/quiz/config/security-headers";
import { productionHeaderOptions as websiteTool } from "../../apps/website-tool/config/security-headers";
import { productionHeaderOptions as website } from "../../apps/website/config/security-headers";

const apps = {
  keepfocus,
  listy,
  plotty,
  privnote,
  quiz,
  "website-tool": websiteTool,
  website,
};

for (const [app, options] of Object.entries(apps))
  writeSecurityHeaderDocs(`docs/security-headers/${app}.json`, options);
