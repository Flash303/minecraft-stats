import { Link } from "react-router"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Server } from "@/core/lib/api"
import { formatNumber, getServerIp } from "@/core/lib/utils"

interface ServerIdentityProps {
    server: Server
    showPlayers?: boolean
}

/** Name and address. The link covers the closest `relative` ancestor. */
export function ServerIdentity({ server, showPlayers = false }: ServerIdentityProps) {
    const { t, language } = useLanguage()
    const { displayIp } = getServerIp(server.ip, server.port, server.type)

    return (
        <div className="flex min-w-0 flex-col">
            <Link
                to={`/server/${server.id}`}
                prefetch="intent"
                className="truncate font-bold tracking-tight text-foreground transition-colors group-hover:text-primary after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
                {server.name}
            </Link>
            <span className="truncate text-xs text-muted-foreground">
                {showPlayers && server.last_status === "online" && (
                    <>
                        {formatNumber(language, server.last_connected ?? 0)} {t("common.players")}
                        <span aria-hidden="true"> · </span>
                    </>
                )}
                <span className="font-mono">{displayIp}</span>
            </span>
        </div>
    )
}
