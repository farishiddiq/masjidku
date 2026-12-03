"use client"

import { can } from "./permissions"
import { useSyncExternalStore } from "react"
import { ACCOUNTS, APPROVAL_THRESHOLD, CATEGORIES, DEMO_TODAY, FUNDS, USERS, buildSeed } from "./demo-data"
import { rupiah } from "./format"
import { accountBalance, fundBalance } from "./ledger"
import type { AuditEntry, DemoState, PaymentMethod, Role, Transaction, TxType } from "./types"

/**
 * Store demo di browser (localStorage). Pengganti sementara untuk Supabase:
 * setiap aksi di sini kelak menjadi RPC/transaksi database di server.
 */

const STORAGE_KEY = "masjidku-demo-v1"
const SEED = buildSeed()

let state: DemoState = SEED
let hydrated = false
const listeners = new Set<() => void>()

function read() {
  if (!hydrated && typeof window !== "undefined") {
    hydrated = true
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState
        if (parsed.version === SEED.version) state = parsed
      }
    } catch {
      // data rusak: abaikan dan pakai seed
    }
  }
  return state
}

function write(next: DemoState) {
  state = next
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // penyimpanan penuh / mode privat: tetap jalan di memori
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useDemo() {
  return useSyncExternalStore(subscribe, read, () => SEED)
}

function now() {
  const time = new Date().toTimeString().slice(0, 5)
  return `${DEMO_TODAY}T${time}`
}

function currentUser(s: DemoState) {
  return USERS[s.role]
}

function audit(s: DemoState, entry: Omit<AuditEntry, "id" | "at" | "user">): AuditEntry {
  return { id: `a${Date.now()}${Math.round(Math.random() * 1e4)}`, at: now(), user: currentUser(s), ...entry }
}

/* ------------------------------------------------------------------ */

export interface NewTransaction {
  type: TxType
  date: string
  amount: number
  accountId: string
  toAccountId?: string
  fundId?: string
  categoryId?: string
  method: PaymentMethod
  counterparty?: string
  description: string
  proofs: string[]
}

export type FieldErrors = Partial<Record<keyof NewTransaction, string>>

/** Validasi yang sama dipakai form (di klien) dan store (sebagai "server"). */
export function validateTransaction(input: NewTransaction, txs: Transaction[]): FieldErrors {
  const errors: FieldErrors = {}
  if (!input.amount || input.amount <= 0) errors.amount = "Isi nominal lebih dari Rp0."
  if (!input.date) errors.date = "Pilih tanggal transaksi."
  else if (input.date > DEMO_TODAY) errors.date = "Tanggal tidak boleh di masa depan."
  if (!input.accountId) {
    errors.accountId = input.type === "income" ? "Pilih kas atau rekening tujuan." : "Pilih kas atau rekening asal."
  }

  if (input.type === "transfer") {
    if (!input.toAccountId) errors.toAccountId = "Pilih kas atau rekening tujuan."
    else if (input.toAccountId === input.accountId) errors.toAccountId = "Tujuan harus berbeda dari kas asal."
    if (input.accountId && input.amount > 0 && !errors.toAccountId) {
      const available = accountBalance(txs, input.accountId)
      if (input.amount > available) errors.amount = `Saldo ${accountName(input.accountId)} hanya ${rupiah(available)}.`
    }
    return errors
  }

  if (!input.categoryId) errors.categoryId = "Pilih kategori."
  if (!input.fundId) errors.fundId = "Pilih jenis dana."

  if (input.type === "expense") {
    if (!input.description.trim()) errors.description = "Tulis keterangan singkat, misalnya barang yang dibeli."
    const fund = FUNDS.find((f) => f.id === input.fundId)
    if (fund?.restricted && input.categoryId && !fund.allowedCategories?.includes(input.categoryId)) {
      const allowed = fund.allowedCategories?.map((id) => CATEGORIES.find((c) => c.id === id)?.name).join(", ")
      errors.fundId = `${fund.name} hanya untuk: ${allowed}.`
    }
    if (input.amount > 0 && input.accountId && !errors.amount) {
      const available = accountBalance(txs, input.accountId)
      if (input.amount > available) errors.amount = `Saldo ${accountName(input.accountId)} hanya ${rupiah(available)}.`
    }
    if (input.amount > 0 && input.fundId && !errors.amount && !errors.fundId) {
      const available = fundBalance(txs, input.fundId)
      if (input.amount > available) errors.fundId = `Saldo ${fund?.name} hanya ${rupiah(available)}.`
    }
  }
  return errors
}

export function needsApproval(input: Pick<NewTransaction, "type" | "amount">) {
  return input.type === "expense" && input.amount >= APPROVAL_THRESHOLD
}

export function addTransaction(input: NewTransaction): { ok: true; tx: Transaction } | { ok: false; errors: FieldErrors } {
  const s = read()
  if (!can(s.role, "tulis")) return { ok: false, errors: { amount: "Peran Anda tidak dapat mencatat transaksi." } }
  const errors = validateTransaction(input, s.transactions)
  if (Object.keys(errors).length) return { ok: false, errors }

  const seq = s.seq + 1
  const prefix = input.type === "income" ? "PM" : input.type === "expense" ? "PK" : "TF"
  const ym = input.date.slice(2, 4) + input.date.slice(5, 7)
  const sameMonth = s.transactions.filter((t) => t.number.startsWith(`${prefix}-${ym}`)).length
  const tx: Transaction = {
    id: `t${seq}`,
    number: `${prefix}-${ym}-${String(sameMonth + 1).padStart(3, "0")}`,
    date: input.date,
    type: input.type,
    amount: input.amount,
    accountId: input.accountId,
    toAccountId: input.type === "transfer" ? input.toAccountId : undefined,
    fundId: input.type === "transfer" ? undefined : input.fundId,
    categoryId: input.type === "transfer" ? undefined : input.categoryId,
    description: input.description.trim() || defaultDescription(input),
    counterparty: input.counterparty?.trim() || undefined,
    method: input.method,
    status: needsApproval(input) ? "menunggu" : "disetujui",
    proofs: input.proofs,
    createdBy: currentUser(s),
    createdAt: now(),
    visibility: "publik",
  }
  const entry = audit(s, {
    action: tx.status === "menunggu" ? "Mengajukan pengeluaran" : tx.type === "transfer" ? "Melakukan transfer" : "Membuat transaksi",
    txId: tx.id,
    after: `${tx.description} · ${rupiah(tx.amount)}`,
  })
  write({ ...s, seq, transactions: [...s.transactions, tx], audit: [entry, ...s.audit] })
  return { ok: true, tx }
}

function defaultDescription(input: NewTransaction) {
  if (input.type === "transfer") return `Transfer ${accountName(input.accountId)} ke ${accountName(input.toAccountId ?? "")}`
  return CATEGORIES.find((c) => c.id === input.categoryId)?.name ?? "Transaksi"
}

function updateTx(id: string, patch: (t: Transaction) => Transaction, entry: Omit<AuditEntry, "id" | "at" | "user">) {
  const s = read()
  write({
    ...s,
    transactions: s.transactions.map((t) => (t.id === id ? patch(t) : t)),
    audit: [audit(s, { ...entry, txId: id }), ...s.audit],
  })
}

export function approveTransaction(id: string) {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx || !can(s.role, "setujui") || tx.status !== "menunggu") return
  updateTx(id, (t) => ({ ...t, status: "disetujui" }), {
    action: "Menyetujui pengeluaran", before: "Menunggu persetujuan", after: "Disetujui",
  })
}

export function rejectTransaction(id: string, reason: string) {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx || !can(s.role, "setujui") || tx.status !== "menunggu") return
  updateTx(id, (t) => ({ ...t, status: "ditolak" }), {
    action: "Menolak pengeluaran", before: "Menunggu persetujuan", after: "Ditolak", reason,
  })
}

export function cancelTransaction(id: string, reason: string) {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx || !can(s.role, "tulis") || tx.status === "dibatalkan") return
  updateTx(id, (t) => ({ ...t, status: "dibatalkan" }), {
    action: "Membatalkan transaksi", before: statusLabel(tx.status), after: "Dibatalkan", reason,
  })
}

export function correctTransaction(id: string, amount: number, reason: string) {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx || !can(s.role, "tulis") || amount <= 0 || amount === tx.amount) return
  updateTx(id, (t) => ({ ...t, amount, corrected: true }), {
    action: "Mengoreksi nominal transaksi", before: rupiah(tx.amount), after: rupiah(amount), reason,
  })
}

export function attachProof(id: string, fileName: string) {
  if (!can(read().role, "tulis")) return
  updateTx(id, (t) => ({ ...t, proofs: [...t.proofs, fileName] }), {
    action: "Melampirkan bukti transaksi", after: fileName,
  })
}

export function reconcile(accountId: string, actualBalance: number, reason: string) {
  const s = read()
  if (!can(s.role, "tulis")) return
  const systemBalance = accountBalance(s.transactions, accountId)
  const diff = actualBalance - systemBalance
  const rec = {
    id: `r${Date.now()}`, accountId, at: now(), systemBalance, actualBalance, reason, user: currentUser(s),
  }
  write({
    ...s,
    reconciliations: [rec, ...s.reconciliations],
    audit: [
      audit(s, {
        action: `Rekonsiliasi ${accountName(accountId)}`,
        before: `Sistem ${rupiah(systemBalance)}`,
        after: diff === 0 ? "Sesuai, tanpa selisih" : `Aktual ${rupiah(actualBalance)} (selisih ${rupiah(diff)})`,
        reason: reason || undefined,
      }),
      ...s.audit,
    ],
  })
}

export function setRole(role: Role) {
  const s = read()
  if (s.role === role) return
  write({ ...s, role })
}

export function resetDemo() {
  write(buildSeed())
}

/* ------------------------------------------------------------------ */

export function accountName(id: string) {
  return ACCOUNTS.find((a) => a.id === id)?.name ?? "—"
}
export function fundName(id?: string) {
  return FUNDS.find((f) => f.id === id)?.name ?? "—"
}
export function categoryName(id?: string) {
  return CATEGORIES.find((c) => c.id === id)?.name ?? "—"
}
export function statusLabel(status: Transaction["status"]) {
  return { disetujui: "Disetujui", menunggu: "Menunggu persetujuan", ditolak: "Ditolak", dibatalkan: "Dibatalkan" }[status]
}
