import { useCallback, useMemo } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@clerk/react"
import { fetchServers, type ServerRecord } from "@/core/lib/api"
import { SERVERS_STATS_FETCH_QUERY_KEY, SERVERS_STATS_QUERY_KEY } from "@/core/lib/query-keys"
import { useDebouncedValue } from "@/core/hooks/useDebouncedValue"

/** Mini-chart stats by server id; `null` = fetched, but the server has no stats. */
export type ServerStatsById = ReadonlyMap<number, ServerRecord[] | null>

const EMPTY_STATS: ServerStatsById = new Map()

/**
 * Mini-chart stats of the servers displayed on the home page.
 *
 * Stats are cached PER SERVER and kept until a refresh: changing page, sort
 * or filters only requests the servers whose stats are not known yet
 * (`include_stats=true&ids=...`), which keeps the request count low (rate
 * limit) and mirrors the former "one fetch, then Refresh" behavior.
 *
 * The cache is a query (`SERVERS_STATS_QUERY_KEY`) whose `queryFn` returns an
 * empty map: refetching or invalidating it (refresh button,
 * `useInvalidateServers`) clears every stat, and the displayed servers are
 * then fetched again.
 */
export function usePageServerStats(serverIds: readonly number[]) {
    const queryClient = useQueryClient()
    const { getToken, isSignedIn, isLoaded } = useAuth()

    const { data: statsById = EMPTY_STATS, refetch: resetStats } = useQuery<ServerStatsById>({
        queryKey: SERVERS_STATS_QUERY_KEY,
        queryFn: () => new Map(),
        initialData: () => new Map(),
        staleTime: Infinity,
    })

    // Debounced so typing in the search bar does not fire one request per keystroke.
    const idsKey = useDebouncedValue(serverIds.join(","), 250)

    // Sorted -> stable key whatever the display order.
    const missingIdsKey = useMemo(
        () =>
            idsKey
                .split(",")
                .filter(Boolean)
                .map(Number)
                .filter((id) => !statsById.has(id))
                .sort((a, b) => a - b)
                .join(","),
        [idsKey, statsById]
    )

    const { isFetching } = useQuery({
        queryKey: [...SERVERS_STATS_FETCH_QUERY_KEY, missingIdsKey],
        queryFn: async () => {
            const ids = missingIdsKey.split(",").map(Number)
            const token = isLoaded && isSignedIn ? await getToken() : undefined
            const servers = await fetchServers(token ?? undefined, true, null, ids)

            const fetched = new Map(servers.map((s) => [s.id, s.data ?? null]))
            queryClient.setQueryData<ServerStatsById>(SERVERS_STATS_QUERY_KEY, (prev) => {
                const next = new Map(prev)
                // Every requested id is marked, even without stats, so it is not requested again.
                for (const id of ids) next.set(id, fetched.get(id) ?? null)
                return next
            })
            return true
        },
        enabled: isLoaded && missingIdsKey.length > 0,
        // This query only fills the per-server cache above: never keep it
        // (nor treat it as fresh), otherwise after a refresh the same ids
        // would hit the finished query and not be fetched again.
        staleTime: 0,
        gcTime: 0,
    })

    const refresh = useCallback(() => resetStats(), [resetStats])

    return { statsById, isFetching, refresh }
}
