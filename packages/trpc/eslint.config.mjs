import { config } from "@switch-to-eu/eslint-config/base";
import { repoConfig } from "@switch-to-eu/eslint-config/repo";

export default [
  ...config,
  ...repoConfig,
  {
    languageOptions: {
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
];
