import { useCallback } from "react"
import { useCopyToClipboard } from "@/core/hooks/useCopyToClipboard"
import { getServerIp } from "@/core/lib/utils"

/** Copies a server address, without its port when it is the default one. */
export function useCopyServerIp(ip: string, port: number, type?: string | null) {
    const { copied, copy: copyText } = useCopyToClipboard()

    const copy = useCallback(
        () => copyText(getServerIp(ip, port, type).displayIp),
        [copyText, ip, port, type]
    )

    return { copied, copy }
}
