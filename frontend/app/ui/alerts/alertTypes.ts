import type { Alert } from "@/core/lib/api"

/** In the order they are offered and listed. */
export const ALERT_TYPES: readonly Alert["alert_type"][] = [
    "status_to_offline",
    "status_to_online",
    "player_above",
    "player_below",
]

export function hasThreshold(type: Alert["alert_type"]): boolean {
    return type === "player_above" || type === "player_below"
}
