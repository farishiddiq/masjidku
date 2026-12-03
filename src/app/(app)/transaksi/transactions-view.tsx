"use client"

import { useSearchParams } from "next/navigation"
import { Mascot } from "@/components/app/mascot"
import { useState } from "react"
import { FileXls, MagnifyingGlass as Search, Printer, SlidersHorizontal, FileCsv, X } from "@phosphor-icons/react/ssr"
import { ChoiceGroup } from "@/components/app/choice-group"
import { DateField } from "@/components/app/date-field"
import { SelectField } from "@/components/app/select-field"
import { PageHeader } from "@/components/app/page-header"
import { TransactionRow } from "@/components/app/transaction-row"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { DEMO_TODAY, METHODS, MOSQUE } from "@/lib/demo-data"
import { type Cell, downloadCsv, downloadXlsx } from "@/lib/export"
import { dayDate, longDate } from "@/lib/format"
import { needsProof } from "@/lib/ledger"
import { accountName, categoryName, fundName, statusLabel, useDemo } from "@/lib/store"
import type { Transaction } from "@/lib/types"
import { cn } from "@/lib/utils"

const QUICK_FILTERS = [
  { id: "semua", label: "Semua" },
  { id: "pemasukan", label: "Masuk" },
  { id: "pengeluaran", label: "Keluar" },
  { id: "transfer", label: "Transfer" },
  { id: "menunggu", label: "Menunggu persetujuan" },
  { id: "tanpa-bukti", label: "Tanpa bukti" },
] as const
/** Tiga baris pertama tampil sebagai pilihan utama; sisanya hanya muncul saat dibuka dari Dashboard. */
const MAIN_FILTERS = QUICK_FILTERS.slice(0, 4)
type QuickFilter = (typeof QUICK_FILTERS)[number]["id"]

type Advanced = { fund: string; account: string; category: string; method: string; status: string; proof: string; from: string; to: string }
const EMPTY: Advanced = { fund: "", account: "", category: "", method: "", status: "", proof: "", from: "", to: "" }

function matchQuick(t: Transaction, f: QuickFilter) {
  switch (f) {
    case "pemasukan": return t.type === "income"
    case "pengeluaran": return t.type === "expense"
    case "transfer": return t.type === "transfer"
    case "menunggu": return t.status === "menunggu"
    case "tanpa-bukti": return needsProof(t)
    default: return true
  }
}

export function TransactionsView() {
  const params = useSearchParams()
  const initial = (QUICK_FILTERS.find((f) => f.id === params.get("filter"))?.id ?? "semua") as QuickFilter
  const { transactions, accounts: allAccounts, funds: allFunds, categories: allCategories } = useDemo()
  const accounts = allAccounts
  const funds = allFunds
  const categories = allCategories
  const [quick, setQuick] = useState<QuickFilter>(initial)
  const [query, setQuery] = useState("")
  const [advanced, setAdvanced] = useState<Advanced>({ ...EMPTY, fund: params.get("dana") ?? "", account: params.get("kas") ?? "" })
  const [draft, setDraft] = useState<Advanced>(EMPTY)
  const [sheetOpen, setSheetOpen] = useState(false)

  const q = query.trim().toLowerCase()
  const filtered = transactions
    .filter((t) => matchQuick(t, quick))
    .filter((t) => !q || t.description.toLowerCase().includes(q) || t.counterparty?.toLowerCase().includes(q) || t.number.toLowerCase().includes(q))
    .filter((t) => !advanced.fund || t.fundId === advanced.fund)
    .filter((t) => !advanced.account || t.accountId === advanced.account || t.toAccountId === advanced.account)
    .filter((t) => !advanced.category || t.categoryId === advanced.category)
    .filter((t) => !advanced.method || t.method === advanced.method)
    .filter((t) => !advanced.status || t.status === advanced.status)
    .filter((t) => !advanced.proof || (advanced.proof === "ada" ? t.proofs.length > 0 : t.proofs.length === 0))
    .filter((t) => !advanced.from || t.date >= advanced.from)
    .filter((t) => !advanced.to || t.date <= advanced.to)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))

  const groups: { date: string; items: Transaction[] }[] = []
  for (const t of filtered) {
    const last = groups[groups.length - 1]
    if (last?.date === t.date) last.items.push(t)
    else groups.push({ date: t.date, items: [t] })
  }

  const activeAdvanced = Object.values(advanced).filter(Boolean).length
  // Stagger Reveal hanya saat filter diganti (bukan saat halaman dibuka) agar tidak bertumpuk dengan transisi halaman.
  const filterKey = `${quick}|${Object.values(advanced).join("|")}`
  const [initialFilterKey] = useState(filterKey)

  function exportRows(): Cell[][] {
    const head: Cell[] = ["No. transaksi", "Tanggal", "Jenis", "Kategori", "Jenis dana", "Kas / rekening", "Ke rekening", "Keterangan", "Donatur / penerima", "Metode", "Status", "Jumlah bukti", "Pemasukan", "Pengeluaran", "Transfer"]
    const body = filtered.map((t): Cell[] => [
      t.number, t.date, { income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" }[t.type],
      t.type === "transfer" ? "" : categoryName(t.categoryId), t.type === "transfer" ? "" : fundName(t.fundId),
      accountName(t.accountId), t.toAccountId ? accountName(t.toAccountId) : "", t.description, t.counterparty ?? "",
      METHODS.find((m) => m.id === t.method)?.name ?? t.method, statusLabel(t.status), t.proofs.length,
      t.type === "income" ? t.amount : null, t.type === "expense" ? t.amount : null, t.type === "transfer" ? t.amount : null,
    ])
    return [head.map((h) => ({ v: String(h), b: true })), ...body]
  }
  const exportName = `riwayat-transaksi-${DEMO_TODAY}`
  const resetAll = () => {
    setQuick("semua")
    setQuery("")
    setAdvanced(EMPTY)
  }

  return (
    <>
      <div className="hidden px-4 pb-2 print:block">
        <p className="text-lg font-semibold">{MOSQUE.name}</p>
        <p className="text-sm">{MOSQUE.address}</p>
        <p className="mt-2 text-base font-semibold">Riwayat transaksi · {filtered.length} transaksi</p>
        <p className="text-xs">Dicetak {longDate(DEMO_TODAY)}</p>
      </div>
      <PageHeader
        title="Transaksi"
        subtitle={<span className="tabular-nums">{filtered.length} transaksi</span>}
        action={
          <Button
            variant="ghost"
            size="icon"
            aria-label={activeAdvanced ? `Filter lanjutan, ${activeAdvanced} aktif` : "Filter lanjutan"}
            onClick={() => {
              setDraft(advanced)
              setSheetOpen(true)
            }}
            className="relative"
          >
            <SlidersHorizontal className="size-5" aria-hidden />
            {activeAdvanced > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-primary" aria-hidden />}
          </Button>
        }
      />

      <div className="flex flex-col gap-3 px-4 pt-2">
        <div className="relative">
          <Label htmlFor="cari" className="sr-only">Cari transaksi</Label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            id="cari"
            type="search"
            inputMode="search"
            placeholder="Cari keterangan, donatur, penerima"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <ChoiceGroup<QuickFilter>
          name="jenis-filter"
          legend="Jenis transaksi"
          hideLegend
          variant="segment"
          value={quick}
          onChange={setQuick}
          options={MAIN_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
        />
        {(quick === "menunggu" || quick === "tanpa-bukti") && (
          <button
            type="button"
            onClick={() => setQuick("semua")}
            aria-label={`Hapus filter ${QUICK_FILTERS.find((f) => f.id === quick)?.label}`}
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-primary bg-accent px-4 text-sm font-medium text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
          >
            {QUICK_FILTERS.find((f) => f.id === quick)?.label}
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      <div key={filterKey} className={cn("mt-4 flex flex-col gap-4 px-4", filterKey !== initialFilterKey && "stagger-in")}>
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-foreground/5">
            <Mascot pose="look" className="size-28 text-foreground" />
            <p className="font-medium text-balance">Tidak ada transaksi yang cocok</p>
            <p className="text-sm text-muted-foreground text-pretty">Coba ubah kata kunci atau hapus filter.</p>
            <Button variant="outline" onClick={resetAll}>Hapus semua filter</Button>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.date} aria-label={dayDate(g.date)}>
              <h2 className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">{dayDate(g.date)}</h2>
              <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
                {g.items.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} showDate={false} withFund={false} />
                ))}
              </ul>
            </section>
          ))
        )}

        {filtered.length > 0 && (
          <div data-print-hide className="flex items-center justify-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => downloadXlsx(exportName, [{ name: "Transaksi", rows: exportRows(), widths: [16, 12, 12, 18, 18, 16, 16, 36, 20, 14, 18, 8, 14, 14, 14] }])}>
              <FileXls aria-hidden />
              Excel
            </Button>
            <Button variant="ghost" size="sm" onClick={() => downloadCsv(exportName, exportRows())}>
              <FileCsv aria-hidden />
              CSV
            </Button>
            <Button variant="ghost" size="sm" onClick={() => window.print()}>
              <Printer aria-hidden />
              Cetak
            </Button>
          </div>
        )}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] rounded-t-2xl pb-safe">
          <SheetHeader>
            <SheetTitle>Filter lanjutan</SheetTitle>
            <SheetDescription>Persempit daftar berdasarkan tanggal, dana, kas, kategori, metode, status, atau bukti.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 overflow-y-auto px-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-dana">Jenis dana</Label>
              <SelectField id="f-dana" value={draft.fund} onChange={(e) => setDraft({ ...draft, fund: e.target.value })}>
                <option value="">Semua dana</option>
                {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </SelectField>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-kas">Kas / rekening</Label>
              <SelectField id="f-kas" value={draft.account} onChange={(e) => setDraft({ ...draft, account: e.target.value })}>
                <option value="">Semua kas & rekening</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </SelectField>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-kategori">Kategori</Label>
              <SelectField id="f-kategori" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                <option value="">Semua kategori</option>
                <optgroup label="Pemasukan">
                  {categories.filter((c) => c.type === "income").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
                <optgroup label="Pengeluaran">
                  {categories.filter((c) => c.type === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
              </SelectField>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-metode">Metode pembayaran</Label>
              <SelectField id="f-metode" value={draft.method} onChange={(e) => setDraft({ ...draft, method: e.target.value })}>
                <option value="">Semua metode</option>
                {METHODS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </SelectField>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-status">Status persetujuan</Label>
              <SelectField id="f-status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
                <option value="">Semua status</option>
                <option value="disetujui">Disetujui</option>
                <option value="menunggu">Menunggu persetujuan</option>
                <option value="ditolak">Ditolak</option>
                <option value="dibatalkan">Dibatalkan</option>
              </SelectField>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-bukti">Bukti transaksi</Label>
              <SelectField id="f-bukti" value={draft.proof} onChange={(e) => setDraft({ ...draft, proof: e.target.value })}>
                <option value="">Semua</option>
                <option value="ada">Sudah ada bukti</option>
                <option value="tanpa">Belum ada bukti</option>
              </SelectField>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="f-dari">Dari tanggal</Label>
                <DateField id="f-dari" clearable placeholder="Semua" max={draft.to || undefined} value={draft.from} onChange={(v) => setDraft({ ...draft, from: v })} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="f-sampai">Sampai tanggal</Label>
                <DateField id="f-sampai" clearable placeholder="Semua" min={draft.from || undefined} value={draft.to} onChange={(v) => setDraft({ ...draft, to: v })} />
              </div>
            </div>
          </div>
          <SheetFooter className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setDraft(EMPTY)}>
              <X aria-hidden />
              Kosongkan
            </Button>
            <Button
              onClick={() => {
                setAdvanced(draft)
                setSheetOpen(false)
              }}
            >
              Terapkan
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
