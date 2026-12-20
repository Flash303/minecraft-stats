/**
 * Shared TanStack Query keys for the server list.
 *
 * Centralized here to avoid duplicated magic strings (typos, partial renames):
 * every read/write/invalidation of these caches must go through these
 * constants.
 */

/** Global server list (home, without stats), seeded by SSR. */
export const SERVERS_QUERY_KEY = ["servers"] as const

/**
 * Mini-chart stats of the servers shown on the current home page
 * (`include_stats=true&ids=...`). The full key is `[..., ...sortedIds]`.
 * Prefixed by `SERVERS_QUERY_KEY` so invalidating the list also refreshes it.
 */
export const SERVERS_STATS_QUERY_KEY = [...SERVERS_QUERY_KEY, "stats"] as const

/**
 * Ctrl+K search cache prefix.
 * The full key is `[..., refreshCounter]`; prefix invalidation (without
 * `exact: true`) covers every generation.
 */
export const SERVERS_SEARCH_QUERY_KEY = ["servers-search"] as const
