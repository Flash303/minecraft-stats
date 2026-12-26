import { useEffect, useRef } from "react"
import { CalendarPlus, ChevronRight, Crown, Gem, TrendingUp, Users, type LucideIcon } from "lucide-react"
import { Link } from "react-router"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Server } from "@/core/lib/api"
import { buildRanking, formatScore, RANKINGS, rankingPath, type Ranking } from "@/core/lib/rankings"
import { cn } from "@/core/lib/utils"
import { ServerIcon } from "@/ui/components/ServerIcon"

const ICONS: Record<Ranking, LucideIcon> = {
    rising: TrendingUp,
    players: Users,
    gems: Gem,
    records: Crown,
    latest: CalendarPlus,
}

interface RankingSwitcherProps {
    active: Ranking
    servers: Server[] | undefined
}

/** One button per ranking, with its current leader. Scrolls sideways on small screens. */
export function RankingSwitcher({ active, servers }: RankingSwitcherProps) {
    const { t, language } = useLanguage()
    const navRef = useRef<HTMLElement | null>(null)

    useEffect(() => {
        const nav = navRef.current
        const link = nav?.querySelector<HTMLElement>("[aria-current]")
        if (nav && link) nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2
    }, [active])

    return (
        <nav
            ref={navRef}
            aria-label={t("rankings.nav")}
            className="relative flex gap-2.5 overflow-x-auto py-1.5"
        >
            {RANKINGS.map((ranking) => {
                const Icon = ICONS[ranking]
                const isActive = ranking === active
                const leader = servers && buildRanking(servers, ranking)[0]
                return (
                    <Link
                        key={ranking}
                        to={rankingPath(ranking)}
                        preventScrollReset
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                            "group flex min-w-44 flex-1 flex-col gap-3 rounded-xl border p-3.5 shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                            isActive
                                ? "border-primary bg-primary text-primary-foreground"
                                : "bg-card text-foreground hover:-translate-y-0.5 hover:border-primary/60 hover:bg-accent hover:shadow-md active:translate-y-0"
                        )}
                    >
                        <span className="flex items-center gap-2 text-sm font-bold whitespace-nowrap">
                            <Icon aria-hidden="true" className="size-4 shrink-0" />
                            {t(`rankings.${ranking}.tab`)}
                            {!isActive && (
                                <ChevronRight
                                    aria-hidden="true"
                                    className="ms-auto size-4 shrink-0 text-muted-foreground transition-all group-hover:translate-x-0.5 group-hover:text-primary"
                                />
                            )}
                        </span>
                        <span className="flex h-9 min-w-0 items-center gap-2.5">
                            {leader && (
                                <>
                                    <ServerIcon serverId={leader.id} className="size-8 shrink-0 rounded-md object-cover" />
                                    <span className="flex min-w-0 flex-col">
                                        <span className="truncate text-sm font-semibold">{leader.name}</span>
                                        <span
                                            dir="ltr"
                                            className={cn(
                                                "truncate text-xs tabular-nums",
                                                isActive ? "text-primary-foreground/80" : "text-muted-foreground"
                                            )}
                                        >
                                            {formatScore(leader, ranking, language)}
                                        </span>
                                    </span>
                                </>
                            )}
                        </span>
                    </Link>
                )
            })}
        </nav>
    )
}
