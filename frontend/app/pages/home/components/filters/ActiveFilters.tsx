import { Fragment } from "react"
import { X } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import {
    clearFilters,
    getActiveGroups,
    setGroupMode,
    toggleFilterValue,
    type MatchMode,
    type ServerFilters,
} from "@/core/lib/server-filters"
import type { FilterGroupConfig } from "@/pages/home/components/filters/filterGroups"

interface ActiveFiltersProps {
    groups: FilterGroupConfig[]
    filters: ServerFilters
    onChange: (filters: ServerFilters) => void
}

/** Reads like a sentence: `[SkyBlock or Survival] and [French]`. */
export function ActiveFilters({ groups, filters, onChange }: ActiveFiltersProps) {
    const { t } = useLanguage()
    const activeIds = getActiveGroups(filters)
    const activeGroups = groups.filter((group) => activeIds.includes(group.id))
    if (activeGroups.length === 0) return null

    return (
        <div className="mb-5 flex flex-wrap items-center gap-2">
            {activeGroups.map((group, groupIndex) => (
                <Fragment key={group.id}>
                    {groupIndex > 0 && (
                        <Connector
                            mode={filters.groupsMode}
                            onChange={(groupsMode) => onChange({ ...filters, groupsMode })}
                        />
                    )}
                    <div className="border-border bg-card flex flex-wrap items-center gap-1 rounded-3xl border p-1">
                        {group.options
                            .filter((option) => filters.values[group.id].includes(option.value))
                            .map((option, optionIndex) => (
                                <Fragment key={option.value}>
                                    {optionIndex > 0 && (
                                        <Connector
                                            mode={filters.modes[group.id]}
                                            onChange={
                                                group.canMatchAll
                                                    ? (mode) => onChange(setGroupMode(filters, group.id, mode))
                                                    : undefined
                                            }
                                        />
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => onChange(toggleFilterValue(filters, group.id, option.value))}
                                        aria-label={`${t("common.remove")} ${option.label}`}
                                        className="bg-primary/10 hover:bg-destructive/10 hover:text-destructive inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors"
                                    >
                                        {option.icon}
                                        {option.label}
                                        <X aria-hidden="true" className="h-3 w-3 opacity-60" />
                                    </button>
                                </Fragment>
                            ))}
                    </div>
                </Fragment>
            ))}
            <button
                type="button"
                onClick={() => onChange(clearFilters(filters))}
                className="text-muted-foreground hover:text-foreground min-h-8 cursor-pointer px-2 text-xs font-medium transition-colors"
            >
                {t("serverList.filters.reset")}
            </button>
        </div>
    )
}

function Connector({ mode, onChange }: { mode: MatchMode; onChange?: (mode: MatchMode) => void }) {
    const { t } = useLanguage()
    const word = t(mode === "all" ? "serverList.filters.and" : "serverList.filters.or")
    if (!onChange) return <span className="text-muted-foreground px-1.5 text-xs font-semibold">{word}</span>

    return (
        <button
            type="button"
            onClick={() => onChange(mode === "all" ? "any" : "all")}
            title={t(mode === "all" ? "serverList.filters.matchAll" : "serverList.filters.matchAny")}
            className="text-primary hover:bg-primary/10 min-h-8 cursor-pointer rounded-full px-2 text-xs font-semibold underline decoration-dotted underline-offset-4 transition-colors"
        >
            {word}
        </button>
    )
}
