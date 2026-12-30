import { measureLegacyText } from "./utils"

// Layout of a row of the game's server list, in Minecraft pixels, from its
// source code (ServerSelectionList.OnlineServerEntry).
export const ROW_WIDTH = 305
export const ROW_HEIGHT = 36
export const ROW_PADDING = 2
export const ICON_SIZE = 32
export const TEXT_LEFT = ROW_PADDING + ICON_SIZE + 3
export const TEXT_WIDTH = ROW_WIDTH - 2 * ROW_PADDING - ICON_SIZE - 2
export const LINE_HEIGHT = 9
export const MOTD_TOP = 11
export const PING_WIDTH = 10
export const PING_RIGHT = ROW_PADDING + 5
/** Right edge of the player count, or of the version replacing it. */
export const STATUS_RIGHT = PING_RIGHT + PING_WIDTH + 5

/** The game lets it run to the edge of the screen: about this much on a usual one. */
export const MAX_OVERHANG = 320

/** CSS length of Minecraft pixels, whose size is set by `--mc`. */
export const mc = (pixels: number) => `calc(var(--mc) * ${pixels})`

/**
 * How far a version text sticks out on the left of the row, in Minecraft pixels.
 * The game aligns it to the right and never cuts it: some servers pad it with
 * spaces to write a message next to their icon.
 */
export function getVersionOverhang(version: string): number {
    const overhang = measureLegacyText(version) - (ROW_WIDTH - STATUS_RIGHT)
    return Math.min(MAX_OVERHANG, Math.max(0, Math.ceil(overhang)))
}
