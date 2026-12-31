import { useNavigate } from "react-router"
import type { Server } from "@/core/lib/api"
import { ArrowLeft, Copy, Check, Share2 } from "lucide-react"
import { APP_URL } from "@/core/lib/config"
import { cn, getServerIp } from "@/core/lib/utils"
import { useCopyServerIp } from "@/core/hooks/useCopyServerIp"
import { useShareLink } from "@/core/hooks/useShareLink"
import { Button } from "@/ui/components/button"
import { ServerIcon } from "@/ui/components/ServerIcon"
import { labyLogoClass, lunarLogoClass } from "@/core/lib/theme-colors"
import { LunarLogo } from "@/ui/components/LunarLogo"
import { LabyLogo } from "@/ui/components/LabyLogo"
import { ServerMotd } from "@/pages/server-detail/components/ServerMotd"
import { ServerInfoGrid } from "@/pages/server-detail/components/ServerInfoGrid"

interface ServerDetailHeaderProps {
    server: Server
    t: (key: string, replacements?: Record<string, string>) => string
    language?: string | null
    backgroundUrl?: string
}

export function ServerDetailHeader({ server, t, language, backgroundUrl }: ServerDetailHeaderProps) {
    const { copied, copy } = useCopyServerIp(server.ip, server.port, server.type)
    const { copied: linkCopied, share } = useShareLink(server.name, `${APP_URL}/server/${server.id}`)
    const navigate = useNavigate()

    const isOnline = server.last_status === "online"
    const { displayIp } = getServerIp(server.ip, server.port, server.type)

    const handleBackClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        // Ctrl/Cmd+Click and middle click → let the browser handle it natively (new background tab)
        if (e.ctrlKey || e.metaKey || e.button === 1) return
        // Normal click → navigate(-1) instead of navigating to "/"
        e.preventDefault()
        if (window.history.length > 2 || (window.history.state && window.history.state.idx > 0)) {
            navigate(-1)
        } else {
            navigate("/")
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-4">
                <a
                    href="/"
                    onClick={handleBackClick}
                    className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="h-4 w-4" />
                    {t("common.backToHome")}
                </a>
                {/* The installed app has no address bar to copy the link from. */}
                <Button
                    variant="outline"
                    size="sm"
                    onClick={share}
                    className="relative cursor-pointer before:absolute before:-inset-1 lg:hidden"
                >
                    {linkCopied ? <Check aria-hidden="true" className="text-success" /> : <Share2 aria-hidden="true" />}
                    <span aria-live="polite">{t(linkCopied ? "common.copied" : "common.share")}</span>
                </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                    <ServerIcon
                        serverId={server.id}
                        alt={t("alt.serverLogo", { name: server.name })}
                        className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl flex-shrink-0 object-cover"
                        loading="eager"
                    />
                    <div className="flex min-w-0 flex-col gap-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <h1 className="min-w-0 text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight line-clamp-2 break-words">
                                {server.name}
                            </h1>
                            {server.client_infos?.lunar && (
                                <LunarLogo className={cn("w-5 h-5 shrink-0", lunarLogoClass(server.client_infos.lunar.partner))} title={t("serverList.filters.lunar")} />
                            )}
                            {server.client_infos?.laby && (
                                <LabyLogo className={cn("w-5 h-5 shrink-0", labyLogoClass(server.client_infos.laby.partner))} title={t("serverList.filters.laby")} />
                            )}
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <div className={cn(
                                "flex items-center h-8 gap-2 px-3 rounded-full text-sm font-semibold bg-muted",
                                isOnline ? "text-success" : "text-destructive"
                            )}>
                                <span className="relative flex h-2 w-2">
                                    {isOnline && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span>}
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span>
                                </span>
                                {isOnline ? t("common.online") : t("common.offline")}
                            </div>
                            <button
                                type="button"
                                onClick={copy}
                                aria-label={`${t("common.copy")} ${displayIp}`}
                                className="flex min-w-0 max-w-full cursor-pointer items-center h-8 gap-2 rounded-full border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:border-primary/60 hover:text-primary"
                            >
                                <span className="truncate">{displayIp}</span>
                                {copied ? (
                                    <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-success" />
                                ) : (
                                    <Copy aria-hidden="true" className="h-3.5 w-3.5 shrink-0 opacity-60" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>
                <ServerMotd server={server} backgroundUrl={backgroundUrl} t={t} />
            </div>

            <ServerInfoGrid server={server} t={t} language={language} />
        </div>
    )
}
