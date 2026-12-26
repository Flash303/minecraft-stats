import type { Server } from "@/core/lib/api"
import { parseCategoriesParam, parseLanguagesParam, serializeParam } from "@/core/lib/server-taxonomy"

export const FILTER_GROUPS = ["categories", "languages", "platform", "launcher"] as const
export type FilterGroup = (typeof FILTER_GROUPS)[number]

/** `any` = "or", `all` = "and". */
export type MatchMode = "any" | "all"

export interface ServerFilters {
    values: Record<FilterGroup, readonly string[]>
    /** How the values of one group combine. */
    modes: Record<FilterGroup, MatchMode>
    /** How the groups combine with each other. */
    groupsMode: MatchMode
}

export type StatusTab = "all" | "online" | "offline" | "hidden"
export const SORT_FIELDS = ["popularity", "growth", "recent", "name"] as const
export type SortField = (typeof SORT_FIELDS)[number]
export type SortDirection = "asc" | "desc"

const GROUPS_MODE_PARAM = "match"
const modeParam = (group: FilterGroup) => `${group}_match`

function parseChoices(param: string | null, choices: readonly string[]): string[] {
    const wanted = new Set(param?.split(","))
    return choices.filter((choice) => wanted.has(choice))
}

export function parseFilters(params: URLSearchParams): ServerFilters {
    const mode = (group: FilterGroup): MatchMode => (params.get(modeParam(group)) === "all" ? "all" : "any")
    return {
        values: {
            categories: parseCategoriesParam(params.get("categories")),
            languages: parseLanguagesParam(params.get("languages")),
            platform: parseChoices(params.get("platform"), ["java", "bedrock"]),
            // "labymod" is the value used by older shared links.
            launcher: parseChoices(params.get("launcher")?.replace("labymod", "laby") ?? null, ["lunar", "laby"]),
        },
        modes: {
            categories: mode("categories"),
            languages: mode("languages"),
            platform: "any",
            launcher: mode("launcher"),
        },
        groupsMode: params.get(GROUPS_MODE_PARAM) === "any" ? "any" : "all",
    }
}

export const NO_FILTERS = parseFilters(new URLSearchParams())

export function writeFilters(params: URLSearchParams, filters: ServerFilters): void {
    const write = (key: string, value: string | null) => (value ? params.set(key, value) : params.delete(key))

    for (const group of FILTER_GROUPS) {
        write(group, serializeParam(filters.values[group]))
        write(modeParam(group), filters.modes[group] === "all" ? "all" : null)
    }
    write(GROUPS_MODE_PARAM, filters.groupsMode === "any" ? "any" : null)
}

export function clearFilters(filters: ServerFilters): ServerFilters {
    return { ...filters, values: NO_FILTERS.values }
}

export function toggleFilterValue(filters: ServerFilters, group: FilterGroup, value: string): ServerFilters {
    const current = filters.values[group]
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
    return { ...filters, values: { ...filters.values, [group]: next } }
}

export function setGroupMode(filters: ServerFilters, group: FilterGroup, mode: MatchMode): ServerFilters {
    return { ...filters, modes: { ...filters.modes, [group]: mode } }
}

export function getActiveGroups(filters: ServerFilters): FilterGroup[] {
    return FILTER_GROUPS.filter((group) => filters.values[group].length > 0)
}

function hasValue(server: Server, group: FilterGroup, value: string): boolean {
    switch (group) {
        case "categories":
            return server.categories.some((category) => category === value)
        case "languages":
            return server.languages.some((language) => language === value)
        case "platform":
            return (server.type ?? "java") === value
        case "launcher":
            return Boolean(server.client_infos?.[value])
    }
}

function matchesGroup(server: Server, filters: ServerFilters, group: FilterGroup): boolean {
    const test = (value: string) => hasValue(server, group, value)
    return filters.modes[group] === "all" ? filters.values[group].every(test) : filters.values[group].some(test)
}

export function applyFilters(servers: readonly Server[], filters: ServerFilters): Server[] {
    const groups = getActiveGroups(filters)
    if (groups.length === 0) return [...servers]
    return servers.filter((server) => {
        const test = (group: FilterGroup) => matchesGroup(server, filters, group)
        return filters.groupsMode === "all" ? groups.every(test) : groups.some(test)
    })
}

/**
 * Number of servers each option of a group stands for, given what is already
 * selected: an "and" narrows the count, an "or" leaves it untouched.
 */
export function countOptions(
    servers: readonly Server[],
    filters: ServerFilters,
    group: FilterGroup,
    options: readonly string[]
): Map<string, number> {
    const otherGroups = filters.groupsMode === "all" ? getActiveGroups(filters).filter((g) => g !== group) : []
    const required = filters.modes[group] === "all" ? filters.values[group] : []
    const pool = servers.filter(
        (server) =>
            otherGroups.every((other) => matchesGroup(server, filters, other)) &&
            required.every((value) => hasValue(server, group, value))
    )
    return new Map(options.map((option) => [option, pool.filter((server) => hasValue(server, group, option)).length]))
}

/** Hidden servers only ever show up in their dedicated tab. */
export function filterByTab(servers: readonly Server[], tab: StatusTab): Server[] {
    if (tab === "hidden") return servers.filter((server) => server.hidden === true)
    return servers.filter((server) => server.hidden !== true && (tab === "all" || server.last_status === tab))
}

/**
 * `desc` is the natural order of each field: most players, strongest growth,
 * newest, A to Z. Servers without a known growth always come last.
 */
export function sortServers(servers: readonly Server[], field: SortField, direction: SortDirection): Server[] {
    const players = (server: Server) => (server.last_status === "online" ? (server.last_connected ?? 0) : -1)
    const byPlayers = (a: Server, b: Server) => players(b) - players(a) || b.id - a.id

    if (field === "growth") {
        const unknown = (server: Server) => Number(server.growth_30d == null)
        const byGrowth = (a: Server, b: Server) => (b.growth_30d ?? 0) - (a.growth_30d ?? 0)
        return [...servers].sort(
            (a, b) =>
                unknown(a) - unknown(b) || (direction === "desc" ? byGrowth(a, b) : byGrowth(b, a)) || byPlayers(a, b)
        )
    }

    const compare = (a: Server, b: Server) => {
        if (field === "name") return a.name.localeCompare(b.name)
        if (field === "popularity") return byPlayers(a, b)
        return b.id - a.id
    }
    return [...servers].sort((a, b) => (direction === "desc" ? compare(a, b) : compare(b, a)))
}
