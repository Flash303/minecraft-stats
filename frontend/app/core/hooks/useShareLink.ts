import { useCallback } from "react"
import { useCopyToClipboard } from "@/core/hooks/useCopyToClipboard"

/**
 * Opens the share menu of the device. Browsers without one get the link copied
 * instead, `copied` tells when to confirm it.
 */
export function useShareLink(title: string, url: string) {
    const { copied, copy } = useCopyToClipboard()

    const share = useCallback(() => {
        if (!navigator.share) {
            copy(url)
            return
        }
        navigator.share({ title, url }).catch((error: unknown) => {
            // The user closed the menu.
            if (error instanceof DOMException && error.name === "AbortError") return
            copy(url)
        })
    }, [copy, title, url])

    return { copied, share }
}
