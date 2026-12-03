import Link from "next/link"
import { CaretLeft as ChevronLeft } from "@phosphor-icons/react/ssr"

export function PageHeader({
  title,
  subtitle,
  backHref,
  action,
}: {
  title: string
  subtitle?: React.ReactNode
  backHref?: string
  action?: React.ReactNode
}) {
  return (
    <header
      data-print-hide
      className="sticky top-0 z-10 border-b border-transparent bg-background pt-safe"
    >
      <div className="flex min-h-14 items-center gap-1 px-2 sm:px-4">
        {backHref ? (
          <Link
            href={backHref}
            transitionTypes={["nav-back"]} data-nav="back"
            aria-label="Kembali"
            className="press flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            <ChevronLeft className="size-6" aria-hidden />
          </Link>
        ) : (
          <span className="w-2" aria-hidden />
        )}
        <div className="min-w-0 flex-1 py-2">
          <h1 className="truncate text-lg font-semibold">{title}</h1>
          {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {action && <div className="flex shrink-0 items-center gap-1">{action}</div>}
      </div>
    </header>
  )
}
