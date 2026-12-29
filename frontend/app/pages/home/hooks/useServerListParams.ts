import { useCallback, useMemo } from "react"
import { useLocation, useSearchParams } from "react-router"
import {
    parseFilters,
    SORT_FIELDS,
    writeFilters,
    type ServerFilters,
    type SortDirection,
    type SortField,
    type StatusTab,
} from "@/core/lib/server-filters"

/** Tab, filters, sort and page of the server list, all stored in the URL. */
export function useServerListParams({ canSeeHidden }: { canSeeHidden: boolean }) {
    const { pathname } = useLocation()
    const [searchParams, setSearchParams] = useSearchParams()

    const tabParam = searchParams.get("tab")
    const tab: StatusTab =
        tabParam === "online" || tabParam === "offline" || (tabParam === "hidden" && canSeeHidden) ? tabParam : "all"

    const sortParam = searchParams.get("sort")
    const sort: SortField = SORT_FIELDS.find((field) => field === sortParam) ?? "popularity"
    const direction: SortDirection = searchParams.get("dir") === "asc" ? "asc" : "desc"

    const filters = useMemo(() => parseFilters(searchParams), [searchParams])
    const page = Math.max(1, Number(searchParams.get("page")) || 1)

    // Any change brings the user back to the first page.
    const updateParams = useCallback(
        (update: (params: URLSearchParams) => void) => {
            setSearchParams(
                (prev) => {
                    const next = new URLSearchParams(prev)
                    update(next)
                    next.delete("page")
                    return next
                },
                { replace: true, preventScrollReset: true }
            )
        },
        [setSearchParams]
    )

    const setTab = (next: StatusTab) =>
        updateParams((params) => (next === "all" ? params.delete("tab") : params.set("tab", next)))

    const setFilters = (next: ServerFilters) => updateParams((params) => writeFilters(params, next))

    const setSort = (field: SortField, dir: SortDirection) =>
        updateParams((params) => {
            if (field === "popularity") params.delete("sort")
            else params.set("sort", field)
            if (dir === "desc") params.delete("dir")
            else params.set("dir", dir)
        })

    const resetPage = useCallback(() => updateParams(() => {}), [updateParams])

    const buildPageHref = useCallback(
        (target: number) => {
            const next = new URLSearchParams(searchParams)
            if (target <= 1) next.delete("page")
            else next.set("page", target.toString())
            const query = next.toString()
            return query ? `${pathname}?${query}` : pathname
        },
        [searchParams, pathname]
    )

    return { tab, setTab, filters, setFilters, sort, direction, setSort, page, resetPage, buildPageHref }
}
