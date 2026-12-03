"use client"

import { txHref } from "@/lib/routes"
import Link from "next/link"
import { PageHeader } from "@/components/app/page-header"
import { dateTime } from "@/lib/format"
import { RestrictedNotice } from "@/components/app/restricted-notice"
import { can } from "@/lib/permissions"
import { useDemo } from "@/lib/store"

export default function AuditPage() {
  const { audit, role } = useDemo()

  if (!can(role, "audit")) {
    return (
      <>
        <PageHeader title="Audit trail" backHref="/lainnya" />
        <RestrictedNotice title="Audit trail khusus Ketua DKM" backHref="/lainnya" backLabel="Kembali">
          Bendahara dapat melihat histori perubahan pada tiap transaksi di halaman detailnya. Seluruh aktivitas hanya dipantau Ketua DKM.
        </RestrictedNotice>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Audit trail" subtitle="Tidak dapat diubah atau dihapus" backHref="/lainnya" />
      <div className="px-4 pt-2">
        <ol className="flex flex-col gap-2">
          {audit.map((a) => (
            <li key={a.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-sm font-medium">{a.action}</p>
                <time className="shrink-0 text-xs text-muted-foreground tabular-nums" dateTime={a.at}>
                  {dateTime(a.at)}
                </time>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{a.user}</p>
              {(a.before || a.after) && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-muted px-3 py-2 text-xs tabular-nums">
                  {a.before && (
                    <>
                      <dt className="text-muted-foreground">Sebelumnya</dt>
                      <dd>{a.before}</dd>
                    </>
                  )}
                  {a.after && (
                    <>
                      <dt className="text-muted-foreground">Menjadi</dt>
                      <dd>{a.after}</dd>
                    </>
                  )}
                  {a.reason && (
                    <>
                      <dt className="text-muted-foreground">Alasan</dt>
                      <dd>{a.reason}</dd>
                    </>
                  )}
                </dl>
              )}
              {a.txId && (
                <Link href={txHref(a.txId)} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary">
                  Lihat transaksi
                </Link>
              )}
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}
