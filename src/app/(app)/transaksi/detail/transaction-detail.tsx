"use client"

import Link from "next/link"
import { Mascot } from "@/components/app/mascot"
import { useState } from "react"
import { Camera, CheckCircle as CircleCheck, Clock, FileText, Paperclip, PencilSimpleLine as PencilLine, Warning as TriangleAlert, Prohibit as Ban } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { PageHeader } from "@/components/app/page-header"
import { TxAmount, TxIcon } from "@/components/app/transaction-row"
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { METHODS } from "@/lib/demo-data"
import { dateTime, dayDate, formatDigits, parseDigits, rupiah } from "@/lib/format"
import { needsProof } from "@/lib/ledger"
import { can } from "@/lib/permissions"
import {
  accountName, attachProof, cancelTransaction, categoryName, correctTransaction, fundName, statusLabel, useDemo,
} from "@/lib/store"
import { cn } from "@/lib/utils"

const TYPE_TITLE = { income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" }

export function TransactionDetail({ id }: { id: string }) {
  const { transactions, audit, role } = useDemo()
  const canWrite = can(role, "tulis")
  const canDecide = can(role, "setujui")
  const tx = transactions.find((t) => t.id === id)
  const [correctOpen, setCorrectOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [newDigits, setNewDigits] = useState("")
  const [reason, setReason] = useState("")
  const [formError, setFormError] = useState<{ amount?: string; reason?: string }>({})

  if (!tx) {
    return (
      <>
        <PageHeader title="Transaksi" backHref="/transaksi" />
        <div className="mx-4 mt-6 flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-foreground/5">
          <Mascot pose="look" className="size-28 text-foreground" />
          <p className="font-medium">Transaksi tidak ditemukan</p>
          <p className="text-sm text-muted-foreground text-pretty">Mungkin data demo sudah direset.</p>
          <Link href="/transaksi" className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground">
            Kembali ke daftar
          </Link>
        </div>
      </>
    )
  }

  const history = audit.filter((a) => a.txId === tx.id)
  const closed = tx.status === "dibatalkan" || tx.status === "ditolak"

  function submitCorrection() {
    const amount = Number(newDigits || 0)
    const errs: typeof formError = {}
    if (!amount) errs.amount = "Isi nominal yang benar."
    else if (amount === tx!.amount) errs.amount = "Nominal sama dengan sebelumnya."
    if (!reason.trim()) errs.reason = "Alasan wajib diisi agar koreksi dapat ditelusuri."
    setFormError(errs)
    if (Object.keys(errs).length) return
    correctTransaction(tx!.id, amount, reason.trim())
    toast.success("Koreksi tersimpan", { description: `${rupiah(tx!.amount)} → ${rupiah(amount)}, tercatat di audit trail.` })
    setCorrectOpen(false)
  }

  function submitCancel() {
    if (!reason.trim()) {
      setFormError({ reason: "Alasan pembatalan wajib diisi." })
      return
    }
    cancelTransaction(tx!.id, reason.trim())
    toast.success("Transaksi dibatalkan", { description: "Tidak lagi dihitung dalam saldo. Jejaknya tetap tersimpan." })
    setCancelOpen(false)
  }

  return (
    <>
      <PageHeader title={TYPE_TITLE[tx.type]} subtitle={<span className="tabular-nums">{tx.number}</span>} backHref="/transaksi" />

      <div className="flex flex-col gap-4 px-4 pt-2">
        <section className="flex flex-col items-center gap-3 rounded-2xl bg-card px-4 py-6 text-center ring-1 ring-foreground/5">
          <TxIcon type={tx.type} className="size-12" />
          <p className="text-base font-medium text-balance">{tx.description}</p>
          <TxAmount tx={tx} className="text-3xl" />
          <StatusPill status={tx.status} corrected={tx.corrected} />
        </section>

        {tx.status === "menunggu" && (
          <p className="flex gap-3 rounded-xl bg-warning-surface px-4 py-3 text-sm text-pretty">
            <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              {canDecide ? "Belum mengubah saldo. Menunggu keputusan Anda di " : "Belum mengubah saldo. Menunggu keputusan Ketua DKM di "}
              <Link href="/persetujuan" className="font-medium underline underline-offset-4">Persetujuan</Link>.
            </span>
          </p>
        )}

        <section aria-label="Rincian" className="rounded-2xl bg-card ring-1 ring-foreground/5">
          <dl className="divide-y text-sm">
            <Row label="Tanggal" value={dayDate(tx.date)} />
            {tx.type === "transfer" ? (
              <>
                <Row label="Dari" value={accountName(tx.accountId)} />
                <Row label="Ke" value={accountName(tx.toAccountId ?? "")} />
              </>
            ) : (
              <>
                <Row label="Kategori" value={categoryName(tx.categoryId)} />
                <Row label="Jenis dana" value={fundName(tx.fundId)} />
                <Row label={tx.type === "income" ? "Masuk ke" : "Dari"} value={accountName(tx.accountId)} />
                {tx.counterparty && <Row label={tx.type === "income" ? "Donatur" : "Penerima"} value={tx.counterparty} />}
              </>
            )}
            <Row label="Metode" value={METHODS.find((m) => m.id === tx.method)?.name ?? "—"} />
            <Row label="Dicatat oleh" value={tx.createdBy} />
            <Row label="Waktu input" value={dateTime(tx.createdAt)} />
            <Row label="Halaman publik" value={tx.visibility === "publik" ? "Ditampilkan (tanpa nama)" : "Hanya total agregat"} />
          </dl>
        </section>

        <section aria-labelledby="bukti-title" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="bukti-title" className="text-sm font-semibold">Bukti transaksi</h2>
          {needsProof(tx) && (
            <p className="mt-2 flex items-center gap-2 text-sm text-warning">
              <TriangleAlert className="size-4" aria-hidden />
              {canWrite ? "Belum ada bukti. Lampirkan agar laporan lengkap." : "Belum ada bukti. Bendahara perlu melampirkannya."}
            </p>
          )}
          {tx.proofs.length > 0 && (
            <ul className="mt-3 flex flex-col gap-2">
              {tx.proofs.map((name, i) => (
                <li key={`${name}-${i}`} className="flex min-h-11 items-center gap-3 rounded-xl bg-muted px-3 text-sm">
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate">{name}</span>
                </li>
              ))}
            </ul>
          )}
          {!closed && canWrite && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { label: "Ambil foto", icon: Camera, capture: true },
                { label: "Pilih file", icon: Paperclip, capture: false },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-input text-sm font-medium has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring"
                >
                  <opt.icon className="size-4" aria-hidden />
                  {opt.label}
                  <input
                    type="file"
                    accept={opt.capture ? "image/*" : "image/*,application/pdf"}
                    capture={opt.capture ? "environment" : undefined}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        attachProof(tx.id, file.name)
                        toast.success("Bukti dilampirkan", { description: file.name })
                      }
                      e.target.value = ""
                    }}
                  />
                </label>
              ))}
            </div>
          )}
        </section>

        {!closed && !canWrite && (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground text-pretty">
            Anda melihat sebagai Ketua DKM (hanya baca). Koreksi, pembatalan, dan bukti diurus Bendahara; semua perubahannya tercatat di histori di bawah.
          </p>
        )}

        {!closed && canWrite && (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setNewDigits(String(tx.amount))
                setReason("")
                setFormError({})
                setCorrectOpen(true)
              }}
            >
              <PencilLine aria-hidden />
              Koreksi nominal
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setReason("")
                setFormError({})
                setCancelOpen(true)
              }}
            >
              <Ban aria-hidden />
              Batalkan
            </Button>
          </div>
        )}

        <section aria-labelledby="histori-title" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="histori-title" className="text-sm font-semibold">Histori perubahan</h2>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Dibuat {dateTime(tx.createdAt)} oleh {tx.createdBy}. Belum ada perubahan.
            </p>
          ) : (
            <ol className="mt-3 flex flex-col gap-4">
              {history.map((h) => (
                <li key={h.id} className="relative border-l-2 border-border pl-4">
                  <p className="text-sm font-medium">{h.action}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{dateTime(h.at)} · {h.user}</p>
                  {(h.before || h.after) && (
                    <p className="mt-1 text-sm tabular-nums">
                      {h.before && <span className="text-muted-foreground line-through">{h.before}</span>}
                      {h.before && h.after && " → "}
                      {h.after}
                    </p>
                  )}
                  {h.reason && <p className="mt-1 text-sm text-muted-foreground">Alasan: {h.reason}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* Koreksi */}
      <Dialog open={correctOpen} onOpenChange={setCorrectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Koreksi nominal</DialogTitle>
            <DialogDescription>
              Nilai lama {rupiah(tx.amount)} tetap tersimpan di histori bersama alasan dan nama Anda.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-amount">Nominal yang benar</Label>
              <Input
                id="c-amount"
                inputMode="numeric"
                value={formatDigits(newDigits)}
                onChange={(e) => setNewDigits(parseDigits(e.target.value))}
                aria-invalid={formError.amount ? true : undefined}
                aria-describedby={formError.amount ? "c-amount-e" : undefined}
                className="tabular-nums"
              />
              {formError.amount && <p id="c-amount-e" className="text-sm text-destructive">{formError.amount}</p>}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="c-reason">Alasan koreksi</Label>
              <Textarea
                id="c-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Kesalahan input nominal"
                aria-invalid={formError.reason ? true : undefined}
                aria-describedby={formError.reason ? "c-reason-e" : undefined}
              />
              {formError.reason && <p id="c-reason-e" className="text-sm text-destructive">{formError.reason}</p>}
            </div>
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <DialogClose render={<Button variant="outline" />}>Batal</DialogClose>
            <Button onClick={submitCorrection}>Simpan koreksi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pembatalan: aksi yang tidak bisa diurungkan → AlertDialog */}
      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan transaksi ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {rupiah(tx.amount)} tidak lagi dihitung dalam saldo dan laporan. Transaksi tidak dihapus, jejaknya tetap ada di audit trail. Tindakan ini tidak bisa diurungkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="x-reason">Alasan pembatalan</Label>
            <Textarea
              id="x-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-invalid={formError.reason ? true : undefined}
              aria-describedby={formError.reason ? "x-reason-e" : undefined}
            />
            {formError.reason && <p id="x-reason-e" className="text-sm text-destructive">{formError.reason}</p>}
          </div>
          <AlertDialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <AlertDialogCancel>Kembali</AlertDialogCancel>
            <Button variant="destructive" onClick={submitCancel}>Batalkan transaksi</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right break-words">{value}</dd>
    </div>
  )
}

function StatusPill({ status, corrected }: { status: Parameters<typeof statusLabel>[0]; corrected?: boolean }) {
  const Icon = status === "disetujui" ? CircleCheck : status === "menunggu" ? Clock : Ban
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <span
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium",
          status === "disetujui" && "bg-accent text-accent-foreground",
          status === "menunggu" && "bg-warning-surface text-warning",
          (status === "ditolak" || status === "dibatalkan") && "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-3.5" aria-hidden />
        {statusLabel(status)}
      </span>
      {corrected && (
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted px-3 text-xs font-medium text-muted-foreground">
          <PencilLine className="size-3.5" aria-hidden />
          Dikoreksi
        </span>
      )}
    </div>
  )
}
