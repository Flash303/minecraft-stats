import { useMemo, useRef, useState, type ReactNode } from "react"
import { ListFilter, RotateCw, X } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { useMediaQuery } from "@/core/hooks/useMediaQuery"
import type { Server } from "@/core/lib/api"
import {
    clearFilters,
    getActiveGroups,
    type ServerFilters,
    type SortDirection,
    type SortField,
    type StatusTab,
} from "@/core/lib/server-filters"
import { cn } from "@/core/lib/utils"
import { ExportServersDatButton } from "@/pages/home/components/ExportServersDatButton"
import { ActiveFilters } from "@/pages/home/components/filters/ActiveFilters"
import { getFilterGroups } from "@/pages/home/components/filters/filterGroups"
import { FilterPanel } from "@/pages/home/components/filters/FilterPanel"
import { SortSelect } from "@/pages/home/components/filters/SortSelect"
import { StatusTabs } from "@/pages/home/components/filters/StatusTabs"
import { Button } from "@/ui/components/button"
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/ui/components/drawer"

interface FilteredServerListProps {
    tabs: { id: StatusTab; count: number }[]
    activeTab: StatusTab
    onTabChange: (tab: StatusTab) => void
    filters: ServerFilters
    onFiltersChange: (filters: ServerFilters) => void
    sort: SortField
    sortDirection: SortDirection
    onSortChange: (field: SortField, direction: SortDirection) => void
    isSearching: boolean
    onRefresh: () => void
    isRefreshing: boolean
    allServers: Server[]
    /** Servers of the current tab and search, before the filters. */
    filterableServers: Server[]
    /** Every matching server, before pagination. */
    results: Server[]
    /** Renders the cards; `narrow` when the filter panel takes part of the width. */
    children: (narrow: boolean) => ReactNode
}

/**
 * Server list with its toolbar. The filters are docked beside the cards on
 * large screens, so they never cover them, and open in a drawer below that.
 */
export function FilteredServerList({
    tabs,
    activeTab,
    onTabChange,
    filters,
    onFiltersChange,
    sort,
    sortDirection,
    onSortChange,
    isSearching,
    onRefresh,
    isRefreshing,
    allServers,
    filterableServers,
    results,
    children,
}: FilteredServerListProps) {
    const { t } = useLanguage()
    const isLargeScreen = useMediaQuery("(min-width: 1024px)")
    const [open, setOpen] = useState(false)
    const listRef = useRef<HTMLDivElement>(null)

    const groups = useMemo(() => getFilterGroups(t, allServers), [t, allServers])
    const activeCount = getActiveGroups(filters).reduce((total, group) => total + filters.values[group].length, 0)
    const isDocked = open && isLargeScreen

    const changeFilters = (next: ServerFilters) => {
        onFiltersChange(next)
        // Filtering from further down the page: bring the first results back.
        // The sticky panel keeps the same position on screen.
        const list = listRef.current
        if (isDocked && list && list.getBoundingClientRect().top < 0) list.scrollIntoView()
    }

    const panel = (
        <FilterPanel groups={groups} filters={filters} onChange={changeFilters} servers={filterableServers} />
    )
    const resetButton = activeCount > 0 && (
        <button
            type="button"
            onClick={() => changeFilters(clearFilters(filters))}
            className="text-muted-foreground hover:text-foreground cursor-pointer text-xs font-medium transition-colors"
        >
            {t("serverList.filters.reset")}
        </button>
    )

    return (
        <>
            <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-3 border-b pb-4">
                <StatusTabs
                    tabs={tabs}
                    active={activeTab}
                    onChange={onTabChange}
                    className="grow basis-[calc(100%-7rem)] lg:order-2 lg:basis-auto"
                />
                <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className={cn(
                        "order-2 flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4.5 text-sm font-semibold transition-colors lg:order-1",
                        open || activeCount > 0
                            ? "border-primary bg-card text-foreground hover:bg-accent dark:border-primary/50 dark:bg-primary/10 dark:hover:bg-primary/15"
                            : "border-border bg-card text-foreground hover:bg-accent"
                    )}
                >
                    <ListFilter aria-hidden="true" className="h-4 w-4 shrink-0" />
                    {t("serverList.filters.title")}
                    {activeCount > 0 && (
                        <span className="bg-primary text-primary-foreground flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-2xs font-bold">
                            {activeCount}
                        </span>
                    )}
                </button>
                <SortSelect
                    field={sort}
                    direction={sortDirection}
                    onChange={onSortChange}
                    isSearching={isSearching}
                    className="order-3"
                />
                <div className="order-1 flex items-center gap-2 self-start lg:order-4">
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={isRefreshing}
                        title={t("common.refresh")}
                        aria-label={t("common.refresh")}
                        className="border-border bg-card hover:bg-accent flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <RotateCw
                            aria-hidden="true"
                            className={cn("h-4 w-4", isRefreshing && "text-primary animate-spin")}
                        />
                    </button>
                    <ExportServersDatButton servers={results} />
                </div>
            </div>

            <div ref={listRef} className="flex scroll-mt-20 items-start gap-5 xl:gap-6">
                {isDocked && (
                    <aside
                        aria-label={t("serverList.filters.title")}
                        className="border-border bg-card sticky top-20 max-h-[calc(100dvh-6rem)] w-64 xl:w-72 shrink-0 overflow-y-auto rounded-2xl border shadow-card p-3 xl:p-4"
                    >
                        <div className="mb-3 flex items-center gap-3">
                            <p className="mr-auto font-display text-lg font-bold">{t("serverList.filters.title")}</p>
                            {resetButton}
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                aria-label={t("common.closeDialog")}
                                className="text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer rounded-full p-1.5 transition-colors"
                            >
                                <X aria-hidden="true" className="h-4 w-4" />
                            </button>
                        </div>
                        {panel}
                    </aside>
                )}
                <div className="min-w-0 flex-1">
                    <ActiveFilters groups={groups} filters={filters} onChange={changeFilters} />
                    {children(isDocked)}
                </div>
            </div>

            <Drawer open={open && !isLargeScreen} onOpenChange={setOpen}>
                <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[88dvh]">
                    <div className="flex items-center justify-between px-5 pt-3 pb-2">
                        <DrawerTitle>{t("serverList.filters.title")}</DrawerTitle>
                        {resetButton}
                    </div>
                    <DrawerDescription className="sr-only">
                        {t("serverList.filters.drawerDescription")}
                    </DrawerDescription>
                    <div className="min-h-0 overflow-y-auto px-5 pt-1 pb-5">{panel}</div>
                    <div className="border-border border-t p-4">
                        <Button className="h-11 w-full" onClick={() => setOpen(false)}>
                            {t("serverList.filters.showResults", { count: String(results.length) })}
                        </Button>
                    </div>
                </DrawerContent>
            </Drawer>
        </>
    )
}
