import {
    ArrowDownAZ,
    ArrowDownZA,
    ArrowUpDown,
    CalendarPlus,
    History,
    TrendingDown,
    TrendingUp,
    User,
    Users,
    type LucideIcon,
} from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { SortDirection, SortField } from "@/core/lib/server-filters"
import { cn } from "@/core/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/components/select"

const SORT_OPTIONS: { field: SortField; direction: SortDirection; labelKey: string; icon: LucideIcon }[] = [
    { field: "popularity", direction: "desc", labelKey: "serverList.exportSortPopularity", icon: Users },
    { field: "popularity", direction: "asc", labelKey: "serverList.exportSortPopularityAsc", icon: User },
    { field: "growth", direction: "desc", labelKey: "serverList.filters.sortGrowth", icon: TrendingUp },
    { field: "growth", direction: "asc", labelKey: "serverList.filters.sortDecline", icon: TrendingDown },
    { field: "recent", direction: "desc", labelKey: "serverList.exportSortRecent", icon: CalendarPlus },
    { field: "recent", direction: "asc", labelKey: "serverList.filters.sortOldest", icon: History },
    { field: "name", direction: "desc", labelKey: "serverList.exportSortName", icon: ArrowDownAZ },
    { field: "name", direction: "asc", labelKey: "serverList.filters.sortNameDesc", icon: ArrowDownZA },
]

interface SortSelectProps {
    field: SortField
    direction: SortDirection
    onChange: (field: SortField, direction: SortDirection) => void
    /** While searching, results are ranked by relevance and the sort is ignored. */
    isSearching: boolean
    className?: string
}

export function SortSelect({ field, direction, onChange, isSearching, className }: SortSelectProps) {
    const { t } = useLanguage()
    const current = SORT_OPTIONS.findIndex((option) => option.field === field && option.direction === direction)
    const CurrentIcon = isSearching ? ArrowUpDown : SORT_OPTIONS[current].icon

    return (
        <Select
            value={String(current)}
            onValueChange={(index) => {
                const option = SORT_OPTIONS[Number(index)]
                onChange(option.field, option.direction)
            }}
            disabled={isSearching}
        >
            <SelectTrigger
                aria-label={t("serverList.filters.sort")}
                className={cn(
                    "bg-card border-border hover:bg-accent h-11 w-auto min-w-0 flex-1 cursor-pointer gap-2 rounded-full px-4.5 text-sm font-semibold sm:flex-none",
                    className
                )}
            >
                <span className="flex min-w-0 items-center gap-2">
                    <CurrentIcon aria-hidden="true" className="h-4 w-4" />
                    <span className="truncate">
                        {/* Explicit label: Radix only finds it by itself after hydration. */}
                        <SelectValue>
                            {t(isSearching ? "serverList.filters.sortRelevance" : SORT_OPTIONS[current].labelKey)}
                        </SelectValue>
                    </span>
                </span>
            </SelectTrigger>
            <SelectContent align="end">
                {SORT_OPTIONS.map((option, index) => (
                    <SelectItem key={option.labelKey} value={String(index)}>
                        <span className="flex items-center gap-2.5">
                            <option.icon aria-hidden="true" />
                            {t(option.labelKey)}
                        </span>
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    )
}
