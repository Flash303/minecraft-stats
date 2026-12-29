import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@clerk/react"
import { Bell, BellOff, Plus, Trash2, ShieldAlert, CheckCircle2 } from "lucide-react"
import { Taupi } from "@/ui/components/Taupi"
import { Button } from "@/ui/components/button"
import { Input } from "@/ui/components/input"
import { Label } from "@/ui/components/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/components/select"
import { fetchAlerts, createAlert, deleteAlert, type Alert } from "@/core/lib/api"
import { useWebPush } from "@/core/hooks/useWebPush"
import { useToast } from "@/core/hooks/useToast"

interface AlertsSectionProps {
    serverId: number
    t: (key: string) => string
}

type AlertType = "status_to_offline" | "status_to_online" | "player_above" | "player_below"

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

    // Form State
    const [alertType, setAlertType] = useState<AlertType>("status_to_offline")
    const [threshold, setThreshold] = useState<string>("")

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

    const handleAddAlert = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!isSignedIn) return

        const token = await getToken()
        if (!token) return

        const playerThreshold = (alertType === "player_above" || alertType === "player_below")
            ? parseInt(threshold, 10)
            : null

        if (playerThreshold !== null && (isNaN(playerThreshold) || playerThreshold < 0)) {
            showToast("warning", t("alerts.thresholdInvalid"))
            return
        }

        const newAlert = await createAlert(
            serverId,
            { alert_type: alertType, player_threshold: playerThreshold },
            token
        )

        if (newAlert) {
            setAlerts(prev => [...prev, newAlert])
            setThreshold("")
            showToast("success", t("alerts.addSuccess"))
        } else {
            showToast("error", t("alerts.addError"))
        }
    }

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
                    <form onSubmit={handleAddAlert} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-2">
                            <Label htmlFor="alert-type" className="text-xs text-muted-foreground">{t("alerts.typeLabel")}</Label>
                            <Select value={alertType} onValueChange={(v: string) => setAlertType(v as AlertType)}>
                                <SelectTrigger id="alert-type" className="h-10 w-full">
                                    <SelectValue placeholder={t("alerts.typeLabel")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="status_to_offline">{t("alerts.types.status_to_offline")}</SelectItem>
                                    <SelectItem value="status_to_online">{t("alerts.types.status_to_online")}</SelectItem>
                                    <SelectItem value="player_above">{t("alerts.types.player_above")}</SelectItem>
                                    <SelectItem value="player_below">{t("alerts.types.player_below")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {(alertType === "player_above" || alertType === "player_below") && (
                            <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
                                <Label htmlFor="threshold" className="text-xs text-muted-foreground">{t("alerts.thresholdLabel")}</Label>
                                <Input 
                                    id="threshold"
                                    type="number"
                                    min="0"
                                    value={threshold}
                                    onChange={(e) => setThreshold(e.target.value)}
                                    placeholder={t("alerts.thresholdPlaceholder")}
                                    className="h-10"
                                    required
                                />
                            </div>
                        )}

                        <Button type="submit" className="w-full mt-2">
                            <Plus className="h-4 w-4 mr-1.5" />
                            {t("alerts.addAlert")}
                        </Button>
                    </form>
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
                        <div className="flex flex-col gap-2.5">
                            {alerts.map((alert) => (
                                <div key={alert.id} className="group flex items-center justify-between gap-3 p-3.5 bg-muted/40 rounded-xl transition-colors hover:bg-muted/60">
                                    <div className="flex min-w-0 flex-1 flex-col">
                                        <span className="text-sm font-medium text-foreground">
                                            {t(`alerts.types.${alert.alert_type}`)}
                                        </span>
                                        {(alert.alert_type === "player_above" || alert.alert_type === "player_below") && (
                                            <span className="text-xs text-muted-foreground mt-1">
                                                {t("alerts.thresholdLabel")} : <strong className="text-foreground font-medium px-1.5 py-0.5 bg-muted/70 rounded">{alert.player_threshold}</strong>
                                            </span>
                                        )}
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-9 w-9 shrink-0 text-muted-foreground opacity-100 transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                        aria-label={`${t("alerts.delete")} ${alert.alert_type}`}
                                        onClick={() => handleDeleteAlert(alert.id)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
