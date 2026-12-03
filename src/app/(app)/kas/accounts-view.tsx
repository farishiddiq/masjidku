"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useState } from "react"
import {
  Archive, ArrowsLeftRight as ArrowLeftRight, ClockCounterClockwise as History, Money as Banknote,
  Buildings as Building2, Lock, PencilSimple, Plus, QrCode, Receipt, Scales as Scale,
} from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { ChoiceGroup } from "@/components/app/choice-group"
import { NativeSelect } from "@/components/app/native-select"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { DEMO_TODAY } from "@/lib/demo-data"
import { dateTime, formatDigits, parseDigits, rupiah, signedRupiah } from "@/lib/format"
import { accountBalance, fundBalance, totalBalance } from "@/lib/ledger"
import { shakeInvalid } from "@/lib/motion"
import { can } from "@/lib/permissions"
import {
  addAccount, addCategory, addFund, categoryName, fundName, reconcile, updateAccount, updateCategory, updateFund, useDemo,
} from "@/lib/store"
import type { Account, Category, Fund } from "@/lib/types"
import { cn } from "@/lib/utils"

const KIND_ICON = { tunai: Banknote, bank: Building2, qris: QrCode }
const KIND_LABEL = { tunai: "Tunai", bank: "Bank", qris: "QRIS" }

type Tab = "kas" | "dana" | "kategori"
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

function FormError({ id, message }: { id: string; message: string }) {
  return message ? <p id={id} role="alert" className="text-sm text-destructive">{message}</p> : null
}

export function AccountsView() {
  const params = useSearchParams()
  const { transactions, reconciliations, role, accounts, funds, categories, settings } = useDemo()
  const canWrite = can(role, "tulis")
  const initial = params.get("tab")
  const [tab, setTab] = useState<Tab>(initial === "dana" || initial === "kategori" ? initial : "kas")
  const [showArchived, setShowArchived] = useState(false)

  const total = totalBalance(transactions)
  const fundsTotal = funds.reduce((s, f) => s + fundBalance(transactions, f.id), 0)

  /* ---------- rekonsiliasi ---------- */
  const [recTarget, setRecTarget] = useState<Account | null>(null)
  const [digits, setDigits] = useState("")
  const [reason, setReason] = useState("")
  const [recError, setRecError] = useState<{ actual?: string; reason?: string }>({})
  const [histTarget, setHistTarget] = useState<Account | null>(null)
  const system = recTarget ? accountBalance(transactions, recTarget.id) : 0
  const diff = digits ? Number(digits) - system : 0

  function openReconcile(account: Account) {
    setRecTarget(account)
    setDigits("")
    setReason("")
    setRecError({})
  }

  function submitReconcile() {
    if (!recTarget) return
    const errs: typeof recError = {}
    if (!digits) errs.actual = "Isi saldo hasil hitung fisik atau saldo di rekening koran."
    if (digits && diff !== 0 && !reason.trim()) errs.reason = "Ada selisih. Tulis alasannya agar dapat ditelusuri."
    setRecError(errs)
    if (Object.keys(errs).length) return shakeInvalid()
    reconcile(recTarget.id, Number(digits), reason.trim())
    toast.success(`Rekonsiliasi ${recTarget.name} tersimpan`, {
      description: diff === 0 ? "Saldo sesuai, tanpa selisih." : `Selisih ${signedRupiah(diff)} dicatat. Saldo transaksi tidak diubah otomatis.`,
    })
    setRecTarget(null)
  }

  /* ---------- kas / rekening ---------- */
  const [accOpen, setAccOpen] = useState(false)
  const [accEdit, setAccEdit] = useState<Account | null>(null)
  const [acc, setAcc] = useState({ name: "", kind: "tunai" as Account["kind"], detail: "", opening: "", fundId: "" })
  const [accError, setAccError] = useState("")

  function openAccount(a: Account | null) {
    setAccEdit(a)
    setAcc(a ? { name: a.name, kind: a.kind, detail: a.detail, opening: "", fundId: "" } : { name: "", kind: "tunai", detail: "", opening: "", fundId: "" })
    setAccError("")
    setAccOpen(true)
  }

  function submitAccount() {
    const res = accEdit
      ? updateAccount(accEdit.id, { name: acc.name, detail: acc.detail })
      : addAccount({ name: acc.name, kind: acc.kind, detail: acc.detail, opening: Number(acc.opening || 0), fundId: acc.fundId || undefined })
    if (!res.ok) {
      setAccError(res.error)
      return shakeInvalid()
    }
    toast.success(accEdit ? "Kas diperbarui" : `${acc.name.trim()} ditambahkan`)
    setAccOpen(false)
  }

  function toggleArchiveAccount(a: Account) {
    const res = updateAccount(a.id, { archived: !a.archived })
    if (!res.ok) toast.error("Tidak bisa diarsipkan", { description: res.error })
    else toast.success(a.archived ? `${a.name} diaktifkan lagi` : `${a.name} diarsipkan`, { description: a.archived ? undefined : "Riwayat transaksinya tetap utuh." })
  }

  /* ---------- jenis dana ---------- */
  const [fundOpen, setFundOpen] = useState(false)
  const [fundEdit, setFundEdit] = useState<Fund | null>(null)
  const [fd, setFd] = useState({ name: "", description: "", restricted: false, allowed: [] as string[], rules: "", reason: "" })
  const [fundError, setFundError] = useState("")
  const expenseCats = categories.filter((c) => c.type === "expense" && !c.archived)

  function openFund(f: Fund | null) {
    setFundEdit(f)
    setFd(f
      ? { name: f.name, description: f.description, restricted: f.restricted, allowed: f.allowedCategories ?? [], rules: f.rules ?? "", reason: "" }
      : { name: "", description: "", restricted: false, allowed: [], rules: "", reason: "" })
    setFundError("")
    setFundOpen(true)
  }

  function submitFund() {
    const input = { name: fd.name, description: fd.description, restricted: fd.restricted, allowedCategories: fd.allowed, rules: fd.rules }
    const res = fundEdit ? updateFund(fundEdit.id, input, fd.reason) : addFund(input)
    if (!res.ok) {
      setFundError(res.error)
      return shakeInvalid()
    }
    toast.success(fundEdit ? "Jenis dana diperbarui" : `${fd.name.trim()} dibuat`, { description: "Tercatat di audit trail." })
    setFundOpen(false)
  }

  function toggleArchiveFund(f: Fund) {
    const res = updateFund(f.id, { archived: !f.archived })
    if (!res.ok) toast.error("Tidak bisa diarsipkan", { description: res.error })
    else toast.success(f.archived ? `${f.name} diaktifkan lagi` : `${f.name} diarsipkan`)
  }

  /* ---------- kategori ---------- */
  const [catType, setCatType] = useState<"expense" | "income">("expense")
  const [catOpen, setCatOpen] = useState(false)
  const [catEdit, setCatEdit] = useState<Category | null>(null)
  const [cat, setCat] = useState({ name: "", defaultFund: "" })
  const [catError, setCatError] = useState("")

  function openCategory(c: Category | null) {
    setCatEdit(c)
    setCat({ name: c?.name ?? "", defaultFund: c?.defaultFund ?? funds.find((f) => !f.archived)?.id ?? "" })
    setCatError("")
    setCatOpen(true)
  }

  function submitCategory() {
    const res = catEdit
      ? updateCategory(catEdit.id, { name: cat.name, defaultFund: cat.defaultFund })
      : addCategory({ name: cat.name, type: catType, defaultFund: cat.defaultFund })
    if (!res.ok) {
      setCatError(res.error)
      return shakeInvalid()
    }
    toast.success(catEdit ? "Kategori diperbarui" : `Kategori ${cat.name.trim()} ditambahkan`)
    setCatOpen(false)
  }

  const activeAccounts = accounts.filter((a) => !a.archived)
  const archivedAccounts = accounts.filter((a) => a.archived)
  const activeFunds = funds.filter((f) => !f.archived)
  const archivedFunds = funds.filter((f) => f.archived)

  function renderAccount(a: Account) {
    const Icon = KIND_ICON[a.kind]
    const recs = reconciliations.filter((r) => r.accountId === a.id)
    const last = recs[0]
    const age = last ? daysBetween(last.at.slice(0, 10), DEMO_TODAY) : null
    const stale = !a.archived && (age === null || age > settings.reconcileDays)
    return (
      <li key={a.id} className={cn("rounded-2xl bg-card p-4 ring-1 ring-foreground/5", a.archived && "opacity-80")}>
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden>
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{a.name}{a.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">Diarsipkan</span>}</p>
            <p className="truncate text-xs text-muted-foreground">{KIND_LABEL[a.kind]}{a.detail && ` · ${a.detail}`}</p>
          </div>
          <p className="shrink-0 font-semibold tabular-nums">{rupiah(accountBalance(transactions, a.id))}</p>
        </div>
        <p className={cn("mt-3 border-t pt-3 text-xs", stale ? "font-medium text-warning" : "text-muted-foreground")}>
          {last ? `Rekonsiliasi terakhir ${dateTime(last.at)}${stale ? ` · sudah ${age} hari` : ""}` : "Belum pernah direkonsiliasi"}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link
            href={`/transaksi?kas=${a.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Receipt className="size-4" aria-hidden />
            Riwayat
          </Link>
          {recs.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setHistTarget(a)} className="min-h-11">
              <History aria-hidden />
              Rekonsiliasi ({recs.length})
            </Button>
          )}
          {canWrite && !a.archived && (
            <Button variant="outline" size="sm" onClick={() => openReconcile(a)} className="min-h-11">
              <Scale aria-hidden />
              Rekonsiliasi
            </Button>
          )}
          {canWrite && (
            <>
              <Button variant="ghost" size="sm" onClick={() => openAccount(a)} className="min-h-11">
                <PencilSimple aria-hidden />
                Ubah
              </Button>
              <Button variant="ghost" size="sm" onClick={() => toggleArchiveAccount(a)} className="min-h-11">
                <Archive aria-hidden />
                {a.archived ? "Aktifkan" : "Arsipkan"}
              </Button>
            </>
          )}
        </div>
      </li>
    )
  }

  function renderFund(f: Fund) {
    const balance = fundBalance(transactions, f.id)
    const share = fundsTotal > 0 ? Math.max(balance, 0) / fundsTotal : 0
    const allowed = f.allowedCategories?.map((id) => categoryName(id)).join(", ")
    return (
      <li key={f.id} className={cn("rounded-2xl bg-card p-4 ring-1 ring-foreground/5", f.archived && "opacity-80")}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-medium">{f.name}{f.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">Diarsipkan</span>}</p>
          <p className="shrink-0 font-semibold tabular-nums">{rupiah(balance)}</p>
        </div>
        {f.description && <p className="mt-0.5 text-xs text-muted-foreground text-pretty">{f.description}</p>}
        <div className="mt-3 h-1.5 rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
        </div>
        {f.restricted && (
          <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>Terbatas · {allowed ? `hanya untuk ${allowed}` : "belum ada kategori yang diizinkan"}</span>
          </p>
        )}
        {f.rules && <p className="mt-2 text-xs text-muted-foreground text-pretty">Aturan: {f.rules}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <Link
            href={`/transaksi?dana=${f.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Receipt className="size-4" aria-hidden />
            Riwayat
          </Link>
          {canWrite && (
            <>
              <Button variant="ghost" size="sm" onClick={() => openFund(f)} className="min-h-11">
                <PencilSimple aria-hidden />
                Ubah
              </Button>
              <Button variant="ghost" size="sm" onClick={() => toggleArchiveFund(f)} className="min-h-11">
                <Archive aria-hidden />
                {f.archived ? "Aktifkan" : "Arsipkan"}
              </Button>
            </>
          )}
        </div>
      </li>
    )
  }

  const visibleCats = categories.filter((c) => c.type === catType)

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
            { value: "kas", label: "Kas" },
            { value: "dana", label: "Dana" },
            { value: "kategori", label: "Kategori" },
          ]}
        />

        {tab === "kas" && (
          <>
            <div className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <p className="text-sm text-muted-foreground">Total seluruh kas & rekening</p>
              <p className="text-2xl font-semibold tabular-nums">{rupiah(total)}</p>
            </div>
            <ul className="flex flex-col gap-2">{activeAccounts.map(renderAccount)}</ul>
            {canWrite ? (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => openAccount(null)}>
                  <Plus aria-hidden />
                  Tambah kas
                </Button>
                <Link
                  href="/catat?jenis=transfer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <ArrowLeftRight className="size-4" aria-hidden />
                  Transfer antar kas
                </Link>
              </div>
            ) : (
              <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground text-pretty">
                Anda melihat sebagai Ketua DKM (hanya baca). Kas, rekonsiliasi, dan transfer dikelola Bendahara.
              </p>
            )}
            {archivedAccounts.length > 0 && (
              <details open={showArchived} onToggle={(e) => setShowArchived(e.currentTarget.open)}>
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none">
                  Kas diarsipkan ({archivedAccounts.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-2">{archivedAccounts.map(renderAccount)}</ul>
              </details>
            )}
          </>
        )}

        {tab === "dana" && (
          <>
            <div className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <p className="text-sm text-muted-foreground">Total seluruh dana</p>
              <p className="text-2xl font-semibold tabular-nums">{rupiah(fundsTotal)}</p>
              <p className={cn("mt-1 text-xs", fundsTotal === total ? "text-muted-foreground" : "font-medium text-destructive")}>
                {fundsTotal === total
                  ? "Cocok dengan total kas & rekening. Tidak ada dana yang terhitung dua kali."
                  : `Tidak cocok dengan total kas (${rupiah(total)}). Periksa transaksi.`}
              </p>
            </div>
            <ul className="flex flex-col gap-2">{activeFunds.map(renderFund)}</ul>
            {canWrite && (
              <Button variant="outline" onClick={() => openFund(null)}>
                <Plus aria-hidden />
                Buat jenis dana
              </Button>
            )}
            {archivedFunds.length > 0 && (
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none">
                  Dana diarsipkan ({archivedFunds.length})
                </summary>
                <ul className="mt-2 flex flex-col gap-2">{archivedFunds.map(renderFund)}</ul>
              </details>
            )}
          </>
        )}

        {tab === "kategori" && (
          <>
            <ChoiceGroup
              name="jenis-kategori"
              legend="Jenis kategori"
              hideLegend
              variant="chip"
              value={catType}
              onChange={setCatType}
              options={[
                { value: "expense", label: "Pengeluaran" },
                { value: "income", label: "Pemasukan" },
              ]}
            />
            <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
              {visibleCats.map((c) => (
                <li key={c.id} className={cn("flex min-h-14 items-center gap-2 px-4 py-2", c.archived && "opacity-70")}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{c.name}{c.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">Diarsipkan</span>}</span>
                    <span className="block truncate text-xs text-muted-foreground">Dana bawaan: {fundName(c.defaultFund)}</span>
                  </span>
                  {canWrite && (
                    <>
                      <Button variant="ghost" size="icon" aria-label={`Ubah kategori ${c.name}`} onClick={() => openCategory(c)}>
                        <PencilSimple aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`${c.archived ? "Aktifkan" : "Arsipkan"} kategori ${c.name}`}
                        onClick={() => {
                          const res = updateCategory(c.id, { archived: !c.archived })
                          if (res.ok) toast.success(c.archived ? `${c.name} diaktifkan lagi` : `${c.name} diarsipkan`)
                        }}
                      >
                        <Archive aria-hidden />
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {canWrite ? (
              <Button variant="outline" onClick={() => openCategory(null)}>
                <Plus aria-hidden />
                Tambah kategori {catType === "expense" ? "pengeluaran" : "pemasukan"}
              </Button>
            ) : (
              <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground text-pretty">Kategori dikelola Bendahara.</p>
            )}
            <p className="text-xs text-muted-foreground text-pretty">
              Kategori yang diarsipkan tidak muncul di formulir, tetapi transaksi lama tetap memakainya.
            </p>
          </>
        )}
      </div>

      {/* Rekonsiliasi */}
      <Dialog open={recTarget !== null} onOpenChange={(open) => !open && setRecTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rekonsiliasi {recTarget?.name}</DialogTitle>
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
                aria-invalid={recError.actual ? true : undefined}
                aria-describedby={recError.actual ? "r-actual-e" : "r-diff"}
                className="tabular-nums"
              />
              {recError.actual ? (
                <p id="r-actual-e" className="text-sm text-destructive">{recError.actual}</p>
              ) : (
                <p id="r-diff" className="text-sm tabular-nums" aria-live="polite">
                  {digits ? (
                    diff === 0 ? <span className="text-positive">Sesuai, tanpa selisih.</span> : <span className="text-warning">Selisih {signedRupiah(diff)}</span>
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
                aria-invalid={recError.reason ? true : undefined}
                aria-describedby={recError.reason ? "r-reason-e" : undefined}
              />
              {recError.reason && <p id="r-reason-e" className="text-sm text-destructive">{recError.reason}</p>}
            </div>
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <DialogClose render={<Button variant="outline" />}>Batal</DialogClose>
            <Button onClick={submitReconcile}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Histori rekonsiliasi */}
      <Dialog open={histTarget !== null} onOpenChange={(open) => !open && setHistTarget(null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Histori rekonsiliasi {histTarget?.name}</DialogTitle>
            <DialogDescription>Selisih hanya dicatat. Saldo transaksi tidak pernah diubah otomatis.</DialogDescription>
          </DialogHeader>
          <ol className="flex flex-col gap-3">
            {reconciliations.filter((r) => r.accountId === histTarget?.id).map((r) => {
              const d = r.actualBalance - r.systemBalance
              return (
                <li key={r.id} className="rounded-xl bg-muted p-3 text-sm tabular-nums">
                  <p className="font-medium">{dateTime(r.at)}</p>
                  <p className="text-xs text-muted-foreground">{r.user}</p>
                  <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1">
                    <dt className="text-muted-foreground">Sistem</dt><dd>{rupiah(r.systemBalance)}</dd>
                    <dt className="text-muted-foreground">Aktual</dt><dd>{rupiah(r.actualBalance)}</dd>
                    <dt className="text-muted-foreground">Selisih</dt>
                    <dd className={d === 0 ? "text-positive" : "text-warning"}>{d === 0 ? "Sesuai" : signedRupiah(d)}</dd>
                  </dl>
                  {r.reason && <p className="mt-2 text-xs text-muted-foreground">Alasan: {r.reason}</p>}
                </li>
              )
            })}
          </ol>
        </DialogContent>
      </Dialog>

      {/* Kas / rekening */}
      <Dialog open={accOpen} onOpenChange={setAccOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{accEdit ? "Ubah kas / rekening" : "Tambah kas / rekening"}</DialogTitle>
            <DialogDescription>{accEdit ? "Saldo berubah hanya lewat transaksi, transfer, atau rekonsiliasi." : "Tentukan saldo awal bila sudah ada uang di dalamnya."}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="a-nama">Nama</Label>
              <Input id="a-nama" value={acc.name} onChange={(e) => { setAcc({ ...acc, name: e.target.value }); setAccError("") }} placeholder="Contoh: Kas Ramadan" />
            </div>
            {!accEdit && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="a-jenis">Jenis</Label>
                <NativeSelect id="a-jenis" value={acc.kind} onChange={(e) => setAcc({ ...acc, kind: e.target.value as Account["kind"] })}>
                  <option value="tunai">Tunai</option>
                  <option value="bank">Bank</option>
                  <option value="qris">QRIS</option>
                </NativeSelect>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="a-detail">Keterangan (opsional)</Label>
              <Input id="a-detail" value={acc.detail} onChange={(e) => setAcc({ ...acc, detail: e.target.value })} placeholder="Nomor rekening atau lokasi" />
            </div>
            {!accEdit && (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="a-awal">Saldo awal</Label>
                  <Input id="a-awal" inputMode="numeric" placeholder="0" value={formatDigits(acc.opening)} onChange={(e) => setAcc({ ...acc, opening: parseDigits(e.target.value) })} className="tabular-nums" />
                </div>
                {Number(acc.opening) > 0 && (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="a-dana">Saldo awal ini milik jenis dana</Label>
                    <NativeSelect id="a-dana" value={acc.fundId} onChange={(e) => setAcc({ ...acc, fundId: e.target.value })}>
                      <option value="">Pilih jenis dana</option>
                      {activeFunds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </NativeSelect>
                    <p className="text-xs text-muted-foreground text-pretty">Agar total dana tetap sama dengan total kas.</p>
                  </div>
                )}
              </>
            )}
            <FormError id="a-error" message={accError} />
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <DialogClose render={<Button variant="outline" />}>Batal</DialogClose>
            <Button onClick={submitAccount}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Jenis dana */}
      <Dialog open={fundOpen} onOpenChange={setFundOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{fundEdit ? "Ubah jenis dana" : "Buat jenis dana"}</DialogTitle>
            <DialogDescription>Dana terbatas hanya boleh dipakai untuk kategori yang Anda izinkan.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="d-nama">Nama</Label>
              <Input id="d-nama" value={fd.name} onChange={(e) => { setFd({ ...fd, name: e.target.value }); setFundError("") }} placeholder="Contoh: Dana Anak Yatim" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="d-desk">Deskripsi (opsional)</Label>
              <Input id="d-desk" value={fd.description} onChange={(e) => setFd({ ...fd, description: e.target.value })} />
            </div>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-input bg-card p-3 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring">
              <input type="checkbox" checked={fd.restricted} onChange={(e) => setFd({ ...fd, restricted: e.target.checked })} className="mt-1 size-4 accent-[var(--primary)]" />
              <span className="text-sm">
                <span className="font-medium">Dana terbatas</span>
                <span className="block text-xs text-muted-foreground text-pretty">Misalnya zakat, wakaf, atau amanah donatur.</span>
              </span>
            </label>
            {fd.restricted && (
              <>
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-sm font-medium">Kategori yang boleh memakai dana ini</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {expenseCats.map((c) => (
                      <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring">
                        <input
                          type="checkbox"
                          checked={fd.allowed.includes(c.id)}
                          onChange={(e) => setFd({ ...fd, allowed: e.target.checked ? [...fd.allowed, c.id] : fd.allowed.filter((x) => x !== c.id) })}
                          className="size-4 accent-[var(--primary)]"
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="d-aturan">Aturan penggunaan (opsional)</Label>
                  <Textarea id="d-aturan" rows={2} value={fd.rules} onChange={(e) => setFd({ ...fd, rules: e.target.value })} placeholder="Contoh: Disalurkan ke asnaf sesuai ketentuan." />
                </div>
              </>
            )}
            {fundEdit && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="d-alasan">Alasan perubahan (opsional)</Label>
                <Input id="d-alasan" value={fd.reason} onChange={(e) => setFd({ ...fd, reason: e.target.value })} placeholder="Contoh: keputusan rapat pengurus" />
              </div>
            )}
            <FormError id="d-error" message={fundError} />
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <DialogClose render={<Button variant="outline" />}>Batal</DialogClose>
            <Button onClick={submitFund}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Kategori */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{catEdit ? "Ubah kategori" : `Tambah kategori ${catType === "expense" ? "pengeluaran" : "pemasukan"}`}</DialogTitle>
            <DialogDescription>Dana bawaan terisi otomatis saat kategori dipilih di formulir.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="k-nama">Nama kategori</Label>
              <Input id="k-nama" value={cat.name} onChange={(e) => { setCat({ ...cat, name: e.target.value }); setCatError("") }} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="k-dana">Dana bawaan</Label>
              <NativeSelect id="k-dana" value={cat.defaultFund} onChange={(e) => setCat({ ...cat, defaultFund: e.target.value })}>
                {activeFunds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </NativeSelect>
            </div>
            <FormError id="k-error" message={catError} />
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <DialogClose render={<Button variant="outline" />}>Batal</DialogClose>
            <Button onClick={submitCategory}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
