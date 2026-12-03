import { ACCOUNTS, CATEGORIES, FUNDS } from "./demo-data"
import type { Account, Category, Fund, Transaction } from "./types"

/**
 * Data induk (kas, dana, kategori) milik store. Store memanggil setMaster setiap kali state berubah,
 * sehingga fungsi hitung di bawah tetap berupa fungsi murni atas daftar transaksi.
 */
const master: { accounts: Account[]; funds: Fund[]; categories: Category[] } = {
  accounts: ACCOUNTS,
  funds: FUNDS,
  categories: CATEGORIES,
}
export function setMaster(next: { accounts: Account[]; funds: Fund[]; categories: Category[] }) {
  master.accounts = next.accounts
  master.funds = next.funds
  master.categories = next.categories
}

/**
 * Saldo SELALU dihitung dari mutasi transaksi yang sah (status "disetujui"),
 * tidak pernah disimpan lalu ditimpa. Pengajuan, penolakan, dan pembatalan
 * tidak mengubah saldo. Transfer hanya memindahkan saldo antar kas.
 */

export const isPosted = (t: Transaction) => t.status === "disetujui"

type Range = { from?: string; to?: string }
const inRange = (date: string, { from, to }: Range) => (!from || date >= from) && (!to || date <= to)

export function accountBalance(txs: Transaction[], accountId: string, upTo?: string) {
  const opening = master.accounts.find((a) => a.id === accountId)?.opening ?? 0
  return txs.reduce((sum, t) => {
    if (!isPosted(t) || (upTo && t.date > upTo)) return sum
    if (t.type === "income" && t.accountId === accountId) return sum + t.amount
    if (t.type === "expense" && t.accountId === accountId) return sum - t.amount
    if (t.type === "transfer") {
      if (t.accountId === accountId) return sum - t.amount
      if (t.toAccountId === accountId) return sum + t.amount
    }
    return sum
  }, opening)
}

export function fundBalance(txs: Transaction[], fundId: string, upTo?: string) {
  const opening = master.funds.find((f) => f.id === fundId)?.opening ?? 0
  return txs.reduce((sum, t) => {
    if (!isPosted(t) || t.fundId !== fundId || (upTo && t.date > upTo)) return sum
    if (t.type === "income") return sum + t.amount
    if (t.type === "expense") return sum - t.amount
    return sum
  }, opening)
}

export function totalBalance(txs: Transaction[], upTo?: string) {
  return master.accounts.reduce((sum, a) => sum + accountBalance(txs, a.id, upTo), 0)
}

export function flows(txs: Transaction[], range: Range) {
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (!isPosted(t) || !inRange(t.date, range)) continue
    if (t.type === "income") income += t.amount
    if (t.type === "expense") expense += t.amount
  }
  return { income, expense, net: income - expense }
}

export function byCategory(txs: Transaction[], type: "income" | "expense", range: Range, fundId?: string) {
  const totals = new Map<string, number>()
  for (const t of txs) {
    if (!isPosted(t) || t.type !== type || !inRange(t.date, range) || !t.categoryId) continue
    if (fundId && t.fundId !== fundId) continue
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amount)
  }
  return [...totals.entries()]
    .map(([id, total]) => ({ id, name: master.categories.find((c) => c.id === id)?.name ?? id, total }))
    .sort((a, b) => b.total - a.total)
}

export function fundMovement(txs: Transaction[], fundId: string, range: { from: string; to: string }) {
  const dayBefore = prevDay(range.from)
  const opening = fundBalance(txs, fundId, dayBefore)
  let income = 0
  let expense = 0
  for (const t of txs) {
    if (!isPosted(t) || t.fundId !== fundId || !inRange(t.date, range)) continue
    if (t.type === "income") income += t.amount
    if (t.type === "expense") expense += t.amount
  }
  return { opening, income, expense, closing: opening + income - expense }
}

export function accountMovement(txs: Transaction[], accountId: string, range: { from: string; to: string }) {
  const opening = accountBalance(txs, accountId, prevDay(range.from))
  let income = 0, expense = 0, transferIn = 0, transferOut = 0
  for (const t of txs) {
    if (!isPosted(t) || !inRange(t.date, range)) continue
    if (t.type === "income" && t.accountId === accountId) income += t.amount
    if (t.type === "expense" && t.accountId === accountId) expense += t.amount
    if (t.type === "transfer" && t.accountId === accountId) transferOut += t.amount
    if (t.type === "transfer" && t.toAccountId === accountId) transferIn += t.amount
  }
  return { opening, income, expense, transferIn, transferOut, closing: opening + income - expense + transferIn - transferOut }
}

export function monthRange(key: string) {
  const [y, m] = key.split("-").map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, "0")}` }
}

export function yearRange(year: number) {
  return { from: `${year}-01-01`, to: `${year}-12-31` }
}

export function prevDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d - 1))
  return date.toISOString().slice(0, 10)
}

export function addDays(iso: string, delta: number) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
}

export function needsProof(t: Transaction) {
  return t.type === "expense" && !t.imported && t.proofs.length === 0 && t.status !== "dibatalkan" && t.status !== "ditolak"
}

/* ------------------------------------------------------------------ */
/* Anggaran                                                            */
/* ------------------------------------------------------------------ */

/** Rentang yang dipakai anggaran `period` pada tanggal `onDate`: bulan itu, atau tahun itu sampai tanggal tersebut. */
export function budgetRange(period: "bulan" | "tahun", onDate: string) {
  return period === "bulan" ? monthRange(onDate.slice(0, 7)) : { from: `${onDate.slice(0, 4)}-01-01`, to: `${onDate.slice(0, 4)}-12-31` }
}

/** Pengeluaran disetujui pada kategori tersebut dalam periode anggaran yang memuat `onDate`. */
export function budgetSpent(txs: Transaction[], categoryId: string, period: "bulan" | "tahun", onDate: string) {
  const range = budgetRange(period, onDate)
  return txs.reduce((sum, t) => {
    if (!isPosted(t) || t.type !== "expense" || t.categoryId !== categoryId || !inRange(t.date, range)) return sum
    return sum + t.amount
  }, 0)
}
