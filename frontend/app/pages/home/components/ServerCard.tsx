import { lazy, Suspense, type ReactNode } from "react"
import type { Server } from "@/core/lib/api"
const MiniChart = lazy(() => import("./MiniChart").then(m => ({ default: m.MiniChart })))
import { MiniChartSkeleton } from "./MiniChartSkeleton"
import { cn, getServerIp, resolveServerVersion } from "@/core/lib/utils"
import { useCopyServerIp } from "@/core/hooks/useCopyServerIp"
import { ServerIcon } from "@/ui/components/ServerIcon"
import { lunarLogoClass, labyLogoClass } from "@/core/lib/theme-colors"
import { Check, Copy } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { parseLegacyText } from "@/ui/motd/parser"
import { CursorTooltip } from "@/ui/motd/components/CursorTooltip"

import { LunarLogo } from "@/ui/components/LunarLogo"
import { LabyLogo } from "@/ui/components/LabyLogo"
import { GrowthBadge } from "@/ui/components/GrowthBadge"
import { RollingNumber } from "@/ui/components/RollingNumber"
import { PlatformBadge } from "@/ui/components/PlatformBadge"
import { TaxonomyBadges } from "@/ui/components/TaxonomyBadges"
import { Link } from "react-router"

interface ServerCardProps {
    server: Server
    to: string
}

export function ServerCard({ server, to }: ServerCardProps) {
    const { t } = useLanguage()
    const { copied, copy } = useCopyServerIp(server.ip, server.port, server.type)

    const isOnline = server.last_status === "online"
    const isOffline = server.last_status === "offline"

    const { displayIp } = getServerIp(server.ip, server.port, server.type)

    const displayVersion = resolveServerVersion(server.last_version, server.last_protocol_version, server.type)
    
    const labyInfo = server.client_infos?.laby;
    const lunarInfo = server.client_infos?.lunar;

    return (
        <div className="relative flex w-full flex-col justify-between gap-2 rounded-2xl border bg-card shadow-card p-5 min-h-[185px] h-full transition-colors group hover:border-primary/60">
            {/* Top row: Favicon, Name, IP address, and Player/Status */}
            <div className="flex flex-row gap-4 w-full min-w-0 items-start">
                {/* Favicon */}
                <div className="relative flex-shrink-0">
                    <ServerIcon
                        serverId={server.id}
                        alt={t("alt.serverLogo", { name: server.name })}
                        className="size-12 rounded-xl object-cover"
                    />
                </div>

                {/* Name & IP Copy button */}
                <div className="flex flex-col flex-grow min-w-0 gap-1.5 justify-center">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <Link to={to} prefetch="intent" className="relative z-10 font-display text-lg font-bold text-foreground group-hover:text-primary transition-colors tracking-tight truncate leading-tight focus-visible:underline focus-visible:outline-none">
                            {server.name}
                        </Link>
                        {lunarInfo && <LunarLogo className={cn("w-3.5 h-3.5 shrink-0", lunarLogoClass(lunarInfo.partner))} />}
                        {labyInfo && <LabyLogo className={cn("w-3.5 h-3.5 shrink-0", labyLogoClass(labyInfo.partner))} />}
                    </div>
                    
                    <button 
                        onClick={copy}
                        aria-label={`${t("common.copy")} ${displayIp}`}
                        className="relative z-10 group/copy inline-flex items-center gap-1.5 self-start text-xs text-foreground hover:text-primary transition-colors bg-muted px-2.5 py-0.5 rounded-full cursor-pointer max-w-full"
                    >
                        <span className="truncate">{displayIp}</span>
                        {copied ? (
                            <Check aria-hidden="true" className="h-3 w-3 text-success flex-shrink-0" />
                        ) : (
                            <Copy aria-hidden="true" className="h-3 w-3 opacity-60 md:opacity-0 md:group-hover/copy:opacity-100 transition-opacity flex-shrink-0" />
                        )}
                    </button>
                </div>

                {/* Player count / status indicator */}
                <div className="flex shrink-0 flex-col items-end gap-0.5 pt-0.5">
                    <div className="flex flex-row items-center gap-1.5">
                        {isOnline ? (
                            <>
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success/75 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
                                </span>
                                {server.last_sample ? (
                                    <CursorTooltip 
                                        fontHeight={18}
                                        content={
                                            <div className="flex flex-col text-left whitespace-pre-wrap">
                                                {server.last_sample.trimEnd().split('\n').map((line, i) => (
                                                    <div key={i} className="min-h-[18px]">
                                                        {parseLegacyText(line)}
                                                    </div>
                                                ))}
                                            </div>
                                        }
                                    >
                                        <span className="relative font-display text-2xl leading-none font-extrabold tabular-nums text-foreground border-b border-dashed border-muted-foreground/50">
                                            <RollingNumber value={server.last_connected ?? 0} />
                                            <CardLink to={to} className="absolute inset-0 z-10" />
                                        </span>
                                    </CursorTooltip>
                                ) : (
                                    <span className="font-display text-2xl leading-none font-extrabold tabular-nums text-foreground">
                                        <RollingNumber value={server.last_connected ?? 0} />
                                    </span>
                                )}
                            </>
                        ) : (
                            <>
                                <span className={cn(
                                    "h-2 w-2 rounded-full",
                                    isOffline ? "bg-destructive" : "bg-muted-foreground"
                                )} />
                                <span className="text-sm font-semibold text-foreground">
                                    {t("common.offline")}
                                </span>
                            </>
                        )}
                    </div>
                    {isOnline && (
                        <span className="text-xs text-muted-foreground lowercase">
                            {t("common.players")}
                        </span>
                    )}
                    {server.growth_30d != null && (
                        <span className="relative mt-1 flex">
                            <GrowthBadge growth={server.growth_30d} />
                            <CardLink to={to} title={t("common.growth30d")} className="absolute inset-0 z-10" />
                        </span>
                    )}
                </div>
            </div>

            {/* Middle part: Sparkline mini chart (spanning full width of content) */}
            <CardLink to={to} className="relative z-10 my-2 flex h-12 w-full items-center">
                <Suspense fallback={<MiniChartSkeleton />}>
                    <MiniChart data={server.data} interactive />
                </Suspense>
            </CardLink>

            {/* Bottom area: categories line, then version + language flags */}
            <div className="flex w-full flex-col gap-2.5 border-t pt-3">
                {server.categories.length > 0 && (
                    <TaxonomyBadges
                        categories={server.categories}
                        maxCategories={2}
                    />
                )}
                <div className="flex w-full flex-row items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-row items-center gap-3 overflow-hidden">
                        {server.type && <PlatformBadge type={server.type} className="shrink-0" />}
                        <span className="truncate text-xs text-muted-foreground">
                            {displayVersion ? t("common.version", { version: displayVersion }) : t("common.unknownVersion")}
                        </span>
                    </div>

                    <TaxonomyBadges
                        languages={server.languages}
                        maxLanguages={3}
                        languageDisplay="flag"
                        cardLink={to}
                        className="shrink-0 flex-nowrap"
                    />
                </div>
            </div>

            {/* A real link over the whole card, so middle click and right click work anywhere on it.
                Elements that react to the mouse sit above it (z-10) and carry their own copy. */}
            <CardLink to={to} className="absolute inset-0 rounded-2xl" />
        </div>
    )
}

interface CardLinkProps {
    to: string
    title?: string
    className: string
    children?: ReactNode
}

/** Mouse-only copy of the card's link: keyboards and screen readers use the server name. */
function CardLink({ to, title, className, children }: CardLinkProps) {
    return (
        <Link to={to} title={title} aria-hidden="true" tabIndex={-1} className={className}>
            {children}
        </Link>
    )
}
