import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Server } from "@/core/lib/api"
import { formatScore, getScore, type Ranking } from "@/core/lib/rankings"
import { SECOND_MS } from "@/core/lib/time"
import { cn, formatDate } from "@/core/lib/utils"
import type { ServerStatsById } from "@/pages/home/hooks/usePageServerStats"
import { ServerMotd } from "@/pages/server-detail/components/ServerMotd"
import { Taupi } from "@/ui/components/Taupi"
import { ServerIcon } from "@/ui/components/ServerIcon"
import { PlayersSparkline } from "./PlayersSparkline"
import { ServerIdentity } from "./ServerIdentity"

const COLUMNS =
    "grid grid-cols-[1.75rem_2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-4 md:grid-cols-[2rem_2.5rem_minmax(0,14rem)_minmax(0,1fr)_8rem_7rem]"

const UNIT_KEYS: Record<Exclude<Ranking, "latest">, string> = {
    rising: "rankings.over7Days",
    players: "common.players",
    gems: "rankings.over30Days",
    records: "common.players",
}

interface RankingChartProps {
    servers: Server[]
    ranking: Exclude<Ranking, "latest">
    statsById: ServerStatsById
    leaderMotd: Server["last_motd"]
}

/** The ranking drawn as a bar chart: every bar is relative to the leader. */
export function RankingChart({ servers, ranking, statsById, leaderMotd }: RankingChartProps) {
    const { t, language } = useLanguage()
    const topScore = getScore(servers[0], ranking) || 1

    return (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
            <div className={cn(COLUMNS, "border-b px-4 py-2.5 text-xs font-semibold text-muted-foreground sm:px-5")}>
                <span className="col-span-2 col-start-2">{t("rankings.server")}</span>
                <span className="hidden text-center md:col-start-5 md:block">{t("serverDetail.last24Hours")}</span>
                {/* The unit is written in lower case elsewhere ("1 200 players"). */}
                <span className="col-start-4 block text-end first-letter:uppercase md:col-start-6">{t(UNIT_KEYS[ranking])}</span>
            </div>
            <ol className="divide-y">
                {servers.map((server, index) => {
                    const isLeader = index === 0
                    const percent = ((getScore(server, ranking) ?? 0) / topScore) * 100
                    return (
                        <li
                            key={server.id}
                            className={cn(
                                "group relative px-4 transition-colors hover:bg-muted/40 sm:px-5",
                                isLeader ? "bg-muted/50 py-5" : "py-3"
                            )}
                        >
                            <div className={COLUMNS}>
                                <span className="text-center text-sm font-semibold text-muted-foreground tabular-nums">{index + 1}</span>
                                <ServerIcon
                                    serverId={server.id}
                                    loading={index < 8 ? "eager" : "lazy"}
                                    className="size-10 rounded-lg object-cover"
                                />
                                <ServerIdentity server={server} />
                                <div
                                    aria-hidden="true"
                                    className={cn(
                                        "relative order-last col-span-3 col-start-2 flex items-center md:order-none md:col-span-1 md:col-start-auto md:mt-0",
                                        isLeader ? "mt-10" : "mt-2"
                                    )}
                                >
                                    {/* The bar of the leader rises into Taupi. */}
                                    {isLeader && <Taupi mood="first" className="absolute end-4 bottom-1/2 mb-1 w-11" />}
                                    <div
                                        style={{ width: `${percent}%` }}
                                        className={cn("min-w-2 shrink-0 rounded-full bg-chart-1", isLeader ? "h-4" : "h-2.5")}
                                    />
                                    {/* Thin track up to the leader's score. */}
                                    <div className="h-0.5 flex-1 rounded-e-full bg-chart-1/35" />
                                </div>
                                <div className="hidden md:block">
                                    {!isLeader && <PlayersSparkline serverId={server.id} statsById={statsById} height={36} />}
                                </div>
                                <div className="flex flex-col items-end text-end">
                                    <span
                                        dir="ltr"
                                        className={cn("font-display font-extrabold text-foreground tabular-nums", isLeader ? "text-3xl" : "text-lg")}
                                    >
                                        {formatScore(server, ranking, language)}
                                    </span>
                                    {ranking === "records" && server.peak_date && (
                                        <span className="text-2xs text-muted-foreground">
                                            {formatDate(server.peak_date * SECOND_MS, language)}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {isLeader && (
                                <div className="mt-5 grid items-center gap-5 lg:grid-cols-[auto_minmax(0,1fr)]">
                                    {/* Above the row link: the MOTD scrolls sideways on small screens. */}
                                    <div className="relative z-10 min-w-0">
                                        <ServerMotd server={{ ...server, last_motd: leaderMotd }} t={t} />
                                    </div>
                                    <PlayersSparkline serverId={server.id} statsById={statsById} height={72} />
                                </div>
                            )}
                        </li>
                    )
                })}
            </ol>
        </div>
    )
}
