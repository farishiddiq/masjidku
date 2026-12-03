import Link from "next/link"
import { Mascot } from "@/components/app/mascot"

/** Keadaan "peran ini tidak punya akses", dengan jalan keluar yang jelas. */
export function RestrictedNotice({
  title,
  children,
  backHref = "/",
  backLabel = "Kembali ke Beranda",
}: {
  title: string
  children: React.ReactNode
  backHref?: string
  backLabel?: string
}) {
  return (
    <div className="mx-4 mt-6 flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-foreground/5">
      <Mascot pose="look" className="size-28 text-foreground" />
      <p className="font-medium text-balance">{title}</p>
      <p className="text-sm text-muted-foreground text-pretty">{children}</p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        <Link href={backHref} className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground">
          {backLabel}
        </Link>
        <Link href="/lainnya" className="inline-flex h-11 items-center rounded-xl border px-4 text-sm font-medium hover:bg-muted">
          Ganti peran (demo)
        </Link>
      </div>
    </div>
  )
}
