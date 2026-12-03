"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useState } from "react"
import { ArrowsLeftRight as ArrowLeftRight, Money as Banknote, Buildings as Building2, Lock, QrCode, Scales as Scale } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { ChoiceGroup } from "@/components/app/choice-group"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ACCOUNTS, CATEGORIES, FUNDS } from "@/lib/demo-data"
import { dateTime, formatDigits, parseDigits, rupiah, signedRupiah } from "@/lib/format"
import { accountBalance, fundBalance, totalBalance } from "@/lib/ledger"
import { can } from "@/lib/permissions"
import { reconcile, useDemo } from "@/lib/store"
import type { Account } from "@/lib/types"
import { cn } from "@/lib/utils"

const KIND_ICON = { tunai: Banknote, bank: Building2, qris: QrCode }
const KIND_LABEL = { tunai: "Tunai", bank: "Bank", qris: "QRIS" }

export function AccountsView() {
  const params = useSearchParams()
  const { transactions, reconciliations, role } = useDemo()
  const canWrite = can(role, "tulis")
  const [tab, setTab] = useState<"kas" | "dana">(params.get("tab") === "dana" ? "dana" : "kas")
  const [target, setTarget] = useState<Account | null>(null)
  const [digits, setDigits] = useState("")
  const [reason, setReason] = useState("")
  const [error, setError] = useState<{ actual?: string; reason?: string }>({})

  const total = totalBalance(transactions)
  const fundsTotal = FUNDS.reduce((s, f) => s + fundBalance(transactions, f.id), 0)
  const system = target ? accountBalance(transactions, target.id) : 0
  const diff = digits ? Number(digits) - system : 0

  function openReconcile(account: Account) {
    setTarget(account)
    setDigits("")
    setReason("")
    setError({})
  }

  function submit() {
    if (!target) return
    const errs: typeof error = {}
    if (!digits) errs.actual = "Isi saldo hasil hitung fisik atau saldo di rekening koran."
    if (digits && diff !== 0 && !reason.trim()) errs.reason = "Ada selisih. Tulis alasannya agar dapat ditelusuri."
    setError(errs)
    if (Object.keys(errs).length) return
    reconcile(target.id, Number(digits), reason.trim())
    toast.success(`Rekonsiliasi ${target.name} tersimpan`, {
      description: diff === 0 ? "Saldo sesuai, tanpa selisih." : `Selisih ${signedRupiah(diff)} dicatat. Saldo transaksi tidak diubah otomatis.`,
    })
    setTarget(null)
  }

  return (
    <>
      <PageHeader title="Kas & Dana" backHref="/lainnya" />
      <div className="flex flex-col gap-4 px-4 pt-2">
        <ChoiceGroup
          name="tab"
          legend="Tampilan"
          hideLegend
          variant="segment"
          value={tab}
          onChange={setTab}
          options={[
            { value: "kas", label: "Kas & rekening" },
            { value: "dana", label: "Jenis dana" },
          ]}
        />

        {tab === "kas" ? (
          <>
            <div className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <p className="text-sm text-muted-foreground">Total seluruh kas & rekening</p>
              <p className="text-2xl font-semibold tabular-nums">{rupiah(total)}</p>
            </div>
            <ul className="flex flex-col gap-2">
              {ACCOUNTS.map((a) => {
                const Icon = KIND_ICON[a.kind]
                const last = reconciliations.find((r) => r.accountId === a.id)
                return (
                  <li key={a.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden>
                        <Icon className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{KIND_LABEL[a.kind]} · {a.detail}</p>
                      </div>
                      <p className="shrink-0 font-semibold tabular-nums">{rupiah(accountBalance(transactions, a.id))}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
                      <p className="min-w-0 truncate text-xs text-muted-foreground">
                        {last ? `Rekonsiliasi ${dateTime(last.at)}` : "Belum direkonsiliasi"}
                      </p>
                      {canWrite && (
                        <Button variant="outline" size="sm" onClick={() => openReconcile(a)} className="min-h-11 sm:min-h-9">
                          <Scale aria-hidden />
                          Rekonsiliasi
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
            {canWrite ? (
            <Link
              href="/catat?jenis=transfer"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
              <ArrowLeftRight className="size-4" aria-hidden />
              Transfer antar kas
            </Link>
            ) : (
              <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground text-pretty">
                Anda melihat sebagai Ketua DKM (hanya baca). Rekonsiliasi dan transfer dilakukan oleh Bendahara.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <p className="text-sm text-muted-foreground">Total seluruh dana</p>
              <p className="text-2xl font-semibold tabular-nums">{rupiah(fundsTotal)}</p>
              <p
                className={cn(
                  "mt-1 text-xs",
                  fundsTotal === total ? "text-muted-foreground" : "font-medium text-destructive",
                )}
              >
                {fundsTotal === total
                  ? "Cocok dengan total kas & rekening. Tidak ada dana yang terhitung dua kali."
                  : `Tidak cocok dengan total kas (${rupiah(total)}). Periksa transaksi.`}
              </p>
            </div>
            <ul className="flex flex-col gap-2">
              {FUNDS.map((f) => {
                const balance = fundBalance(transactions, f.id)
                const share = fundsTotal > 0 ? Math.max(balance, 0) / fundsTotal : 0
                return (
                  <li key={f.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 truncate text-sm font-medium">{f.name}</p>
                      <p className="shrink-0 font-semibold tabular-nums">{rupiah(balance)}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground text-pretty">{f.description}</p>
                    <div className="mt-3 h-1.5 rounded-full bg-muted" aria-hidden>
                      <div className="h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
                    </div>
                    {f.restricted && (
                      <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <span>
                          Terbatas · hanya untuk{" "}
                          {f.allowedCategories?.map((id) => CATEGORIES.find((c) => c.id === id)?.name).join(", ")}
                        </span>
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>

      <Dialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rekonsiliasi {target?.name}</DialogTitle>
            <DialogDescription>
              Cocokkan saldo sistem dengan uang fisik atau saldo bank. Selisih dicatat, saldo transaksi tidak diubah otomatis.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between rounded-xl bg-muted px-3 py-2 text-sm">
              <span className="text-muted-foreground">Saldo menurut sistem</span>
              <span className="font-semibold tabular-nums">{rupiah(system)}</span>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-actual">Saldo aktual</Label>
              <Input
                id="r-actual"
                inputMode="numeric"
                placeholder="0"
                value={formatDigits(digits)}
                onChange={(e) => setDigits(parseDigits(e.target.value))}
                aria-invalid={error.actual ? true : undefined}
                aria-describedby={error.actual ? "r-actual-e" : "r-diff"}
                className="tabular-nums"
              />
              {error.actual ? (
                <p id="r-actual-e" className="text-sm text-destructive">{error.actual}</p>
              ) : (
                <p id="r-diff" className="text-sm tabular-nums" aria-live="polite">
                  {digits ? (
                    diff === 0 ? (
                      <span className="text-positive">Sesuai, tanpa selisih.</span>
                    ) : (
                      <span className="text-warning">Selisih {signedRupiah(diff)}</span>
                    )
                  ) : (
                    <span className="text-muted-foreground">Selisih akan dihitung otomatis.</span>
                  )}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="r-reason">Catatan / alasan selisih</Label>
              <Textarea
                id="r-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                aria-invalid={error.reason ? true : undefined}
                aria-describedby={error.reason ? "r-reason-e" : undefined}
              />
              {error.reason && <p id="r-reason-e" className="text-sm text-destructive">{error.reason}</p>}
            </div>
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <DialogClose render={<Button variant="outline" />}>Batal</DialogClose>
            <Button onClick={submit}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
