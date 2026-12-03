"use client"

import { useState } from "react"
import { Mascot } from "@/components/app/mascot"
import { CaretLeft as ChevronLeft, CaretRight as ChevronRight, Lock, Printer } from "@phosphor-icons/react/ssr"
import { CashflowChart, CategoryBars } from "@/components/app/charts"
import { ChoiceGroup } from "@/components/app/choice-group"
import { RollingNumber } from "@/components/app/rolling-number"
import { Button } from "@/components/ui/button"
import { DEMO_TODAY, MOSQUE } from "@/lib/demo-data"
import { dateTime, longDate, monthLabel, monthShort, rupiah, shiftMonth, shortDate } from "@/lib/format"
import { byCategory, flows, fundBalance, isPosted, monthRange, totalBalance, yearRange } from "@/lib/ledger"
import { categoryName, useDemo } from "@/lib/store"
import { cn } from "@/lib/utils"

const FIRST_MONTH = "2026-06"
const CURRENT_MONTH = DEMO_TODAY.slice(0, 7)

/**
 * Halaman jamaah — tanpa login, hanya-baca.
 * Privasi: nama donatur/penerima & keterangan bebas tidak ditampilkan;
 * transaksi "agregat" hanya masuk total; bukti internal tidak tersedia.
 */
export function PublicView() {
  const { transactions, funds: fundList } = useDemo()
  const [mode, setMode] = useState<"bulan" | "tahun">("bulan")
  const [month, setMonth] = useState(CURRENT_MONTH)
  const year = Number(DEMO_TODAY.slice(0, 4))
  const range = mode === "bulan" ? monthRange(month) : yearRange(year)
  const periodLabel = mode === "bulan" ? monthLabel(month) : `Tahun ${year}`
  const chartMonths = Array.from({ length: mode === "tahun" ? 12 : 6 }, (_, i) =>
    mode === "tahun" ? `${year}-${String(i + 1).padStart(2, "0")}` : shiftMonth(month, i - 5),
  )
    .filter((k) => k >= FIRST_MONTH && k <= CURRENT_MONTH)
    .map((k) => ({ key: k, short: monthShort(Number(k.slice(5))), label: monthLabel(k), ...flows(transactions, monthRange(k)) }))
  const { income, expense } = flows(transactions, range)
  const balance = totalBalance(transactions, range.to < DEMO_TODAY ? range.to : DEMO_TODAY)
  const expenseCats = byCategory(transactions, "expense", range)
  const publicTx = transactions
    .filter((t) => isPosted(t) && t.type !== "transfer" && t.visibility !== "agregat" && t.date >= range.from && t.date <= range.to)
    .sort((a, b) => b.date.localeCompare(a.date))
  const lastUpdated = transactions.reduce((max, t) => (t.createdAt > max ? t.createdAt : max), "")
  const funds = fundList.map((f) => ({ ...f, balance: fundBalance(transactions, f.id) })).filter((f) => f.balance > 0)

  return (
    <div className="mx-auto min-h-dvh w-full max-w-xl px-4 pt-safe pb-safe">
      <div className="hidden print:block">
        <p className="text-lg font-semibold">{MOSQUE.name}</p>
        <p className="text-sm">{MOSQUE.address}</p>
        <p className="mt-2 font-semibold">Laporan Keuangan · {periodLabel}</p>
        <p className="mb-3 text-xs">Dicetak {longDate(DEMO_TODAY)}</p>
      </div>
      <header data-print-hide className="pt-8 pb-6 text-center">
        <Mascot pose="wave" className="mx-auto -mb-1 size-24 text-foreground" />
        <p className="text-sm font-medium text-primary">Transparansi keuangan</p>
        <h1 className="mt-1 text-2xl font-semibold text-balance">{MOSQUE.name}</h1>
        <p className="text-sm text-muted-foreground">{MOSQUE.address}</p>
      </header>

      <div data-print-hide className="mb-3">
        <ChoiceGroup
          name="mode-publik"
          legend="Jenis laporan"
          hideLegend
          variant="segment"
          value={mode}
          onChange={setMode}
          options={[
            { value: "bulan", label: "Bulanan" },
            { value: "tahun", label: "Tahunan" },
          ]}
        />
      </div>

      {mode === "bulan" ? (
      <div data-print-hide className="flex items-center justify-between rounded-xl bg-card ring-1 ring-foreground/5">
        <Button variant="ghost" size="icon" aria-label="Bulan sebelumnya" disabled={month <= FIRST_MONTH} onClick={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft className="size-5" aria-hidden />
        </Button>
        <h2 className="text-sm font-semibold" aria-live="polite">Laporan {periodLabel}</h2>
        <Button variant="ghost" size="icon" aria-label="Bulan berikutnya" disabled={month >= CURRENT_MONTH} onClick={() => setMonth(shiftMonth(month, 1))}>
          <ChevronRight className="size-5" aria-hidden />
        </Button>
      </div>
      ) : (
        <div data-print-hide className="rounded-xl bg-card px-4 py-3 text-center ring-1 ring-foreground/5">
          <h2 className="text-sm font-semibold">Laporan {periodLabel}</h2>
        </div>
      )}

      <section aria-label="Ringkasan" className="mt-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <p className="text-sm text-muted-foreground">Saldo keuangan {range.to >= DEMO_TODAY ? "saat ini" : `akhir ${periodLabel}`}</p>
        <p className="mt-1 text-3xl font-semibold"><RollingNumber value={rupiah(balance)} /></p>
        <dl className="mt-4 grid grid-cols-2 gap-4 border-t pt-4">
          <div>
            <dt className="text-xs text-muted-foreground">Pemasukan</dt>
            <dd className="text-lg font-semibold text-positive"><RollingNumber value={rupiah(income)} /></dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Pengeluaran</dt>
            <dd className="text-lg font-semibold text-negative"><RollingNumber value={rupiah(expense)} /></dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="pub-grafik" className="mt-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <h2 id="pub-grafik" className="mb-3 text-sm font-semibold">Pemasukan dan pengeluaran</h2>
        <CashflowChart key={mode} data={chartMonths} />
      </section>

      <section aria-labelledby="pub-keluar" className="mt-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <h2 id="pub-keluar" className="mb-3 text-sm font-semibold">Ke mana dana digunakan</h2>
        <CategoryBars items={expenseCats} emptyText="Belum ada pengeluaran pada periode ini." />
      </section>

      {funds.length > 0 && (
        <section aria-labelledby="pub-dana" className="mt-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
          <h2 id="pub-dana" className="mb-2 text-sm font-semibold">Saldo per dana</h2>
          <dl className="divide-y text-sm">
            {funds.map((f) => (
              <div key={f.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <dt>{f.name}</dt>
                <dd className="font-medium tabular-nums">{rupiah(f.balance)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section aria-labelledby="pub-tx" className="mt-4 rounded-2xl bg-card ring-1 ring-foreground/5">
        <h2 id="pub-tx" className="px-5 pt-5 pb-2 text-sm font-semibold">Daftar transaksi</h2>
        {publicTx.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">Belum ada transaksi yang dipublikasikan.</p>
        ) : (
          <ul className="divide-y">
            {publicTx.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate">{categoryName(t.categoryId)}{t.visibility === "tampil" && t.description ? ` · ${t.description}` : ""}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{shortDate(t.date)}</p>
                </div>
                <p className={cn("shrink-0 font-medium tabular-nums", t.type === "income" ? "text-positive" : "text-negative")}>
                  {t.type === "income" ? "+" : "-"}
                  {rupiah(t.amount)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div data-print-hide className="mt-4">
        <Button variant="outline" className="w-full" onClick={() => window.print()}>
          <Printer aria-hidden />
          Unduh laporan (PDF)
        </Button>
        <p className="mt-2 text-center text-xs text-muted-foreground">Pilih &quot;Simpan sebagai PDF&quot; pada layar cetak.</p>
      </div>

      <footer className="flex flex-col items-center gap-2 py-8 text-center text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5">
          <Lock className="size-3.5" aria-hidden />
          Nama donatur dan penerima tidak ditampilkan.
        </p>
        {lastUpdated && <p className="tabular-nums">Terakhir diperbarui {dateTime(lastUpdated)}</p>}
        <p>Mode demo · angka ilustratif.</p>
      </footer>
    </div>
  )
}
