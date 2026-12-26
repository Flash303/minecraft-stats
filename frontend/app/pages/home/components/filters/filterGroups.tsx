import type { ReactNode } from "react"
import type { Server } from "@/core/lib/api"
import { countOptions, NO_FILTERS, type FilterGroup } from "@/core/lib/server-filters"
import { BedrockLogo } from "@/ui/components/BedrockLogo"
import { JavaLogo } from "@/ui/components/JavaLogo"
import { LabyLogo } from "@/ui/components/LabyLogo"
import { LunarLogo } from "@/ui/components/LunarLogo"
import { getCategoryOptions, getLanguageOptions } from "@/ui/components/TaxonomyIcons"

export interface FilterOption {
    value: string
    label: string
    icon?: ReactNode
}

export interface FilterGroupConfig {
    id: FilterGroup
    label: string
    options: FilterOption[]
    /** False when a server can only have one value, which makes "and" pointless. */
    canMatchAll: boolean
}

/**
 * Options go from the most to the least common over the whole server list, not
 * the filtered one, so that they never move while the user is filtering.
 */
export function getFilterGroups(t: (key: string) => string, servers: readonly Server[]): FilterGroupConfig[] {
    const groups: FilterGroupConfig[] = [
        {
            id: "categories",
            label: t("serverList.filters.categories"),
            options: getCategoryOptions(t),
            canMatchAll: true,
        },
        {
            id: "languages",
            label: t("serverList.filters.languages"),
            options: getLanguageOptions(t),
            canMatchAll: true,
        },
        {
            id: "platform",
            label: t("serverList.filters.platform"),
            options: [
                {
                    value: "java",
                    label: t("serverList.filters.java"),
                    icon: <JavaLogo className="h-3.5 w-3.5 text-amber-500" />,
                },
                {
                    value: "bedrock",
                    label: t("serverList.filters.bedrock"),
                    icon: <BedrockLogo className="h-3.5 w-3.5" />,
                },
            ],
            canMatchAll: false,
        },
        {
            id: "launcher",
            label: t("serverList.filters.launcher"),
            options: [
                {
                    value: "lunar",
                    label: t("serverList.filters.lunar"),
                    icon: <LunarLogo className="h-3.5 w-3.5 text-sky-500" />,
                },
                {
                    value: "laby",
                    label: t("serverList.filters.laby"),
                    icon: <LabyLogo className="h-3.5 w-3.5 text-foreground" />,
                },
            ],
            canMatchAll: true,
        },
    ]

    return groups.map((group) => {
        const values = group.options.map((option) => option.value)
        const totals = countOptions(servers, NO_FILTERS, group.id, values)
        const total = (option: FilterOption) => totals.get(option.value) ?? 0
        return { ...group, options: [...group.options].sort((a, b) => total(b) - total(a)) }
    })
}
