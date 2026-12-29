import { envExceptions } from "./env-exceptions.js";
import { envExceptionConfig } from "./env-policy.js";

/**
 * The rules of this repository only.
 * @type {import("eslint").Linter.Config[]}
 */
export const localRules = [];

/** @type {import("eslint").Linter.Config[]} */
const exceptions = envExceptionConfig(envExceptions);

export const repoConfig = [...localRules, ...exceptions];
