import { describe, it, expect } from "vitest"
import type { Server } from "@/core/lib/api"
import {
    applyFilters,
    clearFilters,
    countOptions,
    filterByTab,
    parseFilters,
    setGroupMode,
    sortServers,
    toggleFilterValue,
    writeFilters,
} from "./server-filters"

function server(id: number, overrides: Partial<Server>): Server {
    return {
        id,
        name: `Server ${id}`,
        ip: "play.example.com",
        port: 25565,
        user_id: "user",
        type: "java",
        last_status: "online",
        last_connected: 0,
        last_motd: undefined,
        categories: [],
        languages: [],
        ...overrides,
    }
}

const servers = [
    server(1, { categories: ["skyblock", "survival"], languages: ["fr"], client_infos: { lunar: {} } }),
    server(2, { categories: ["skyblock"], languages: ["en"], client_infos: { lunar: {}, laby: {} } }),
    server(3, { categories: ["survival"], languages: ["fr", "en"], type: "bedrock" }),
    server(4, { categories: ["prison"], languages: ["de"], client_infos: { laby: {} } }),
]

const parse = (query: string) => parseFilters(new URLSearchParams(query))
const ids = (list: Server[]) => list.map((s) => s.id)
const results = (query: string) => ids(applyFilters(servers, parse(query)))

describe("applyFilters", () => {
    it("keeps every server when nothing is selected", () => {
        expect(results("")).toEqual([1, 2, 3, 4])
        expect(results("match=any")).toEqual([1, 2, 3, 4])
    })

    it("combines the values of a group with 'or' by default, 'and' on demand", () => {
        expect(results("categories=skyblock,survival")).toEqual([1, 2, 3])
        expect(results("categories=skyblock,survival&categories_match=all")).toEqual([1])
        expect(results("launcher=lunar,laby")).toEqual([1, 2, 4])
        expect(results("launcher=lunar,laby&launcher_match=all")).toEqual([2])
    })

    it("combines the groups with 'and' by default, 'or' on demand", () => {
        expect(results("categories=skyblock&languages=fr")).toEqual([1])
        expect(results("categories=skyblock&languages=fr&match=any")).toEqual([1, 2, 3])
    })

    it("mixes both levels", () => {
        expect(results("categories=skyblock,survival&categories_match=all&languages=de&match=any")).toEqual([1, 4])
    })

    it("treats a server without a type as Java", () => {
        const untyped = [server(5, { type: undefined })]
        expect(applyFilters(untyped, parse("platform=java"))).toHaveLength(1)
        expect(applyFilters(untyped, parse("platform=bedrock"))).toHaveLength(0)
    })
})

describe("filters in the URL", () => {
    it("survives a round trip and keeps unrelated params", () => {
        const query = "tab=online&categories=skyblock%2Csurvival&categories_match=all&languages=fr&match=any"
        const params = new URLSearchParams("tab=online&launcher=lunar")
        writeFilters(params, parse(query))
        expect(params.toString()).toBe(query)
    })

    it("ignores unknown values and still reads old links", () => {
        expect(parse("categories=nope,skyblock&platform=xbox").values).toMatchObject({
            categories: ["skyblock"],
            platform: [],
        })
        expect(parse("launcher=labymod").values.launcher).toEqual(["laby"])
    })

    it("drops the values but keeps the and/or choices when cleared", () => {
        const cleared = clearFilters(parse("categories=skyblock&categories_match=all"))
        expect(cleared.values.categories).toEqual([])
        expect(cleared.modes.categories).toBe("all")
    })
})

describe("countOptions", () => {
    const count = (query: string, group: "categories" | "languages", option: string) =>
        countOptions(servers, parse(query), group, [option]).get(option)

    it("is not reduced by other values of the same group in 'or' mode", () => {
        expect(count("categories=prison", "categories", "skyblock")).toBe(2)
    })

    it("is reduced by the selected values in 'and' mode", () => {
        expect(count("categories=survival&categories_match=all", "categories", "skyblock")).toBe(1)
    })

    it("follows the other groups only when groups combine with 'and'", () => {
        expect(count("categories=skyblock", "languages", "fr")).toBe(1)
        expect(count("categories=skyblock&match=any", "languages", "fr")).toBe(2)
    })
})

describe("toggleFilterValue and setGroupMode", () => {
    it("adds then removes a value without touching the original", () => {
        const initial = parse("")
        const added = toggleFilterValue(initial, "languages", "fr")
        expect(added.values.languages).toEqual(["fr"])
        expect(initial.values.languages).toEqual([])
        expect(toggleFilterValue(added, "languages", "fr").values.languages).toEqual([])
    })

    it("changes the mode of a single group", () => {
        expect(setGroupMode(parse(""), "languages", "all").modes).toMatchObject({ languages: "all", categories: "any" })
    })
})

describe("filterByTab", () => {
    const list = [
        server(1, {}),
        server(2, { last_status: "offline" }),
        server(3, { hidden: true }),
        server(4, { last_status: null }),
    ]

    it("shows hidden servers only in their own tab", () => {
        expect(ids(filterByTab(list, "all"))).toEqual([1, 2, 4])
        expect(ids(filterByTab(list, "online"))).toEqual([1])
        expect(ids(filterByTab(list, "offline"))).toEqual([2])
        expect(ids(filterByTab(list, "hidden"))).toEqual([3])
    })
})

describe("sortServers", () => {
    const list = [
        server(1, { name: "Beta", last_connected: 10 }),
        server(2, { name: "Alpha", last_connected: 50 }),
        server(3, { name: "Gamma", last_connected: 99, last_status: "offline" }),
    ]

    it("sorts by players, offline servers counting for less than empty ones", () => {
        expect(ids(sortServers(list, "popularity", "desc"))).toEqual([2, 1, 3])
        expect(ids(sortServers(list, "popularity", "asc"))).toEqual([3, 1, 2])
    })

    it("sorts by growth, unknown growth last and ties by players", () => {
        const growing = [
            server(1, { growth_30d: null, last_connected: 99 }),
            server(2, { growth_30d: -20 }),
            server(3, { growth_30d: 50, last_connected: 5 }),
            server(4, { growth_30d: 0 }),
            server(5, { growth_30d: 50, last_connected: 10 }),
        ]
        expect(ids(sortServers(growing, "growth", "desc"))).toEqual([5, 3, 4, 2, 1])
        expect(ids(sortServers(growing, "growth", "asc"))).toEqual([2, 4, 5, 3, 1])
    })

    it("sorts by name and by date added", () => {
        expect(ids(sortServers(list, "name", "desc"))).toEqual([2, 1, 3])
        expect(ids(sortServers(list, "recent", "desc"))).toEqual([3, 2, 1])
        expect(ids(sortServers(list, "recent", "asc"))).toEqual([1, 2, 3])
    })
})
