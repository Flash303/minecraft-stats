import { useLanguage } from "@/core/contexts/LanguageContext"
import { cn } from "@/core/lib/utils"
import type { StatusTab } from "@/core/lib/server-filters"

const TAB_STYLES: Record<StatusTab, { active: string; dot?: string }> = {
    all: { active: "bg-primary text-primary-foreground border-transparent shadow-sm" },
    online: { active: "bg-success/10 text-success border-success/25", dot: "bg-success animate-pulse" },
    offline: { active: "bg-destructive/10 text-destructive border-destructive/25", dot: "bg-destructive" },
    hidden: { active: "bg-warning/10 text-warning border-warning/25", dot: "bg-warning" },
}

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
                const style = TAB_STYLES[id]
                const isActive = id === active
                return (
                    <button
                        key={id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onChange(id)}
                        className={cn(
                            "flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors",
                            isActive
                                ? style.active
                                : "text-muted-foreground hover:text-foreground hover:bg-muted/40 border-transparent"
                        )}
                    >
                        {style.dot && (
                            <span aria-hidden="true" className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)} />
                        )}
                        {t(`serverList.filters.${id}`)}
                        <span className={cn("ml-0.5 font-mono text-xs", isActive ? "opacity-80" : "opacity-50")}>
                            ({count})
                        </span>
                    </button>
                )
            })}
        </div>
    )
}
