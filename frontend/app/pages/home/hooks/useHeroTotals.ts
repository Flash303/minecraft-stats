import { useEffect, useMemo, useState } from "react"
import type { Server } from "@/core/lib/api"

// Animated counter hook (module-level to comply with React rules of hooks).
// SSR-safe: the counter always starts at 0 (matching the server HTML) and the
// `prefers-reduced-motion` preference is only read inside the effect; otherwise
// the first client render diverges from SSR -> hydration error #418.
function useAnimatedCount(target: number, duration = 1200) {
    const [prevTarget, setPrevTarget] = useState(target)
    const [count, setCount] = useState(0)
    if (prevTarget !== target) {
        setPrevTarget(target)
        setCount(0)
    }
    useEffect(() => {
        if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            // Sync on mount (no divergent server render: SSR and the first
            // client render both start from 0).
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setCount(target)
            return
        }
        if (target === 0) return
        let start = 0
        const step = target / (duration / 16)
        const timer = setInterval(() => {
            start += step
            if (start >= target) {
                setCount(target)
                clearInterval(timer)
            } else {
                setCount(Math.floor(start))
            }
        }, 16)
        return () => clearInterval(timer)
    }, [target, duration])
    return count
}

export interface HeroTotals {
    servers: number
    online: number
    players: number
}

/** The three headline numbers of the home page, counting up from 0. */
export function useHeroTotals(servers: Server[]): HeroTotals {
    // Memoized: the animated counters cause ~60 re-renders/s during the intro,
    // so the list must not be re-filtered/reduced on every frame.
    const totals = useMemo(() => {
        const visible = servers.filter(s => s.hidden !== true)
        const online = visible.filter(s => s.last_status === "online")
        return {
            servers: visible.length,
            online: online.length,
            players: online.reduce((sum, s) => sum + (s.last_connected ?? 0), 0),
        }
    }, [servers])

    return {
        servers: useAnimatedCount(totals.servers),
        online: useAnimatedCount(totals.online),
        players: useAnimatedCount(totals.players),
    }
}
