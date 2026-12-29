import { Trash2, TrendingDown, TrendingUp, Wifi, WifiOff, type LucideIcon } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Alert } from "@/core/lib/api"
import { cn, formatNumber } from "@/core/lib/utils"
import { ALERT_TYPES } from "@/ui/alerts/alertTypes"
import { Button } from "@/ui/components/button"

const LOOKS: Record<Alert["alert_type"], { icon: LucideIcon; className: string }> = {
    status_to_offline: { icon: WifiOff, className: "bg-destructive/10 text-destructive" },
    status_to_online: { icon: Wifi, className: "bg-success/10 text-success" },
    player_above: { icon: TrendingUp, className: "bg-primary/10 text-primary" },
    player_below: { icon: TrendingDown, className: "bg-muted text-muted-foreground" },
}

interface AlertRulesProps {
    alerts: Alert[]
    onDelete: (id: number) => void
}

/** Alerts of one server, each written as what will trigger it. */
export function AlertRules({ alerts, onDelete }: AlertRulesProps) {
    const { t, language } = useLanguage()
    const sorted = [...alerts].sort(
        (a, b) =>
            ALERT_TYPES.indexOf(a.alert_type) - ALERT_TYPES.indexOf(b.alert_type) ||
            (a.player_threshold ?? 0) - (b.player_threshold ?? 0)
    )

    return (
        <ul className="divide-y">
            {sorted.map((alert) => {
                const { icon: Icon, className } = LOOKS[alert.alert_type]
                const rule = t(`alerts.rules.${alert.alert_type}`, {
                    count: formatNumber(language, alert.player_threshold ?? 0),
                })
                return (
                    <li key={alert.id} className="flex items-center gap-3 py-1.5">
                        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", className)}>
                            <Icon aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">{rule}</span>
                        <Button
                            variant="ghost"
                            size="icon"
                            title={t("profile.deleteAlert")}
                            aria-label={`${t("profile.deleteAlert")} : ${rule}`}
                            className="size-11 cursor-pointer text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => onDelete(alert.id)}
                        >
                            <Trash2 />
                        </Button>
                    </li>
                )
            })}
        </ul>
    )
}
