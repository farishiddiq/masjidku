"use client"

import { txHref } from "@/lib/routes"
import Link from "next/link"
import { useState } from "react"
import { Check, Paperclip, ShieldCheck, X } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/app/page-header"
import { txSubtitle } from "@/components/app/transaction-row"
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { APPROVAL_THRESHOLD } from "@/lib/demo-data"
import { dateTime, rupiah } from "@/lib/format"
import { approveTransaction, rejectTransaction, useDemo } from "@/lib/store"
import type { Transaction } from "@/lib/types"

export default function PersetujuanPage() {
  const { transactions, role } = useDemo()
  const [rejecting, setRejecting] = useState<Transaction | null>(null)
  const [reason, setReason] = useState("")
  const [error, setError] = useState("")
  const pending = transactions.filter((t) => t.status === "menunggu").sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const canDecide = role === "ketua"

  function confirmReject() {
    if (!rejecting) return
    if (!reason.trim()) {
      setError("Tulis alasan agar bendahara tahu apa yang perlu diperbaiki.")
      return
    }
    rejectTransaction(rejecting.id, reason.trim())
    toast.success("Pengajuan ditolak", { description: "Tidak mengurangi saldo." })
    setRejecting(null)
  }

  return (
    <>
      <PageHeader title="Persetujuan" subtitle={<span className="tabular-nums">{pending.length} menunggu</span>} backHref="/lainnya" />
      <div className="flex flex-col gap-4 px-4 pt-2">
        <p className="text-sm text-muted-foreground text-pretty">
          Pengeluaran mulai {rupiah(APPROVAL_THRESHOLD)} perlu persetujuan Ketua DKM sebelum dibukukan.
        </p>

        {!canDecide && pending.length > 0 && (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-pretty">
            Anda masuk sebagai <strong>Bendahara</strong>. Tombol setujui/tolak hanya aktif untuk Ketua DKM.{" "}
            <Link href="/lainnya" className="font-medium text-primary underline underline-offset-4">Ganti peran</Link> untuk mencoba.
          </p>
        )}

        {pending.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-foreground/5">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground" aria-hidden>
              <ShieldCheck className="size-6" />
            </span>
            <p className="font-medium">Tidak ada pengajuan yang menunggu</p>
            <Link href="/transaksi" className="inline-flex h-11 items-center rounded-xl border px-4 text-sm font-medium hover:bg-muted">
              Lihat riwayat transaksi
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {pending.map((t) => (
              <li key={t.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                <Link href={txHref(t.id)} className="block rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 truncate font-medium">{t.description}</p>
                    <p className="shrink-0 font-semibold text-negative tabular-nums">-{rupiah(t.amount)}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{txSubtitle(t)}</p>
                  <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                    Diajukan {dateTime(t.createdAt)} · {t.createdBy.split(" · ")[0]}
                    {t.counterparty && ` · ke ${t.counterparty}`}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Paperclip className="size-3" aria-hidden />
                    {t.proofs.length ? `${t.proofs.length} lampiran` : "Tanpa lampiran"}
                  </p>
                </Link>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3">
                  <Button
                    variant="outline"
                    disabled={!canDecide}
                    aria-describedby={!canDecide ? "role-note" : undefined}
                    onClick={() => {
                      setReason("")
                      setError("")
                      setRejecting(t)
                    }}
                  >
                    <X aria-hidden />
                    Tolak
                  </Button>
                  <Button
                    disabled={!canDecide}
                    aria-describedby={!canDecide ? "role-note" : undefined}
                    onClick={() => {
                      approveTransaction(t.id)
                      toast.success("Pengeluaran disetujui", { description: `${rupiah(t.amount)} dibukukan, saldo diperbarui.` })
                    }}
                  >
                    <Check aria-hidden />
                    Setujui
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!canDecide && <p id="role-note" className="sr-only">Hanya Ketua DKM yang dapat menyetujui atau menolak.</p>}
      </div>

      <AlertDialog open={rejecting !== null} onOpenChange={(open) => !open && setRejecting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tolak pengajuan ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {rejecting?.description} · {rupiah(rejecting?.amount ?? 0)}. Pengajuan ditandai ditolak dan tidak mengurangi saldo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="rej-reason">Alasan penolakan</Label>
            <Textarea
              id="rej-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "rej-reason-e" : undefined}
            />
            {error && <p id="rej-reason-e" className="text-sm text-destructive">{error}</p>}
          </div>
          <AlertDialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <AlertDialogCancel>Kembali</AlertDialogCancel>
            <Button variant="destructive" onClick={confirmReject}>Tolak</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
