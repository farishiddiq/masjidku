"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle, DownloadSimple, FileArrowUp, Warning } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { ChoiceGroup } from "@/components/app/choice-group"
import { PageHeader } from "@/components/app/page-header"
import { RestrictedNotice } from "@/components/app/restricted-notice"
import { SelectField } from "@/components/app/select-field"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { METHODS } from "@/lib/demo-data"
import { downloadXlsx } from "@/lib/export"
import { shortDate, rupiah } from "@/lib/format"
import {
  type AmountMode, type ColumnMap, type ParsedRow, type Table, dedupeKey, detectColumns, findHeaderRow, isMapComplete,
  matchCategory, parseRows, readTable,
} from "@/lib/import"
import { accountBalance, fundBalance } from "@/lib/ledger"
import { can } from "@/lib/permissions"
import { type NewTransaction, accountName, categoryName, fundName, importTransactions, useDemo, validateTransaction } from "@/lib/store"
import type { PaymentMethod } from "@/lib/types"
import { cn } from "@/lib/utils"

interface Resolved {
  row: ParsedRow
  status: "siap" | "duplikat" | "masalah"
  input?: NewTransaction
  /** Kategori diisi otomatis karena kolom kategori kosong atau tidak cocok */
  fallback?: boolean
  problems: string[]
}

export default function ImporPage() {
  const { role } = useDemo()
  if (!can(role, "tulis")) {
    return (
      <>
        <PageHeader title="Impor transaksi" backHref="/lainnya" />
        <RestrictedNotice title="Hanya Bendahara yang dapat mengimpor" backHref="/lainnya" backLabel="Kembali">
          Impor mengubah buku kas, jadi dikerjakan oleh Bendahara. Hasilnya tetap tercatat di audit trail untuk Ketua DKM.
        </RestrictedNotice>
      </>
    )
  }
  return <ImportFlow />
}

function ImportFlow() {
  const router = useRouter()
  const { transactions, accounts: allAccounts, categories } = useDemo()
  const accounts = allAccounts.filter((a) => !a.archived)
  const fileRef = useRef<HTMLInputElement>(null)

  const [fileName, setFileName] = useState("")
  const [table, setTable] = useState<Table | null>(null)
  const [headerIndex, setHeaderIndex] = useState(0)
  const [map, setMap] = useState<ColumnMap | null>(null)
  const [accountId, setAccountId] = useState(() => accounts[0]?.id ?? "")
  const [method, setMethod] = useState<PaymentMethod>("tunai")
  const [loadError, setLoadError] = useState("")
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function pick(file: File) {
    setLoadError("")
    try {
      const t = await readTable(file)
      if (t.length < 2) throw new Error("Berkas kosong atau hanya berisi satu baris.")
      const h = findHeaderRow(t)
      setTable(t)
      setHeaderIndex(h)
      setMap(detectColumns(t[h]))
      setFileName(file.name)
    } catch (e) {
      setTable(null)
      setMap(null)
      setFileName("")
      setLoadError(e instanceof Error ? e.message : "Berkas tidak bisa dibaca.")
    }
  }

  const header = table && table[headerIndex] ? table[headerIndex] : []
  const complete = !!map && isMapComplete(map)

  const analysis = useMemo(() => {
    if (!table || !map || !complete || !accountId) return null
    const { rows, skipped } = parseRows(table, headerIndex, map)

    // Hitung kemunculan transaksi yang sudah ada, agar impor ulang berkas yang sama tidak menggandakan
    const existing = new Map<string, number>()
    for (const t of transactions) {
      if (t.type === "transfer" || t.status === "dibatalkan" || t.status === "ditolak") continue
      const k = dedupeKey(t.date, t.type, t.amount, t.description, t.accountId)
      existing.set(k, (existing.get(k) ?? 0) + 1)
    }

    const resolved: Resolved[] = rows.map((row) => {
      if (row.problems.length || !row.date || !row.type || !row.amount) return { row, status: "masalah", problems: row.problems }
      const list = categories.filter((c) => !c.archived && c.type === row.type)
      let cat = matchCategory(row.categoryText, list)
      const fallback = !cat
      if (!cat) cat = list.find((c) => c.id === (row.type === "income" ? "pendapatan-lain" : "lainnya")) ?? list[0] ?? null
      if (!cat) return { row, status: "masalah", problems: ["Belum ada kategori yang bisa dipakai"] }
      const description = row.description || cat.name
      const input: NewTransaction = {
        type: row.type, date: row.date, amount: row.amount, accountId, fundId: cat.defaultFund, categoryId: cat.id,
        method, counterparty: row.party || undefined, description, proofs: [],
      }
      const errs = Object.values(validateTransaction(input, transactions, { skipBalance: true }))
      if (errs.length) return { row, status: "masalah", problems: errs }
      const key = dedupeKey(row.date, row.type, row.amount, description, accountId)
      const left = existing.get(key) ?? 0
      if (left > 0) {
        existing.set(key, left - 1)
        return { row, status: "duplikat", input, fallback, problems: [] }
      }
      return { row, status: "siap", input, fallback, problems: [] }
    })

    const ready = resolved.filter((r) => r.status === "siap")
    const income = ready.filter((r) => r.input!.type === "income").reduce((n, r) => n + r.input!.amount, 0)
    const expense = ready.filter((r) => r.input!.type === "expense").reduce((n, r) => n + r.input!.amount, 0)

    // Saldo akhir kas dan dana tidak boleh negatif (aturan yang sama dengan pencatatan biasa)
    const accDelta = income - expense
    const accAfter = accountBalance(transactions, accountId) + accDelta
    const fundDelta = new Map<string, number>()
    for (const r of ready) {
      const f = r.input!.fundId!
      fundDelta.set(f, (fundDelta.get(f) ?? 0) + (r.input!.type === "income" ? r.input!.amount : -r.input!.amount))
    }
    let balanceError = ""
    if (accAfter < 0) balanceError = `Saldo ${accountName(accountId)} akan menjadi ${rupiah(accAfter)}.`
    else {
      for (const [f, d] of fundDelta) {
        const after = fundBalance(transactions, f) + d
        if (after < 0) { balanceError = `Saldo ${fundName(f)} akan menjadi ${rupiah(after)}.`; break }
      }
    }
    return {
      resolved, ready, skipped, income, expense, balanceError,
      dupes: resolved.filter((r) => r.status === "duplikat").length,
      problems: resolved.filter((r) => r.status === "masalah"),
      fallbacks: ready.filter((r) => r.fallback).length,
    }
  }, [table, map, complete, headerIndex, accountId, method, transactions, categories])

  function runImport() {
    if (!analysis) return
    setBusy(true)
    const res = importTransactions(analysis.ready.map((r) => r.input!), fileName)
    setBusy(false)
    setConfirmOpen(false)
    if (!res.ok) {
      toast.error("Impor dibatalkan", { description: res.error })
      return
    }
    toast.success(`${res.count} transaksi diimpor`, { description: "Tercatat di audit trail. Saldo sudah diperbarui." })
    router.push("/transaksi")
  }

  // Array (bukan Fragment): SelectField membaca anak <option> secara langsung
  const colOptions = [
    <option key="none" value="">— tidak ada —</option>,
    ...header.map((h, i) => <option key={i} value={String(i)}>{h || `Kolom ${i + 1}`}</option>),
  ]
  const setCol = (key: keyof Omit<ColumnMap, "mode">) => (e: { target: { value: string } }) =>
    setMap((m) => (m ? { ...m, [key]: e.target.value === "" ? -1 : Number(e.target.value) } : m))
  const val = (i: number) => (i < 0 ? "" : String(i))

  return (
    <>
      <PageHeader title="Impor transaksi" subtitle="Dari Excel atau CSV" backHref="/lainnya" />
      <div className="flex flex-col gap-4 px-4 pt-2">
        <section aria-labelledby="pilih" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="pilih" className="text-sm font-semibold">1. Pilih berkas catatan lama</h2>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            Berkas .xlsx atau .csv dengan kolom tanggal, keterangan, dan nominal. Format tanggal (27/11/2026, 27 Nov 2026) dan angka (Rp1.250.000) dikenali otomatis.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button onClick={() => fileRef.current?.click()}>
              <FileArrowUp aria-hidden />
              {table ? "Ganti berkas" : "Pilih berkas"}
            </Button>
            <Button variant="outline" onClick={() => downloadTemplate()}>
              <DownloadSimple aria-hidden />
              Templat Excel
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv,.tsv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ""
                if (f) void pick(f)
              }}
            />
          </div>
          {fileName && <p className="mt-3 truncate text-sm"><span className="text-muted-foreground">Berkas:</span> <span className="font-medium">{fileName}</span> · {table ? table.length - headerIndex - 1 : 0} baris</p>}
          {loadError && <p role="alert" className="mt-3 text-sm text-destructive">{loadError}</p>}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-medium text-primary">Tips menyiapkan berkas</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Saldo awal? Tulis sebagai baris pemasukan di tanggal paling awal, supaya saldo tidak minus.</li>
              <li>Transfer antar kas tidak bisa diimpor. Catat lewat menu Catat setelah impor.</li>
              <li>Data impor ditandai &quot;Impor&quot;: langsung disetujui, tanpa antrean persetujuan, dan tidak dihitung kekurangan bukti.</li>
              <li>Mengimpor berkas yang sama dua kali aman: baris yang sudah ada dilewati.</li>
            </ul>
          </details>
        </section>

        {table && map && (
          <section aria-labelledby="peta" className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
            <h2 id="peta" className="text-sm font-semibold">2. Cocokkan kolom</h2>
            <Field id="i-tgl" label="Kolom tanggal" required>
              <SelectField id="i-tgl" value={val(map.date)} onChange={setCol("date")}>{colOptions}</SelectField>
            </Field>
            <Field id="i-ket" label="Kolom keterangan">
              <SelectField id="i-ket" value={val(map.description)} onChange={setCol("description")}>{colOptions}</SelectField>
            </Field>
            <ChoiceGroup<AmountMode>
              name="mode-nominal"
              legend="Bentuk kolom nominal"
              value={map.mode}
              onChange={(mode) => setMap({ ...map, mode })}
              options={[
                { value: "dua", label: "Pemasukan & pengeluaran terpisah" },
                { value: "jenis", label: "Nominal + kolom jenis" },
                { value: "bertanda", label: "Satu kolom, minus = keluar" },
              ]}
            />
            {map.mode === "dua" && (
              <>
                <Field id="i-masuk" label="Kolom pemasukan" required>
                  <SelectField id="i-masuk" value={val(map.income)} onChange={setCol("income")}>{colOptions}</SelectField>
                </Field>
                <Field id="i-keluar" label="Kolom pengeluaran" required>
                  <SelectField id="i-keluar" value={val(map.expense)} onChange={setCol("expense")}>{colOptions}</SelectField>
                </Field>
              </>
            )}
            {map.mode !== "dua" && (
              <Field id="i-nominal" label="Kolom nominal" required>
                <SelectField id="i-nominal" value={val(map.amount)} onChange={setCol("amount")}>{colOptions}</SelectField>
              </Field>
            )}
            {map.mode === "jenis" && (
              <Field id="i-jenis" label="Kolom jenis (Masuk / Keluar)" required>
                <SelectField id="i-jenis" value={val(map.kind)} onChange={setCol("kind")}>{colOptions}</SelectField>
              </Field>
            )}
            <Field id="i-kat" label="Kolom kategori (opsional)" hint="Dicocokkan dengan nama kategori. Yang tidak cocok masuk Lainnya / Pendapatan Lainnya.">
              <SelectField id="i-kat" value={val(map.category)} onChange={setCol("category")}>{colOptions}</SelectField>
            </Field>
            <Field id="i-pihak" label="Kolom donatur / penerima (opsional)">
              <SelectField id="i-pihak" value={val(map.party)} onChange={setCol("party")}>{colOptions}</SelectField>
            </Field>
            {!complete && <p role="status" className="rounded-xl bg-warning-surface px-3 py-2 text-sm text-pretty">Pilih kolom yang wajib diisi untuk melihat pratinjau.</p>}
          </section>
        )}

        {table && map && complete && (
          <section aria-labelledby="tujuan" className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
            <h2 id="tujuan" className="text-sm font-semibold">3. Masuk ke kas mana?</h2>
            <Field id="i-kas" label="Kas / rekening" required>
              <SelectField id="i-kas" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {rupiah(accountBalance(transactions, a.id))}</option>)}
              </SelectField>
            </Field>
            <ChoiceGroup<PaymentMethod>
              name="i-metode"
              legend="Metode pembayaran"
              options={METHODS.map((m) => ({ value: m.id, label: m.name }))}
              value={method}
              onChange={setMethod}
            />
            <p className="text-xs text-muted-foreground text-pretty">Jenis dana mengikuti dana bawaan tiap kategori. Semua baris masuk ke kas ini.</p>
          </section>
        )}

        {analysis && (
          <section aria-labelledby="pratinjau" className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
            <h2 id="pratinjau" className="text-sm font-semibold">4. Periksa sebelum impor</h2>
            <dl className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Siap" value={analysis.ready.length} tone="ok" />
              <Stat label="Sudah ada" value={analysis.dupes} />
              <Stat label="Bermasalah" value={analysis.problems.length} tone={analysis.problems.length ? "warn" : undefined} />
            </dl>
            <dl className="grid grid-cols-2 gap-2 rounded-xl bg-muted px-3 py-2 text-sm tabular-nums">
              <div><dt className="text-xs text-muted-foreground">Pemasukan</dt><dd className="font-semibold text-positive">+{rupiah(analysis.income)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Pengeluaran</dt><dd className="font-semibold text-negative">-{rupiah(analysis.expense)}</dd></div>
            </dl>
            {analysis.skipped > 0 && <p className="text-xs text-muted-foreground">{analysis.skipped} baris total/saldo di berkas diabaikan.</p>}
            {analysis.fallbacks > 0 && <p className="text-xs text-muted-foreground">{analysis.fallbacks} baris memakai kategori otomatis (Lainnya / Pendapatan Lainnya). Bisa diubah nanti lewat Ubah transaksi.</p>}

            {analysis.balanceError && (
              <p role="alert" className="flex gap-3 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive text-pretty">
                <Warning className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{analysis.balanceError} Tambahkan baris saldo awal (pemasukan) di berkas, lalu pilih berkas lagi.</span>
              </p>
            )}

            {analysis.problems.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-muted-foreground">Baris yang dilewati</h3>
                <ul className="mt-1 divide-y rounded-xl ring-1 ring-foreground/10">
                  {analysis.problems.slice(0, 20).map((r) => (
                    <li key={r.row.line} className="px-3 py-2 text-sm">
                      <span className="font-medium tabular-nums">Baris {r.row.line}</span>
                      <span className="text-muted-foreground"> · {r.problems.join("; ")}</span>
                    </li>
                  ))}
                </ul>
                {analysis.problems.length > 20 && <p className="mt-1 text-xs text-muted-foreground">…dan {analysis.problems.length - 20} baris lain.</p>}
              </div>
            )}

            {analysis.ready.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-muted-foreground">Contoh baris yang akan diimpor</h3>
                <ul className="mt-1 divide-y rounded-xl ring-1 ring-foreground/10">
                  {analysis.ready.slice(0, 6).map((r) => (
                    <li key={r.row.line} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate">{r.input!.description}</span>
                        <span className="block truncate text-xs text-muted-foreground">{shortDate(r.input!.date)} · {categoryName(r.input!.categoryId)} · {fundName(r.input!.fundId)}</span>
                      </span>
                      <span className={cn("shrink-0 font-medium tabular-nums", r.input!.type === "income" ? "text-positive" : "text-negative")}>
                        {r.input!.type === "income" ? "+" : "-"}{rupiah(r.input!.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Button size="lg" disabled={analysis.ready.length === 0 || !!analysis.balanceError || busy} onClick={() => setConfirmOpen(true)}>
              <CheckCircle aria-hidden />
              Impor {analysis.ready.length} transaksi
            </Button>
          </section>
        )}
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Impor {analysis?.ready.length ?? 0} transaksi?</AlertDialogTitle>
            <AlertDialogDescription>
              Masuk ke {accountName(accountId)}: pemasukan {rupiah(analysis?.income ?? 0)}, pengeluaran {rupiah(analysis?.expense ?? 0)}. Langsung disetujui dan menambah saldo. Setiap transaksi masih bisa dibatalkan satu per satu.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Periksa lagi</AlertDialogCancel>
            <AlertDialogAction onClick={runImport}>Impor</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function Field({ id, label, hint, required, children }: { id: string; label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}{required && <span className="sr-only"> (wajib)</span>}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground text-pretty">{hint}</p>}
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "ok" | "warn" }) {
  return (
    <div className={cn("rounded-xl bg-muted px-2 py-2", tone === "ok" && value > 0 && "bg-accent text-accent-foreground", tone === "warn" && "bg-warning-surface")}>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
      <dt className="text-xs text-muted-foreground">{label}</dt>
    </div>
  )
}

function downloadTemplate() {
  const H = (v: string) => ({ v, b: true })
  downloadXlsx("templat-impor-masjidku", [
    {
      name: "Kas",
      widths: [14, 36, 20, 16, 16, 24],
      rows: [
        ["Tanggal", "Keterangan", "Kategori", "Pemasukan", "Pengeluaran", "Donatur / Penerima"].map(H),
        ["2026-01-02", "Saldo awal kas", "Pendapatan Lainnya", 5000000, null, null],
        ["2026-01-02", "Infak Jumat pekan 1", "Infak Jumat", 1750000, null, null],
        ["2026-01-05", "Tagihan listrik PLN", "Listrik", null, 850000, "PLN"],
        ["2026-01-09", "Pembelian alat kebersihan", "Kebersihan", null, 320000, "Toko Berkah"],
      ],
    },
    {
      name: "Petunjuk",
      widths: [90],
      rows: [
        [H("Cara memakai templat")],
        ["1. Ganti contoh di lembar Kas dengan catatan Anda; jangan ubah baris judul."],
        ["2. Tanggal boleh 27/11/2026, 2026-11-27, atau 27 Nov 2026."],
        ["3. Isi Pemasukan ATAU Pengeluaran pada tiap baris, bukan keduanya."],
        ["4. Kategori dicocokkan dengan nama kategori di aplikasi; kosong/tidak cocok masuk Lainnya."],
        ["5. Saldo awal: tulis sebagai baris pemasukan di tanggal paling awal."],
      ],
    },
  ])
}
