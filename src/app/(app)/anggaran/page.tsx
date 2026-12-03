"use client"

import { useState } from "react"
import { PencilSimple, Plus, Target, Trash, Warning, CheckCircle } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { ChoiceGroup } from "@/components/app/choice-group"
import { PageHeader } from "@/components/app/page-header"
import { SelectField } from "@/components/app/select-field"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { DEMO_TODAY } from "@/lib/demo-data"
import { formatDigits, monthLabel, parseDigits, rupiah } from "@/lib/format"
import { budgetRange, budgetSpent, byCategory } from "@/lib/ledger"
import { shakeInvalid } from "@/lib/motion"
import { can } from "@/lib/permissions"
import { deleteBudget, saveBudget, useDemo } from "@/lib/store"
import type { Budget } from "@/lib/types"
import { cn } from "@/lib/utils"

type Period = Budget["period"]

/** Status anggaran: warna selalu dipasangkan dengan kata + ikon, bukan warna saja. */
function statusOf(pct: number) {
  if (pct > 1) return { key: "lewat", label: "Terlewati", bar: "bg-negative", text: "text-negative", Icon: Warning }
  if (pct >= 0.8) return { key: "dekat", label: "Hampir habis", bar: "bg-warning", text: "text-warning", Icon: Warning }
  return { key: "aman", label: "Aman", bar: "bg-primary", text: "text-positive", Icon: CheckCircle }
}

export default function AnggaranPage() {
  const { budgets, categories, transactions, role } = useDemo()
  const canEdit = can(role, "pengaturan")
  const [period, setPeriod] = useState<Period>("bulan")
  const [editing, setEditing] = useState<{ budget?: Budget; categoryId?: string } | null>(null)
  const [removing, setRemoving] = useState<Budget | null>(null)

  const periodLabel = period === "bulan" ? monthLabel(DEMO_TODAY.slice(0, 7)) : `Tahun ${DEMO_TODAY.slice(0, 4)}`
  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name ?? id

  const items = budgets
    .filter((b) => b.period === period)
    .map((b) => {
      const spent = budgetSpent(transactions, b.categoryId, period, DEMO_TODAY)
      return { b, spent, pct: spent / b.amount }
    })
    .sort((a, b) => b.pct - a.pct)

  const totalBudget = items.reduce((n, x) => n + x.b.amount, 0)
  const totalSpent = items.reduce((n, x) => n + x.spent, 0)

  const budgeted = new Set(items.map((x) => x.b.categoryId))
  const unbudgeted = byCategory(transactions, "expense", budgetRange(period, DEMO_TODAY)).filter((c) => !budgeted.has(c.id))

  return (
    <>
      <PageHeader
        title="Anggaran"
        subtitle={periodLabel}
        backHref="/lainnya"
        action={canEdit ? (
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus aria-hidden />
            Tambah
          </Button>
        ) : undefined}
      />
      <div className="flex flex-col gap-4 px-4 pt-2">
        <ChoiceGroup<Period>
          name="periode-anggaran"
          legend="Periode anggaran"
          hideLegend
          variant="segment"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "bulan", label: "Bulanan" },
            { value: "tahun", label: "Tahunan" },
          ]}
        />

        {items.length > 0 && (
          <section aria-labelledby="ringkas" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
            <h2 id="ringkas" className="text-sm text-muted-foreground">Terpakai dari total anggaran</h2>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {rupiah(totalSpent)} <span className="text-base font-normal text-muted-foreground">dari {rupiah(totalBudget)}</span>
            </p>
            <Bar pct={totalSpent / totalBudget} label={`Total anggaran ${periodLabel}`} />
          </section>
        )}

        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-foreground/5">
            <Target className="size-10 text-muted-foreground" aria-hidden />
            <p className="font-medium text-balance">Belum ada anggaran {period === "bulan" ? "bulanan" : "tahunan"}</p>
            <p className="text-sm text-muted-foreground text-pretty">
              {canEdit
                ? "Tetapkan batas pengeluaran per kategori, misalnya listrik Rp1.000.000 per bulan. Bendahara akan diperingatkan sebelum batas terlewati."
                : "Ketua DKM belum menetapkan anggaran untuk periode ini."}
            </p>
            {canEdit && <Button className="mt-2" onClick={() => setEditing({})}>Tambah anggaran</Button>}
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map(({ b, spent, pct }) => {
              const st = statusOf(pct)
              const left = b.amount - spent
              return (
                <li key={b.id} className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{nameOf(b.categoryId)}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">{rupiah(spent)} dari {rupiah(b.amount)}</p>
                    </div>
                    <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-semibold", st.text)}>
                      <st.Icon className="size-4" weight="fill" aria-hidden />
                      {st.label} · {Math.round(pct * 100)}%
                    </span>
                  </div>
                  <Bar pct={pct} label={`Anggaran ${nameOf(b.categoryId)}`} />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {left >= 0 ? `Sisa ${rupiah(left)}` : `Terlewati ${rupiah(-left)}`}
                    </p>
                    {canEdit && (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditing({ budget: b })} aria-label={`Ubah anggaran ${nameOf(b.categoryId)}`}>
                          <PencilSimple aria-hidden />
                          Ubah
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setRemoving(b)} aria-label={`Hapus anggaran ${nameOf(b.categoryId)}`}>
                          <Trash aria-hidden />
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {unbudgeted.length > 0 && (
          <section aria-labelledby="tanpa">
            <h2 id="tanpa" className="mb-2 text-sm font-semibold">Belum dianggarkan</h2>
            <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
              {unbudgeted.map((c) => (
                <li key={c.id} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                  <span className="min-w-0 truncate text-sm">{c.name}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-medium tabular-nums">{rupiah(c.total)}</span>
                    {canEdit && (
                      <Button variant="ghost" size="sm" onClick={() => setEditing({ categoryId: c.id })} aria-label={`Atur anggaran ${c.name}`}>
                        Atur
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground text-pretty">Pengeluaran {periodLabel.toLowerCase()} pada kategori yang belum punya anggaran.</p>
          </section>
        )}

        <p className="text-xs text-muted-foreground text-pretty">
          Yang dihitung hanya pengeluaran yang sudah disetujui. Anggaran bersifat peringatan, bukan penghalang: bendahara tetap bisa mencatat, dan layar catat menampilkan peringatan bila anggaran akan terlewati.
          {!canEdit && " Hanya Ketua DKM yang dapat mengubah anggaran."}
        </p>
      </div>

      {editing && <BudgetDialog key={editing.budget?.id ?? editing.categoryId ?? "baru"} initial={editing} defaultPeriod={period} onClose={() => setEditing(null)} />}

      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus anggaran {removing ? nameOf(removing.categoryId) : ""}?</AlertDialogTitle>
            <AlertDialogDescription>Transaksi tidak berubah. Peringatan untuk kategori ini berhenti. Penghapusan tercatat di audit trail.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const res = removing ? deleteBudget(removing.id) : null
                if (res && !res.ok) toast.error(res.error)
                else toast.success("Anggaran dihapus")
                setRemoving(null)
              }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function Bar({ pct, label }: { pct: number; label: string }) {
  const st = statusOf(pct)
  const shown = Math.min(100, Math.round(pct * 100))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={`${Math.round(pct * 100)} persen terpakai`}
      className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500 ease-(--ease-out-soft)", st.bar)} style={{ width: `${shown}%` }} />
    </div>
  )
}

function BudgetDialog({ initial, defaultPeriod, onClose }: { initial: { budget?: Budget; categoryId?: string }; defaultPeriod: Period; onClose: () => void }) {
  const { categories, budgets } = useDemo()
  const edit = initial.budget
  const [categoryId, setCategoryId] = useState(edit?.categoryId ?? initial.categoryId ?? "")
  const [period, setPeriod] = useState<Period>(edit?.period ?? defaultPeriod)
  const [digits, setDigits] = useState(edit ? String(edit.amount) : "")
  const [note, setNote] = useState("")
  const [error, setError] = useState("")

  const expenseCats = categories.filter((c) => c.type === "expense" && !c.archived)
  const taken = new Set(budgets.filter((b) => b.period === period && b.id !== edit?.id).map((b) => b.categoryId))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!categoryId) {
      setError("Pilih kategori pengeluaran.")
      return shakeInvalid()
    }
    const res = saveBudget({ id: edit?.id, categoryId, period, amount: Number(digits || 0) }, note)
    if (!res.ok) {
      setError(res.error)
      return shakeInvalid()
    }
    toast.success(edit ? "Anggaran diperbarui" : "Anggaran dibuat")
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{edit ? "Ubah anggaran" : "Tambah anggaran"}</DialogTitle>
            <DialogDescription>Batas pengeluaran untuk satu kategori. Perubahan tercatat di audit trail.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="b-kat">Kategori pengeluaran</Label>
            <SelectField id="b-kat" value={categoryId} disabled={!!edit} onChange={(e) => { setCategoryId(e.target.value); setError("") }} aria-invalid={error && !categoryId ? true : undefined}>
              <option value="" disabled>Pilih kategori</option>
              {expenseCats.map((c) => (
                <option key={c.id} value={c.id} disabled={taken.has(c.id)}>{c.name}{taken.has(c.id) ? " (sudah ada)" : ""}</option>
              ))}
            </SelectField>
          </div>
          <ChoiceGroup<Period>
            name="b-periode"
            legend="Periode"
            variant="segment"
            value={period}
            onChange={(p) => { setPeriod(p); setError("") }}
            options={[
              { value: "bulan", label: "Per bulan" },
              { value: "tahun", label: "Per tahun" },
            ]}
          />
          <div className="flex flex-col gap-2">
            <Label htmlFor="b-jumlah">Batas anggaran (Rp)</Label>
            <Input id="b-jumlah" inputMode="numeric" autoComplete="off" value={formatDigits(digits)} onChange={(e) => { setDigits(parseDigits(e.target.value)); setError("") }} className="tabular-nums" placeholder="1.000.000" aria-invalid={error && !!categoryId ? true : undefined} aria-describedby={error ? "b-error" : undefined} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="b-catatan">Catatan (opsional)</Label>
            <Textarea id="b-catatan" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: keputusan rapat pengurus" />
          </div>
          {error && <p id="b-error" role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
