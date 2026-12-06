import type { ReactNode } from "react";
import { DiscoverCard } from "./DiscoverCard";
import type { ScoredServer } from "@/core/lib/discovery";

interface DiscoverRailProps {
    icon: ReactNode;
    title: string;
    subtitle: string;
    items: ScoredServer[];
    emptyText: string;
    /** Max cards shown: keeps the page short, full-width grid instead of scroll. */
    limit?: number;
}

/** Compact full-width grid (no horizontal scroll, no dead space on the right). */
export function DiscoverRail({ icon, title, subtitle, items, emptyText, limit = 8 }: DiscoverRailProps) {
    if (items.length === 0) return null;
    const visible = items.slice(0, limit);
    return (
        <section aria-label={title} className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
                <div className="min-w-0">
                    <h2 className="truncate text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                        {title}{" "}
                        <span className="ml-1 rounded-full bg-muted px-2 py-0.5 align-middle text-2xs font-bold text-muted-foreground">
                            {items.length}
                        </span>
                    </h2>
                    <p className="truncate text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
                </div>
            </div>
            {visible.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {visible.map(({ server, reasons }) => (
                        <DiscoverCard key={server.id} server={server} reasons={reasons} />
                    ))}
                </div>
            ) : (
                <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground italic">{emptyText}</p>
            )}
        </section>
    );
}
