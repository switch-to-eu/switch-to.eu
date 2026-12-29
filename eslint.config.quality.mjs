import { qualityConfig } from "./packages/eslint-config/quality.js";
import { localRules } from "./packages/eslint-config/repo.mjs";

export default [...qualityConfig, ...localRules];
