"use client"

import { useSearchParams } from "next/navigation"
import { Mascot } from "@/components/app/mascot"
import { useState } from "react"
import { MagnifyingGlass as Search, SlidersHorizontal, X } from "@phosphor-icons/react/ssr"
import { NativeSelect } from "@/components/app/native-select"
import { PageHeader } from "@/components/app/page-header"
import { TransactionRow } from "@/components/app/transaction-row"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ACCOUNTS, CATEGORIES, FUNDS, METHODS } from "@/lib/demo-data"
import { dayDate, rupiah } from "@/lib/format"
import { needsProof } from "@/lib/ledger"
import { useDemo } from "@/lib/store"
import type { Transaction } from "@/lib/types"
import { cn } from "@/lib/utils"

const QUICK_FILTERS = [
  { id: "semua", label: "Semua" },
  { id: "pemasukan", label: "Pemasukan" },
  { id: "pengeluaran", label: "Pengeluaran" },
  { id: "transfer", label: "Transfer" },
  { id: "menunggu", label: "Menunggu" },
  { id: "tanpa-bukti", label: "Tanpa bukti" },
] as const
type QuickFilter = (typeof QUICK_FILTERS)[number]["id"]

type Advanced = { fund: string; account: string; category: string; method: string }
const EMPTY: Advanced = { fund: "", account: "", category: "", method: "" }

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
  const { transactions } = useDemo()
  const [quick, setQuick] = useState<QuickFilter>(initial)
  const [query, setQuery] = useState("")
  const [advanced, setAdvanced] = useState<Advanced>(EMPTY)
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
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))

  const groups: { date: string; items: Transaction[] }[] = []
  for (const t of filtered) {
    const last = groups[groups.length - 1]
    if (last?.date === t.date) last.items.push(t)
    else groups.push({ date: t.date, items: [t] })
  }

  const activeAdvanced = Object.values(advanced).filter(Boolean).length
  const resetAll = () => {
    setQuick("semua")
    setQuery("")
    setAdvanced(EMPTY)
  }

  return (
    <>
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

        <div className="-mx-4 overflow-x-auto px-4 scrollbar-none">
          <div role="radiogroup" aria-label="Jenis transaksi" className="flex w-max gap-2">
            {QUICK_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={quick === f.id}
                onClick={() => setQuick(f.id)}
                className={cn(
                  "min-h-11 rounded-full border border-input bg-card px-4 text-sm font-medium whitespace-nowrap focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
                  quick === f.id && "border-primary bg-accent text-accent-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-4 px-4">
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-foreground/5">
            <Mascot pose="look" className="size-28 text-foreground" />
            <p className="font-medium text-balance">Tidak ada transaksi yang cocok</p>
            <p className="text-sm text-muted-foreground text-pretty">Coba ubah kata kunci atau hapus filter.</p>
            <Button variant="outline" onClick={resetAll}>Hapus semua filter</Button>
          </div>
        ) : (
          groups.map((g) => {
            const dayNet = g.items.reduce(
              (s, t) => (t.status !== "disetujui" ? s : t.type === "income" ? s + t.amount : t.type === "expense" ? s - t.amount : s),
              0,
            )
            return (
              <section key={g.date} aria-label={dayDate(g.date)}>
                <div className="mb-1.5 flex items-baseline justify-between px-1 text-xs text-muted-foreground">
                  <h2 className="font-medium">{dayDate(g.date)}</h2>
                  {dayNet !== 0 && <span className="tabular-nums">{dayNet > 0 ? "+" : "-"}{rupiah(Math.abs(dayNet))}</span>}
                </div>
                <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
                  {g.items.map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} showDate={false} />
                  ))}
                </ul>
              </section>
            )
          })
        )}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] rounded-t-2xl pb-safe">
          <SheetHeader>
            <SheetTitle>Filter lanjutan</SheetTitle>
            <SheetDescription>Persempit daftar berdasarkan dana, kas, kategori, atau metode.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 overflow-y-auto px-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-dana">Jenis dana</Label>
              <NativeSelect id="f-dana" value={draft.fund} onChange={(e) => setDraft({ ...draft, fund: e.target.value })}>
                <option value="">Semua dana</option>
                {FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-kas">Kas / rekening</Label>
              <NativeSelect id="f-kas" value={draft.account} onChange={(e) => setDraft({ ...draft, account: e.target.value })}>
                <option value="">Semua kas & rekening</option>
                {ACCOUNTS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-kategori">Kategori</Label>
              <NativeSelect id="f-kategori" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                <option value="">Semua kategori</option>
                <optgroup label="Pemasukan">
                  {CATEGORIES.filter((c) => c.type === "income").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
                <optgroup label="Pengeluaran">
                  {CATEGORIES.filter((c) => c.type === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
              </NativeSelect>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="f-metode">Metode pembayaran</Label>
              <NativeSelect id="f-metode" value={draft.method} onChange={(e) => setDraft({ ...draft, method: e.target.value })}>
                <option value="">Semua metode</option>
                {METHODS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </NativeSelect>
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
