import { describe, it, expect } from "vitest"
import type { Server } from "@/core/lib/api"
import { buildRanking, parseRanking, RANKING_SIZE, type Ranking } from "./rankings"

function server(id: number, overrides: Partial<Server> = {}): Server {
    return {
        id,
        name: `Server ${id}`,
        ip: "play.example.com",
        port: 25565,
        user_id: "user",
        type: "java",
        last_status: "online",
        last_connected: 10,
        last_motd: undefined,
        categories: [],
        languages: [],
        ...overrides,
    }
}

const ids = (servers: Server[], ranking: Ranking) => buildRanking(servers, ranking).map((s) => s.id)

describe("buildRanking", () => {
    it("ranks the online servers by players", () => {
        const servers = [
            server(1, { last_connected: 5 }),
            server(2, { last_connected: 50 }),
            server(3, { last_connected: 900, last_status: "offline" }),
        ]
        expect(ids(servers, "players")).toEqual([2, 1])
    })

    it("only keeps growing servers in the trends", () => {
        const servers = [
            server(1, { growth_7d: 12 }),
            server(2, { growth_7d: -40 }),
            server(3, { growth_7d: null }),
            server(4, { growth_7d: 80 }),
            server(5, { growth_7d: 0 }),
        ]
        expect(ids(servers, "rising")).toEqual([4, 1])
    })

    it("only keeps small, populated and growing servers in the gems", () => {
        const servers = [
            server(1, { growth_30d: 10, last_connected: 50 }),
            server(2, { growth_30d: 90, last_connected: 51 }),
            server(3, { growth_30d: 90, last_connected: 0 }),
            server(4, { growth_30d: 30, last_connected: 8 }),
        ]
        expect(ids(servers, "gems")).toEqual([4, 1])
    })

    it("keeps offline servers in the records and skips those without one", () => {
        const servers = [
            server(1, { peak_players: 300 }),
            server(2, { peak_players: 9000, last_status: "offline" }),
            server(3, { peak_players: 0 }),
            server(4),
        ]
        expect(ids(servers, "records")).toEqual([2, 1])
    })

    it("lists the newest online servers first", () => {
        const servers = [
            server(1, { registered_date: 100 }),
            server(2, { registered_date: 300 }),
            server(3, { registered_date: 400, last_status: "offline" }),
        ]
        expect(ids(servers, "latest")).toEqual([2, 1])
    })

    it("leaves hidden servers out and limits the size", () => {
        const servers = Array.from({ length: RANKING_SIZE + 5 }, (_, i) => server(i + 1, { hidden: i === 0 }))
        const ranked = ids(servers, "players")
        expect(ranked).toHaveLength(RANKING_SIZE)
        expect(ranked).not.toContain(1)
    })
})

describe("parseRanking", () => {
    it("rejects unknown rankings", () => {
        expect(parseRanking("gems")).toBe("gems")
        expect(parseRanking("votes")).toBeNull()
        expect(parseRanking(undefined)).toBeNull()
    })
})
