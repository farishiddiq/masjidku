"use client"

import Link from "next/link"
import { Crescent, Mascot } from "@/components/app/mascot"
import { useState } from "react"
import { ArrowDownLeft, ArrowsLeftRight as ArrowLeftRight, ArrowUpRight, Bank as Landmark, ChartBar as ChartColumn, CheckCircle, CaretRight as ChevronRight, ClockCounterClockwise as History, Clock, FileArrowUp, Paperclip, Receipt as ReceiptText, Scales, ShieldCheck, Target, Warning } from "@phosphor-icons/react/ssr"
import { ChoiceGroup } from "@/components/app/choice-group"
import { DateField } from "@/components/app/date-field"
import { CashflowChart, CategoryBars } from "@/components/app/charts"
import { RollingNumber } from "@/components/app/rolling-number"
import { TransactionRow } from "@/components/app/transaction-row"
import { DEMO_TODAY } from "@/lib/demo-data"
import { dateTime, longDate, monthLabel, monthShort, rupiah, shiftMonth, signedRupiah } from "@/lib/format"
import { accountBalance, addDays, budgetSpent, byCategory, flows, fundBalance, monthRange, needsProof, totalBalance } from "@/lib/ledger"
import { can, initialsOf } from "@/lib/permissions"
import { meOf, useDemo } from "@/lib/store"
import { cn } from "@/lib/utils"

type Period = "hari" | "minggu" | "bulan" | "tahun" | "kustom"

function periodRange(period: Period, custom: { from: string; to: string }) {
  switch (period) {
    case "hari":
      return { from: DEMO_TODAY, to: DEMO_TODAY, label: longDate(DEMO_TODAY) }
    case "minggu":
      return { from: addDays(DEMO_TODAY, -6), to: DEMO_TODAY, label: "7 hari terakhir" }
    case "bulan":
      return { ...monthRange(DEMO_TODAY.slice(0, 7)), label: monthLabel(DEMO_TODAY.slice(0, 7)) }
    case "tahun":
      return { from: `${DEMO_TODAY.slice(0, 4)}-01-01`, to: DEMO_TODAY, label: `Tahun ${DEMO_TODAY.slice(0, 4)}` }
    case "kustom": {
      const from = custom.from && custom.to && custom.from > custom.to ? custom.to : custom.from || DEMO_TODAY
      const to = custom.from && custom.to && custom.from > custom.to ? custom.from : custom.to || DEMO_TODAY
      return { from, to, label: `${longDate(from)} – ${longDate(to)}` }
    }
  }
}

const QUICK_BENDAHARA = [
  { href: "/catat?jenis=pemasukan", label: "Pemasukan", icon: ArrowDownLeft },
  { href: "/catat?jenis=pengeluaran", label: "Pengeluaran", icon: ArrowUpRight },
  { href: "/catat?jenis=transfer", label: "Transfer", icon: ArrowLeftRight },
  { href: "/laporan", label: "Laporan", icon: ChartColumn },
]

const QUICK_KETUA = [
  { href: "/persetujuan", label: "Persetujuan", icon: ShieldCheck },
  { href: "/transaksi", label: "Transaksi", icon: ReceiptText },
  { href: "/laporan", label: "Laporan", icon: ChartColumn },
  { href: "/audit", label: "Audit trail", icon: History },
]

const QUICK_PENGURUS = [
  { href: "/transaksi", label: "Transaksi", icon: ReceiptText },
  { href: "/laporan", label: "Laporan", icon: ChartColumn },
  { href: "/kas", label: "Kas & dana", icon: Landmark },
  { href: "/anggaran", label: "Anggaran", icon: Target },
]

export default function DashboardPage() {
  const state = useDemo()
  const { transactions, role, audit, accounts, funds: allFunds, reconciliations, settings, profile, budgets, categories } = state
  const me = meOf(state)
  const isKetua = can(role, "setujui")
  const canWrite = can(role, "tulis")
  const quick = isKetua ? QUICK_KETUA : canWrite ? QUICK_BENDAHARA : QUICK_PENGURUS
  const [period, setPeriod] = useState<Period>("bulan")
  const [custom, setCustom] = useState({ from: addDays(DEMO_TODAY, -29), to: DEMO_TODAY })
  const range = periodRange(period, custom)
  const { income, expense, net } = flows(transactions, range)
  const total = totalBalance(transactions)

  const pending = transactions.filter((t) => t.status === "menunggu")
  const missingProof = transactions.filter(needsProof)
  const recent = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)

  const currentMonth = DEMO_TODAY.slice(0, 7)
  const chartData = Array.from({ length: 6 }, (_, i) => {
    const key = shiftMonth(currentMonth, i - 5)
    const f = flows(transactions, monthRange(key))
    return { key, short: monthShort(Number(key.slice(5))), label: monthLabel(key), income: f.income, expense: f.expense }
  })

  const incomeCats = byCategory(transactions, "income", range)
  const expenseCats = byCategory(transactions, "expense", range)

  const reminders: { id: string; icon: typeof Clock; text: string; href: string }[] = []
  const today = new Date(`${DEMO_TODAY}T00:00:00Z`)
  if (Number(DEMO_TODAY.slice(8)) >= 25) {
    reminders.push({ id: "laporan", icon: ChartColumn, text: `Laporan ${monthLabel(currentMonth)} siap dibuat dan dibagikan`, href: "/laporan" })
  }
  const staleAccounts = accounts.filter((a) => {
    if (a.archived) return false
    const last = reconciliations.find((r) => r.accountId === a.id)
    return !last || (today.getTime() - Date.parse(`${last.at.slice(0, 10)}T00:00:00Z`)) / 86_400_000 > settings.reconcileDays
  })
  if (staleAccounts.length > 0) {
    reminders.push({ id: "rekon", icon: Scales, text: `${staleAccounts.length} kas belum direkonsiliasi lebih dari ${settings.reconcileDays} hari`, href: "/kas" })
  }
  const lowAccounts = settings.lowBalance > 0 ? accounts.filter((a) => !a.archived && accountBalance(transactions, a.id) < settings.lowBalance && accountBalance(transactions, a.id) >= 0) : []
  if (lowAccounts.length > 0) {
    reminders.push({ id: "menipis", icon: Warning, text: `Saldo menipis: ${lowAccounts.map((a) => a.name).join(", ")}`, href: "/kas" })
  }

  // Anggaran yang sudah mendekati atau melewati batas pada periode berjalan
  const overBudgets = budgets
    .map((b) => {
      const spent = budgetSpent(transactions, b.categoryId, b.period, DEMO_TODAY)
      return { b, spent, pct: spent / b.amount, name: categories.find((c) => c.id === b.categoryId)?.name ?? b.categoryId }
    })
    .filter((x) => x.pct >= 0.8)
    .sort((a, b) => b.pct - a.pct)
  for (const x of overBudgets.slice(0, 2)) {
    reminders.push({
      id: `anggaran-${x.b.id}`,
      icon: Target,
      text: x.pct >= 1
        ? `Anggaran ${x.name} ${x.b.period === "bulan" ? "bulan ini" : "tahun ini"} terlewati ${rupiah(x.spent - x.b.amount)}`
        : `Anggaran ${x.name} ${x.b.period === "bulan" ? "bulan ini" : "tahun ini"} sudah ${Math.floor(x.pct * 100)}% terpakai`,
      href: "/anggaran",
    })
  }

  const treasurerActivity = [...audit]
    .filter((a) => a.user.endsWith(" · Bendahara"))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 4)

  const funds = allFunds.map((f) => ({ ...f, balance: fundBalance(transactions, f.id) })).filter((f) => f.balance !== 0)

  const allClear = pending.length === 0 && (isKetua || missingProof.length === 0)

  return (
    <div className="flex flex-col gap-5 px-4 pt-safe">
      {/* Kartu utama: warna kubah Kubi, Kubi berdiri di atas lengkungan arkade */}
      <section
        aria-labelledby="saldo-title"
        className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-hero to-hero-deep p-5 pb-0 text-hero-foreground"
      >
        <svg aria-hidden focusable="false" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 w-full text-white">
          <defs>
            <pattern id="arcade" width="56" height="64" patternUnits="userSpaceOnUse" x="-12">
              <path d="M0 64 V30 a28 28 0 0 1 56 0 V64" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#arcade)" />
        </svg>

        <header className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm text-hero-soft">
              <Crescent className="size-4 shrink-0" />
              Assalamu&apos;alaikum, {me?.name ?? "Pengurus"}
            </p>
            <h1 className="mt-1 truncate text-xl font-semibold">{profile.name}</h1>
          </div>
          <Link
            href="/lainnya"
            aria-label="Profil dan pengaturan"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold ring-1 ring-white/25 hover:bg-white/25 focus-visible:ring-3 focus-visible:ring-white focus-visible:outline-none"
          >
            {initialsOf(me?.name ?? "")}
          </Link>
        </header>

        <div className="relative mt-6 flex items-end justify-between gap-2">
          <div className="min-w-0 pb-6">
            <h2 id="saldo-title" className="text-sm text-hero-soft">Total saldo</h2>
            <p className="mt-1 text-[1.75rem] leading-tight font-semibold tabular-nums">{rupiah(total)}</p>
            <p className="mt-1 text-xs text-hero-soft">
              Seluruh kas dan rekening ·{" "}
              <Link href="/kas" className="font-medium text-hero-foreground underline underline-offset-4">
                {accounts.filter((a) => !a.archived).length} rekening
              </Link>
            </p>
          </div>
          <Mascot
            pose={allClear ? "cheer" : "wave"}
            className="-mr-2 size-[6.5rem] shrink-0 text-white [--background:oklch(0.3_0.065_168)] [--mascot-body:oklch(0.95_0.035_166)] [--mascot-gold:#f2b441] [--mascot-shade:oklch(0.8_0.07_166)]"
          />
        </div>
      </section>

      {/* Ringkasan periode */}
      <section aria-labelledby="periode-title" className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <h2 id="periode-title" className="sr-only">Ringkasan periode</h2>
        <ChoiceGroup
          name="periode"
          legend="Periode ringkasan"
          hideLegend
          variant="segment"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "hari", label: "Hari" },
            { value: "minggu", label: "Minggu" },
            { value: "bulan", label: "Bulan" },
            { value: "tahun", label: "Tahun" },
            { value: "kustom", label: "Kustom" },
          ]}
        />
        {period === "kustom" && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="rentang-dari" className="text-xs text-muted-foreground">Dari</label>
              <DateField id="rentang-dari" max={DEMO_TODAY} value={custom.from} onChange={(v) => setCustom({ ...custom, from: v })} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="rentang-sampai" className="text-xs text-muted-foreground">Sampai</label>
              <DateField id="rentang-sampai" max={DEMO_TODAY} value={custom.to} onChange={(v) => setCustom({ ...custom, to: v })} />
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">{range.label}</p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3">
          <div>
            <dt className="text-xs text-muted-foreground">Pemasukan</dt>
            <dd className="text-base font-semibold text-positive"><RollingNumber value={rupiah(income)} /></dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Pengeluaran</dt>
            <dd className="text-base font-semibold text-negative"><RollingNumber value={rupiah(expense)} /></dd>
          </div>
          <div className="col-span-2 flex items-baseline justify-between rounded-xl bg-muted px-3 py-2">
            <dt className="text-xs text-muted-foreground">Selisih bersih</dt>
            <dd className="text-sm font-semibold"><RollingNumber value={signedRupiah(net)} /></dd>
          </div>
        </dl>
      </section>

      {/* Aksi cepat */}
      <nav aria-label="Aksi cepat">
        <ul className="grid grid-cols-4 gap-2">
          {quick.map((q) => (
            <li key={q.href}>
              <Link
                href={q.href}
                transitionTypes={["nav-forward"]} data-nav="forward"
                className="press flex flex-col items-center gap-2 rounded-2xl bg-card px-1 py-3 text-xs font-medium ring-1 ring-foreground/5 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="relative flex h-12 w-10 items-center justify-center rounded-t-full rounded-b-lg bg-accent pt-1.5 text-accent-foreground">
                  <q.icon className="size-6" weight="duotone" aria-hidden />
                  {isKetua && q.href === "/persetujuan" && pending.length > 0 && (
                    <span key={pending.length} className="badge-pop absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-warning px-1 text-[0.6875rem] leading-5 font-semibold text-background tabular-nums" aria-hidden>
                      {pending.length}
                    </span>
                  )}
                </span>
                {q.label}
                {isKetua && q.href === "/persetujuan" && pending.length > 0 && (
                  <span className="sr-only">, {pending.length} menunggu keputusan Anda</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {isKetua ? (
        <>
          {/* Keputusan Ketua */}
          <section aria-labelledby="keputusan-title">
            <h2 id="keputusan-title" className="mb-2 text-sm font-semibold">Menunggu keputusan Anda</h2>
            {pending.length === 0 ? (
              <p className="flex items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-sm text-pretty text-accent-foreground">
                <CheckCircle weight="fill" className="size-5 shrink-0 text-positive" aria-hidden />
                <span><span className="font-semibold">Tidak ada pengajuan.</span> Semua pengeluaran besar sudah diputuskan.</span>
              </p>
            ) : (
              <>
                <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
                  {pending.slice(0, 3).map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} />
                  ))}
                </ul>
                <Link
                  href="/persetujuan"
                  transitionTypes={["nav-forward"]} data-nav="forward"
                  className="press mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <ShieldCheck className="size-4" aria-hidden />
                  Tinjau {pending.length} pengajuan
                </Link>
              </>
            )}
          </section>

          {/* Pemantauan bendahara */}
          <section aria-labelledby="pantau-title">
            <div className="mb-2 flex items-center justify-between">
              <h2 id="pantau-title" className="text-sm font-semibold">Aktivitas bendahara</h2>
              <Link href="/audit" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">
                Audit trail
              </Link>
            </div>
            <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
              {treasurerActivity.map((a) => (
                <li key={a.id} className="px-4 py-3 text-sm">
                  <p className="font-medium">{a.action}</p>
                  {a.after && <p className="truncate text-muted-foreground">{a.after}</p>}
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{dateTime(a.at)}</p>
                </li>
              ))}
              {missingProof.length > 0 && (
                <li>
                  <Link
                    href="/transaksi?filter=tanpa-bukti"
                  transitionTypes={["nav-forward"]} data-nav="forward"
                    className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                  >
                    <span className="flex size-9 items-center justify-center rounded-full bg-warning-surface text-warning">
                      <Paperclip className="size-4" aria-hidden />
                    </span>
                    <span className="flex-1 text-sm">
                      <span className="font-semibold tabular-nums">{missingProof.length}</span> pengeluaran belum berbukti
                      <span className="block text-xs text-muted-foreground">Bendahara perlu melengkapi</span>
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              )}
            </ul>
          </section>
        </>
      ) : canWrite ? (
        <>
      {/* Semua beres */}
      {pending.length === 0 && missingProof.length === 0 && (
        <p aria-label="Status pekerjaan" className="flex items-center gap-3 rounded-2xl bg-accent px-4 py-3 text-sm text-pretty text-accent-foreground">
          <CheckCircle weight="fill" className="size-5 shrink-0 text-positive" aria-hidden />
          <span><span className="font-semibold">Semua beres.</span> Tidak ada pengajuan yang menunggu dan semua pengeluaran sudah berbukti.</span>
        </p>
      )}

      {/* Perlu tindakan */}
      {(pending.length > 0 || missingProof.length > 0) && (
        <section aria-labelledby="todo-title">
          <h2 id="todo-title" className="mb-2 text-sm font-semibold">Perlu tindakan</h2>
          <ul className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
            {pending.length > 0 && (
              <li>
                <Link
                  href="/persetujuan"
                  transitionTypes={["nav-forward"]} data-nav="forward"
                  className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                >
                  <span className="flex size-9 items-center justify-center rounded-full bg-warning-surface text-warning">
                    <Clock className="size-4" aria-hidden />
                  </span>
                  <span className="flex-1 text-sm">
                    <span className="font-semibold tabular-nums">{pending.length}</span> pengeluaran menunggu persetujuan
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            )}
            {missingProof.length > 0 && (
              <li className={cn(pending.length > 0 && "border-t")}>
                <Link
                  href="/transaksi?filter=tanpa-bukti"
                  transitionTypes={["nav-forward"]} data-nav="forward"
                  className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                >
                  <span className="flex size-9 items-center justify-center rounded-full bg-warning-surface text-warning">
                    <Paperclip className="size-4" aria-hidden />
                  </span>
                  <span className="flex-1 text-sm">
                    <span className="font-semibold tabular-nums">{missingProof.length}</span> pengeluaran belum ada bukti
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}

        </>
      ) : null}

      {/* Mulai dari sini: masjid baru yang belum punya transaksi */}
      {transactions.length === 0 && (
        <section aria-labelledby="mulai-title" className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
          <h2 id="mulai-title" className="text-sm font-semibold">Mulai dari sini</h2>
          <ol className="mt-3 flex flex-col gap-3 text-sm">
            {can(role, "pengaturan") && (
              <li><Link href="/pengaturan" className="font-medium text-primary">Lengkapi profil masjid</Link> — nama, alamat, dan logo untuk kop laporan.</li>
            )}
            {can(role, "pengurus") && (
              <li><Link href="/peran" className="font-medium text-primary">Tambahkan pengurus</Link> — undang bendahara untuk mulai mencatat.</li>
            )}
            {canWrite && (
              <>
                <li><Link href="/catat?jenis=pemasukan" className="font-medium text-primary">Catat saldo awal</Link> sebagai pemasukan pertama.</li>
                <li><Link href="/impor" className="inline-flex items-center gap-1.5 font-medium text-primary"><FileArrowUp className="size-4" aria-hidden />Impor catatan lama</Link> dari Excel atau CSV.</li>
              </>
            )}
            {!can(role, "pengaturan") && !can(role, "pengurus") && !canWrite && <li>Belum ada data. Pengurus akan segera mencatat transaksi pertama.</li>}
          </ol>
        </section>
      )}

      {/* Pengingat */}
      {reminders.length > 0 && (
        <section aria-labelledby="ingat-title">
          <h2 id="ingat-title" className="mb-2 text-sm font-semibold">Pengingat</h2>
          <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
            {reminders.map((r) => (
              <li key={r.id}>
                <Link href={r.href} transitionTypes={["nav-forward"]} data-nav="forward" className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground" aria-hidden>
                    <r.icon className="size-4" />
                  </span>
                  <span className="flex-1 text-sm text-pretty">{r.text}</span>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Arus kas */}
      <section aria-labelledby="arus-title" className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <h2 id="arus-title" className="mb-3 text-sm font-semibold">Arus kas 6 bulan terakhir</h2>
        <CashflowChart data={chartData} />
      </section>

      {/* Kategori */}
      <section aria-labelledby="kat-masuk-title" className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <h2 id="kat-masuk-title" className="text-sm font-semibold">Pemasukan per kategori</h2>
        <p className="mb-3 text-xs text-muted-foreground">{range.label}</p>
        <CategoryBars items={incomeCats} emptyText="Belum ada pemasukan pada periode ini." />
      </section>
      <section aria-labelledby="kat-keluar-title" className="rounded-2xl bg-card p-5 ring-1 ring-foreground/5">
        <h2 id="kat-keluar-title" className="text-sm font-semibold">Pengeluaran per kategori</h2>
        <p className="mb-3 text-xs text-muted-foreground">{range.label}</p>
        <CategoryBars items={expenseCats} emptyText="Belum ada pengeluaran pada periode ini." />
      </section>

      {/* Saldo per dana */}
      <section aria-labelledby="dana-title">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="dana-title" className="text-sm font-semibold">Saldo per jenis dana</h2>
          <Link href="/kas?tab=dana" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">
            Semua dana
          </Link>
        </div>
        <ul className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
          {funds.map((f, i) => (
            <li key={f.id} className={cn("flex min-h-12 items-center justify-between gap-3 px-4 py-3", i > 0 && "border-t")}>
              <span className="min-w-0 truncate text-sm">
                {f.name}
                {f.restricted && <span className="ml-2 text-xs text-muted-foreground">Terbatas</span>}
              </span>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{rupiah(f.balance)}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Transaksi terbaru */}
      <section aria-labelledby="terbaru-title">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="terbaru-title" className="text-sm font-semibold">Transaksi terbaru</h2>
          <Link href="/transaksi" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">
            Lihat semua
          </Link>
        </div>
        <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
          {recent.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} />
          ))}
        </ul>
      </section>

      <p className="pb-2 text-center text-xs text-muted-foreground text-pretty">
        Mode demo · angka ilustratif, bukan data keuangan riil.
      </p>
    </div>
  )
}
