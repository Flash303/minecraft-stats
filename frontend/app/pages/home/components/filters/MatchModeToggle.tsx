import { useLanguage } from "@/core/contexts/LanguageContext"
import type { MatchMode } from "@/core/lib/server-filters"
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group"

interface MatchModeToggleProps {
    label: string
    mode: MatchMode
    onChange: (mode: MatchMode) => void
}

export function MatchModeToggle({ label, mode, onChange }: MatchModeToggleProps) {
    const { t } = useLanguage()
    const itemClass = "px-2 py-1 text-xs sm:text-xs"

    return (
        <ToggleGroup
            type="single"
            aria-label={label}
            value={mode}
            onValueChange={(next) => {
                if (next) onChange(next as MatchMode)
            }}
            className="w-auto shrink-0 rounded-lg p-0.5"
        >
            <ToggleGroupItem value="any" title={t("serverList.filters.matchAny")} className={itemClass}>
                {t("serverList.filters.or")}
            </ToggleGroupItem>
            <ToggleGroupItem value="all" title={t("serverList.filters.matchAll")} className={itemClass}>
                {t("serverList.filters.and")}
            </ToggleGroupItem>
        </ToggleGroup>
    )
}
