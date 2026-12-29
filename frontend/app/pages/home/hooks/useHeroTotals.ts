import { useMemo } from "react"
import type { Server } from "@/core/lib/api"

export interface HeroTotals {
    servers: number
    online: number
    players: number
}

/** The three headline numbers of the home page. */
export function useHeroTotals(servers: Server[]): HeroTotals {
    return useMemo(() => {
        const visible = servers.filter(s => s.hidden !== true)
        const online = visible.filter(s => s.last_status === "online")
        return {
            servers: visible.length,
            online: online.length,
            players: online.reduce((sum, s) => sum + (s.last_connected ?? 0), 0),
        }
    }, [servers])
}
