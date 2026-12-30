import { nextJsConfig } from "@switch-to-eu/eslint-config/next-js";
import { orpcConfig } from "@switch-to-eu/eslint-config/orpc";
import { repoConfig } from "@switch-to-eu/eslint-config/repo";

export default [
  ...nextJsConfig,
  ...repoConfig,
  ...orpcConfig(),
  {
    languageOptions: {
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
];
