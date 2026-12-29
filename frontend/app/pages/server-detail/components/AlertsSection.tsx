import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@clerk/react"
import { Bell, BellOff, ShieldAlert, CheckCircle2 } from "lucide-react"
import { Taupi } from "@/ui/components/Taupi"
import { Button } from "@/ui/components/button"
import { AlertForm } from "@/ui/alerts/AlertForm"
import { AlertRules } from "@/ui/alerts/AlertRules"
import { fetchAlerts, deleteAlert, type Alert } from "@/core/lib/api"
import { useWebPush } from "@/core/hooks/useWebPush"
import { useToast } from "@/core/hooks/useToast"

interface AlertsSectionProps {
    serverId: number
    t: (key: string) => string
}

export function AlertsSection({ serverId, t }: AlertsSectionProps) {
    const { getToken, isSignedIn, isLoaded } = useAuth()
    const {
        isPushSupported,
        isSubscribed,
        checkingSubscription,
        actionLoading,
        checkSubscription,
        handleSubscribe,
        handleUnsubscribe
    } = useWebPush(getToken)
    const { showToast } = useToast()
    const [alerts, setAlerts] = useState<Alert[]>([])
    const [loading, setLoading] = useState(true)

    const loadAlerts = useCallback(async () => {
        if (!isSignedIn || !isLoaded) return
        setLoading(true)
        try {
            const token = await getToken()
            if (token) {
                const data = await fetchAlerts(serverId, token)
                setAlerts(data)
            }
        } catch (error) {
            console.error("Error loading alerts:", error)
        } finally {
            setLoading(false)
        }
    }, [serverId, getToken, isSignedIn, isLoaded])

    useEffect(() => {
        if (isLoaded) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            loadAlerts()
            checkSubscription()
        }
    }, [loadAlerts, checkSubscription, isLoaded])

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

    if (!isLoaded) return null

    if (!isSignedIn) {
        return (
            <div className="rounded-2xl border bg-card shadow-card p-8 flex flex-col items-center text-center">
                <ShieldAlert className="h-6 w-6 text-muted-foreground mb-3" />
                <h3 className="text-lg font-bold text-foreground">{t("alerts.title")}</h3>
                <p className="text-sm text-muted-foreground mt-1">{t("alerts.unauthenticated")}</p>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-8 rounded-2xl border bg-card shadow-card p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-4">
                <div>
                    <h3 className="text-xl font-bold tracking-tight text-foreground">{t("alerts.title")}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{t("alerts.description")}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    {!isPushSupported ? (
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            {t("alerts.pushNotSupported")}
                        </span>
                    ) : checkingSubscription ? (
                        <div className="h-8 w-24 bg-muted animate-pulse rounded-md" />
                    ) : isSubscribed ? (
                        <div className="flex items-center gap-3">
                            <span className="text-xs text-success flex items-center gap-1.5 font-medium">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {t("alerts.pushEnabled")}
                            </span>
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8"
                                onClick={handleUnsubscribe} 
                                disabled={actionLoading}
                            >
                                <BellOff className="h-4 w-4 mr-1.5" />
                                {t("alerts.disable")}
                            </Button>
                        </div>
                    ) : (
                        <Button 
                            variant="outline"
                            size="sm" 
                            className="h-8"
                            onClick={handleSubscribe} 
                            disabled={actionLoading}
                        >
                            <Bell className="h-4 w-4 mr-1.5" />
                            {t("alerts.enablePush")}
                        </Button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
                {/* Alert Creation Form */}
                <div className="flex flex-col gap-4">
                    <h4 className="text-sm font-medium text-foreground">{t("alerts.addRule")}</h4>
                    <AlertForm serverId={serverId} onCreated={(alert) => setAlerts((prev) => [...prev, alert])} />
                </div>

                {/* Active Alerts List */}
                <div className="flex flex-col gap-4">
                    <h4 className="flex items-end gap-2 text-sm font-medium text-foreground">
                        {alerts.length > 0 && <Taupi mood="alert" className="-mt-6 w-12" />}
                        {t("alerts.activeRules")}
                    </h4>
                    
                    {loading ? (
                        <div className="flex flex-col gap-3">
                            <div className="h-12 bg-muted/60 rounded-md animate-pulse" />
                            <div className="h-12 bg-muted/60 rounded-md animate-pulse" />
                        </div>
                    ) : alerts.length === 0 ? (
                        <div className="py-8 flex flex-col items-center justify-center text-center text-muted-foreground border border-dashed rounded-xl">
                            <p className="text-sm">{t("alerts.noAlerts")}</p>
                        </div>
                    ) : (
                        <AlertRules alerts={alerts} onDelete={handleDeleteAlert} />
                    )}
                </div>
            </div>
        </div>
    )
}
