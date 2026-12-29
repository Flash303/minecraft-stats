import { useEffect, useMemo, type CSSProperties } from "react"
import {
    useLoaderData,
    type ShouldRevalidateFunctionArgs
} from "react-router"
import { useQuery } from "@tanstack/react-query"
import { fetchServers } from "@/core/lib/api"
import type { Server } from "@/core/lib/api"
import { Taupi } from "@/ui/components/Taupi"
import { ServerCard } from "@/pages/home/components/ServerCard"
import { ServerCardSkeleton } from "@/pages/home/components/ServerCardSkeleton"
import { FilteredServerList } from "@/pages/home/components/filters/FilteredServerList"
import { useAuth } from "@clerk/react"
import { useAdmin } from "@/core/contexts/AdminContext"
import { useSearch } from "@/core/hooks/useSearch"
import { searchServers } from "@/core/lib/server-search"
import {
    applyFilters,
    filterByTab,
    getActiveGroups,
    sortServers,
    type StatusTab,
} from "@/core/lib/server-filters"
import { cn } from "@/core/lib/utils"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { SERVERS_QUERY_KEY } from "@/core/lib/query-keys"
import { useServerListParams } from "@/pages/home/hooks/useServerListParams"
import { usePageServerStats } from "@/pages/home/hooks/usePageServerStats"

import { HeroLine } from "@/pages/home/components/HeroLine"
import { FaqSection } from "@/pages/home/components/FaqSection"
import { Pagination } from "@/ui/components/pagination"
import { PageContainer } from "@/ui/layout/PageContainer"

import type { LoaderFunctionArgs, MetaFunction } from "react-router"
import type { Language } from "@/core/lib/i18n"
import { resolveMetaLanguage, staticPageMeta, translateMeta, urlLanguage, type DocumentMeta, type RouteMetaHandle } from "@/core/lib/seo-meta"

const ITEMS_PER_PAGE = 12

export const meta: MetaFunction = ({ matches, location }) => {
    const lang = resolveMetaLanguage(matches)
    return staticPageMeta({ ...homeMetaStrings(lang), path: "/", urlLang: urlLanguage(location) })
}

function homeMetaStrings(lang: Language): DocumentMeta {
    return {
        title: translateMeta(lang, "seo.homeTitle"),
        description: translateMeta(lang, "seo.homeDescription"),
    }
}

export const handle: RouteMetaHandle = {
    getDocumentMeta: (_data: unknown, lang: Language) => homeMetaStrings(lang),
}

// Reduce each server to what the home page actually needs before serializing
// it into the SSR HTML (peak, 7-day growth, ping time... are unused). The
// client then refetches the full list, so no field listed here may be missing
// from the initial card render.
function toServerCardSummary(server: Server): Server {
    return {
        id: server.id,
        name: server.name,
        ip: server.ip,
        port: server.port,
        user_id: server.user_id,
        type: server.type,
        hidden: server.hidden,
        last_status: server.last_status,
        last_connected: server.last_connected,
        growth_30d: server.growth_30d,
        last_version: server.last_version,
        last_sample: server.last_sample,
        last_motd: undefined,
        categories: server.categories,
        languages: server.languages,
        client_infos: {
            ...(server.client_infos?.lunar ? { lunar: { partner: server.client_infos.lunar.partner } } : {}),
            ...(server.client_infos?.laby ? { laby: { partner: server.client_infos.laby.partner } } : {}),
        },
    }
}

export async function loader({ request }: LoaderFunctionArgs) {
    const forwardedFor = request.headers.get("x-forwarded-for") || request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip");
    // Disable stats for SSR to avoid a 4.6MB payload in the HTML.
    // React Query fetches the stats in the background on the client.
    //
    // The data is AWAITED (not deferred): the SSR HTML must already contain
    // the list when hydration starts. React Router boots from an async module
    // script, so hydration can run while a deferred promise is still in
    // flight: the client then hydrates the <Await> fallback while the server
    // HTML carries the resolved list (or vice versa) -> hydration error #418.
    // Awaiting here only delays TTFB by the (fast, stats-free) API call, and
    // changes nothing client-side (React Query seeding + background refetch
    // are untouched; the mini-chart stats are fetched per page on the client).
    try {
        const servers = await fetchServers(undefined, false, forwardedFor)
        return { initialServers: servers.map(toServerCardSummary) }
    } catch (e) {
        console.error("SSR Error:", e)
        return { initialServers: [] }
    }
}

export async function clientLoader(): Promise<{ initialServers: Server[] }> {
    // SPA navigations (e.g. /server/:id -> /): skip the server `_.data`
    // roundtrip. The TanStack Query cache (`SERVERS_QUERY_KEY`, seeded by SSR
    // on first paint) serves the list instantly, otherwise the `useQuery`
    // below fetches it straight from the API.
    return { initialServers: [] }
}

export function shouldRevalidate({
    currentUrl,
    nextUrl,
    defaultShouldRevalidate
}: ShouldRevalidateFunctionArgs) {
    // Navigating within the same page (only query params changed): skip the fetch
    if (currentUrl.pathname === nextUrl.pathname) {
        return false
    }
    // Otherwise keep the default behavior
    return defaultShouldRevalidate
}

export default function ServerList() {
    const { initialServers } = useLoaderData<typeof loader>()

    return <ServerListContent initialServers={initialServers} />
}

function ServerListContent({ initialServers }: { initialServers: Server[] }) {
    const { t } = useLanguage()
    const { getToken, isSignedIn, isLoaded } = useAuth()
    const { isAdmin } = useAdmin()
    const { searchQuery } = useSearch()

    // Single source of truth: the TanStack Query cache, seeded with the SSR
    // data. It replaces the former duplicated load()/handleRefresh(), the
    // module-level caches and the manual refetch on mount.
    // The full list is fetched WITHOUT stats (filters/pagination stay
    // client-side over it); the mini-chart stats are fetched per page below.
    const { data: servers = initialServers || [], isPending, isFetching, error, refetch } = useQuery({
        queryKey: SERVERS_QUERY_KEY,
        queryFn: async () => {
            const token = isLoaded && isSignedIn ? await getToken() : undefined
            return fetchServers(token ?? undefined, false)
        },
        enabled: isLoaded,
        initialData: initialServers || [],
        // Considered stale as soon as seeded -> background refetch on mount,
        // equivalent to the former load(background=true).
        initialDataUpdatedAt: 0,
    })

    // Only show the skeleton when we REALLY have no data (isPending).
    // With initialData, isPending is false, so the skeleton never shows,
    // which prevents the SSR flicker.
    const loading = isPending && servers.length === 0
    const refreshing = isFetching

    const { tab, setTab, filters, setFilters, sort, direction, setSort, page, resetPage, buildPageHref } =
        useServerListParams({ canSeeHidden: isAdmin })

    useEffect(() => {
        if (searchQuery) resetPage()
    }, [searchQuery, resetPage])

    const isSearching = searchQuery.trim() !== ""

    // Search results come ranked by relevance (centralized matcher: prefix >
    // word-start > substring > 1-edit typo, name beats IP).
    const searchedServers = useMemo(
        () => (isSearching ? searchServers(servers, searchQuery) : servers),
        [servers, searchQuery, isSearching]
    )

    const filterableServers = useMemo(() => filterByTab(searchedServers, tab), [searchedServers, tab])

    // Re-sorting search results would bury the best match (e.g. "Eri" showing
    // "Stelerio" before "Erisium").
    const sortedServers = useMemo(() => {
        const matching = applyFilters(filterableServers, filters)
        return isSearching ? matching : sortServers(matching, sort, direction)
    }, [filterableServers, filters, sort, direction, isSearching])

    const tabs = useMemo(() => {
        const matching = applyFilters(searchedServers, filters)
        const ids: StatusTab[] = isAdmin ? ["all", "online", "offline", "hidden"] : ["all", "online", "offline"]
        return ids.map((id) => ({ id, count: filterByTab(matching, id).length }))
    }, [searchedServers, filters, isAdmin])

    const totalPages = Math.ceil(sortedServers.length / ITEMS_PER_PAGE) || 1
    const safeCurrentPage = Math.min(page, totalPages)

    const pageServers = useMemo(() => {
        const start = (safeCurrentPage - 1) * ITEMS_PER_PAGE
        return sortedServers.slice(start, start + ITEMS_PER_PAGE)
    }, [sortedServers, safeCurrentPage])

    // Mini-chart stats, fetched only for the servers of the current page and
    // cached per server until the next refresh.
    const pageServerIds = useMemo(() => pageServers.map(s => s.id), [pageServers])
    const { statsById, isFetching: isFetchingStats, refresh: refreshStats } = usePageServerStats(pageServerIds)

    const paginatedServers = useMemo(
        () => pageServers.map(s => {
            // undefined = not fetched yet (skeleton); null = fetched without
            // stats -> empty list so MiniChart shows "No data".
            if (!statsById.has(s.id)) return s
            return { ...s, data: statsById.get(s.id) ?? [] }
        }),
        [pageServers, statsById]
    )

    const showSkeletons = servers.length === 0 && (loading || refreshing)

    return (
        <>
            {!searchQuery && <HeroLine servers={servers} />}

            <PageContainer size="wide" id="server-list-section" className="scroll-mt-20 pt-8">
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
                    onRefresh={() => {
                        refetch()
                        refreshStats()
                    }}
                    isRefreshing={refreshing || isFetchingStats}
                    allServers={servers}
                    filterableServers={filterableServers}
                    results={sortedServers}
                >
                    {(narrow) => {
                        const gridClass = cn("grid grid-cols-1 gap-6 sm:grid-cols-2", narrow ? "gap-4 xl:gap-6" : "xl:grid-cols-3")

                        if (error) {
                            return (
                                <div className="bg-destructive/10 text-destructive border-destructive/20 my-8 rounded-2xl border p-4 text-center">
                                    {t("serverList.error")}
                                </div>
                            )
                        }
                        if (showSkeletons) {
                            return (
                                <div className={gridClass}>
                                    {Array.from({ length: 6 }).map((_, i) => (
                                        <ServerCardSkeleton key={i} />
                                    ))}
                                </div>
                            )
                        }
                        if (paginatedServers.length === 0) {
                            return (
                                <div className="bg-muted/20 flex flex-col items-center gap-4 rounded-xl border-2 border-dashed px-4 py-16 text-center">
                                    <Taupi mood={servers.length > 0 ? "searching" : "asleep"} className="w-28" />
                                    <p className="text-muted-foreground italic">
                                        {isSearching
                                            ? t("serverList.noSearchResults", { query: searchQuery })
                                            : tab !== "all" || getActiveGroups(filters).length > 0
                                              ? t("serverList.noFilterResults")
                                              : t("serverList.noServers")}
                                    </p>
                                </div>
                            )
                        }
                        return (
                            <>
                                <div className={gridClass}>
                                    {paginatedServers.map((s, index) => (
                                        <div key={s.id} className="rise-in" style={{ "--order": index } as CSSProperties}>
                                            <ServerCard server={s} to={`/server/${s.id}`} />
                                        </div>
                                    ))}
                                </div>
                                {totalPages > 1 && (
                                    <Pagination
                                        currentPage={safeCurrentPage}
                                        totalPages={totalPages}
                                        buildPageHref={buildPageHref}
                                        className="mt-12 mb-8"
                                    />
                                )}
                            </>
                        )
                    }}
                </FilteredServerList>
            </PageContainer>
            <FaqSection />
        </>
    )
}
