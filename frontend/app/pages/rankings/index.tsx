import { useMemo } from "react"
import { useAuth } from "@clerk/react"
import { useQuery } from "@tanstack/react-query"
import { redirect, useLoaderData, type LoaderFunctionArgs, type MetaFunction } from "react-router"
import { Info } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { fetchServer, fetchServers, type Server } from "@/core/lib/api"
import type { Language } from "@/core/lib/i18n"
import { SERVER_MOTD_QUERY_KEY, SERVERS_QUERY_KEY } from "@/core/lib/query-keys"
import { buildRanking, DEFAULT_RANKING, parseRanking, rankingPath, RANKINGS, type Ranking } from "@/core/lib/rankings"
import {
    resolveMetaLanguage,
    siteTitle,
    staticPageMeta,
    translateMeta,
    urlLanguage,
    type DocumentMeta,
    type RouteMetaHandle,
} from "@/core/lib/seo-meta"
import { MINUTE_MS } from "@/core/lib/time"
import { PageContainer } from "@/ui/layout/PageContainer"
import { usePageServerStats } from "@/pages/home/hooks/usePageServerStats"
import { LatestServers } from "./components/LatestServers"
import { RankingChart } from "./components/RankingChart"
import { RankingSwitcher } from "./components/RankingSwitcher"

export { ErrorBoundary } from "@/routes/catchall"

const LOADING_MOTD = { text: "" }

interface RankingData {
    ranking: Ranking
    initialServers: Server[]
}

function rankingMetaStrings(lang: Language, ranking: Ranking): DocumentMeta {
    return {
        title: siteTitle(lang, `rankings.${ranking}.title`),
        description: translateMeta(lang, `rankings.${ranking}.description`),
    }
}

export const meta: MetaFunction<typeof loader> = ({ matches, location, loaderData }) => {
    if (!loaderData) return [{ name: "robots", content: "noindex" }]
    return staticPageMeta({
        ...rankingMetaStrings(resolveMetaLanguage(matches), loaderData.ranking),
        path: rankingPath(loaderData.ranking),
        urlLang: urlLanguage(location),
    })
}

export const handle: RouteMetaHandle = {
    getDocumentMeta: (data: unknown, lang: Language) => {
        const ranking = (data as RankingData | undefined)?.ranking
        return ranking ? rankingMetaStrings(lang, ranking) : null
    },
}

function requireRanking({ params, request }: LoaderFunctionArgs): Ranking {
    if (!params.ranking) throw redirect(rankingPath(DEFAULT_RANKING) + new URL(request.url).search)
    const ranking = parseRanking(params.ranking)
    if (!ranking) throw new Response("Not Found", { status: 404 })
    return ranking
}

/** Only what a ranking displays, to keep the SSR HTML small. */
function toRankedSummary(server: Server): Server {
    return {
        id: server.id,
        name: server.name,
        ip: server.ip,
        port: server.port,
        user_id: server.user_id,
        type: server.type,
        last_status: server.last_status,
        last_connected: server.last_connected,
        last_motd: undefined,
        growth_7d: server.growth_7d,
        growth_30d: server.growth_30d,
        peak_players: server.peak_players,
        peak_date: server.peak_date,
        registered_date: server.registered_date,
        categories: server.categories,
        languages: [],
    }
}

/** The ranking itself, plus the leader of the others for the switcher. */
function selectInitialServers(servers: Server[], ranking: Ranking): Server[] {
    const ranked = buildRanking(servers, ranking)
    const rankedIds = new Set(ranked.map((server) => server.id))
    const leaders = RANKINGS.flatMap((other) => buildRanking(servers, other).slice(0, 1))
    const others = new Set(leaders.filter((server) => !rankedIds.has(server.id)))

    return [...ranked, ...others].map((server, index) =>
        index === 0 && ranking !== "latest" ? { ...toRankedSummary(server), ...getMotdFields(server) } : toRankedSummary(server)
    )
}

/** What the MOTD of the leader displays. */
function getMotdFields(server: Server) {
    return {
        last_max_players: server.last_max_players,
        last_version: server.last_version,
        last_protocol_version: server.last_protocol_version,
        last_ping_time: server.last_ping_time,
        last_sample: server.last_sample,
    }
}

export async function loader(args: LoaderFunctionArgs): Promise<RankingData> {
    const ranking = requireRanking(args)
    const { headers } = args.request
    const forwardedFor = headers.get("x-forwarded-for") || headers.get("cf-connecting-ip") || headers.get("x-real-ip")
    try {
        const servers = await fetchServers(undefined, false, forwardedFor)
        const initialServers = selectInitialServers(servers, ranking)
        const leader = initialServers[0]
        if (leader && ranking !== "latest") {
            leader.last_motd = (await fetchServer(leader.id, undefined, forwardedFor))?.last_motd
        }
        return { ranking, initialServers }
    } catch (e) {
        console.error("SSR Error:", e)
        return { ranking, initialServers: [] }
    }
}

/** SPA navigations read the full list from the React Query cache instead. */
export async function clientLoader(args: LoaderFunctionArgs): Promise<RankingData> {
    return { ranking: requireRanking(args), initialServers: [] }
}

export default function Rankings() {
    const { ranking, initialServers } = useLoaderData<typeof loader>()
    const { t } = useLanguage()
    const { getToken, isSignedIn, isLoaded } = useAuth()

    const { data, isError } = useQuery({
        queryKey: SERVERS_QUERY_KEY,
        queryFn: async () => {
            const token = isLoaded && isSignedIn ? await getToken() : undefined
            return fetchServers(token ?? undefined, false)
        },
        enabled: isLoaded,
    })
    // The SSR ranking stays out of the query (no `initialData`): this partial
    // list must never enter the cache shared with the home page.
    const servers = data ?? (initialServers.length > 0 ? initialServers : undefined)

    const ranked = useMemo(() => servers && buildRanking(servers, ranking), [servers, ranking])
    const rankedIds = useMemo(() => ranked?.map((server) => server.id) ?? [], [ranked])
    const { statsById } = usePageServerStats(rankedIds)

    const leaderId = ranking === "latest" ? undefined : rankedIds[0]
    const { data: leaderMotd = LOADING_MOTD } = useQuery({
        queryKey: [...SERVER_MOTD_QUERY_KEY, leaderId],
        queryFn: async () => (await fetchServer(leaderId!))?.last_motd ?? null,
        enabled: leaderId !== undefined,
        initialData: initialServers.find((server) => server.id === leaderId)?.last_motd,
        staleTime: MINUTE_MS,
    })

    return (
        <PageContainer className="space-y-8 py-8 sm:py-10">
            <header className="max-w-4xl space-y-3">
                <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-foreground">{t(`rankings.${ranking}.title`)}</h1>
                <p className="leading-relaxed text-muted-foreground">{t(`rankings.${ranking}.description`)}</p>
            </header>

            <RankingSwitcher active={ranking} servers={servers} />

            {!ranked ? (
                isError ? (
                    <p className="rounded-2xl border border-destructive/20 bg-destructive/10 p-4 text-center text-destructive">
                        {t("serverList.error")}
                    </p>
                ) : (
                    <div aria-hidden="true" className="h-[40rem] animate-pulse rounded-2xl border bg-muted/40" />
                )
            ) : ranked.length === 0 ? (
                <p className="rounded-2xl border border-dashed px-4 py-16 text-center text-muted-foreground">
                    {t("rankings.empty")}
                </p>
            ) : ranking === "latest" ? (
                <LatestServers servers={ranked} statsById={statsById} />
            ) : (
                <RankingChart servers={ranked} ranking={ranking} statsById={statsById} leaderMotd={leaderMotd} />
            )}

            <p className="flex max-w-3xl gap-2 text-sm leading-relaxed text-muted-foreground">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {t(`rankings.${ranking}.method`)}
            </p>
        </PageContainer>
    )
}
