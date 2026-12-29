import { cn } from "@/core/lib/utils"
import { JavaLogo } from "@/ui/components/JavaLogo"
import { BedrockLogo } from "@/ui/components/BedrockLogo"

interface PlatformBadgeProps {
    type: "java" | "bedrock"
    size?: "sm" | "md"
    className?: string
}

export function PlatformBadge({ type, size = "sm", className }: PlatformBadgeProps) {
    const isJava = type === "java"

    return (
        <span
            className={cn(
                "inline-flex items-center font-semibold whitespace-nowrap text-foreground",
                size === "sm"
                    ? "text-xs gap-1.5"
                    : "text-sm gap-2",
                className
            )}
        >
            {isJava ? (
                <>
                    <JavaLogo className={cn("text-warning", size === "sm" ? "size-3.5" : "size-4")} />
                    <span>Java</span>
                </>
            ) : (
                <>
                    <BedrockLogo className={cn("text-info", size === "sm" ? "size-3.5" : "size-4")} />
                    <span>Bedrock</span>
                </>
            )}
        </span>
    )
}
