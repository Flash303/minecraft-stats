import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Check, Copy, Dices, Eye, X, TrendingUp, Sparkles, Gem } from "lucide-react";
import type { ScoredServer } from "@/core/lib/discovery";
import { SERVER_CATEGORIES, getCategoryLabel } from "@/core/lib/server-taxonomy";
import { cn, getServerIp, formatNumber, resolveServerVersion } from "@/core/lib/utils";
import { useCopyServerIp } from "@/core/hooks/useCopyServerIp";
import { useLanguage } from "@/core/contexts/LanguageContext";
import { ServerIcon } from "@/ui/components/ServerIcon";
import { PlatformBadge } from "@/ui/components/PlatformBadge";
import { TaxonomyBadges } from "@/ui/components/TaxonomyBadges";

interface DiscoverDiceProps {
    pool: ScoredServer[];
    dismissedIds: Set<number>;
    onDismiss: (id: number) => void;
    onResetDismissed: () => void;
}

/** Compact "Surprise me": controls on one row, result as a full-width strip. */
export function DiscoverDice({ pool, dismissedIds, onDismiss, onResetDismissed }: DiscoverDiceProps) {
    const { t, language } = useLanguage();
    const [category, setCategory] = useState<string>("any");
    const [platform, setPlatform] = useState<"all" | "java" | "bedrock">("all");
    const [currentId, setCurrentId] = useState<number | null>(null);

    const filtered = useMemo(() => {
        return pool.filter(({ server }) => {
            if (category !== "any" && !server.categories.includes(category)) return false;
            if (platform !== "all" && server.type !== platform) return false;
            return true;
        });
    }, [pool, category, platform]);

    // Explicit pick if still in the filtered pool, otherwise fall back to the
    // first candidate (initial load, filter change) so the strip is never empty.
    const current = useMemo(() => {
        if (filtered.length === 0) return null;
        if (currentId !== null) {
            const found = filtered.find((s) => s.server.id === currentId);
            if (found) return found;
        }
        return filtered[0] ?? null;
    }, [filtered, currentId]);

    const server = current?.server;
    const reasons = current?.reasons;
    const { displayIp } = getServerIp(server?.ip ?? "", server?.port ?? 25565, server?.type);
    const { copied, copy } = useCopyServerIp(server?.ip ?? "", server?.port ?? 25565, server?.type);
    const displayVersion = server ? resolveServerVersion(server.last_version, server.last_protocol_version, server.type) : null;

    const reroll = () => {
        if (filtered.length === 0) return;
        const exclude = current?.server.id;
        const candidates = exclude != null && filtered.length > 1 ? filtered.filter((s) => s.server.id !== exclude) : filtered;
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick) setCurrentId(pick.server.id);
    };
    const zap = () => {
        if (server) {
            onDismiss(server.id);
            const remaining = filtered.filter((s) => s.server.id !== server.id);
            const pick = remaining.length > 0 ? remaining[Math.floor(Math.random() * remaining.length)] : null;
            setCurrentId(pick ? pick.server.id : null);
        }
    };

    return (
        <section aria-label={t("discovery.dice.title")} className="flex flex-col gap-3 rounded-3xl border border-border/60 bg-gradient-to-br from-primary/5 via-card to-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Dices aria-hidden="true" className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-base font-extrabold tracking-tight">{t("discovery.dice.title")}</h2>
                    <p className="truncate text-xs text-muted-foreground">
                        {t("discovery.dice.subtitle")} • {filtered.length} {t("discovery.dice.candidates")}
                    </p>
                </div>
                {dismissedIds.size > 0 && (
                    <button onClick={onResetDismissed} className="shrink-0 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                        {t("discovery.dice.reset", { count: String(dismissedIds.size) })}
                    </button>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <select
                    value={category}
                    onChange={(e) => {
                        setCategory(e.target.value);
                        setCurrentId(null);
                    }}
                    aria-label={t("discovery.dice.category")}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm font-medium sm:max-w-56 sm:flex-none"
                >
                    <option value="any">{t("discovery.dice.anyCategory")}</option>
                    {SERVER_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                            {getCategoryLabel(c, t)}
                        </option>
                    ))}
                </select>
                <div className="flex rounded-xl border border-border bg-background p-1 text-sm font-medium">
                    {(["all", "java", "bedrock"] as const).map((p) => (
                        <button
                            key={p}
                            onClick={() => {
                                setPlatform(p);
                                setCurrentId(null);
                            }}
                            className={cn(
                                "rounded-lg px-3 py-1.5 transition-colors",
                                platform === p ? "bg-card font-bold shadow-sm" : "text-muted-foreground hover:text-foreground",
                            )}
                        >
                            {p === "all" ? t("serverList.filters.all") : p === "java" ? "Java" : "Bedrock"}
                        </button>
                    ))}
                </div>
                <button
                    onClick={reroll}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-xs transition-all hover:bg-primary/90 active:scale-95"
                >
                    <Dices aria-hidden="true" className="h-4 w-4" />
                    {t("discovery.dice.roll")}
                </button>
            </div>

            {server ? (
                <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/70 p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <ServerIcon
                            serverId={server.id}
                            alt={t("alt.serverLogo", { name: server.name })}
                            className="h-12 w-12 shrink-0 rounded-xl border border-border/60 object-cover"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <Link to={`/server/${server.id}`} prefetch="intent" className="truncate text-sm font-bold hover:text-primary">
                                    {server.name}
                                </Link>
                                <span className="inline-flex items-center gap-1 text-xs font-extrabold tabular-nums text-success">
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
                                    {formatNumber(language, server.last_connected ?? 0)}
                                </span>
                                {reasons?.isNew && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-2xs font-bold text-primary">
                                        <Sparkles aria-hidden="true" className="h-3 w-3" />
                                        {t("discovery.reasons.new")}
                                    </span>
                                )}
                                {reasons?.isRising && reasons.growthPct !== null && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-2xs font-bold text-success">
                                        <TrendingUp aria-hidden="true" className="h-3 w-3" />+{Math.round(reasons.growthPct * 100)}%
                                    </span>
                                )}
                                {reasons?.isGem && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-2xs font-bold text-warning">
                                        <Gem aria-hidden="true" className="h-3 w-3" />
                                        {t("discovery.reasons.gem")}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    onClick={copy}
                                    className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border/50 bg-muted/50 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground hover:text-primary"
                                >
                                    <span className="truncate">{displayIp}</span>
                                    {copied ? <Check aria-hidden="true" className="h-3 w-3 shrink-0 text-success" /> : null}
                                </button>
                                {server.type && <PlatformBadge type={server.type} />}
                                {displayVersion && <span className="text-2xs font-medium text-muted-foreground">{displayVersion}</span>}
                                <span className="hidden min-w-0 md:block md:max-w-64">
                                    <TaxonomyBadges categories={server.categories} languages={[]} maxCategories={2} />
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <Link
                            to={`/server/${server.id}`}
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold whitespace-nowrap hover:bg-accent sm:flex-none"
                        >
                            <Eye aria-hidden="true" className="h-4 w-4" />
                            {t("discovery.spotlight.view")}
                        </Link>
                        <button
                            onClick={copy}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-bold whitespace-nowrap text-primary-foreground hover:bg-primary/90"
                        >
                            <Copy aria-hidden="true" className="h-4 w-4" />
                            {copied ? t("common.copied") : t("common.copy")}
                        </button>
                        <button
                            onClick={zap}
                            title={t("discovery.dice.dismiss")}
                            aria-label={t("discovery.dice.dismiss")}
                            className="inline-flex size-9 items-center justify-center rounded-xl border border-border/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <X aria-hidden="true" className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            ) : (
                <p className="rounded-xl border border-dashed py-6 text-center text-sm text-muted-foreground italic">
                    {t("discovery.dice.empty")}
                </p>
            )}
        </section>
    );
}
