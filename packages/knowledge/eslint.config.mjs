import { config } from "@switch-to-eu/eslint-config/base";
import { repoConfig } from "@switch-to-eu/eslint-config/repo";

export default [
  ...config,
  ...repoConfig,
  // The explorer UI is plain browser JavaScript, so the typed Node rules do not apply.
  { ignores: ["src/explore/public/**"] },
  {
    languageOptions: {
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
];
