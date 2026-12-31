import { cn } from "@/core/lib/utils"
import pingIcon from "@/assets/ping.webp";
import pingUnknownIcon from "@/assets/ping_unknown.webp";
import default_icon from "@/assets/default_favicon.webp";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/ui/components/tooltip";
import { CursorTooltip } from "./components/CursorTooltip";
import { parseLegacyText } from "./parser";
import type { MinecraftMotdProps } from "./types";
import { useLanguage } from "@/core/contexts/LanguageContext";
import { flattenMotd, wrapMinecraftText } from "./utils";
import {
    getVersionOverhang,
    ICON_SIZE,
    LINE_HEIGHT,
    MAX_OVERHANG,
    mc,
    MOTD_TOP,
    PING_RIGHT,
    PING_WIDTH,
    ROW_HEIGHT,
    ROW_PADDING,
    ROW_WIDTH,
    STATUS_RIGHT,
    TEXT_LEFT,
    TEXT_WIDTH,
} from "./layout";

const FALLBACK_ICON = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAzSURBVGhD7cExAQAAAMKg9U9tCy8gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAuBk4KAAAEyqOaAAAAABJRU5ErkJggg=="

const MAX_MOTD_LINES = 2
const DEFAULT_MOTD_COLOR = "#808080"
const VERSION_COLOR = "#FF5555"

export function MinecraftMotd({
    motd,
    className,
    serverName = "Minecraft Server",
    currentPlayers = 0,
    maxPlayers = 20,
    favicon,
    pingTime,
    lastSample,
    backgroundUrl
}: MinecraftMotdProps) {
    const { t } = useLanguage()
    const actualMotd = motd || { text: "A Minecraft Server", color: "dark_gray" };

    // Fully parse MOTD to replicate exact Minecraft text wrapping
    const lines = wrapMinecraftText(flattenMotd(actualMotd), TEXT_WIDTH).split('\n').slice(0, MAX_MOTD_LINES).join('\n');

    // Incompatible server: the game shows its version instead of the players.
    const version = typeof currentPlayers === "string" ? currentPlayers : null
    const overhang = version === null ? 0 : getVersionOverhang(version)

    const status = (
        <span
            className="flex justify-end overflow-x-clip whitespace-pre text-[#aaaaaa]"
            style={{ maxWidth: mc(ROW_WIDTH - STATUS_RIGHT + MAX_OVERHANG) }}
        >
            {version === null ? (
                <span>{parseLegacyText(`§7${currentPlayers}§8/§7${maxPlayers}`)}</span>
            ) : (
                <span>{parseLegacyText(version, VERSION_COLOR)}</span>
            )}
        </span>
    )

    return (
        <div
            dir="ltr"
            className={cn("relative mx-auto shrink-0 font-minecraft [--mc:1.5px] sm:[--mc:2px]", className)}
            style={{
                width: mc(ROW_WIDTH),
                height: mc(ROW_HEIGHT),
                // One Minecraft pixel is a twelfth of the font size.
                fontSize: mc(12),
                lineHeight: mc(LINE_HEIGHT),
            }}
        >
            {/* Dark like the game behind what sticks out, unless the page already is. */}
            {overhang > 0 && (
                <div
                    aria-hidden="true"
                    className="absolute top-0 rounded-l-lg bg-black dark:hidden"
                    style={{
                        right: mc(ROW_WIDTH - ICON_SIZE / 2),
                        width: mc(overhang + ICON_SIZE / 2 + ROW_PADDING * 2),
                        height: mc(LINE_HEIGHT + ROW_PADDING * 2),
                    }}
                />
            )}
            <div
                className="absolute inset-0 rounded-lg bg-black bg-cover bg-center"
                style={{
                    backgroundImage: backgroundUrl ? `linear-gradient(rgba(0, 0, 0, 0.65), rgba(0, 0, 0, 0.65)), url(${backgroundUrl})` : undefined,
                }}
            />
            <span
                className="absolute truncate text-white"
                style={{ left: mc(TEXT_LEFT), top: mc(ROW_PADDING), maxWidth: mc(TEXT_WIDTH), height: mc(LINE_HEIGHT + 2) }}
            >
                {parseLegacyText(serverName, "#FFFFFF")}
            </span>
            {/* The lines fit already, except with another font, while ours loads.
                Each one follows the direction of its own text, like in the game (Hebrew, Arabic). */}
            <pre
                className="absolute m-0 overflow-x-clip whitespace-pre text-left font-minecraft [unicode-bidi:plaintext]"
                style={{ left: mc(TEXT_LEFT), top: mc(ROW_PADDING + MOTD_TOP), width: mc(TEXT_WIDTH + 1) }}
            >
                {parseLegacyText(lines, DEFAULT_MOTD_COLOR)}
            </pre>
            <img
                className="absolute max-w-none"
                style={{ left: mc(ROW_PADDING), top: mc(ROW_PADDING), width: mc(ICON_SIZE), height: mc(ICON_SIZE) }}
                src={favicon || default_icon}
                alt={t("alt.serverLogo", { name: serverName })}
                loading="lazy"
                decoding="async"
                onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_ICON }}
            />
            {/* Last, like in the game: a long version covers the name and the icon. */}
            <div className="absolute w-max" style={{ right: mc(STATUS_RIGHT), top: mc(ROW_PADDING) }}>
                {lastSample ? (
                    <CursorTooltip
                        fontHeight={18}
                        content={
                            <div className="flex flex-col text-left whitespace-pre-wrap">
                                {lastSample.trimEnd().split('\n').map((line, i) => (
                                    <div key={i} className="min-h-[18px]">
                                        {parseLegacyText(line)}
                                    </div>
                                ))}
                            </div>
                        }
                    >
                        {status}
                    </CursorTooltip>
                ) : status}
            </div>
            <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                    <div className="absolute" style={{ right: mc(PING_RIGHT), top: mc(ROW_PADDING) }}>
                        <img
                            className="max-w-none"
                            style={{ width: mc(PING_WIDTH), height: mc(PING_WIDTH), imageRendering: "pixelated" }}
                            src={version === null ? pingIcon : pingUnknownIcon}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                        />
                    </div>
                </TooltipTrigger>
                {pingTime != null && (
                    <TooltipContent
                        side="top"
                        className="bg-[#111111] border-[#333333] text-white px-2 py-1 text-xs"
                    >
                        <p>{pingTime} ms</p>
                    </TooltipContent>
                )}
            </Tooltip>
        </div>
    )
}
