import { useMemo, useState, type CSSProperties, type SyntheticEvent } from "react"
import { Link } from "react-router"
import { BarChart3, Bell, ChevronDown, CirclePlus, Gift, Radar, RefreshCw, Trophy, type LucideIcon } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { Button } from "@/ui/components/button"
import { Taupi } from "@/ui/components/Taupi"
import { PageContainer } from "@/ui/layout/PageContainer"

/** Icon and colour of each question, in the order of the `faq.q1`, `faq.q2`... keys. */
const QUESTIONS: { icon: LucideIcon; color: string }[] = [
    { icon: Trophy, color: "var(--chart-5)" },
    { icon: RefreshCw, color: "var(--chart-2)" },
    { icon: CirclePlus, color: "var(--chart-3)" },
    { icon: Bell, color: "var(--chart-4)" },
    { icon: Gift, color: "var(--chart-1)" },
    { icon: Radar, color: "var(--chart-2)" },
]

export function FaqSection() {
    const { t } = useLanguage()
    const [hasOpenItem, setHasOpenItem] = useState(false)

    const items = useMemo(
        () =>
            QUESTIONS.map((question, i) => ({
                ...question,
                q: t(`faq.q${i + 1}`),
                a: t(`faq.a${i + 1}`),
            })),
        [t]
    )

    const schema = useMemo(
        () => ({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: items.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
        }),
        [items]
    )

    const handleToggle = (event: SyntheticEvent<HTMLDetailsElement>) => {
        const list = event.currentTarget.parentElement
        setHasOpenItem(list?.querySelector("details[open]") != null)
    }

    return (
        <PageContainer size="wide">
            <section
                id="faq"
                className="py-12"
                aria-labelledby="faq-heading"
            >
            <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
                {/* Taupi stands on the bottom edge of the panel, and cheers up when an answer is open. */}
                <div className="flex flex-col justify-between gap-6 overflow-hidden rounded-3xl bg-primary/15 px-6 pt-6 sm:flex-row sm:items-end sm:px-8 sm:pt-8 lg:sticky lg:top-24 lg:flex-col lg:items-stretch lg:gap-8 lg:self-start">
                    <div className="min-w-0 sm:pb-8 lg:pb-0">
                        <h2
                            id="faq-heading"
                            className="text-3xl font-extrabold tracking-tight text-balance text-foreground sm:text-4xl"
                        >
                            {t("faq.title")}
                        </h2>
                        <Button asChild className="mt-6">
                            <Link to="/compare">
                                <BarChart3 />
                                {t("comparison.title")}
                            </Link>
                        </Button>
                    </div>
                    <Taupi
                        mood={hasOpenItem ? "happy" : "searching"}
                        className="-mb-1 w-32 shrink-0 self-center sm:w-36 sm:self-end lg:w-52 lg:self-center"
                    />
                </div>
                <div className="flex flex-col gap-3">
                    {items.map(({ icon: Icon, color, q, a }, i) => (
                        <details
                            key={i}
                            onToggle={handleToggle}
                            style={{ "--faq-color": color } as CSSProperties}
                            className="faq-item group rounded-2xl border bg-card shadow-card transition-colors duration-300 hover:border-(--faq-color)/50 open:border-(--faq-color)/50 open:bg-[color-mix(in_srgb,var(--faq-color)_7%,var(--card))]"
                        >
                            <summary className="flex cursor-pointer list-none items-center gap-4 rounded-2xl p-4 font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--faq-color)/15 text-(--faq-color) transition-colors duration-300 group-open:bg-(--faq-color) group-open:text-card">
                                    <Icon aria-hidden="true" className="size-5" />
                                </span>
                                <span className="min-w-0 flex-1">{q}</span>
                                <ChevronDown
                                    aria-hidden="true"
                                    className="size-5 shrink-0 text-muted-foreground transition duration-300 group-open:rotate-180 group-open:text-(--faq-color) motion-reduce:transition-none"
                                />
                            </summary>
                            {/* The clipped wrapper has no padding: it must be able to shrink to nothing. */}
                            <div className="min-h-0 overflow-hidden">
                                <p className="ps-18 pe-4 pb-5 leading-relaxed text-muted-foreground">
                                    {a}
                                </p>
                            </div>
                        </details>
                    ))}
                </div>
            </div>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
                }}
            />
            </section>
        </PageContainer>
    )
}
