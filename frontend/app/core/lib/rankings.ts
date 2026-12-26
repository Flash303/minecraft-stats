import type { Server } from "@/core/lib/api"
import { SECOND_MS } from "@/core/lib/time"
import { formatDate, formatGrowth, formatNumber } from "@/core/lib/utils"

export const RANKINGS = ["rising", "players", "gems", "records", "latest"] as const
export type Ranking = (typeof RANKINGS)[number]

export const DEFAULT_RANKING: Ranking = "rising"
export const RANKING_SIZE = 25

const GEM_MAX_PLAYERS = 50

export function parseRanking(value: string | undefined): Ranking | null {
    return RANKINGS.find((ranking) => ranking === value) ?? null
}

export function rankingPath(ranking: Ranking): string {
    return `/rankings/${ranking}`
}

/** Value a server is ranked by, or null when it has no place in the ranking. */
export function getScore(server: Server, ranking: Ranking): number | null {
    // A record stays valid while the server is offline.
    if (ranking === "records") return server.peak_players || null
    if (server.last_status !== "online") return null

    const players = server.last_connected ?? 0
    switch (ranking) {
        case "rising":
            return positive(server.growth_7d)
        case "players":
            return players
        case "gems":
            return players > 0 && players <= GEM_MAX_PLAYERS ? positive(server.growth_30d) : null
        case "latest":
            return server.registered_date ?? null
    }
}

export function formatScore(server: Server, ranking: Ranking, language: string): string {
    const score = getScore(server, ranking) ?? 0
    switch (ranking) {
        case "rising":
        case "gems":
            return formatGrowth(language, score)
        case "players":
        case "records":
            return formatNumber(language, score)
        case "latest":
            return formatDate(score * SECOND_MS, language)
    }
}

function positive(growth: number | null | undefined): number | null {
    return growth != null && growth > 0 ? growth : null
}

export function buildRanking(servers: readonly Server[], ranking: Ranking): Server[] {
    return servers
        .flatMap((server) => {
            const score = server.hidden === true ? null : getScore(server, ranking)
            return score === null ? [] : [{ server, score }]
        })
        .sort((a, b) => b.score - a.score || b.server.id - a.server.id)
        .slice(0, RANKING_SIZE)
        .map(({ server }) => server)
}
