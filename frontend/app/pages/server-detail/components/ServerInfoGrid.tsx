import type { ReactNode } from "react"
import { User as UserIcon } from "lucide-react"
import type { Server } from "@/core/lib/api"
import { cn, formatDate, resolveServerVersion } from "@/core/lib/utils"
import { PlatformBadge } from "@/ui/components/PlatformBadge"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover"
import { TaxonomyBadges } from "@/ui/components/TaxonomyBadges"

const WIDE_CELL = "grow-[2] basis-64"

interface ServerInfoGridProps {
    server: Server
    t: (key: string) => string
    language?: string | null
}

export function ServerInfoGrid({ server, t, language }: ServerInfoGridProps) {
    const version = resolveServerVersion(server.last_version, server.last_protocol_version, server.type)
    const reportedVersion = cleanVersionText(server.last_version)
    const { user } = server
    const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ")

    return (
        // Cells grow to fill their row, so a missing field never leaves a hole.
        <dl className="flex flex-wrap gap-px overflow-hidden rounded-xl border border-border/80 bg-border/80 shadow-sm">
            {server.type && (
                <InfoCell label={t("serverList.filters.platform")}>
                    <PlatformBadge type={server.type} size="md" />
                </InfoCell>
            )}
            {(version || reportedVersion) && (
                <InfoCell label={t("serverDetail.info.version")}>
                    {version ?? <span className="font-normal text-muted-foreground">{t("common.unknownVersion")}</span>}
                    {reportedVersion && withoutSpaces(reportedVersion) !== withoutSpaces(version ?? "") && (
                        <ReportedVersion label={t("serverDetail.info.reportedVersion")} value={reportedVersion} />
                    )}
                </InfoCell>
            )}
            {user && (
                <InfoCell label={t("serverDetail.addedBy")}>
                    {user.image_url ? (
                        <img
                            src={user.image_url}
                            alt=""
                            className="h-5 w-5 shrink-0 rounded-full object-cover"
                            loading="lazy"
                            decoding="async"
                        />
                    ) : (
                        <UserIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="truncate">{fullName || user.username || user.id}</span>
                </InfoCell>
            )}
            {server.registered_date && (
                <InfoCell label={t("serverDetail.info.trackedSince")}>
                    {formatDate(server.registered_date * 1000, language)}
                </InfoCell>
            )}
            {server.categories.length > 0 && (
                <InfoCell label={t("serverList.filters.categories")} className={WIDE_CELL}>
                    <TaxonomyBadges categories={server.categories} maxCategories={6} expandable />
                </InfoCell>
            )}
            {server.languages.length > 0 && (
                <InfoCell label={t("serverList.filters.languages")} className={server.languages.length > 2 ? WIDE_CELL : undefined}>
                    <TaxonomyBadges languages={server.languages} maxLanguages={4} expandable />
                </InfoCell>
            )}
        </dl>
    )
}

/** Some servers use the version field as an ad: colour codes, padding, player counts. */
function cleanVersionText(text: string | null | undefined): string {
    return (text ?? "").replace(/§[0-9a-fk-orx]/gi, "").replace(/\s+/g, " ").trim()
}

function withoutSpaces(text: string): string {
    return text.replaceAll(" ", "")
}

function ReportedVersion({ label, value }: { label: string; value: string }) {
    return (
        <Popover>
            <PopoverTrigger
                aria-label={label}
                title={value}
                className="shrink-0 cursor-pointer rounded-md border border-dashed border-border/60 px-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            >
                …
            </PopoverTrigger>
            <PopoverContent align="start" collisionPadding={16} className="flex w-auto max-w-72 flex-col gap-1.5 p-3">
                <span className="text-xs font-medium text-muted-foreground">{label}</span>
                <span className="font-mono text-sm break-words">{value}</span>
            </PopoverContent>
        </Popover>
    )
}

interface InfoCellProps {
    label: string
    className?: string
    children: ReactNode
}

function InfoCell({ label, className, children }: InfoCellProps) {
    return (
        <div className={cn("flex min-w-0 flex-1 basis-32 flex-col gap-2 bg-card px-4 py-3", className)}>
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="flex min-h-6 min-w-0 items-center gap-2 text-sm font-semibold text-foreground">{children}</dd>
        </div>
    )
}
