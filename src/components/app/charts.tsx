"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { RollingNumber } from "@/components/app/rolling-number"
import { compactRupiah, rupiah } from "@/lib/format"

/* Palet tervalidasi (validate_palette.js, light): #047857 / #d97706 — lolos CVD & normal-vision */
const INCOME = "var(--chart-1)"
const EXPENSE = "var(--chart-2)"

function niceTicks(max: number) {
  if (max <= 0) return [0]
  const raw = max / 3
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw
  const ticks: number[] = []
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v)
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step)
  return ticks
}

export interface CashflowPoint {
  key: string
  short: string
  label: string
  income: number
  expense: number
}

export function CashflowChart({ data }: { data: CashflowPoint[] }) {
  const [selectedKey, setSelectedKey] = useState(data[data.length - 1]?.key)
  const selected = data.find((d) => d.key === selectedKey) ?? data[data.length - 1]
  const ticks = niceTicks(Math.max(...data.flatMap((d) => [d.income, d.expense])))
  const top = ticks[ticks.length - 1] || 1
  const pct = (v: number) => `${(v / top) * 100}%`

  return (
    <div>
      <p className="text-sm font-medium" aria-live="polite">
        {selected.label}
      </p>
      <dl className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2.5 rounded-sm" style={{ background: INCOME }} aria-hidden />
            Pemasukan
          </dt>
          <dd className="mt-0.5 text-sm font-semibold"><RollingNumber value={rupiah(selected.income)} /></dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2.5 rounded-sm" style={{ background: EXPENSE }} aria-hidden />
            Pengeluaran
          </dt>
          <dd className="mt-0.5 text-sm font-semibold"><RollingNumber value={rupiah(selected.expense)} /></dd>
        </div>
      </dl>

      {/* mt-7: ruang untuk label sumbu teratas yang menjorok ke atas setengah tingginya */}
      <div className="mt-7 flex gap-2" aria-hidden>
        <div className="relative h-40 w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: pct(t) }}>
              {t === 0 ? "0" : compactRupiah(t)}
            </span>
          ))}
        </div>
        <div className="relative h-40 flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 h-px bg-border" style={{ bottom: pct(t) }} />
          ))}
        </div>
      </div>

      {/* Kolom interaktif ditumpuk di atas area plot */}
      <div className="-mt-40 ml-12 flex h-40 items-end" role="group" aria-label="Arus kas per bulan, pilih bulan untuk melihat angka">
        {data.map((d, i) => {
          const active = d.key === selected.key
          // Batang tumbuh dari dasar berurutan per bulan (40ms), lalu bergeser halus bila datanya berubah.
          const delay = { animationDelay: `${i * 40}ms` }
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setSelectedKey(d.key)}
              aria-pressed={active}
              aria-label={`${d.label}: pemasukan ${rupiah(d.income)}, pengeluaran ${rupiah(d.expense)}`}
              className={cn(
                "flex h-full flex-1 items-end justify-center gap-0.5 rounded-lg transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
                active && "bg-muted/70",
              )}
            >
              <span className="chart-bar w-3 rounded-t-[4px] sm:w-4" style={{ height: pct(d.income), background: INCOME, ...delay }} />
              <span className="chart-bar w-3 rounded-t-[4px] sm:w-4" style={{ height: pct(d.expense), background: EXPENSE, ...delay }} />
            </button>
          )
        })}
      </div>
      <div className="ml-12 flex" aria-hidden>
        {data.map((d) => (
          <span
            key={d.key}
            className={cn(
              "flex-1 pt-2 text-center text-xs text-muted-foreground",
              d.key === selected.key && "font-semibold text-foreground",
            )}
          >
            {d.short}
          </span>
        ))}
      </div>

      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-lg text-sm font-medium text-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none">
          Lihat sebagai tabel
        </summary>
        <table className="mt-2 w-full text-sm tabular-nums">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 font-medium">Bulan</th>
              <th scope="col" className="py-2 text-right font-medium">Masuk</th>
              <th scope="col" className="py-2 text-right font-medium">Keluar</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key} className="border-t">
                <th scope="row" className="py-2 text-left font-normal">{d.label}</th>
                <td className="py-2 text-right">{rupiah(d.income)}</td>
                <td className="py-2 text-right">{rupiah(d.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

export function CategoryBars({
  items,
  emptyText,
}: {
  items: { id: string; name: string; total: number }[]
  emptyText: string
}) {
  const sum = items.reduce((s, i) => s + i.total, 0)
  const max = Math.max(...items.map((i) => i.total), 1)
  if (!items.length) return <p className="py-4 text-sm text-muted-foreground">{emptyText}</p>
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={item.id}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{item.name}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {rupiah(item.total)}
              <span className="ml-2 inline-block w-9 text-right text-xs font-normal text-muted-foreground">
                {Math.round((item.total / sum) * 100)}%
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-muted" aria-hidden>
            <div className="chart-fill h-full rounded-full bg-primary" style={{ width: `${(item.total / max) * 100}%`, animationDelay: `${Math.min(i, 6) * 50}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
