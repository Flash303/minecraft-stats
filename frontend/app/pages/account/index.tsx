import { useState, useEffect, useCallback, useMemo, type ReactNode } from "react"
import { useAuth, useUser } from "@clerk/react"
import { useQuery } from "@tanstack/react-query"
import { fetchMyServers, fetchAllUserAlerts, fetchServers, deleteAlert } from "@/core/lib/api"
import type { Server, Alert } from "@/core/lib/api"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { User, Server as ServerIcon, Bell, Settings, type LucideIcon } from "lucide-react"
import { Link, useLocation } from "react-router"
import type { MetaFunction } from "react-router"
import { SERVERS_QUERY_KEY } from "@/core/lib/query-keys"
import { resolveMetaLanguage, siteTitle } from "@/core/lib/seo-meta"
import { cn } from "@/core/lib/utils"

import { useWebPush } from "@/core/hooks/useWebPush"
import { useToast } from "@/core/hooks/useToast"
import { useInvalidateServers } from "@/core/hooks/useInvalidateServers"
import { AccountServersTab } from "./components/AccountServersTab"
import { AccountAlertsTab } from "./components/AccountAlertsTab"
import { AccountProfileTab } from "./components/AccountProfileTab"
import { RollingNumber } from "@/ui/components/RollingNumber"
import { PageContainer } from "@/ui/layout/PageContainer"

const TABS: { id: "servers" | "alerts" | "settings"; path: string; icon: LucideIcon }[] = [
    { id: "servers", path: "/account/servers", icon: ServerIcon },
    { id: "alerts", path: "/account/alerts", icon: Bell },
    { id: "settings", path: "/account", icon: Settings },
]

export const meta: MetaFunction = ({ matches }) => {
    const lang = resolveMetaLanguage(matches)
    return [
        { title: siteTitle(lang, "common.mySpace") },
        { name: "robots", content: "noindex, nofollow" }
    ]
}

export default function Account() {
    const { t } = useLanguage()
    const { showToast } = useToast()
    const { user, isLoaded, isSignedIn } = useUser()
    const { getToken } = useAuth()
    const location = useLocation()
    // Check if URL has /servers or /alerts
    const isServersPath = location.pathname.includes('/servers')
    const isAlertsPath = location.pathname.includes('/alerts')
    const activeTab = isServersPath ? "servers" : isAlertsPath ? "alerts" : "settings"

    const [servers, setServers] = useState<Server[]>([])
    const [alerts, setAlerts] = useState<Alert[]>([])
    const [loading, setLoading] = useState(true)
    const invalidateServers = useInvalidateServers()

    const push = useWebPush(getToken)
    const { checkSubscription } = push

    const loadData = useCallback(async () => {
        if (!isLoaded || !isSignedIn) return
        setLoading(true)
        try {
            const token = await getToken()
            if (token) {
                const [mine, allAlerts] = await Promise.all([fetchMyServers(token, true), fetchAllUserAlerts(token)])
                setServers(mine)
                setAlerts(allAlerts)
            }
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }, [getToken, isLoaded, isSignedIn])

    // After a rename: reload "my servers" AND invalidate the global cache so
    // the home page and Ctrl+K show the new name.
    const handleServersMutated = useCallback(() => {
        loadData()
        invalidateServers()
    }, [loadData, invalidateServers])

    useEffect(() => {
        if (isLoaded) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadData()
            checkSubscription()
        }
    }, [isLoaded, loadData, checkSubscription])

    const handleDeleteAlert = async (alertId: number) => {
        const token = await getToken()
        if (!token) return

        const success = await deleteAlert(alertId, token)
        if (success) {
            setAlerts(prev => prev.filter(a => a.id !== alertId))
            showToast("success", t("alerts.deleteSuccess"))
        } else {
            showToast("error", t("alerts.deleteError"))
        }
    }

    const alertsByServer = useMemo(() => {
        const byServer = new Map<number, Alert[]>()
        for (const alert of alerts) byServer.set(alert.server_id, [...(byServer.get(alert.server_id) ?? []), alert])
        return byServer
    }, [alerts])

    // Alerts can watch the servers of other people: their name comes from the
    // public list, usually already in cache.
    const isWatchingOthers = !loading && [...alertsByServer.keys()].some((id) => !servers.some((server) => server.id === id))
    const { data: publicServers } = useQuery({
        queryKey: SERVERS_QUERY_KEY,
        queryFn: async () => fetchServers((await getToken()) ?? undefined, false),
        enabled: isWatchingOthers,
    })
    const serversById = useMemo(
        () => new Map([...(publicServers ?? []), ...servers].map((server) => [server.id, server])),
        [publicServers, servers]
    )

    const onlineServers = servers.filter((server) => server.last_status === "online")
    const playerCount = onlineServers.reduce((total, server) => total + (server.last_connected ?? 0), 0)

    const alertActions = {
        onAlertCreated: (alert: Alert) => setAlerts((prev) => [...prev, alert]),
        onAlertDeleted: handleDeleteAlert,
    }

    if (!isSignedIn && isLoaded) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="flex flex-col items-center gap-4 animate-in fade-in zoom-in duration-500">
                    <User className="h-16 w-16 text-muted-foreground/30" />
                    <p className="text-muted-foreground text-lg font-medium">{t("profile.unauthenticated")}</p>
                </div>
            </div>
        )
    }

    return (
        <>
            <div className="border-b">
                <PageContainer size="wide" className="pt-8 pb-10 sm:pt-10 sm:pb-12">
                    <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                            {user?.imageUrl ? (
                                <img src={user.imageUrl} alt="" loading="lazy" decoding="async" className="h-16 w-16 shrink-0 rounded-full sm:h-20 sm:w-20" />
                            ) : (
                                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border bg-card sm:h-20 sm:w-20">
                                    <User className="h-8 w-8 text-primary" />
                                </div>
                            )}
                            <div className="min-w-0">
                                <h1 className="text-3xl font-extrabold tracking-tight text-foreground break-words sm:text-4xl">
                                    {t("profile.hello", { name: user?.firstName || user?.username || t("profile.defaultUser") })}
                                </h1>
                                <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground break-words">
                                    <span className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full bg-success" />
                                    <span className="min-w-0">{t("profile.loggedInAs", { email: user?.primaryEmailAddress?.emailAddress || "" })}</span>
                                </p>
                            </div>
                        </div>
                        
                        <dl className="grid grid-cols-2 gap-3 sm:flex sm:gap-4">
                            <StatTile label={t("hero.stats.players")} className="col-span-2">
                                <RollingNumber value={playerCount} />
                            </StatTile>
                            <StatTile label={t("hero.stats.online")}>
                                {onlineServers.length}
                                <span className="text-lg text-muted-foreground">/{servers.length}</span>
                            </StatTile>
                            <StatTile label={t("profile.tabs.alerts")}>{alerts.length}</StatTile>
                        </dl>
                    </div>
                </PageContainer>
            </div>

            <PageContainer size="wide" className="py-8">
                <nav className="mb-8 flex items-center gap-4 overflow-x-auto border-b px-1 sm:gap-6">
                    {TABS.map(({ id, path, icon: Icon }) => (
                        <Link
                            key={id}
                            to={path}
                            preventScrollReset
                            aria-current={id === activeTab ? "page" : undefined}
                            className={cn(
                                "flex min-h-11 shrink-0 items-center gap-2.5 border-b-2 text-sm font-semibold whitespace-nowrap transition-colors",
                                id === activeTab
                                    ? "border-primary text-foreground"
                                    : "border-transparent text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <Icon aria-hidden="true" className="h-4 w-4" />
                            {t(`profile.tabs.${id}`)}
                        </Link>
                    ))}
                </nav>

                {/* Tab Content */}
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    {activeTab === "servers" && (
                        <AccountServersTab
                            loading={loading}
                            servers={servers}
                            alertsByServer={alertsByServer}
                            onRefresh={loadData}
                            onServerChanged={handleServersMutated}
                            {...alertActions}
                        />
                    )}

                    {activeTab === "alerts" && (
                        <AccountAlertsTab
                            push={push}
                            loading={loading}
                            alertsByServer={alertsByServer}
                            serversById={serversById}
                            {...alertActions}
                        />
                    )}

                    {activeTab === "settings" && <AccountProfileTab />}
                </div>
            </PageContainer>
        </>
    )
}

function StatTile({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
    return (
        <div className={cn("flex min-w-0 flex-col rounded-2xl border bg-card px-5 py-4 shadow-card sm:min-w-[120px]", className)}>
            <dt className="mb-1 text-sm text-muted-foreground">{label}</dt>
            <dd className="font-display text-3xl leading-none font-extrabold tabular-nums">{children}</dd>
        </div>
    )
}
