// Created by the repository kit. This repository owns this file. A kit sync never changes it.
import { defineCacheTags } from "./core/define-cache-tags";

/**
 * The server cache tags of this repository. A read names its tags with
 * `cacheTag`, and a write expires them with `revalidateTag`. Both import the
 * names from here. For example:
 *
 * ```ts
 * export const cacheTags = defineCacheTags({
 *   companies: "companies",
 *   company: (id: string) => `company:${id}`,
 * });
 * ```
 */
export const cacheTags = defineCacheTags({});
