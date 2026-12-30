import { config } from "./base.js";

const ownFiles = ["env-exceptions.js", "eslint.config.mjs", "repo.mjs"];

// The kit owns and checks all other files in this package.
export default [
  ...config,
  { ignores: ["**/*", ...ownFiles.map((file) => `!${file}`)] },
];
