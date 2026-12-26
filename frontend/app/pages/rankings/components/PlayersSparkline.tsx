import { lazy, Suspense } from "react"
import type { ServerStatsById } from "@/pages/home/hooks/usePageServerStats"
import { MiniChartSkeleton } from "@/pages/home/components/MiniChartSkeleton"

const MiniChart = lazy(() => import("@/pages/home/components/MiniChart").then((m) => ({ default: m.MiniChart })))

interface PlayersSparklineProps {
    serverId: number
    statsById: ServerStatsById
    height: number
}

/** Players over the last 24 hours. */
export function PlayersSparkline({ serverId, statsById, height }: PlayersSparklineProps) {
    const stats = statsById.has(serverId) ? (statsById.get(serverId) ?? []) : undefined

    return (
        <div style={{ height }} className="overflow-hidden">
            <Suspense fallback={<MiniChartSkeleton />}>
                <MiniChart data={stats} height={height} />
            </Suspense>
        </div>
    )
}
