import { Suspense, lazy } from "react";
import { Link } from "react-router";
import { Check, Copy, ArrowRight, Sparkles, TrendingUp, Gem } from "lucide-react";
import type { ScoredServer } from "@/core/lib/discovery";
import { getServerIp, resolveServerVersion, formatNumber } from "@/core/lib/utils";
import { useCopyServerIp } from "@/core/hooks/useCopyServerIp";
import { useLanguage } from "@/core/contexts/LanguageContext";
import { ServerIcon } from "@/ui/components/ServerIcon";
import { PlatformBadge } from "@/ui/components/PlatformBadge";
import { TaxonomyBadges } from "@/ui/components/TaxonomyBadges";
import { getServerIconUrl } from "@/core/lib/api";

const MiniChart = lazy(() => import("@/pages/home/components/MiniChart").then((m) => ({ default: m.MiniChart })));

interface DiscoverSpotlightProps {
    items: ScoredServer[];
    activeIndex: number;
    onSelect: (index: number) => void;
}

/** Immersive hero: one big server at a time, blurred favicon backdrop. */
export function DiscoverSpotlight({ items, activeIndex, onSelect }: DiscoverSpotlightProps) {
    const { t, language } = useLanguage();
    const current = items[activeIndex] ?? items[0];
    const server = current?.server;
    const reasons = current?.reasons;
    const { displayIp } = getServerIp(server?.ip ?? "", server?.port ?? 25565, server?.type);
    const { copied, copy } = useCopyServerIp(server?.ip ?? "", server?.port ?? 25565, server?.type);
    if (!server) return null;
    const displayVersion = resolveServerVersion(server.last_version, server.last_protocol_version, server.type);

    return (
        <section
            aria-label={t("discovery.spotlight.title")}
            className="relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-lg shadow-primary/5"
        >
            {/* Blurred favicon backdrop */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <img
                    src={getServerIconUrl(server.id)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full scale-125 object-cover opacity-15 blur-3xl"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-card via-card/80 to-card/40" />
            </div>

            <div className="relative grid gap-6 p-5 sm:p-8 lg:grid-cols-[1fr_320px] lg:gap-10">
                <div className="flex min-w-0 flex-col gap-4">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-2xs font-extrabold tracking-wide text-primary-foreground uppercase">
                            <Sparkles aria-hidden="true" className="h-3 w-3" />
                            {t("discovery.spotlight.title")}
                        </span>
                        {items.length > 1 && (
                            <div className="flex items-center gap-1">
                                {items.map((_, i) => (
                                    <button
                                        key={i}
                                        onClick={() => onSelect(i)}
                                        aria-label={`${i + 1}`}
                                        className={`h-1.5 rounded-full transition-all ${i === activeIndex ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"}`}
                                    />
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex items-start gap-4">
                        <ServerIcon
                            serverId={server.id}
                            alt={t("alt.serverLogo", { name: server.name })}
                            className="h-16 w-16 shrink-0 rounded-2xl border border-border/60 object-cover shadow-lg sm:h-20 sm:w-20"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <Link
                                to={`/server/${server.id}`}
                                prefetch="intent"
                                className="truncate text-xl font-extrabold tracking-tight text-foreground hover:text-primary sm:text-2xl"
                            >
                                {server.name}
                            </Link>
                            <div className="flex flex-wrap items-center gap-2">
                                {reasons?.isNew && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-2xs font-bold text-primary">
                                        {t("discovery.reasons.new")}
                                    </span>
                                )}
                                {reasons?.isRising && reasons.growthPct !== null && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-2xs font-bold text-success">
                                        <TrendingUp aria-hidden="true" className="h-3 w-3" />+{Math.round((reasons.growthPct ?? 0) * 100)}% {t("discovery.reasons.risingSuffix")}
                                    </span>
                                )}
                                {reasons?.isGem && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-2xs font-bold text-warning">
                                        <Gem aria-hidden="true" className="h-3 w-3" />
                                        {t("discovery.reasons.gem")}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground">{t("discovery.spotlight.why")}</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <TaxonomyBadges categories={server.categories} languages={server.languages} maxCategories={3} maxLanguages={3} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {server.type && <PlatformBadge type={server.type} />}
                        {displayVersion && (
                            <span className="rounded-lg border border-border/50 bg-muted/50 px-2 py-0.5 text-2xs font-semibold text-muted-foreground">
                                {t("common.version", { version: displayVersion })}
                            </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-success/10 px-2 py-0.5 text-xs font-extrabold text-success">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
                            {formatNumber(language, server.last_connected ?? 0)} {t("common.players")}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                            onClick={copy}
                            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-xs transition-all hover:bg-primary/90 active:scale-95"
                        >
                            {copied ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
                            {copied ? t("common.copied") : displayIp}
                        </button>
                        <Link
                            to={`/server/${server.id}`}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
                        >
                            {t("discovery.spotlight.view")}
                            <ArrowRight aria-hidden="true" className="h-4 w-4" />
                        </Link>
                    </div>
                </div>

                <div className="flex min-h-[140px] flex-col justify-center rounded-2xl border border-border/50 bg-background/60 p-3 backdrop-blur-sm">
                    <Suspense fallback={<div className="h-[120px] animate-pulse rounded-xl bg-muted/40" />}>
                        <MiniChart data={server.data} />
                    </Suspense>
                    <p className="mt-2 text-center text-2xs text-muted-foreground">{t("discovery.spotlight.history")}</p>
                </div>
            </div>
        </section>
    );
}
