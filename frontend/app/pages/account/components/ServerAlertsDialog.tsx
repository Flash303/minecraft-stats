import type { ReactNode } from "react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Alert } from "@/core/lib/api"
import { AlertForm } from "@/ui/alerts/AlertForm"
import { AlertRules } from "@/ui/alerts/AlertRules"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/ui/components/dialog"

/** What the account page does with its alerts. */
export interface AlertActions {
    onAlertCreated: (alert: Alert) => void
    onAlertDeleted: (id: number) => void
}

interface ServerAlertsDialogProps extends AlertActions {
    serverId: number
    serverName: string
    alerts: Alert[]
    /** The button that opens it. */
    children: ReactNode
}

/** Lists and adds the alerts of a server, without leaving the account page. */
export function ServerAlertsDialog({ serverId, serverName, alerts, onAlertCreated, onAlertDeleted, children }: ServerAlertsDialogProps) {
    const { t } = useLanguage()

    return (
        <Dialog>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("alerts.title")}</DialogTitle>
                    <DialogDescription>{serverName}</DialogDescription>
                </DialogHeader>
                {alerts.length > 0 && <AlertRules alerts={alerts} onDelete={onAlertDeleted} />}
                <AlertForm serverId={serverId} onCreated={onAlertCreated} />
            </DialogContent>
        </Dialog>
    )
}
