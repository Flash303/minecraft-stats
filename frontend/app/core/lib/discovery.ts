import type { Server } from "@/core/lib/api";

/**
 * Client-only discovery scoring (page Découverte).
 *
 * Goal: surface the long tail instead of re-sorting by `last_connected`.
 * Everything is computed from the already-cached server list
 * (`SERVERS_QUERY_KEY`, `include_stats=true`), no backend change.
 */

export interface DiscoveryReasons {
    isNew: boolean;
    isRising: boolean;
    isGem: boolean;
    growthPct: number | null;
    ageDays: number | null;
}

export interface ScoredServer {
    server: Server;
    score: number;
    jitter: number;
    ageDays: number | null;
    growthPct: number | null;
    stability: number;
    reasons: DiscoveryReasons;
}

export interface DiscoveryResult {
    spotlight: ScoredServer[];
    newcomers: ScoredServer[];
    gems: ScoredServer[];
    rising: ScoredServer[];
    changeOfPace: ScoredServer[];
    eligibleCount: number;
    totalCount: number;
    seedKey: string;
}

const DAY_SEC = 86400;

function hashString(str: string): number {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** `YYYY-MM-DD` in UTC: the daily rotation key (stable all day, new at midnight). */
export function todayKey(nowMs = Date.now()): string {
    const d = new Date(nowMs);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function isEligible(server: Server): boolean {
    if (server.hidden === true) return false;
    if (server.last_status !== "online") return false;
    if ((server.last_connected ?? 0) <= 0) return false;
    return true;
}

function ageDaysOf(server: Server, nowSec: number): number | null {
    if (typeof server.registered_date === "number" && server.registered_date > 0) {
        return Math.max(0, (nowSec - server.registered_date) / DAY_SEC);
    }
    return null;
}

function avgInWindow(data: { date: number; value: number }[], fromSec: number, toSec: number): number | null {
    let sum = 0;
    let n = 0;
    for (const p of data) {
        if (p.date < fromSec || p.date > toSec) continue;
        if (p.value < 0) continue; // -1 = offline / gap marker
        sum += p.value;
        n++;
    }
    if (n === 0) return null;
    return sum / n;
}

function stabilityLast7d(data: { date: number; value: number }[] | null | undefined, nowSec: number): number {
    if (!data || data.length === 0) return 0.5; // neutral when no history
    let ok = 0;
    let n = 0;
    const from = nowSec - 7 * DAY_SEC;
    for (const p of data) {
        if (p.date < from) continue;
        n++;
        if (p.value >= 0) ok++;
    }
    if (n === 0) return 0.5;
    return ok / n;
}

function growthPct(data: { date: number; value: number }[] | null | undefined, nowSec: number): number | null {
    if (!data || data.length === 0) return null;
    // NOTE: the server list (`include_stats=true`) only carries the last 24h
    // of 5-minute aggregates (`get_last_pings_for_servers`), so growth is
    // measured inside that window: last 12h vs previous 12h. Comparing 7d vs
    // previous 7d here always hit the no-baseline fallback (+100% everywhere).
    const recent = avgInWindow(data, nowSec - 12 * 3600, nowSec);
    const prev = avgInWindow(data, nowSec - 24 * 3600, nowSec - 12 * 3600);
    if (recent === null) return null;
    if (prev === null || prev < 1) {
        // No baseline (server younger than ~12h of history): only credit real
        // activity, not 0 -> 2 blips.
        return recent >= 5 ? 1 : 0;
    }
    return (recent - prev) / prev;
}

function profileQuality(server: Server): number {
    let q = 0;
    if (server.categories.length > 0) q += 1;
    if (server.languages.length > 0) q += 1;
    if (server.last_motd) q += 1;
    return q / 3;
}

/** Greedy diversification: at most one server per owner per rail. */
function diversify(list: ScoredServer[], limit: number): ScoredServer[] {
    const seen = new Set<string>();
    const out: ScoredServer[] = [];
    for (const s of list) {
        if (seen.has(s.server.user_id)) continue;
        seen.add(s.server.user_id);
        out.push(s);
        if (out.length >= limit) break;
    }
    return out;
}

export function scoreServers(
    servers: Server[],
    opts: { seedKey: string; preferredLanguage?: string; nowSec?: number } = { seedKey: todayKey() },
): ScoredServer[] {
    const nowSec = opts.nowSec ?? Date.now() / 1000;
    const eligible = servers.filter(isEligible);

    // Popularity penalty threshold: top 10% by players are down-ranked on purpose.
    const counts = eligible.map((s) => s.last_connected ?? 0).sort((a, b) => a - b);
    const topThreshold = counts.length > 0 ? counts[Math.floor(counts.length * 0.9)] ?? Infinity : Infinity;

    const rand = mulberry32(hashString(`discover:${opts.seedKey}`));
    // Pre-roll jitter per server in a stable order (by id) so the daily
    // ranking is deterministic for a given seed.
    const byId = [...eligible].sort((a, b) => a.id - b.id);
    const jitterById = new Map<number, number>(byId.map((s) => [s.id, rand()]));

    return eligible.map((server) => {
        const ageDays = ageDaysOf(server, nowSec);
        const newness = ageDays === null ? 0.3 : Math.exp(-ageDays / 7);
        const g = growthPct(server.data, nowSec);
        const normGrowth = g === null ? 0.2 : Math.max(0, Math.min(1, g / 2));
        const stability = stabilityLast7d(server.data, nowSec);
        const profile = profileQuality(server);
        const isTop = (server.last_connected ?? 0) >= topThreshold && topThreshold > 0;
        const langBoost =
            opts.preferredLanguage && server.languages.includes(opts.preferredLanguage) ? 0.08 : 0;
        const jitter = jitterById.get(server.id) ?? 0;

        const score =
            0.35 * newness + 0.3 * normGrowth + 0.15 * stability + 0.2 * profile + langBoost + jitter * 0.35 - (isTop ? 0.45 : 0);

        return {
            server,
            score,
            jitter,
            ageDays,
            growthPct: g,
            stability,
            reasons: {
                isNew: ageDays !== null && ageDays < 14,
                isRising: g !== null && g > 0.4,
                isGem: (server.last_connected ?? 0) <= 30 && stability >= 0.7,
                growthPct: g,
                ageDays,
            },
        };
    });
}

export function buildDiscovery(
    servers: Server[],
    opts: { seedKey?: string; dismissedIds?: Set<number>; preferredLanguage?: string; nowSec?: number } = {},
): DiscoveryResult {
    const seedKey = opts.seedKey ?? todayKey();
    const dismissed = opts.dismissedIds ?? new Set<number>();
    const scored = scoreServers(servers, {
        seedKey,
        preferredLanguage: opts.preferredLanguage,
        nowSec: opts.nowSec,
    }).filter((s) => !dismissed.has(s.server.id));

    const byScore = [...scored].sort((a, b) => b.score - a.score);

    const newcomers = diversify(
        byScore.filter((s) => s.ageDays !== null && s.ageDays < 21),
        10,
    );
    const gems = diversify(
        byScore.filter((s) => (s.server.last_connected ?? 0) <= 30 && s.stability >= 0.6),
        10,
    );
    const rising = diversify(
        byScore.filter((s) => s.growthPct !== null && s.growthPct > 0.2),
        10,
    );

    // "Change d'air": push categories that are rare in the whole catalogue,
    // so the rail is an anti-filter-bubble by construction.
    const freq = new Map<string, number>();
    for (const s of scored) {
        for (const c of s.server.categories) freq.set(c, (freq.get(c) ?? 0) + 1);
    }
    const rarityBoost = (s: ScoredServer): number => {
        if (s.server.categories.length === 0) return 0;
        const rarest = Math.min(...s.server.categories.map((c) => freq.get(c) ?? 1));
        return 1 / Math.max(1, rarest);
    };
    const changeOfPace = diversify(
        [...byScore].sort((a, b) => rarityBoost(b) + b.score * 0.2 - (rarityBoost(a) + a.score * 0.2)),
        10,
    );

    const spotlight = diversify(byScore, 3);

    return {
        spotlight,
        newcomers,
        gems,
        rising,
        changeOfPace,
        eligibleCount: scored.length,
        totalCount: servers.length,
        seedKey,
    };
}
