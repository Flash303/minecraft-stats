import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { Compass, Gem, Sprout, TrendingUp, Shuffle } from "lucide-react";
import { fetchServers } from "@/core/lib/api";
import { SERVERS_QUERY_KEY } from "@/core/lib/query-keys";
import { useLanguage } from "@/core/contexts/LanguageContext";
import { buildDiscovery, todayKey } from "@/core/lib/discovery";
import { PageContainer } from "@/ui/layout/PageContainer";
import { DiscoverSpotlight } from "./components/DiscoverSpotlight";
import { DiscoverDice } from "./components/DiscoverDice";
import { DiscoverRail } from "./components/DiscoverRail";
import type { MetaFunction } from "react-router";
import type { Language } from "@/core/lib/i18n";
import { resolveMetaLanguage, staticPageMeta, translateMeta, type DocumentMeta, type RouteMetaHandle } from "@/core/lib/seo-meta";

export const meta: MetaFunction = ({ matches }) => {
    const lang = resolveMetaLanguage(matches);
    return staticPageMeta({ ...discoverMetaStrings(lang), path: "/decouverte" });
};

function discoverMetaStrings(lang: Language): DocumentMeta {
    return {
        title: translateMeta(lang, "discovery.seoTitle"),
        description: translateMeta(lang, "discovery.seoDescription"),
    };
}

export const handle: RouteMetaHandle = {
    getDocumentMeta: (_data: unknown, lang: Language) => discoverMetaStrings(lang),
};

const DISMISSED_KEY = "discover-dismissed";

function loadDismissed(): Set<number> {
    try {
        if (typeof localStorage === "undefined") return new Set();
        const raw = localStorage.getItem(DISMISSED_KEY);
        if (!raw) return new Set();
        const arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return new Set();
        return new Set(arr.filter((v) => typeof v === "number"));
    } catch {
        return new Set();
    }
}

/**
 * Client-only discovery page: reuses the global server cache
 * (`SERVERS_QUERY_KEY`) populated by the home page, fetches it directly
 * on hard navigation. No loader/SSR payload: purely exploratory.
 */
export default function DiscoverPage() {
    const { t, language } = useLanguage();
    const { getToken, isSignedIn, isLoaded } = useAuth();
    const [spotlightIndex, setSpotlightIndex] = useState(0);
    const [dismissedIds, setDismissedIds] = useState<Set<number>>(loadDismissed);
    const [activeTab, setActiveTab] = useState<"newcomers" | "rising" | "gems" | "change">("newcomers");

    const { data: servers = [], isPending, error } = useQuery({
        queryKey: SERVERS_QUERY_KEY,
        queryFn: async () => {
            const token = isLoaded && isSignedIn ? await getToken() : undefined;
            return fetchServers(token ?? undefined, true);
        },
        enabled: isLoaded,
    });

    const discovery = useMemo(
        () =>
            buildDiscovery(servers, {
                seedKey: todayKey(),
                dismissedIds,
                preferredLanguage: language,
            }),
        [servers, dismissedIds, language],
    );

    // Keep the spotlight index valid when the list rotates (midnight seed, zap...).
    const safeSpotlightIndex =
        discovery.spotlight.length === 0 ? 0 : Math.min(spotlightIndex, discovery.spotlight.length - 1);

    const handleDismiss = useCallback((id: number) => {
        setDismissedIds((prev) => {
            const next = new Set(prev);
            next.add(id);
            try {
                localStorage.setItem(DISMISSED_KEY, JSON.stringify([...next].slice(-200)));
            } catch {
                // Private mode / quota: dismissal just won't persist.
            }
            return next;
        });
    }, []);

    const resetDismissed = useCallback(() => {
        setDismissedIds(new Set());
        try {
            localStorage.removeItem(DISMISSED_KEY);
        } catch {
            // ignore
        }
    }, []);

    return (
        <PageContainer size="wide" className="flex flex-col gap-8 pt-6 pb-12">
            <header className="flex flex-col gap-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest text-primary uppercase">
                    <Compass aria-hidden="true" className="h-3.5 w-3.5" />
                    {t("discovery.kicker")}
                </p>
                <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{t("discovery.title")}</h1>
                <p className="max-w-2xl text-sm text-muted-foreground">{t("discovery.subtitle")}</p>
            </header>

            {isPending && servers.length === 0 ? (
                <div className="flex flex-col gap-4">
                    <div className="h-64 animate-pulse rounded-3xl bg-muted/40" />
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {Array.from({ length: 3 }).map((_, i) => (
                            <div key={i} className="h-48 animate-pulse rounded-2xl bg-muted/40" />
                        ))}
                    </div>
                </div>
            ) : error ? (
                <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive">
                    {t("serverList.error")}
                </div>
            ) : (
                <>
                    <DiscoverSpotlight items={discovery.spotlight} activeIndex={safeSpotlightIndex} onSelect={setSpotlightIndex} />

                    <DiscoverDice pool={discovery.spotlight.concat(discovery.newcomers, discovery.gems, discovery.rising)} dismissedIds={dismissedIds} onDismiss={handleDismiss} onResetDismissed={resetDismissed} />

                    <nav aria-label={t("discovery.title")} className="flex gap-1 overflow-x-auto rounded-2xl border border-border/60 bg-card p-1">
                        {(
                            [
                                { key: "newcomers", icon: <Sprout aria-hidden="true" className="h-4 w-4" />, title: t("discovery.rails.newcomers"), count: discovery.newcomers.length },
                                { key: "rising", icon: <TrendingUp aria-hidden="true" className="h-4 w-4" />, title: t("discovery.rails.rising"), count: discovery.rising.length },
                                { key: "gems", icon: <Gem aria-hidden="true" className="h-4 w-4" />, title: t("discovery.rails.gems"), count: discovery.gems.length },
                                { key: "change", icon: <Shuffle aria-hidden="true" className="h-4 w-4" />, title: t("discovery.rails.change"), count: discovery.changeOfPace.length },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                aria-pressed={activeTab === tab.key}
                                className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm ${
                                    activeTab === tab.key ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                }`}
                            >
                                {tab.icon}
                                <span className="truncate">{tab.title}</span>
                                <span className={`rounded-full px-1.5 py-0.5 font-mono text-2xs ${activeTab === tab.key ? "bg-primary-foreground/20" : "bg-muted"}`}>
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </nav>

                    {activeTab === "newcomers" && (
                        <DiscoverRail
                            icon={<Sprout aria-hidden="true" className="h-4 w-4" />}
                            title={t("discovery.rails.newcomers")}
                            subtitle={t("discovery.rails.newcomersSub")}
                            items={discovery.newcomers}
                            emptyText={t("discovery.empty")}
                        />
                    )}
                    {activeTab === "rising" && (
                        <DiscoverRail
                            icon={<TrendingUp aria-hidden="true" className="h-4 w-4" />}
                            title={t("discovery.rails.rising")}
                            subtitle={t("discovery.rails.risingSub")}
                            items={discovery.rising}
                            emptyText={t("discovery.empty")}
                        />
                    )}
                    {activeTab === "gems" && (
                        <DiscoverRail
                            icon={<Gem aria-hidden="true" className="h-4 w-4" />}
                            title={t("discovery.rails.gems")}
                            subtitle={t("discovery.rails.gemsSub")}
                            items={discovery.gems}
                            emptyText={t("discovery.empty")}
                        />
                    )}
                    {activeTab === "change" && (
                        <DiscoverRail
                            icon={<Shuffle aria-hidden="true" className="h-4 w-4" />}
                            title={t("discovery.rails.change")}
                            subtitle={t("discovery.rails.changeSub")}
                            items={discovery.changeOfPace}
                            emptyText={t("discovery.empty")}
                        />
                    )}

                    <p className="text-center text-2xs text-muted-foreground">
                        {t("discovery.rotation", { date: discovery.seedKey })} • {discovery.eligibleCount} / {discovery.totalCount}
                    </p>
                </>
            )}
        </PageContainer>
    );
}
