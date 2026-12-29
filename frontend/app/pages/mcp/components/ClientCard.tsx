import { ExternalLink, Plus } from "lucide-react"
import type { McpClient } from "../clients"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { useCopyToClipboard } from "@/core/hooks/useCopyToClipboard"
import { MCP_URL } from "@/core/lib/mcp"
import { Button } from "@/ui/components/button"

/** AI assistant card: one-click install when supported, guided setup otherwise. */
export function ClientCard({ client }: { client: McpClient }) {
    const { t } = useLanguage()
    const { copy } = useCopyToClipboard()
    const { name, icon: Icon, url, hintKey, hasInstallLink } = client

    return (
        <li className="flex flex-col gap-4 rounded-2xl border bg-card shadow-card p-5">
            <div className="flex items-center gap-3">
                <Icon aria-hidden="true" className="size-6 shrink-0" />
                <h3 className="font-semibold text-foreground">{name}</h3>
            </div>
            <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{t(hintKey)}</p>
            <Button variant={hasInstallLink ? "default" : "outline"} asChild>
                <a
                    href={url}
                    // App links (cursor:, vscode:) would leave an empty tab behind.
                    target={url.startsWith("https:") ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    onClick={hasInstallLink ? undefined : () => copy(MCP_URL)}
                >
                    {hasInstallLink ? <Plus /> : <ExternalLink />}
                    {t(hasInstallLink ? "mcp.addTo" : "mcp.copyAndOpen", { client: name })}
                </a>
            </Button>
        </li>
    )
}
