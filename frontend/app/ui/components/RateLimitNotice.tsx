import { RotateCw } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { Button } from "@/ui/components/button"
import { Taupi } from "@/ui/components/Taupi"

/**
 * Shown in place of a chart when the API refuses a request for going too fast.
 * It brings its own Taupi: hide the one of the page meanwhile.
 */
export function RateLimitNotice({ onRetry }: { onRetry?: () => void }) {
    const { t } = useLanguage()

    return (
        <div className="flex flex-col items-center px-4 text-center">
            <Taupi mood="breathless" className="w-36" />
            <p className="mt-5 font-medium text-foreground">{t("common.rateLimited")}</p>
            {onRetry && (
                <Button variant="outline" className="mt-4 h-11" onClick={onRetry}>
                    <RotateCw />
                    {t("common.retry")}
                </Button>
            )}
        </div>
    )
}
