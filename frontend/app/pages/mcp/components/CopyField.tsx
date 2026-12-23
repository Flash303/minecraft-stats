import { Check, Copy } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { useCopyToClipboard } from "@/core/hooks/useCopyToClipboard"
import { Button } from "@/ui/components/button"

interface CopyFieldProps {
    label: string
    value: string
}

/** Read-only value (URL, command) with a copy button. */
export function CopyField({ label, value }: CopyFieldProps) {
    const { t } = useLanguage()
    const { copied, copy } = useCopyToClipboard()

    return (
        <div className="min-w-0">
            <p className="mb-2 text-sm font-semibold text-foreground">{label}</p>
            <div className="flex items-center gap-2 rounded-lg border bg-muted/50 py-1.5 pr-1.5 pl-4">
                <code dir="ltr" className="min-w-0 flex-1 overflow-x-auto py-1 text-sm whitespace-nowrap select-all">
                    {value}
                </code>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copy(value)}
                    aria-label={`${t("common.copy")} (${label})`}
                >
                    {copied ? <Check /> : <Copy />}
                    <span className="hidden sm:inline">{copied ? t("common.copied") : t("common.copy")}</span>
                </Button>
            </div>
        </div>
    )
}
