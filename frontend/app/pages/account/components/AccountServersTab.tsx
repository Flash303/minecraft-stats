import { useMemo, useState } from "react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Alert, Server } from "@/core/lib/api"
import { applyFilters, filterByTab, getActiveGroups, sortServers, type StatusTab } from "@/core/lib/server-filters"
import { searchServers } from "@/core/lib/server-search"
import { cn } from "@/core/lib/utils"
import { FilteredServerList } from "@/pages/home/components/filters/FilteredServerList"
import { useServerListParams } from "@/pages/home/hooks/useServerListParams"
import { Pagination } from "@/ui/components/pagination"
import { Taupi } from "@/ui/components/Taupi"
import { AccountServerRow, SERVER_ROW_COLUMNS } from "./AccountServerRow"
import { AccountServersSearchBar } from "./AccountServersSearchBar"
import type { AlertActions } from "./ServerAlertsDialog"

interface AccountServersTabProps extends AlertActions {
    loading: boolean
    servers: Server[]
    alertsByServer: ReadonlyMap<number, Alert[]>
    onRefresh: () => void
    onServerChanged: () => void
}

const ITEMS_PER_PAGE = 10

export function AccountServersTab({ loading, servers, alertsByServer, onRefresh, onServerChanged, ...alertActions }: AccountServersTabProps) {
    const { t } = useLanguage()
    const [searchQuery, setSearchQuery] = useState("")
    const { tab, setTab, filters, setFilters, sort, direction, setSort, page, resetPage, buildPageHref } =
        useServerListParams({ canSeeHidden: true })

    const isSearching = searchQuery.trim() !== ""
    const searchedServers = useMemo(
        () => (isSearching ? searchServers(servers, searchQuery) : servers),
        [servers, searchQuery, isSearching]
    )
    const filterableServers = useMemo(() => filterByTab(searchedServers, tab), [searchedServers, tab])
    // Search results stay ranked by relevance.
    const results = useMemo(() => {
        const matching = applyFilters(filterableServers, filters)
        return isSearching ? matching : sortServers(matching, sort, direction)
    }, [filterableServers, filters, sort, direction, isSearching])

    const tabs = useMemo(() => {
        const matching = applyFilters(searchedServers, filters)
        const ids: StatusTab[] = ["all", "online", "offline"]
        if (servers.some((server) => server.hidden)) ids.push("hidden")
        return ids.map((id) => ({ id, count: filterByTab(matching, id).length }))
    }, [servers, searchedServers, filters])

    const totalPages = Math.max(1, Math.ceil(results.length / ITEMS_PER_PAGE))
    const currentPage = Math.min(page, totalPages)
    const pageServers = results.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)

    if (servers.length === 0) {
        return loading ? (
            <ServerRowsSkeleton />
        ) : (
            <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed px-4 py-16 text-center">
                <Taupi mood="asleep" className="w-28" />
                <div>
                    <h2 className="text-lg font-bold text-foreground">{t("profile.servers.noServersTitle")}</h2>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">{t("profile.servers.noServersDescription")}</p>
                </div>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-5">
            <AccountServersSearchBar
                value={searchQuery}
                onChange={(query) => {
                    setSearchQuery(query)
                    resetPage()
                }}
            />
            <div>
                <FilteredServerList
                    tabs={tabs}
                    activeTab={tab}
                    onTabChange={setTab}
                    filters={filters}
                    onFiltersChange={setFilters}
                    sort={sort}
                    sortDirection={direction}
                    onSortChange={setSort}
                    isSearching={isSearching}
                    onRefresh={onRefresh}
                    isRefreshing={loading}
                    allServers={servers}
                    filterableServers={filterableServers}
                    results={results}
                >
                    {() =>
                        results.length === 0 ? (
                            <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed px-4 py-16 text-center">
                                <Taupi mood="searching" className="w-28" />
                                <p className="max-w-md text-sm text-muted-foreground">
                                    {isSearching && getActiveGroups(filters).length === 0
                                        ? t("profile.servers.noSearchResults", { query: searchQuery })
                                        : t("serverList.noFilterResults")}
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="@container overflow-hidden rounded-2xl border bg-card shadow-card">
                                    <div
                                        className={cn(
                                            SERVER_ROW_COLUMNS,
                                            "hidden border-b px-5 py-2.5 text-xs font-semibold text-muted-foreground @3xl:grid"
                                        )}
                                    >
                                        <span>{t("rankings.server")}</span>
                                        <span>{t("serverDetail.last24Hours")}</span>
                                        <span className="text-end">{t("common.players_maj")}</span>
                                        {/* The growth badges carry their own unit. */}
                                        <span className="col-start-5 text-end">{t("profile.servers.record")}</span>
                                    </div>
                                    <ul className="divide-y">
                                        {pageServers.map((server) => (
                                            <AccountServerRow
                                                key={server.id}
                                                server={server}
                                                alerts={alertsByServer.get(server.id) ?? []}
                                                onSuccess={onServerChanged}
                                                {...alertActions}
                                            />
                                        ))}
                                    </ul>
                                </div>
                                {totalPages > 1 && (
                                    <Pagination currentPage={currentPage} totalPages={totalPages} buildPageHref={buildPageHref} className="mt-8" />
                                )}
                            </>
                        )
                    }
                </FilteredServerList>
            </div>
        </div>
    )
}

function ServerRowsSkeleton() {
    return (
        <div className="animate-pulse divide-y overflow-hidden rounded-2xl border bg-card shadow-card">
            {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="flex items-center gap-3 px-5 py-4">
                    <div className="size-11 shrink-0 rounded-xl bg-muted" />
                    <div className="flex-1 space-y-2">
                        <div className="h-4 w-36 rounded-full bg-muted" />
                        <div className="h-3 w-24 rounded-full bg-muted" />
                    </div>
                    <div className="h-6 w-14 rounded-full bg-muted" />
                </div>
            ))}
        </div>
    )
}
