import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useAuth } from "@clerk/react"
import { fetchPeakHours } from "@/core/lib/api"
import { toLocalHours } from "@/core/lib/peakHours"
import { PEAK_HOURS_QUERY_KEY } from "@/core/lib/query-keys"
import { HOUR_MS } from "@/core/lib/time"

export function usePeakHours(serverId: number) {
    const { getToken, isLoaded, isSignedIn } = useAuth()

    const { data } = useQuery({
        queryKey: [...PEAK_HOURS_QUERY_KEY, serverId],
        queryFn: async () => {
            const token = isLoaded && isSignedIn ? await getToken() : undefined
            return fetchPeakHours(serverId, token ?? undefined)
        },
        staleTime: HOUR_MS
    })

    return useMemo(() => data ? toLocalHours(data, new Date().getTimezoneOffset()) : null, [data])
}
