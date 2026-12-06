import { Suspense, lazy } from "react";
import { Link } from "react-router";
import { Check, Copy, TrendingUp, Sparkles, Gem } from "lucide-react";
import type { Server } from "@/core/lib/api";
import type { DiscoveryReasons } from "@/core/lib/discovery";
import { cn, getServerIp, resolveServerVersion, formatNumber } from "@/core/lib/utils";
import { useCopyServerIp } from "@/core/hooks/useCopyServerIp";
import { useLanguage } from "@/core/contexts/LanguageContext";
import { ServerIcon } from "@/ui/components/ServerIcon";
import { PlatformBadge } from "@/ui/components/PlatformBadge";
import { TaxonomyBadges } from "@/ui/components/TaxonomyBadges";

const MiniChart = lazy(() => import("@/pages/home/components/MiniChart").then((m) => ({ default: m.MiniChart })));

interface DiscoverCardProps {
    server: Server;
    reasons?: DiscoveryReasons;
}

/** Portrait card for Découverte rails: taller than ServerCard, reason-first. */
export function DiscoverCard({ server, reasons }: DiscoverCardProps) {
    const { t, language } = useLanguage();
    const { displayIp } = getServerIp(server.ip, server.port, server.type);
    const { copied, copy } = useCopyServerIp(server.ip, server.port, server.type);
    const displayVersion = resolveServerVersion(server.last_version, server.last_protocol_version, server.type);
    const isOnline = server.last_status === "online";

    return (
        <div className="group flex h-full min-h-[300px] w-[260px] shrink-0 snap-start flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-card/95 p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md sm:w-[280px]">
            <div className="flex items-start gap-3">
                <ServerIcon
                    serverId={server.id}
                    alt={t("alt.serverLogo", { name: server.name })}
                    className="h-14 w-14 rounded-xl border border-border/60 object-cover shadow-md"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <Link
                        to={`/server/${server.id}`}
                        prefetch="intent"
                        className="truncate text-sm font-bold leading-tight text-foreground group-hover:text-primary"
                    >
                        {server.name}
                    </Link>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            copy();
                        }}
                        className="inline-flex max-w-full items-center gap-1.5 self-start rounded-md border border-border/50 bg-muted/50 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground transition-colors hover:text-primary"
                    >
                        <span className="truncate">{displayIp}</span>
                        {copied ? (
                            <Check aria-hidden="true" className="h-3 w-3 shrink-0 text-success" />
                        ) : (
                            <Copy aria-hidden="true" className="h-3 w-3 shrink-0 opacity-60" />
                        )}
                    </button>
                    <div className="flex items-center gap-1.5">
                        <span className={cn("h-1.5 w-1.5 rounded-full", isOnline ? "animate-pulse bg-success" : "bg-destructive")} />
                        <span className="text-xs font-extrabold tabular-nums text-foreground">
                            {isOnline ? formatNumber(language, server.last_connected ?? 0) : t("common.offline")}
                        </span>
                        {isOnline && <span className="text-2xs lowercase text-muted-foreground">{t("common.players")}</span>}
                    </div>
                </div>
            </div>

            {reasons && (
                <div className="flex flex-wrap gap-1">
                    {reasons.isNew && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-2xs font-bold text-primary">
                            <Sparkles aria-hidden="true" className="h-3 w-3" />
                            {t("discovery.reasons.new")}
                        </span>
                    )}
                    {reasons.isRising && reasons.growthPct !== null && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-2xs font-bold text-success">
                            <TrendingUp aria-hidden="true" className="h-3 w-3" />
                            +{Math.round(reasons.growthPct * 100)}%
                        </span>
                    )}
                    {reasons.isGem && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-2xs font-bold text-warning">
                            <Gem aria-hidden="true" className="h-3 w-3" />
                            {t("discovery.reasons.gem")}
                        </span>
                    )}
                </div>
            )}

            <div className="h-10 overflow-hidden opacity-80 transition-opacity group-hover:opacity-100">
                <Suspense fallback={<div className="h-10 animate-pulse rounded-lg bg-muted/40" />}>
                    <MiniChart data={server.data} />
                </Suspense>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-border/30 pt-2">
                <TaxonomyBadges categories={server.categories} languages={[]} maxCategories={2} />
                <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                        {server.type && <PlatformBadge type={server.type} className="shrink-0" />}
                        {displayVersion && (
                            <span className="truncate rounded-lg border border-border/50 bg-muted/50 px-2 py-0.5 text-2xs font-semibold text-muted-foreground">
                                {displayVersion}
                            </span>
                        )}
                    </div>
                    <TaxonomyBadges categories={[]} languages={server.languages} maxLanguages={2} languageDisplay="flag" />
                </div>
            </div>
        </div>
    );
}
