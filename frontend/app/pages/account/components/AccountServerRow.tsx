import { lazy, Suspense } from "react"
import { Bell } from "lucide-react"
import { Link } from "react-router"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Alert, Server } from "@/core/lib/api"
import { SECOND_MS } from "@/core/lib/time"
import { cn, formatNumber } from "@/core/lib/utils"
import { MiniChartSkeleton } from "@/pages/home/components/MiniChartSkeleton"
import { ServerIdentity } from "@/pages/rankings/components/ServerIdentity"
import { Button } from "@/ui/components/button"
import { GrowthBadge } from "@/ui/components/GrowthBadge"
import { RollingNumber } from "@/ui/components/RollingNumber"
import { ServerIcon } from "@/ui/components/ServerIcon"
import { RenameServerModalButton } from "./RenameServerModal"
import { ServerAlertsDialog, type AlertActions } from "./ServerAlertsDialog"

const MiniChart = lazy(() => import("@/pages/home/components/MiniChart").then((m) => ({ default: m.MiniChart })))

/** A card on small screens, a table row once the list is wide enough. */
export const SERVER_ROW_COLUMNS =
    "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 @3xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_5.5rem_6.5rem_6rem_6rem]"

interface AccountServerRowProps extends AlertActions {
    server: Server
    alerts: Alert[]
    onSuccess: () => void
}

export function AccountServerRow({ server, alerts, onSuccess, ...alertActions }: AccountServerRowProps) {
    const { t, language } = useLanguage()
    const isOnline = server.last_status === "online"

    return (
        <li className="group relative px-4 py-4 transition-colors hover:bg-muted/40 sm:px-5 @3xl:py-3">
            <div className={SERVER_ROW_COLUMNS}>
                <div className="flex min-w-0 items-center gap-3">
                    <ServerIcon serverId={server.id} className="size-11 shrink-0 rounded-xl object-cover" />
                    <ServerIdentity server={server} />
                </div>

                {/* Above the row link, to show the hovered value: it carries its own copy of the link. */}
                <Link
                    to={`/server/${server.id}`}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="relative z-10 order-3 col-span-2 @3xl:order-none @3xl:col-span-1"
                >
                    <Suspense fallback={<MiniChartSkeleton />}>
                        <MiniChart data={server.data} interactive />
                    </Suspense>
                </Link>

                <div className="order-2 flex items-center justify-end gap-2 @3xl:order-none">
                    <span className={cn("size-2 shrink-0 rounded-full", isOnline ? "bg-success" : "bg-destructive")} />
                    {isOnline ? (
                        <span className="font-display text-2xl leading-none font-extrabold text-foreground tabular-nums @3xl:text-xl">
                            <RollingNumber value={server.last_connected ?? 0} />
                        </span>
                    ) : (
                        <span className="text-sm font-semibold text-foreground">{t("common.offline")}</span>
                    )}
                </div>

                <div className="order-4 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 @3xl:contents">
                    <span className="flex justify-end">
                        <GrowthBadge growth={server.growth_30d} />
                    </span>
                    <span className="flex items-baseline gap-1.5 text-xs text-muted-foreground @3xl:flex-col @3xl:items-end @3xl:gap-0">
                        {server.peak_players != null && (
                            <>
                                <span className="@3xl:hidden">{t("profile.servers.record")}</span>
                                <span className="text-sm font-bold text-foreground tabular-nums">{formatNumber(language, server.peak_players)}</span>
                                {server.peak_date && (
                                    <span className="hidden whitespace-nowrap @3xl:block">{formatShortDate(server.peak_date, language)}</span>
                                )}
                            </>
                        )}
                    </span>
                </div>

                <div className="relative z-10 order-5 flex items-center justify-end @3xl:order-none">
                    <ServerAlertsDialog serverId={server.id} serverName={server.name} alerts={alerts} {...alertActions}>
                        <Button
                            variant="ghost"
                            title={t("profile.tabs.alerts")}
                            aria-label={`${t("profile.tabs.alerts")} (${alerts.length}) : ${server.name}`}
                            className={cn(
                                "h-11 min-w-11 cursor-pointer gap-1.5 px-0 tabular-nums has-[>svg]:px-2",
                                alerts.length > 0 ? "text-primary hover:text-primary" : "text-muted-foreground"
                            )}
                        >
                            <Bell className={cn(alerts.length > 0 && "fill-current")} />
                            {alerts.length > 0 && alerts.length}
                        </Button>
                    </ServerAlertsDialog>
                    <RenameServerModalButton server={server} onSuccess={onSuccess} />
                </div>
            </div>
        </li>
    )
}

function formatShortDate(seconds: number, language: string): string {
    return new Date(seconds * SECOND_MS).toLocaleDateString(language, { day: "numeric", month: "short", year: "numeric" })
}
