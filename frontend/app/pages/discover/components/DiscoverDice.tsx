import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Dices, Eye, X } from "lucide-react";
import type { Server } from "@/core/lib/api";
import { getCategoryLabel } from "@/core/lib/server-taxonomy";
import { SERVER_CATEGORIES } from "@/core/lib/server-taxonomy";
import { useLanguage } from "@/core/contexts/LanguageContext";
import { CategoryIcon } from "@/ui/components/TaxonomyIcons";
import { DiscoverCard } from "./DiscoverCard";
import type { ScoredServer } from "@/core/lib/discovery";

interface DiscoverDiceProps {
    pool: ScoredServer[];
    dismissedIds: Set<number>;
    onDismiss: (id: number) => void;
    onResetDismissed: () => void;
}

function pickRandom<T>(list: T[], rand: () => number): T | null {
    if (list.length === 0) return null;
    return list[Math.floor(rand() * list.length)];
}

/** "Surprise me": 3 questions max, one big result, zap to never see again. */
export function DiscoverDice({ pool, dismissedIds, onDismiss, onResetDismissed }: DiscoverDiceProps) {
    const { t } = useLanguage();
    const [category, setCategory] = useState<string>("any");
    const [platform, setPlatform] = useState<"all" | "java" | "bedrock">("all");
    const [roll, setRoll] = useState(0);
    const [currentId, setCurrentId] = useState<number | null>(null);

    const filtered = useMemo(() => {
        return pool.filter(({ server }: ScoredServer) => {
            if (category !== "any" && !server.categories.includes(category)) return false;
            if (platform !== "all" && server.type !== platform) return false;
            return true;
        });
    }, [pool, category, platform]);

    const current: Server | null = useMemo(() => {
        if (filtered.length === 0) return null;
        // Deterministic-ish per roll: seed by roll counter so "relancer"
        // always changes, but stays stable between re-renders.
        let h = 2166136261;
        const str = `${roll}`;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        const rand = (() => {
            let a = (h ^ 0x9e3779b9) >>> 0;
            return () => {
                a |= 0;
                a = (a + 0x6d2b79f5) | 0;
                let tt = Math.imul(a ^ (a >>> 15), 1 | a);
                tt = (tt + Math.imul(tt ^ (tt >>> 7), 61 | tt)) ^ tt;
                return ((tt ^ (tt >>> 14)) >>> 0) / 4294967296;
            };
        })();
        const explicit = currentId !== null ? filtered.find((s) => s.server.id === currentId)?.server : undefined;
        if (roll === 0 && explicit) return explicit;
        return pickRandom(filtered, rand)?.server ?? null;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filtered, roll]);

    const reroll = () => {
        setCurrentId(null);
        setRoll((r) => r + 1);
    };

    const zap = () => {
        if (current) {
            onDismiss(current.id);
            setCurrentId(null);
            setRoll((r) => r + 1);
        }
    };

    return (
        <section aria-label={t("discovery.dice.title")} className="flex flex-col gap-4 rounded-3xl border border-border/60 bg-gradient-to-br from-primary/5 via-card to-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Dices aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                    <h2 className="text-base font-extrabold tracking-tight sm:text-lg">{t("discovery.dice.title")}</h2>
                    <p className="text-xs text-muted-foreground sm:text-sm">{t("discovery.dice.subtitle")}</p>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <select
                    value={category}
                    onChange={(e) => {
                        setCategory(e.target.value);
                        setRoll((r) => r + 1);
                    }}
                    aria-label={t("discovery.dice.category")}
                    className="h-10 rounded-xl border border-border bg-background px-3 text-sm font-medium"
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
                                setRoll((r) => r + 1);
                            }}
                            className={`rounded-lg px-3 py-1.5 transition-colors ${platform === p ? "bg-card font-bold shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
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
                {dismissedIds.size > 0 && (
                    <button onClick={onResetDismissed} className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                        {t("discovery.dice.reset", { count: String(dismissedIds.size) })}
                    </button>
                )}
            </div>

            {current ? (
                <div className="flex flex-col items-start gap-4 sm:flex-row">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <CategoryIcon slug={current.categories[0] ?? "survival"} />
                        <span>
                            {filtered.length} {t("discovery.dice.candidates")}
                        </span>
                    </div>
                    <DiscoverCard server={current} />
                    <div className="flex flex-wrap gap-2 sm:flex-col">
                        <Link
                            to={`/server/${current.id}`}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-accent"
                        >
                            <Eye aria-hidden="true" className="h-4 w-4" />
                            {t("discovery.spotlight.view")}
                        </Link>
                        <button
                            onClick={zap}
                            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border/60 px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <X aria-hidden="true" className="h-4 w-4" />
                            {t("discovery.dice.dismiss")}
                        </button>
                    </div>
                </div>
            ) : (
                <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground italic">
                    {t("discovery.dice.empty")}
                </p>
            )}
        </section>
    );
}
