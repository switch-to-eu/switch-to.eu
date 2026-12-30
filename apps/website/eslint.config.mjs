import { nextJsConfig } from "@switch-to-eu/eslint-config/next-js";
import { repoConfig } from "@switch-to-eu/eslint-config/repo";

export default [
  ...nextJsConfig,
  ...repoConfig,
  // Plain Node tooling that runs outside the app has no type information.
  { ignores: ["scripts/**/*.cjs"] },
  {
    languageOptions: {
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
];
