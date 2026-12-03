"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle, FileCsv, FileXls as FileSpreadsheet, Info, Printer, Warning } from "@phosphor-icons/react/ssr"
import { CategoryBars } from "@/components/app/charts"
import { ChoiceGroup } from "@/components/app/choice-group"
import { DateField } from "@/components/app/date-field"
import { Letterhead, SignatureBlock } from "@/components/app/mosque-logo"
import { RollingNumber } from "@/components/app/rolling-number"
import { Button } from "@/components/ui/button"
import { DEMO_TODAY } from "@/lib/demo-data"
import { type Cell, downloadCsv as saveCsv, downloadXlsx } from "@/lib/export"
import { longDate, rupiah, shortDate } from "@/lib/format"
import { byCategory, fundMovement, isPosted, yearRange } from "@/lib/ledger"
import { accountName, categoryName, signatories, useDemo } from "@/lib/store"
import { cn } from "@/lib/utils"

type Kind = "ramadan" | "zakat" | "wakaf"
type Span = "tahun" | "semua" | "kustom"

/** Setiap laporan khusus membaca satu jenis dana (id bawaan sesuai PRD) lengkap dengan aturan pemakaiannya. */
const KINDS: Record<Kind, { label: string; title: string; fundId: string; inLabel: string; outLabel: string; note: string }> = {
  ramadan: {
    label: "Ramadan", title: "Laporan Dana Ramadan", fundId: "ramadan", inLabel: "Penerimaan Ramadan", outLabel: "Pengeluaran Ramadan",
    note: "Infak, donasi, dan sedekah Ramadan, serta pengeluaran kegiatan seperti buka puasa dan tarawih, dari Dana Ramadan.",
  },
  zakat: {
    label: "Zakat", title: "Laporan Dana Zakat", fundId: "zakat", inLabel: "Zakat diterima", outLabel: "Zakat disalurkan",
    note: "Zakat yang diterima dan disalurkan. Saldo akhir adalah zakat yang sudah diterima tetapi belum disalurkan.",
  },
  wakaf: {
    label: "Wakaf", title: "Laporan Dana Wakaf", fundId: "wakaf", inLabel: "Wakaf diterima", outLabel: "Penggunaan wakaf",
    note: "Wakaf yang diterima dan penggunaannya. Pengelolaan mengikuti ketentuan wakaf dan peruntukan yang ditetapkan wakif.",
  },
}

export function SpecialReport() {
  const state = useDemo()
  const { transactions, funds, categories, profile } = state
  const sign = signatories(state)
  const [kind, setKind] = useState<Kind>("zakat")
  const [span, setSpan] = useState<Span>("tahun")
  const [custom, setCustom] = useState({ from: `${DEMO_TODAY.slice(0, 4)}-01-01`, to: DEMO_TODAY })

  const cfg = KINDS[kind]
  const fund = funds.find((f) => f.id === cfg.fundId)

  const first = transactions.reduce((min, t) => (t.date < min ? t.date : min), DEMO_TODAY)
  const lo = custom.from > custom.to ? custom.to : custom.from
  const hi = custom.from > custom.to ? custom.from : custom.to
  const range = span === "tahun" ? { ...yearRange(Number(DEMO_TODAY.slice(0, 4))), to: DEMO_TODAY } : span === "semua" ? { from: first, to: DEMO_TODAY } : { from: lo, to: hi }
  const periodLabel = span === "tahun" ? `Tahun ${DEMO_TODAY.slice(0, 4)}` : span === "semua" ? `Sejak ${longDate(first)}` : `${longDate(range.from)} – ${longDate(range.to)}`

  const mov = fund ? fundMovement(transactions, fund.id, range) : { opening: 0, income: 0, expense: 0, closing: 0 }
  const inCats = fund ? byCategory(transactions, "income", range, fund.id) : []
  const outCats = fund ? byCategory(transactions, "expense", range, fund.id) : []
  const rows = fund
    ? transactions
        .filter((t) => isPosted(t) && t.type !== "transfer" && t.fundId === fund.id && t.date >= range.from && t.date <= range.to)
        .sort((a, b) => a.date.localeCompare(b.date))
    : []
  const expenses = rows.filter((t) => t.type === "expense")
  const violations =
    fund?.restricted ? expenses.filter((t) => !t.categoryId || !fund.allowedCategories?.includes(t.categoryId)) : []
  const allowedNames = (fund?.allowedCategories ?? []).map((id) => categories.find((c) => c.id === id)?.name ?? id)

  const H = (v: string): Cell => ({ v, b: true })
  const detail = (): Cell[][] => [
    ["Tanggal", "Nomor", "Keterangan", "Kategori", "Kas / rekening", cfg.inLabel, cfg.outLabel].map(H),
    ...rows.map((t): Cell[] => [
      t.date, t.number, t.description, categoryName(t.categoryId), accountName(t.accountId),
      t.type === "income" ? t.amount : null, t.type === "expense" ? t.amount : null,
    ]),
  ]
  const fileBase = `${cfg.fundId}-${range.from}-${range.to}`

  function exportXlsx() {
    downloadXlsx(`laporan-${fileBase}`, [
      {
        name: "Ringkasan", widths: [34, 22],
        rows: [
          [H(profile.name)], [profile.address], [H(`${cfg.title} · ${periodLabel}`)], [`Dibuat ${longDate(DEMO_TODAY)}`], [],
          [H("Saldo awal periode"), mov.opening], [cfg.inLabel, mov.income], [cfg.outLabel, mov.expense], [H("Saldo akhir periode"), { v: mov.closing, b: true }], [],
          ["Jumlah transaksi penerimaan", rows.length - expenses.length], ["Jumlah transaksi pengeluaran", expenses.length], [],
          ...(fund?.restricted ? [["Kategori yang diizinkan", allowedNames.join(", ") || "—"] as Cell[]] : []),
          ["Bendahara", sign.bendahara], ["Ketua DKM", sign.ketua],
        ],
      },
      {
        name: "Per kategori", widths: [30, 18],
        rows: [
          [H(cfg.inLabel), H("Total")], ...inCats.map((c): Cell[] => [c.name, c.total]), [],
          [H(cfg.outLabel), H("Total")], ...outCats.map((c): Cell[] => [c.name, c.total]),
        ],
      },
      { name: "Transaksi", rows: detail(), widths: [12, 16, 40, 20, 24, 18, 18] },
    ])
  }

  return (
    <>
      {/* Kop khusus cetak */}
      <div className="hidden px-4 print:block">
        <Letterhead profile={profile} />
        <p className="mt-3 text-base font-semibold">{cfg.title} · {periodLabel}</p>
        <p className="text-xs">Periode {longDate(range.from)} – {longDate(range.to)} · Dibuat {longDate(DEMO_TODAY)}</p>
      </div>

      <div className="flex flex-col gap-4 px-4 pt-3">
        <div data-print-hide className="flex flex-col gap-3">
          <ChoiceGroup<Kind>
            name="jenis-khusus"
            legend="Jenis laporan khusus"
            hideLegend
            value={kind}
            onChange={setKind}
            options={(Object.keys(KINDS) as Kind[]).map((k) => ({ value: k, label: KINDS[k].label }))}
          />
          <ChoiceGroup<Span>
            name="rentang-khusus"
            legend="Periode"
            variant="segment"
            value={span}
            onChange={setSpan}
            options={[
              { value: "tahun", label: "Tahun ini" },
              { value: "semua", label: "Semua" },
              { value: "kustom", label: "Kustom" },
            ]}
          />
          {span === "kustom" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="kh-dari" className="text-xs text-muted-foreground">Dari</label>
                <DateField id="kh-dari" max={DEMO_TODAY} value={custom.from} onChange={(v) => setCustom({ ...custom, from: v })} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="kh-sampai" className="text-xs text-muted-foreground">Sampai</label>
                <DateField id="kh-sampai" max={DEMO_TODAY} value={custom.to} onChange={(v) => setCustom({ ...custom, to: v })} />
              </div>
            </div>
          )}
          <p className="text-xs text-muted-foreground" aria-live="polite">{periodLabel}</p>
        </div>

        {!fund ? (
          <p role="status" className="flex gap-3 rounded-2xl bg-warning-surface px-4 py-3 text-sm text-pretty">
            <Warning className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>Jenis dana untuk laporan ini tidak ditemukan di masjid ini. Buat atau aktifkan dananya di Kas &amp; Dana.</span>
          </p>
        ) : (
          <>
            <p className="flex gap-3 rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground text-pretty">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{cfg.note}</span>
            </p>

            <section aria-labelledby="khusus-saldo" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <h2 id="khusus-saldo" className="text-sm font-semibold">{fund.name}</h2>
              <dl className="mt-3 flex flex-col gap-2 text-sm tabular-nums">
                <Row label="Saldo awal" value={rupiah(mov.opening)} />
                <Row label={cfg.inLabel} value={`+${rupiah(mov.income)}`} className="text-positive" />
                <Row label={cfg.outLabel} value={`-${rupiah(mov.expense)}`} className="text-negative" />
                <div className="flex items-baseline justify-between border-t pt-3">
                  <dt className="font-medium">{kind === "zakat" ? "Belum disalurkan" : "Saldo akhir"}</dt>
                  <dd className="text-xl font-semibold"><RollingNumber value={rupiah(mov.closing)} /></dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-muted-foreground tabular-nums">
                {rows.length - expenses.length} penerimaan · {expenses.length} {kind === "zakat" ? "penyaluran" : "pengeluaran"} pada periode ini.
              </p>
            </section>

            {fund.restricted && (
              <section aria-labelledby="khusus-aturan" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                <h2 id="khusus-aturan" className="text-sm font-semibold">Aturan pemakaian dana</h2>
                <p className="mt-2 text-sm text-pretty">
                  Dana terbatas. Hanya boleh dipakai untuk: <strong>{allowedNames.join(", ") || "belum ditentukan"}</strong>.
                </p>
                {fund.rules && <p className="mt-1 text-sm text-muted-foreground text-pretty">{fund.rules}</p>}
                {violations.length === 0 ? (
                  <p className={cn("mt-3 flex items-center gap-2 text-sm font-medium text-positive")}>
                    <CheckCircle weight="fill" className="size-4" aria-hidden />
                    Seluruh pengeluaran periode ini sesuai aturan.
                  </p>
                ) : (
                  <p role="alert" className="mt-3 flex items-start gap-2 text-sm font-medium text-negative text-pretty">
                    <Warning weight="fill" className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {violations.length} pengeluaran memakai kategori di luar aturan saat ini (mungkin aturan diubah setelahnya). Tinjau di rincian di bawah.
                  </p>
                )}
                <Link data-print-hide href="/kas?tab=dana" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary">
                  Lihat aturan di Kas &amp; Dana
                </Link>
              </section>
            )}

            <section aria-labelledby="khusus-masuk" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <h2 id="khusus-masuk" className="mb-3 text-sm font-semibold">{cfg.inLabel} per kategori</h2>
              <CategoryBars items={inCats} emptyText="Belum ada penerimaan pada periode ini." />
            </section>
            <section aria-labelledby="khusus-keluar" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <h2 id="khusus-keluar" className="mb-3 text-sm font-semibold">{cfg.outLabel} per kategori</h2>
              <CategoryBars items={outCats} emptyText="Belum ada pengeluaran pada periode ini." />
            </section>

            <section aria-labelledby="khusus-rincian" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
              <h2 id="khusus-rincian" className="text-sm font-semibold">Rincian transaksi ({rows.length})</h2>
              {rows.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">Belum ada transaksi pada periode ini.</p>
              ) : (
                <table className="mt-2 w-full text-xs tabular-nums">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th scope="col" className="py-1.5 pr-2 font-medium">Tgl</th>
                      <th scope="col" className="py-1.5 font-medium">Keterangan</th>
                      <th scope="col" className="py-1.5 text-right font-medium">Nominal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((t) => (
                      <tr key={t.id} className="border-b align-top last:border-0">
                        <td className="py-1.5 pr-2 whitespace-nowrap">{shortDate(t.date)}</td>
                        <td className="py-1.5">
                          {t.description}
                          <span className="block text-muted-foreground">{categoryName(t.categoryId)} · {accountName(t.accountId)}</span>
                        </td>
                        <td className={cn("py-1.5 text-right whitespace-nowrap", t.type === "income" ? "text-positive" : "text-negative")}>
                          {t.type === "income" ? "+" : "-"}{rupiah(t.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="hidden print:block">
                <SignatureBlock bendahara={sign.bendahara} ketua={sign.ketua} inspector={sign.inspector} />
              </div>
            </section>

            <div data-print-hide className="grid grid-cols-3 gap-2">
              <Button variant="outline" onClick={exportXlsx}>
                <FileSpreadsheet aria-hidden />
                Excel
              </Button>
              <Button variant="outline" onClick={() => saveCsv(`laporan-${fileBase}`, detail())}>
                <FileCsv aria-hidden />
                CSV
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer aria-hidden />
                PDF
              </Button>
            </div>
            <p data-print-hide className="-mt-2 text-xs text-muted-foreground text-pretty">
              Nama donatur dan penerima tidak dimuat dalam laporan ini. PDF lewat menu cetak browser: pilih &quot;Simpan sebagai PDF&quot;.
            </p>
          </>
        )}
      </div>
    </>
  )
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-medium", className)}>{value}</dd>
    </div>
  )
}
