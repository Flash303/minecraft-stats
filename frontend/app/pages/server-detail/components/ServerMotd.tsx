import { useLayoutEffect, useRef } from "react"
import { WifiOff } from "lucide-react"
import { getServerIconUrl } from "@/core/lib/api"
import type { Server } from "@/core/lib/api"
import { cn } from "@/core/lib/utils"
import { MinecraftMotd } from "@/ui/motd"
import { getVersionOverhang, mc } from "@/ui/motd/layout"

interface ServerMotdProps {
    server: Server
    backgroundUrl?: string
    t: (key: string) => string
}

export function ServerMotd({ server, backgroundUrl, t }: ServerMotdProps) {
    // Sentinel protocol (maintenance...): like the Minecraft client, show the
    // server's raw text in the player column.
    const hasSentinelProtocol = server.last_protocol_version != null && server.last_protocol_version <= 0
    const version = hasSentinelProtocol ? (server.last_version?.trim().replaceAll("\n", " ") || "Version") : null
    const overhang = version === null ? 0 : getVersionOverhang(version)

    // A message makes the row much wider: it stays small until there is room.
    const scale = overhang > 0 ? "[--mc:1.5px] sm:[--mc:1.5px] xl:[--mc:2px]" : "[--mc:1.5px] sm:[--mc:2px]"

    // Too narrow to show everything: start on the server, its message is one swipe away.
    // Recent browsers already do it from the first paint, with scroll-initial-target.
    const scrollerRef = useRef<HTMLDivElement>(null)
    const cardRef = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => {
        if (overhang > 0 && scrollerRef.current && cardRef.current) {
            scrollerRef.current.scrollLeft = parseFloat(getComputedStyle(cardRef.current).paddingLeft)
        }
    }, [overhang])

    return (
        <div className="flex max-w-full flex-col gap-2">
            {server.last_status === "offline" && (
                <div className="flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1.5 text-xs text-muted-foreground">
                    <WifiOff className="h-3.5 w-3.5 shrink-0 text-destructive" />
                    <span>{t("serverDetail.offlineMotdNotice")}</span>
                </div>
            )}
            {/* Native Minecraft proportions at every size: narrow screens scroll it. */}
            <div ref={scrollerRef} dir="ltr" className="overflow-x-auto rounded-lg">
                <div
                    ref={cardRef}
                    className={cn("w-max", scale)}
                    style={{ paddingLeft: overhang > 0 ? mc(overhang + 4) : undefined }}
                >
                    <MinecraftMotd
                        className={cn(scale, overhang > 0 && "max-lg:[scroll-initial-target:nearest]")}
                        motd={server.last_motd}
                        serverName={server.name}
                        currentPlayers={version ?? server.last_connected ?? 0}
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
