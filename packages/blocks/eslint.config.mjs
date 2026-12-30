import { nextJsConfig } from "@switch-to-eu/eslint-config/next-js";
import { repoConfig } from "@switch-to-eu/eslint-config/repo";

export default [
  ...nextJsConfig,
  ...repoConfig,
  {
    languageOptions: {
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
];
