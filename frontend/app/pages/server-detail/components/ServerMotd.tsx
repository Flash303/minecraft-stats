import { WifiOff } from "lucide-react"
import { getServerIconUrl } from "@/core/lib/api"
import type { Server } from "@/core/lib/api"
import { MinecraftMotd } from "@/ui/motd"

interface ServerMotdProps {
    server: Server
    backgroundUrl?: string
    t: (key: string) => string
}

export function ServerMotd({ server, backgroundUrl, t }: ServerMotdProps) {
    // Sentinel protocol (maintenance...): like the Minecraft client, show the
    // server's raw text in the player column.
    const hasSentinelProtocol = server.last_protocol_version != null && server.last_protocol_version <= 0

    return (
        <div className="flex max-w-full flex-col gap-2">
            {server.last_status === "offline" && (
                <div className="flex items-center gap-1.5 rounded-md border border-destructive/20 bg-destructive/10 px-3 py-1.5 text-xs italic text-muted-foreground">
                    <WifiOff className="h-3.5 w-3.5 shrink-0 text-destructive" />
                    <span>{t("serverDetail.offlineMotdNotice")}</span>
                </div>
            )}
            {/* Native Minecraft proportions at every size: narrow screens scroll it. */}
            <div className="overflow-x-auto rounded-md shadow-xl">
                <div className="w-max">
                    <MinecraftMotd
                        motd={server.last_motd}
                        serverName={server.name}
                        currentPlayers={hasSentinelProtocol ? (server.last_version?.trim() || "Version") : (server.last_connected ?? 0)}
                        maxPlayers={server.max_players ?? server.last_max_players ?? 20}
                        favicon={getServerIconUrl(server.id)}
                        pingTime={server.last_ping_time}
                        lastSample={server.last_sample}
                        backgroundUrl={backgroundUrl}
                    />
                </div>
            </div>
        </div>
    )
}
