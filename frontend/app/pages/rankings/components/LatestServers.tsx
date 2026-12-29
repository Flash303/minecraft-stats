import { useMemo } from "react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Server } from "@/core/lib/api"
import { formatScore } from "@/core/lib/rankings"
import type { ServerStatsById } from "@/pages/home/hooks/usePageServerStats"
import { ServerIcon } from "@/ui/components/ServerIcon"
import { TaxonomyBadges } from "@/ui/components/TaxonomyBadges"
import { PlayersSparkline } from "./PlayersSparkline"
import { ServerIdentity } from "./ServerIdentity"

interface LatestServersProps {
    servers: Server[]
    statsById: ServerStatsById
}

/** A timeline: the servers added on the same day are grouped together. */
export function LatestServers({ servers, statsById }: LatestServersProps) {
    const { language } = useLanguage()
    const days = useMemo(() => {
        const byDay = new Map<string, Server[]>()
        for (const server of servers) {
            const day = formatScore(server, "latest", language)
            byDay.set(day, [...(byDay.get(day) ?? []), server])
        }
        return [...byDay]
    }, [servers, language])

    return (
        <ol className="ms-1.5 space-y-8 border-s-2 border-border">
            {days.map(([day, added]) => (
                <li key={day} className="relative ps-6 sm:ps-8">
                    <span
                        aria-hidden="true"
                        className="absolute -start-[7px] top-1.5 size-3 rounded-full bg-primary ring-4 ring-background"
                    />
                    <h2 className="mb-3 text-lg font-bold text-foreground">{day}</h2>
                    <ul className="grid gap-3 md:grid-cols-2">
                        {added.map((server) => (
                            <li
                                key={server.id}
                                className="group relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border bg-card shadow-card p-4 transition-colors hover:border-primary/60"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <ServerIcon serverId={server.id} className="size-10 shrink-0 rounded-lg object-cover" />
                                    <ServerIdentity server={server} showPlayers />
                                </div>
                                <PlayersSparkline serverId={server.id} statsById={statsById} height={36} />
                                <TaxonomyBadges categories={server.categories} maxCategories={3} />
                            </li>
                        ))}
                    </ul>
                </li>
            ))}
        </ol>
    )
}
