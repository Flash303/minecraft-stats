import { useId, useState, type FormEvent } from "react"
import { useAuth } from "@clerk/react"
import { Plus } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { useToast } from "@/core/hooks/useToast"
import { createAlert, type Alert } from "@/core/lib/api"
import { ALERT_TYPES, hasThreshold } from "@/ui/alerts/alertTypes"
import { Button } from "@/ui/components/button"
import { Input } from "@/ui/components/input"
import { Label } from "@/ui/components/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/components/select"

interface AlertFormProps {
    serverId: number
    onCreated: (alert: Alert) => void
}

/** Adds an alert to a server. */
export function AlertForm({ serverId, onCreated }: AlertFormProps) {
    const { t } = useLanguage()
    const { getToken } = useAuth()
    const { showToast } = useToast()
    const id = useId()
    const [type, setType] = useState<Alert["alert_type"]>("status_to_offline")
    const [threshold, setThreshold] = useState("")
    const [isSaving, setIsSaving] = useState(false)

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault()
        const playerThreshold = hasThreshold(type) ? parseInt(threshold, 10) : null
        if (playerThreshold !== null && (isNaN(playerThreshold) || playerThreshold < 0)) {
            showToast("warning", t("alerts.thresholdInvalid"))
            return
        }

        setIsSaving(true)
        const token = await getToken()
        const alert = token && (await createAlert(serverId, { alert_type: type, player_threshold: playerThreshold }, token))
        setIsSaving(false)

        if (alert) {
            onCreated(alert)
            setThreshold("")
            showToast("success", t("alerts.addSuccess"))
        } else {
            showToast("error", t("alerts.addError"))
        }
    }

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-type`} className="text-xs text-muted-foreground">{t("alerts.typeLabel")}</Label>
                <Select value={type} onValueChange={(value) => setType(value as Alert["alert_type"])}>
                    <SelectTrigger id={`${id}-type`} className="h-11 w-full">
                        <SelectValue placeholder={t("alerts.typeLabel")} />
                    </SelectTrigger>
                    <SelectContent>
                        {ALERT_TYPES.map((value) => (
                            <SelectItem key={value} value={value}>
                                {t(hasThreshold(value) ? `alerts.types.${value}` : `alerts.rules.${value}`)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {hasThreshold(type) && (
                <div className="flex animate-in flex-col gap-2 duration-200 fade-in slide-in-from-top-1">
                    <Label htmlFor={`${id}-threshold`} className="text-xs text-muted-foreground">{t("alerts.thresholdLabel")}</Label>
                    <Input
                        id={`${id}-threshold`}
                        type="number"
                        min="0"
                        value={threshold}
                        onChange={(event) => setThreshold(event.target.value)}
                        placeholder={t("alerts.thresholdPlaceholder")}
                        className="h-11"
                        required
                    />
                </div>
            )}

            <Button type="submit" size="lg" disabled={isSaving}>
                <Plus />
                {t("alerts.addAlert")}
            </Button>
        </form>
    )
}
