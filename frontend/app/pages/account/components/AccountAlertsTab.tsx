import { Bell, BellOff, Plus } from "lucide-react"
import { Link } from "react-router"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { useWebPush } from "@/core/hooks/useWebPush"
import type { Alert, Server } from "@/core/lib/api"
import { cn, formatNumber } from "@/core/lib/utils"
import { AlertRules } from "@/ui/alerts/AlertRules"
import { Button } from "@/ui/components/button"
import { ServerIcon } from "@/ui/components/ServerIcon"
import { Taupi } from "@/ui/components/Taupi"
import { ServerAlertsDialog, type AlertActions } from "./ServerAlertsDialog"

interface AccountAlertsTabProps extends AlertActions {
    push: ReturnType<typeof useWebPush>
    loading: boolean
    alertsByServer: ReadonlyMap<number, Alert[]>
    /** Every known server: alerts can also watch the servers of other people. */
    serversById: ReadonlyMap<number, Server>
}

export function AccountAlertsTab({ push, loading, alertsByServer, serversById, ...alertActions }: AccountAlertsTabProps) {
    const { t } = useLanguage()
    const groups = [...alertsByServer]
        .map(([serverId, alerts]) => ({ serverId, alerts, server: serversById.get(serverId) }))
        .sort((a, b) => (a.server?.name ?? "").localeCompare(b.server?.name ?? ""))

    return (
        <div className="flex flex-col gap-6">
            <PushCard push={push} />

            {groups.length > 0 ? (
                <div className="grid items-start gap-4 md:grid-cols-2 lg:gap-6">
                    {groups.map((group) => (
                        <ServerAlertsCard key={group.serverId} {...group} {...alertActions} />
                    ))}
                </div>
            ) : loading ? (
                <div className="grid animate-pulse gap-4 md:grid-cols-2 lg:gap-6">
                    <div className="h-48 rounded-2xl border bg-card" />
                    <div className="h-48 rounded-2xl border bg-card" />
                </div>
            ) : (
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed px-4 py-12 text-center">
                    <div>
                        <h2 className="text-lg font-bold text-foreground">{t("profile.noAlertsGlobal")}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{t("profile.alerts.emptyHint")}</p>
                    </div>
                    <Button asChild variant="outline" size="lg">
                        <Link to="/account/servers">{t("profile.tabs.servers")}</Link>
                    </Button>
                </div>
            )}
        </div>
    )
}

/** Taupi stands guard once the alerts can reach this device. */
function PushCard({ push }: { push: AccountAlertsTabProps["push"] }) {
    const { t } = useLanguage()
    const { isPushSupported, isSubscribed, checkingSubscription, actionLoading, handleSubscribe, handleUnsubscribe } = push
    const state = isSubscribed ? "watching" : "sleeping"
    const isChecking = isPushSupported && checkingSubscription

    return (
        <section className="flex flex-col gap-5 rounded-2xl border bg-card p-5 shadow-card sm:flex-row sm:items-center sm:p-6">
            <div className={cn("flex min-w-0 flex-1 items-center gap-4 transition-opacity sm:gap-5", isChecking && "opacity-0")}>
                <Taupi mood={isSubscribed ? "alert" : "asleep"} className="w-20 sm:w-24" />
                <div className="min-w-0">
                    <h2 className="text-lg font-bold text-foreground">{t(`profile.alerts.${state}.title`)}</h2>
                    <p className="text-sm text-muted-foreground">
                        {isPushSupported ? t(`profile.alerts.${state}.reason`) : t("alerts.pushNotSupported")}
                    </p>
                </div>
            </div>
            {isPushSupported && !isChecking && (
                <Button
                    size="lg"
                    variant={isSubscribed ? "outline" : "default"}
                    className="cursor-pointer"
                    onClick={isSubscribed ? handleUnsubscribe : handleSubscribe}
                    disabled={actionLoading}
                >
                    {isSubscribed ? <BellOff /> : <Bell />}
                    {t(isSubscribed ? "profile.alerts.pushDisable" : "profile.alerts.pushEnable")}
                </Button>
            )}
        </section>
    )
}

interface ServerAlertsCardProps extends AlertActions {
    serverId: number
    server: Server | undefined
    alerts: Alert[]
}

function ServerAlertsCard({ serverId, server, alerts, ...alertActions }: ServerAlertsCardProps) {
    const { t, language } = useLanguage()
    const name = server?.name ?? `${t("rankings.server")} #${serverId}`
    const isOnline = server?.last_status === "online"

    return (
        <section className="rounded-2xl border bg-card p-5 pb-3 shadow-card">
            <div className="flex items-center gap-3 border-b pb-4">
                <ServerIcon serverId={serverId} className="size-11 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                    <h2 className="truncate font-bold tracking-tight">
                        <Link to={`/server/${serverId}`} prefetch="intent" className="text-foreground transition-colors hover:text-primary">
                            {name}
                        </Link>
                    </h2>
                    {server && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span className={cn("size-2 shrink-0 rounded-full", isOnline ? "bg-success" : "bg-destructive")} />
                            {isOnline
                                ? `${formatNumber(language, server.last_connected ?? 0)} ${t("common.players")}`
                                : t("common.offline")}
                        </p>
                    )}
                </div>
                <ServerAlertsDialog serverId={serverId} serverName={name} alerts={alerts} {...alertActions}>
                    <Button
                        variant="outline"
                        size="icon"
                        title={t("alerts.addAlert")}
                        aria-label={`${t("alerts.addAlert")} : ${name}`}
                        className="size-11 cursor-pointer"
                    >
                        <Plus />
                    </Button>
                </ServerAlertsDialog>
            </div>
            <div className="pt-2">
                <AlertRules alerts={alerts} onDelete={alertActions.onAlertDeleted} />
            </div>
        </section>
    )
}
