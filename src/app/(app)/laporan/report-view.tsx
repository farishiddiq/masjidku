"use client"

import { useState } from "react"
import { CaretLeft as ChevronLeft, CaretRight as ChevronRight, FileXls as FileSpreadsheet, Printer } from "@phosphor-icons/react/ssr"
import { CategoryBars } from "@/components/app/charts"
import { ChoiceGroup } from "@/components/app/choice-group"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import { ACCOUNTS, DEMO_TODAY, FUNDS, MOSQUE, USERS } from "@/lib/demo-data"
import { longDate, monthLabel, rupiah, shiftMonth, shortDate } from "@/lib/format"
import {
  accountMovement, byCategory, flows, fundMovement, isPosted, monthRange, prevDay, totalBalance, yearRange,
} from "@/lib/ledger"
import { accountName, categoryName, fundName, useDemo } from "@/lib/store"
import { cn } from "@/lib/utils"

const FIRST_MONTH = "2026-06"
const CURRENT_MONTH = DEMO_TODAY.slice(0, 7)

export function ReportView() {
  const { transactions } = useDemo()
  const [mode, setMode] = useState<"bulan" | "tahun">("bulan")
  const [month, setMonth] = useState(CURRENT_MONTH)
  const year = Number(DEMO_TODAY.slice(0, 4))

  const range = mode === "bulan" ? monthRange(month) : yearRange(year)
  const label = mode === "bulan" ? monthLabel(month) : `Tahun ${year}`
  const opening = totalBalance(transactions, prevDay(range.from))
  const { income, expense } = flows(transactions, range)
  const closing = opening + income - expense

  const expenseCats = byCategory(transactions, "expense", range)
  const incomeCats = byCategory(transactions, "income", range)
  const funds = FUNDS.map((f) => ({ ...f, ...fundMovement(transactions, f.id, range) })).filter(
    (f) => f.opening || f.income || f.expense,
  )
  const accounts = ACCOUNTS.map((a) => ({ ...a, ...accountMovement(transactions, a.id, range) }))
  const rows = transactions
    .filter((t) => isPosted(t) && t.date >= range.from && t.date <= range.to)
    .sort((a, b) => a.date.localeCompare(b.date))

  const months =
    mode === "tahun"
      ? Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`)
          .filter((k) => k >= FIRST_MONTH && k <= CURRENT_MONTH)
          .map((k) => ({ key: k, ...flows(transactions, monthRange(k)) }))
      : []

  function downloadCsv() {
    const header = ["Tanggal", "Nomor", "Jenis", "Keterangan", "Kategori", "Jenis dana", "Kas/Rekening", "Pemasukan", "Pengeluaran"]
    const lines = rows.map((t) => [
      t.date,
      t.number,
      t.type === "income" ? "Pemasukan" : t.type === "expense" ? "Pengeluaran" : "Transfer",
      t.description,
      t.type === "transfer" ? "" : categoryName(t.categoryId),
      t.type === "transfer" ? "" : fundName(t.fundId),
      t.type === "transfer" ? `${accountName(t.accountId)} -> ${accountName(t.toAccountId ?? "")}` : accountName(t.accountId),
      t.type === "income" ? String(t.amount) : "",
      t.type === "expense" ? String(t.amount) : "",
    ])
    const summary = [
      [], ["Saldo awal", "", "", "", "", "", "", String(opening)],
      ["Total", "", "", "", "", "", "", String(income), String(expense)],
      ["Saldo akhir", "", "", "", "", "", "", String(closing)],
    ]
    const csv = [header, ...lines, ...summary]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";"))
      .join("\r\n")
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `laporan-${mode === "bulan" ? month : year}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeader title="Laporan" subtitle={label} />

      {/* Kop laporan khusus cetak */}
      <div className="hidden px-4 print:block">
        <p className="text-lg font-semibold">{MOSQUE.name}</p>
        <p className="text-sm">{MOSQUE.address}</p>
        <p className="mt-2 text-base font-semibold">Laporan Keuangan · {label}</p>
        <p className="text-xs">Dibuat {longDate(DEMO_TODAY)} · Bendahara: {USERS.bendahara.split(" · ")[0]}</p>
      </div>

      <div className="flex flex-col gap-4 px-4 pt-2">
        <div data-print-hide className="flex flex-col gap-3">
          <ChoiceGroup
            name="mode"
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
          {mode === "bulan" && (
            <div className="flex items-center justify-between rounded-xl bg-card ring-1 ring-foreground/5">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Bulan sebelumnya"
                disabled={month <= FIRST_MONTH}
                onClick={() => setMonth(shiftMonth(month, -1))}
              >
                <ChevronLeft className="size-5" aria-hidden />
              </Button>
              <p className="text-sm font-semibold" aria-live="polite">{monthLabel(month)}</p>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Bulan berikutnya"
                disabled={month >= CURRENT_MONTH}
                onClick={() => setMonth(shiftMonth(month, 1))}
              >
                <ChevronRight className="size-5" aria-hidden />
              </Button>
            </div>
          )}
        </div>

        {/* Ringkasan saldo */}
        <section aria-labelledby="ringkasan" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="ringkasan" className="text-sm font-semibold">Ringkasan saldo</h2>
          <dl className="mt-3 flex flex-col gap-2 text-sm tabular-nums">
            <SumRow label="Saldo awal" value={rupiah(opening)} />
            <SumRow label="Pemasukan" value={`+${rupiah(income)}`} className="text-positive" />
            <SumRow label="Pengeluaran" value={`-${rupiah(expense)}`} className="text-negative" />
            <div className="flex items-baseline justify-between border-t pt-3">
              <dt className="font-medium">Saldo akhir</dt>
              <dd className="text-xl font-semibold">{rupiah(closing)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground text-pretty">
            Saldo akhir = saldo awal + pemasukan − pengeluaran. Transfer antar rekening tidak mengubah total.
          </p>
        </section>

        {mode === "tahun" && (
          <section aria-labelledby="per-bulan" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
            <h2 id="per-bulan" className="text-sm font-semibold">Perbandingan antarbulan</h2>
            <table className="mt-3 w-full text-sm tabular-nums">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col" className="pb-2 font-medium">Bulan</th>
                  <th scope="col" className="pb-2 text-right font-medium">Masuk</th>
                  <th scope="col" className="pb-2 text-right font-medium">Keluar</th>
                </tr>
              </thead>
              <tbody>
                {months.map((m) => (
                  <tr key={m.key} className="border-t">
                    <th scope="row" className="py-2 text-left font-normal">{monthLabel(m.key).split(" ")[0]}</th>
                    <td className="py-2 text-right text-positive">{rupiah(m.income)}</td>
                    <td className="py-2 text-right text-negative">{rupiah(m.expense)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <section aria-labelledby="kat-keluar" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="kat-keluar" className="mb-3 text-sm font-semibold">Pengeluaran per kategori</h2>
          <CategoryBars items={expenseCats} emptyText="Belum ada pengeluaran pada periode ini." />
        </section>

        <section aria-labelledby="kat-masuk" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="kat-masuk" className="mb-3 text-sm font-semibold">Pemasukan per kategori</h2>
          <CategoryBars items={incomeCats} emptyText="Belum ada pemasukan pada periode ini." />
        </section>

        <section aria-labelledby="per-dana">
          <h2 id="per-dana" className="mb-2 text-sm font-semibold">Per jenis dana</h2>
          <ul className="flex flex-col gap-2">
            {funds.map((f) => (
              <li key={f.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                <p className="text-sm font-medium">{f.name}</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs tabular-nums">
                  <MiniRow label="Awal" value={rupiah(f.opening)} />
                  <MiniRow label="Akhir" value={rupiah(f.closing)} strong />
                  <MiniRow label="Masuk" value={rupiah(f.income)} />
                  <MiniRow label="Keluar" value={rupiah(f.expense)} />
                </dl>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="per-kas">
          <h2 id="per-kas" className="mb-2 text-sm font-semibold">Per kas & rekening</h2>
          <ul className="flex flex-col gap-2">
            {accounts.map((a) => (
              <li key={a.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                <p className="text-sm font-medium">{a.name}</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs tabular-nums">
                  <MiniRow label="Awal" value={rupiah(a.opening)} />
                  <MiniRow label="Akhir" value={rupiah(a.closing)} strong />
                  <MiniRow label="Masuk" value={rupiah(a.income)} />
                  <MiniRow label="Keluar" value={rupiah(a.expense)} />
                  <MiniRow label="Transfer masuk" value={rupiah(a.transferIn)} />
                  <MiniRow label="Transfer keluar" value={rupiah(a.transferOut)} />
                </dl>
              </li>
            ))}
          </ul>
        </section>

        <details className="rounded-2xl bg-card ring-1 ring-foreground/5">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none">
            Rincian transaksi ({rows.length})
          </summary>
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">Tgl</th>
                <th scope="col" className="py-2 font-medium">Keterangan</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">Nominal</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-t align-top">
                  <td className="px-4 py-2 whitespace-nowrap">{shortDate(t.date)}</td>
                  <td className="py-2">{t.description}</td>
                  <td
                    className={cn(
                      "px-4 py-2 text-right whitespace-nowrap",
                      t.type === "income" && "text-positive",
                      t.type === "expense" && "text-negative",
                    )}
                  >
                    {t.type === "income" ? "+" : t.type === "expense" ? "-" : "↔ "}
                    {rupiah(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>

        <div data-print-hide className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={downloadCsv}>
            <FileSpreadsheet aria-hidden />
            Unduh Excel
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer aria-hidden />
            Cetak / PDF
          </Button>
        </div>
        <p data-print-hide className="-mt-2 text-xs text-muted-foreground text-pretty">
          Excel diunduh sebagai CSV yang langsung terbuka di Excel. PDF lewat menu cetak browser (Simpan sebagai PDF).
        </p>
      </div>
    </>
  )
}

function SumRow({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-medium", className)}>{value}</dd>
    </div>
  )
}

function MiniRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn(strong && "font-semibold text-foreground")}>{value}</dd>
    </div>
  )
}
