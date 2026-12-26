import { useMemo, useState } from "react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { cn } from "@/core/lib/utils"
import { countOptions, setGroupMode, toggleFilterValue, type ServerFilters } from "@/core/lib/server-filters"
import type { Server } from "@/core/lib/api"
import { MatchModeToggle } from "@/pages/home/components/filters/MatchModeToggle"
import type { FilterGroupConfig } from "@/pages/home/components/filters/filterGroups"

const COLLAPSED_OPTIONS = 8

interface FilterPanelProps {
    groups: FilterGroupConfig[]
    filters: ServerFilters
    onChange: (filters: ServerFilters) => void
    /** Servers of the current tab and search, before the filters. */
    servers: Server[]
}

export function FilterPanel({ groups, filters, onChange, servers }: FilterPanelProps) {
    const { t } = useLanguage()

    return (
        <div className="space-y-5">
            {groups.map((group) => (
                <FilterGroupSection
                    key={group.id}
                    group={group}
                    filters={filters}
                    onChange={onChange}
                    servers={servers}
                />
            ))}
            <div className="border-border/50 space-y-1.5 border-t pt-4">
                <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{t("serverList.filters.betweenGroups")}</p>
                    <MatchModeToggle
                        label={t("serverList.filters.betweenGroups")}
                        mode={filters.groupsMode}
                        onChange={(groupsMode) => onChange({ ...filters, groupsMode })}
                    />
                </div>
                <p className="text-muted-foreground text-xs">
                    {t(filters.groupsMode === "all" ? "serverList.filters.matchAll" : "serverList.filters.matchAny")}
                </p>
            </div>
        </div>
    )
}

function FilterGroupSection({
    group,
    filters,
    onChange,
    servers,
}: Omit<FilterPanelProps, "groups"> & { group: FilterGroupConfig }) {
    const { t } = useLanguage()
    const [expanded, setExpanded] = useState(false)
    const selected = filters.values[group.id]
    const mode = filters.modes[group.id]

    const counts = useMemo(
        () => countOptions(servers, filters, group.id, group.options.map((option) => option.value)),
        [servers, filters, group]
    )

    const visibleOptions = expanded
        ? group.options
        : group.options.filter((option, index) => index < COLLAPSED_OPTIONS || selected.includes(option.value))
    const hiddenCount = group.options.length - visibleOptions.length

    return (
        <div role="group" aria-label={group.label} className="space-y-2">
            <div className="flex min-h-8 items-center justify-between gap-2">
                <p className="text-sm font-semibold">{group.label}</p>
                {group.canMatchAll && (
                    <MatchModeToggle
                        label={group.label}
                        mode={mode}
                        onChange={(next) => onChange(setGroupMode(filters, group.id, next))}
                    />
                )}
            </div>
            <div className="flex flex-wrap gap-1.5">
                {visibleOptions.map((option) => {
                    const active = selected.includes(option.value)
                    const count = counts.get(option.value) ?? 0
                    return (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onChange(toggleFilterValue(filters, group.id, option.value))}
                            className={cn(
                                "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors lg:min-h-8 lg:px-2",
                                active
                                    ? "border-primary bg-primary/15 text-foreground"
                                    : "border-border bg-background/40 text-muted-foreground hover:bg-accent hover:text-foreground",
                                count === 0 && !active && "opacity-50"
                            )}
                        >
                            {option.icon}
                            {option.label}
                            <span className="font-mono text-2xs opacity-70">{count}</span>
                        </button>
                    )
                })}
                {(expanded || hiddenCount > 0) && (
                    <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setExpanded(!expanded)}
                        className="text-muted-foreground hover:text-primary min-h-9 cursor-pointer px-2 text-xs font-medium transition-colors lg:min-h-8"
                    >
                        {expanded
                            ? t("serverDetail.sidebar.showLess")
                            : t("serverDetail.sidebar.showMore").replace("{count}", String(hiddenCount))}
                    </button>
                )}
            </div>
        </div>
    )
}
