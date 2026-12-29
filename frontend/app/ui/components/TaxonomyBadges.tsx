import type { ReactNode } from "react"
import { Link } from "react-router"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { getCategoryLabel, getLanguageLabel } from "@/core/lib/server-taxonomy"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover"
import { CategoryIcon, LanguageFlag } from "@/ui/components/TaxonomyIcons"
import { cn } from "@/core/lib/utils"

interface TaxonomyBadgesProps {
    categories?: readonly string[]
    languages?: readonly string[]
    maxCategories?: number
    maxLanguages?: number
    /** `"flag"` = drapeau seul (cartes compactes), `"label"` = drapeau + nom (défaut). */
    languageDisplay?: "flag" | "label"
    /** Target of the surrounding card: lone flags sit above its link, so their name still shows on hover. */
    cardLink?: string
    className?: string
}

/**
 * Compact badges for cards / headers / table rows. Never overflows: extra
 * items collapse into a `+n` button that opens the full list.
 */
export function TaxonomyBadges({
    categories = [],
    languages = [],
    maxCategories = 2,
    maxLanguages = 2,
    languageDisplay = "label",
    cardLink,
    className,
}: TaxonomyBadgesProps) {
    const { t } = useLanguage()

    const cats = (categories ?? []).filter(Boolean)
    const langs = (languages ?? []).filter(Boolean)
    if (cats.length === 0 && langs.length === 0) return null

    const hiddenCount = Math.max(0, cats.length - maxCategories) + Math.max(0, langs.length - maxLanguages)

    return (
        <div className={cn("flex min-w-0 flex-wrap items-center gap-1.5", className)}>
            {cats.slice(0, maxCategories).map((slug) => <CategoryBadge key={slug} slug={slug} />)}
            {langs.slice(0, maxLanguages).map((code) => (
                <LanguageBadge key={code} code={code} display={languageDisplay} cardLink={cardLink} />
            ))}
            {hiddenCount > 0 && (
                <Popover>
                    <PopoverTrigger
                        aria-label={t("serverDetail.sidebar.showMore").replace("{count}", String(hiddenCount))}
                        // Above the link that covers a card, with a larger hit area than the badge.
                        className="relative z-10 -my-0.5 inline-flex shrink-0 cursor-pointer items-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground transition-colors before:absolute before:-inset-2 hover:text-primary data-[state=open]:text-primary"
                    >
                        +{hiddenCount}
                    </PopoverTrigger>
                    <PopoverContent
                        aria-label={[
                            cats.length > 0 && t("serverList.filters.categories"),
                            langs.length > 0 && t("serverList.filters.languages"),
                        ].filter(Boolean).join(", ")}
                        collisionPadding={16}
                        className="flex max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] flex-col gap-4 overflow-y-auto"
                    >
                        {cats.length > 0 && (
                            <BadgeList title={t("serverList.filters.categories")}>
                                {cats.map((slug) => <CategoryBadge key={slug} slug={slug} />)}
                            </BadgeList>
                        )}
                        {langs.length > 0 && (
                            <BadgeList title={t("serverList.filters.languages")}>
                                {langs.map((code) => <LanguageBadge key={code} code={code} display="label" />)}
                            </BadgeList>
                        )}
                    </PopoverContent>
                </Popover>
            )}
        </div>
    )
}

function BadgeList({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">{title}</p>
            <div className="flex flex-wrap gap-1.5">{children}</div>
        </div>
    )
}

function CategoryBadge({ slug }: { slug: string }) {
    const { t } = useLanguage()
    const label = getCategoryLabel(slug, t)

    return (
        <span
            className="inline-flex max-w-[140px] items-center gap-1.5 truncate rounded-full border border-transparent bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary dark:border-border dark:bg-transparent"
            title={label}
        >
            <CategoryIcon slug={slug} />
            <span className="truncate">{label}</span>
        </span>
    )
}

interface LanguageBadgeProps {
    code: string
    display: "flag" | "label"
    cardLink?: string
}

function LanguageBadge({ code, display, cardLink }: LanguageBadgeProps) {
    const { t } = useLanguage()
    const label = getLanguageLabel(code, t)
    const title = `${code.toUpperCase()} — ${label}`

    return (
        <span
            className={cn(
                "relative inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-foreground",
                display === "label" && "rounded-full bg-muted px-2.5 py-0.5"
            )}
            title={title}
        >
            <LanguageFlag code={code} />
            <span className={cn(display === "flag" && "sr-only")}>{label}</span>
            {cardLink && (
                <Link to={cardLink} title={title} aria-hidden="true" tabIndex={-1} className="absolute inset-0 z-10" />
            )}
        </span>
    )
}
