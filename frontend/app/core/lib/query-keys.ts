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
 * Home mini-chart stats, cached per server id (see `usePageServerStats`).
 * Prefixed by `SERVERS_QUERY_KEY` so invalidating the list also clears it.
 */
export const SERVERS_STATS_QUERY_KEY = [...SERVERS_QUERY_KEY, "stats"] as const

/**
 * Requests filling `SERVERS_STATS_QUERY_KEY` (`include_stats=true&ids=...`).
 * The full key is `[..., sortedMissingIds]`. Deliberately NOT under
 * `SERVERS_QUERY_KEY`: clearing the stats cache is what triggers them again.
 */
export const SERVERS_STATS_FETCH_QUERY_KEY = ["servers-stats-fetch"] as const

/**
 * Ctrl+K search cache prefix.
 * The full key is `[..., refreshCounter]`; prefix invalidation (without
 * `exact: true`) covers every generation.
 */
export const SERVERS_SEARCH_QUERY_KEY = ["servers-search"] as const
