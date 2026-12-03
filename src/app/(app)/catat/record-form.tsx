"use client"

import { txHref } from "@/lib/routes"
import { useRouter, useSearchParams } from "next/navigation"
import { useRef, useState } from "react"
import { ArrowDownLeft, ArrowsLeftRight, ArrowUpRight, CaretDown, Clock, Info, Target } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { ChoiceGroup } from "@/components/app/choice-group"
import { DateField } from "@/components/app/date-field"
import { SelectField } from "@/components/app/select-field"
import { ProofList, ProofPicker } from "@/components/app/proofs"
import { PageHeader } from "@/components/app/page-header"
import { RollingNumber } from "@/components/app/rolling-number"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { DEMO_TODAY, METHODS } from "@/lib/demo-data"
import { formatDigits, longDate, parseDigits, rupiah, shortDate } from "@/lib/format"
import { accountBalance, budgetSpent } from "@/lib/ledger"
import { setNavDirection, shakeInvalid } from "@/lib/motion"
import {
  type FieldErrors, type NewTransaction, accountName, addTransaction, categoryName, fundName,
  needsApproval, useDemo, validateTransaction,
} from "@/lib/store"
import type { Account, PaymentMethod, Proof, TxType } from "@/lib/types"
import { cn } from "@/lib/utils"

const TYPE_FROM_PARAM: Record<string, TxType> = { pemasukan: "income", pengeluaran: "expense", transfer: "transfer" }
const TYPE_LABEL: Record<TxType, string> = { income: "pemasukan", expense: "pengeluaran", transfer: "transfer" }
const QUICK_AMOUNTS = [50_000, 100_000, 500_000, 1_000_000]

/*
 * Jenis transaksi harus terbaca tanpa ragu, dan TIDAK hanya dari warna (buta warna merah-hijau umum):
 * warna + ikon panah + kata MASUK/KELUAR + tanda +/− + judul halaman + tombol simpan, semuanya ikut berubah.
 * Kelas ditulis utuh (bukan dirangkai) supaya terdeteksi Tailwind.
 */
const TYPE_UI = {
  income: {
    icon: ArrowDownLeft,
    title: "Pemasukan",
    short: "Masuk",
    word: "Uang masuk",
    sign: "+",
    solid: "bg-income text-income-foreground hover:bg-income/90",
    surface: "border-income bg-income-surface",
    ink: "text-income",
  },
  expense: {
    icon: ArrowUpRight,
    title: "Pengeluaran",
    short: "Keluar",
    word: "Uang keluar",
    sign: "−",
    solid: "bg-expense text-expense-foreground hover:bg-expense/90",
    surface: "border-expense bg-expense-surface",
    ink: "text-expense",
  },
  transfer: {
    icon: ArrowsLeftRight,
    title: "Transfer",
    short: "Transfer",
    word: "Pindah kas",
    sign: "",
    solid: "bg-foreground text-background hover:bg-foreground/90",
    surface: "border-foreground/30 bg-muted",
    ink: "text-foreground",
  },
} as const satisfies Record<TxType, unknown>
const TYPE_ORDER: TxType[] = ["income", "expense", "transfer"]

const FIELD_TARGET: Partial<Record<keyof NewTransaction, string>> = {
  amount: "#f-amount",
  date: "#f-date",
  categoryId: "input[name=kategori]",
  fundId: "#f-fund",
  accountId: "#f-account",
  toAccountId: "#f-to",
  description: "#f-desc",
}
/** Isian yang disembunyikan di "Rincian lainnya" — dibuka otomatis jika ada yang perlu diperbaiki. */
const MORE_FIELDS: (keyof NewTransaction)[] = ["fundId", "date"]

function methodFor(accountId: string, accounts: Account[]): PaymentMethod {
  const kind = accounts.find((a) => a.id === accountId)?.kind
  return kind === "bank" ? "transfer" : kind === "qris" ? "qris" : "tunai"
}

export function RecordForm() {
  const router = useRouter()
  const params = useSearchParams()
  const { transactions, accounts: allAccounts, funds: allFunds, categories: allCategories, settings, budgets } = useDemo()
  const accounts = allAccounts.filter((a) => !a.archived)
  const funds = allFunds.filter((f) => !f.archived)

  const [type, setType] = useState<TxType>(TYPE_FROM_PARAM[params.get("jenis") ?? ""] ?? "income")
  const [digits, setDigits] = useState("")
  const [date, setDate] = useState(DEMO_TODAY)
  const [categoryId, setCategoryId] = useState("")
  const [fundId, setFundId] = useState("")
  const [fundTouched, setFundTouched] = useState(false)
  const [accountId, setAccountId] = useState(() => accounts[0]?.id ?? "")
  const [toAccountId, setToAccountId] = useState(() => accounts[1]?.id ?? accounts[0]?.id ?? "")
  const [method, setMethod] = useState<PaymentMethod>("tunai")
  const [methodTouched, setMethodTouched] = useState(false)
  const [counterparty, setCounterparty] = useState("")
  const [description, setDescription] = useState("")
  const [proofs, setProofs] = useState<Proof[]>([])
  const [showAllCategories, setShowAllCategories] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [summary, setSummary] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const saving = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)

  const amount = Number(digits || 0)

  // Kategori yang paling sering dipakai tampil lebih dulu
  const usage = new Map<string, number>()
  for (const t of transactions) if (t.categoryId) usage.set(t.categoryId, (usage.get(t.categoryId) ?? 0) + 1)
  const categories = allCategories.filter((c) => !c.archived && c.type === (type === "expense" ? "expense" : "income")).sort(
    (a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0),
  )
  const visibleCategories =
    showAllCategories || categories.slice(6).some((c) => c.id === categoryId) ? categories : categories.slice(0, 6)

  const input: NewTransaction = {
    type, date, amount, accountId, method, description, proofs,
    toAccountId: type === "transfer" ? toAccountId : undefined,
    fundId: type === "transfer" ? undefined : fundId,
    categoryId: type === "transfer" ? undefined : categoryId,
    counterparty: type === "transfer" ? undefined : counterparty,
  }
  const approval = needsApproval(input)

  // Peringatan anggaran (tidak menghalangi): anggaran kategori ini yang akan hampir habis atau terlewati
  const budgetWarnings =
    type === "expense" && categoryId && date
      ? budgets
          .filter((b) => b.categoryId === categoryId)
          .map((b) => {
            const spent = budgetSpent(transactions, categoryId, b.period, date)
            const after = spent + amount
            return { b, spent, after, pct: after / b.amount }
          })
          .filter((x) => x.pct >= 0.8)
      : []

  function clearError(field: keyof NewTransaction) {
    if (!errors[field]) return
    setErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function changeType(next: TxType) {
    setType(next)
    setCategoryId("")
    if (!fundTouched) setFundId("")
    setErrors({})
    setSummary("")
  }

  function pickCategory(id: string) {
    setCategoryId(id)
    clearError("categoryId")
    if (!fundTouched) {
      setFundId(allCategories.find((c) => c.id === id)?.defaultFund ?? "")
      clearError("fundId")
    }
  }

  function pickAccount(id: string) {
    setAccountId(id)
    clearError("accountId")
    clearError("amount")
    if (!methodTouched) setMethod(methodFor(id, accounts))
  }

  function removeProof(id: string) {
    setProofs((prev) => prev.filter((p) => p.id !== id))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const found = validateTransaction(input, transactions)
    setErrors(found)
    const keys = Object.keys(found) as (keyof NewTransaction)[]
    if (keys.length) {
      setSummary(`Periksa ${keys.length} isian yang ditandai.`)
      const target = keys.map((k) => FIELD_TARGET[k]).find(Boolean)
      const hidden = !moreOpen && keys.some((k) => MORE_FIELDS.includes(k))
      if (hidden) setMoreOpen(true)
      // Tunggu bagian yang tadinya tertutup ter-render sebelum memindahkan fokus
      setTimeout(() => {
        if (target) document.querySelector<HTMLElement>(target)?.focus()
        shakeInvalid(formRef.current)
      }, 0)
      return
    }
    setSummary("")
    setConfirmOpen(true)
  }

  function save() {
    if (saving.current) return // cegah double submission
    saving.current = true
    const result = addTransaction(input)
    if (!result.ok) {
      saving.current = false
      setErrors(result.errors)
      setConfirmOpen(false)
      setSummary("Data berubah sebelum tersimpan. Periksa kembali isian.")
      shakeInvalid(formRef.current)
      return
    }
    const { tx } = result
    const label = TYPE_LABEL[tx.type]
    toast.success(
      tx.status === "menunggu"
        ? `Pengajuan ${rupiah(tx.amount)} dikirim ke Ketua DKM`
        : `${label[0].toUpperCase()}${label.slice(1)} ${rupiah(tx.amount)} tersimpan`,
      {
        description:
          tx.status === "menunggu"
            ? "Saldo berubah setelah disetujui."
            : `Saldo ${accountName(tx.accountId)} kini ${rupiah(accountBalance([...transactions, tx], tx.accountId))}.`,
        action: { label: "Lihat", onClick: () => router.push(txHref(tx.id)) },
      },
    )
    setNavDirection("back")
    router.push("/", { transitionTypes: ["nav-back"] })
  }

  const available = accountBalance(transactions, accountId)
  const submitLabel = type === "transfer" ? "Simpan transfer" : approval ? "Ajukan pengeluaran" : `Simpan ${TYPE_LABEL[type]}`
  const ui = TYPE_UI[type]

  return (
    <>
      <PageHeader title={`Catat ${ui.title.toLowerCase()}`} backHref="/" />

      <form ref={formRef} data-fullscreen-form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6 px-4 pt-2 pb-[calc(10.5rem+env(safe-area-inset-bottom))]">
        <p className="sr-only" role="status" aria-live="assertive">{summary}</p>
        {summary && (
          <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">{summary}</p>
        )}

        {/* Nominal */}
        <div className={cn("rounded-2xl border-2 p-4 transition-colors duration-300", ui.surface)}>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="f-amount" className="text-sm text-muted-foreground">
              Nominal {ui.word.toLowerCase()}<span className="sr-only"> (wajib)</span>
            </Label>
            <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tracking-wide uppercase", ui.solid)} aria-hidden>
              <ui.icon className="size-3.5" weight="bold" />
              {ui.word}
            </span>
          </div>
          <div className={cn("mt-1 flex items-baseline gap-1", ui.ink)}>
            <span className="text-2xl font-semibold" aria-hidden>{ui.sign}Rp</span>
            <input
              id="f-amount"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="next"
              placeholder="0"
              value={formatDigits(digits)}
              onChange={(e) => {
                setDigits(parseDigits(e.target.value))
                clearError("amount")
              }}
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={errors.amount ? "e-amount" : "h-amount"}
              className="w-full min-w-0 bg-transparent text-3xl font-semibold tabular-nums outline-none placeholder:text-current/40"
            />
          </div>
          {errors.amount ? (
            <p id="e-amount" className="mt-2 text-sm text-destructive">{errors.amount}</p>
          ) : (
            <p id="h-amount" className="mt-2 text-xs text-muted-foreground tabular-nums">
              {type === "income" ? "Masuk ke" : "Saldo"} {accountName(accountId)}: {rupiah(available)}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setDigits(String(amount + v))
                  clearError("amount")
                }}
                className="press min-h-11 rounded-full bg-card px-3 text-sm font-medium tabular-nums ring-1 ring-foreground/10 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                aria-label={`Tambah ${rupiah(v)}`}
              >
                +{v >= 1_000_000 ? `${v / 1_000_000} jt` : `${v / 1_000} rb`}
              </button>
            ))}
          </div>
        </div>

        {approval && (
          <p className="flex gap-3 rounded-xl bg-warning-surface px-4 py-3 text-sm text-pretty">
            <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              Pengeluaran mulai {rupiah(settings.approvalThreshold)} perlu persetujuan Ketua DKM. Saldo baru berubah setelah disetujui.
            </span>
          </p>
        )}

        {type !== "transfer" && (
          <ChoiceGroup
            name="kategori"
            legend="Kategori"
            required
            options={visibleCategories.map((c) => ({ value: c.id, label: c.name }))}
            value={categoryId}
            onChange={pickCategory}
            error={errors.categoryId}
            errorId="e-category"
            extra={
              !showAllCategories && categories.length > visibleCategories.length ? (
                <button
                  type="button"
                  onClick={() => setShowAllCategories(true)}
                  className="min-h-11 rounded-full px-4 text-sm font-medium text-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Lainnya ({categories.length - visibleCategories.length})
                </button>
              ) : undefined
            }
          />
        )}

        {budgetWarnings.map(({ b, spent, after, pct }) => (
          <p key={b.id} role="status" className="flex gap-3 rounded-xl bg-warning-surface px-4 py-3 text-sm text-pretty">
            <Target className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              Anggaran {categoryName(categoryId)} {b.period === "bulan" ? "bulan ini" : "tahun ini"} {rupiah(b.amount)}, terpakai {rupiah(spent)}.{" "}
              {pct > 1
                ? <strong>Pengeluaran ini membuatnya terlewati {rupiah(after - b.amount)}.</strong>
                : <>Setelah pengeluaran ini terpakai {Math.round(pct * 100)}%.</>}
            </span>
          </p>
        ))}

        <Field
          id="f-account"
          label={type === "income" ? "Masuk ke" : type === "transfer" ? "Dari" : "Bayar dari"}
          required
          error={errors.accountId}
        >
          <SelectField
            id="f-account"
            value={accountId}
            onChange={(e) => pickAccount(e.target.value)}
            aria-invalid={errors.accountId ? true : undefined}
            aria-describedby={errors.accountId ? "e-f-account" : undefined}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name} · {rupiah(accountBalance(transactions, a.id))}</option>
            ))}
          </SelectField>
        </Field>

        {type === "transfer" && (
          <Field id="f-to" label="Ke" required error={errors.toAccountId}>
            <SelectField
              id="f-to"
              value={toAccountId}
              onChange={(e) => {
                setToAccountId(e.target.value)
                clearError("toAccountId")
              }}
              aria-invalid={errors.toAccountId ? true : undefined}
              aria-describedby={errors.toAccountId ? "e-f-to" : undefined}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </SelectField>
          </Field>
        )}

        {type === "transfer" && (
          <p className="flex gap-3 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground text-pretty">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Transfer hanya memindahkan saldo antar kas. Tidak dihitung sebagai pemasukan atau pengeluaran.
          </p>
        )}

        {type === "expense" && (
          <Field id="f-desc" label="Keterangan" required error={errors.description}>
            <Textarea
              id="f-desc"
              rows={2}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                clearError("description")
              }}
              placeholder="Pembelian sapu, pel, dan cairan pembersih"
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={errors.description ? "e-f-desc" : undefined}
            />
          </Field>
        )}

        {/* Bukti */}
        <fieldset>
          <legend className="mb-1 text-sm font-medium">
            Bukti transaksi <span className="font-normal text-muted-foreground">{type === "expense" ? "(dianjurkan)" : "(opsional)"}</span>
          </legend>
          <div className="mb-3 empty:hidden">
            <ProofList proofs={proofs} onRemove={removeProof} />
          </div>
          <ProofPicker hideKind compact defaultKind={type === "income" ? "transfer" : "kuitansi"} onAdd={(added) => setProofs((prev) => [...prev, ...added])} />
        </fieldset>

        {/* Rincian lain: sudah terisi otomatis, buka hanya jika perlu diubah */}
        <div className="rounded-2xl bg-card ring-1 ring-foreground/5">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-controls="f-more"
            className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-2 text-left focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">Rincian lainnya</span>
              <span className="block truncate text-xs text-muted-foreground">
                {[
                  type !== "transfer" && (fundId ? fundName(fundId) : "Dana belum dipilih"),
                  date === DEMO_TODAY ? "Hari ini" : shortDate(date),
                  METHODS.find((m) => m.id === method)?.name,
                ].filter(Boolean).join(" · ")}
              </span>
            </span>
            <CaretDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-(--ease-out-soft)", moreOpen && "rotate-180")} aria-hidden />
          </button>

          {/* Accordion: isi selalu ada di DOM; tertutup = tinggi 0 + inert (tidak bisa difokus/dibaca). */}
          <div id="f-more" className="collapsible" data-open={moreOpen ? "" : undefined} inert={!moreOpen}>
            {/* Pembungkus tanpa padding: hanya elemen ber-padding 0 yang bisa menyusut penuh ke 0fr. */}
            <div>
            <div className="flex flex-col gap-4 border-t px-4 py-4">
              {type !== "transfer" && (
                <Field id="f-fund" label="Jenis dana" required error={errors.fundId}>
                  <SelectField
                    id="f-fund"
                    value={fundId}
                    onChange={(e) => {
                      setFundId(e.target.value)
                      setFundTouched(true)
                      clearError("fundId")
                    }}
                    aria-invalid={errors.fundId ? true : undefined}
                    aria-describedby={errors.fundId ? "e-f-fund" : undefined}
                  >
                    <option value="" disabled>Pilih jenis dana</option>
                    {funds.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}{f.restricted ? " (terbatas)" : ""}</option>
                    ))}
                  </SelectField>
                </Field>
              )}

              <Field id="f-date" label="Tanggal" required error={errors.date}>
                <DateField
                  id="f-date"
                  max={DEMO_TODAY}
                  value={date}
                  onChange={(v) => {
                    setDate(v)
                    clearError("date")
                  }}
                  aria-invalid={errors.date ? true : undefined}
                  aria-describedby={errors.date ? "e-f-date" : undefined}
                />
              </Field>

              <ChoiceGroup
                name="metode"
                legend="Metode pembayaran"
                options={METHODS.map((m) => ({ value: m.id, label: m.name }))}
                value={method}
                onChange={(v) => {
                  setMethod(v)
                  setMethodTouched(true)
                }}
              />

              {type !== "transfer" && (
                <Field
                  id="f-party"
                  label={type === "income" ? "Nama donatur" : "Nama penerima"}
                  hint={type === "income" ? "Opsional. Tidak ditampilkan di halaman publik." : "Opsional."}
                >
                  <Input
                    id="f-party"
                    autoComplete="off"
                    value={counterparty}
                    onChange={(e) => setCounterparty(e.target.value)}
                    placeholder={type === "income" ? "Hamba Allah" : "Toko / nama penerima"}
                    aria-describedby="h-f-party"
                  />
                </Field>
              )}

              {type !== "expense" && (
                <Field id="f-desc" label="Keterangan" hint="Opsional.">
                  <Textarea
                    id="f-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={type === "income" ? "Infak Jumat pekan ke-4" : "Setor kas ke bank"}
                    aria-describedby="h-f-desc"
                  />
                </Field>
              )}
            </div>
            </div>
          </div>
        </div>

        {/* Zona jempol: jenis transaksi + total + Simpan semuanya di bilah bawah. */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-safe shadow-[0_-4px_16px_-8px_rgb(0_0_0/0.15)] lg:pl-64">
          <fieldset className="mx-auto max-w-2xl px-4 pt-3">
            <legend className="sr-only">Jenis transaksi</legend>
            <div className="grid grid-cols-3 gap-2">
              {TYPE_ORDER.map((t) => {
                const it = TYPE_UI[t]
                const on = type === t
                return (
                  <label
                    key={t}
                    className={cn(
                      "press relative flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 px-1 text-sm font-semibold select-none has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-card",
                      on ? cn(it.solid, "border-transparent shadow-sm") : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    <input type="radio" name="jenis" value={t} checked={on} onChange={() => changeType(t)} className="sr-only" />
                    <it.icon className={cn("size-5 shrink-0", !on && it.ink)} weight="bold" aria-hidden />
                    <span className="truncate">{it.short}</span>
                    <span className="sr-only"> ({it.title.toLowerCase()})</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">Total {ui.word.toLowerCase()}</p>
              <p className={cn("truncate font-semibold", ui.ink)}><RollingNumber value={`${ui.sign}${rupiah(amount)}`} /></p>
            </div>
            <Button type="submit" size="lg" className={cn("flex-1", ui.solid)}>
              <ui.icon weight="bold" aria-hidden />
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{approval ? "Ajukan pengeluaran ini?" : `Simpan ${TYPE_LABEL[type]} ini?`}</DialogTitle>
            <DialogDescription>
              {approval
                ? "Pengajuan dikirim ke Ketua DKM dan belum mengubah saldo."
                : "Pastikan data sudah benar. Koreksi nanti tetap bisa, dan tercatat di audit trail."}
            </DialogDescription>
          </DialogHeader>
          {/* Konfirmasi terakhir: jenis dan nominal dibuat paling mencolok, supaya salah jenis tertangkap di sini. */}
          <div className={cn("flex items-center gap-3 rounded-xl p-3", ui.solid)}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-current/15" aria-hidden>
              <ui.icon className="size-5" weight="bold" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide uppercase">{ui.word}</p>
              <p className="truncate text-xl font-semibold tabular-nums">{ui.sign}{rupiah(amount)}</p>
            </div>
          </div>
          <dl className="flex flex-col gap-2 rounded-xl bg-muted p-3 text-sm">
            <SummaryRow label="Tanggal" value={longDate(date || DEMO_TODAY)} />
            {type === "transfer" ? (
              <SummaryRow label="Dari → Ke" value={`${accountName(accountId)} → ${accountName(toAccountId)}`} />
            ) : (
              <>
                <SummaryRow label="Kategori" value={categoryName(categoryId)} />
                <SummaryRow label="Dana" value={fundName(fundId)} />
                <SummaryRow label={type === "income" ? "Tujuan" : "Sumber"} value={accountName(accountId)} />
              </>
            )}
            <SummaryRow label="Metode" value={METHODS.find((m) => m.id === method)?.name ?? "—"} />
            <SummaryRow label="Bukti" value={proofs.length ? `${proofs.length} file` : "Belum ada"} />
          </dl>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <DialogClose render={<Button variant="outline" />}>Periksa lagi</DialogClose>
            <Button onClick={save} className={ui.solid}>{approval ? "Ajukan" : `Simpan ${TYPE_UI[type].title.toLowerCase()}`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  required?: boolean
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>
        {label}
        {required && <span className="sr-only"> (wajib)</span>}
      </Label>
      {children}
      {error ? (
        <p id={`e-${id}`} className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p id={`h-${id}`} className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  )
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-right", strong && "text-base font-semibold tabular-nums")}>{value}</dd>
    </div>
  )
}
