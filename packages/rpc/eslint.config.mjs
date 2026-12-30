import { config } from "@switch-to-eu/eslint-config/base";
import { orpcConfig } from "@switch-to-eu/eslint-config/orpc";
import { repoConfig } from "@switch-to-eu/eslint-config/repo";

export default [
  ...config,
  ...repoConfig,
  ...orpcConfig(),
  {
    languageOptions: {
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
];
