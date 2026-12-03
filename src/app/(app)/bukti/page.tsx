"use client"

import Link from "next/link"
import { CaretRight, Paperclip } from "@phosphor-icons/react/ssr"
import { Mascot } from "@/components/app/mascot"
import { PageHeader } from "@/components/app/page-header"
import { ProofList } from "@/components/app/proofs"
import { shortDate, rupiah } from "@/lib/format"
import { needsProof } from "@/lib/ledger"
import { txHref } from "@/lib/routes"
import { useDemo } from "@/lib/store"

export default function BuktiPage() {
  const { transactions } = useDemo()
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date))
  const missing = sorted.filter(needsProof)
  const withProof = sorted.filter((t) => t.proofs.length > 0)
  const total = withProof.reduce((s, t) => s + t.proofs.length, 0)

  return (
    <>
      <PageHeader title="Bukti transaksi" subtitle={<span className="tabular-nums">{total} berkas · {missing.length} belum berbukti</span>} backHref="/lainnya" />
      <div className="flex flex-col gap-6 px-4 pt-2">
        <section aria-labelledby="tanpa">
          <h2 id="tanpa" className="mb-2 text-sm font-semibold">Belum ada bukti</h2>
          {missing.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <Mascot pose="cheer" className="size-20 shrink-0 text-foreground" />
              <p className="text-sm text-pretty"><span className="font-semibold">Semua pengeluaran sudah berbukti.</span> Laporan siap dipertanggungjawabkan.</p>
            </div>
          ) : (
            <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
              {missing.map((t) => (
                <li key={t.id}>
                  <Link href={txHref(t.id)} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning-surface text-warning" aria-hidden>
                      <Paperclip className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{t.description}</span>
                      <span className="block text-xs text-muted-foreground tabular-nums">{shortDate(t.date)} · {rupiah(t.amount)}</span>
                    </span>
                    <CaretRight className="size-4 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="semua">
          <h2 id="semua" className="mb-2 text-sm font-semibold">Semua bukti</h2>
          <ul className="flex flex-col gap-3">
            {withProof.map((t) => (
              <li key={t.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                <Link href={txHref(t.id)} className="flex items-baseline justify-between gap-3 rounded-lg focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none">
                  <span className="min-w-0 truncate text-sm font-medium">{t.description}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{shortDate(t.date)}</span>
                </Link>
                <div className="mt-3">
                  <ProofList proofs={t.proofs} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
