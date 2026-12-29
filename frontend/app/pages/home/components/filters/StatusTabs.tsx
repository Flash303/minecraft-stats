import { useLanguage } from "@/core/contexts/LanguageContext"
import { cn } from "@/core/lib/utils"
import type { StatusTab } from "@/core/lib/server-filters"

interface StatusTabsProps {
    tabs: { id: StatusTab; count: number }[]
    active: StatusTab
    onChange: (tab: StatusTab) => void
    className?: string
}

export function StatusTabs({ tabs, active, onChange, className }: StatusTabsProps) {
    const { t } = useLanguage()

    return (
        <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
            {tabs.map(({ id, count }) => {
                const isActive = id === active
                return (
                    <button
                        key={id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onChange(id)}
                        className={cn(
                            "flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors",
                            isActive
                                ? "bg-primary text-primary-foreground"
                                : "text-foreground hover:bg-muted"
                        )}
                    >
                        {t(`serverList.filters.${id}`)}
                        <span className={cn("tabular-nums", !isActive && "text-muted-foreground")}>({count})</span>
                    </button>
                )
            })}
        </div>
    )
}
