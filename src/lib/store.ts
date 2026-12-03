"use client"

import { can, ROLE_INFO } from "./permissions"
import { useSyncExternalStore } from "react"
import { DEFAULT_MOSQUE_ID, DEMO_TODAY, buildBlankMosque, buildSeed, migrateState } from "./demo-data"
import { rupiah } from "./format"
import { accountBalance, fundBalance, setMaster } from "./ledger"
import type { Account, AuditEntry, Budget, Category, DemoState, Fund, Member, MosqueProfile, PaymentMethod, Proof, Role, Settings, Transaction, TxType, Visibility } from "./types"
import {
  type Credential, getRegistry, hashPassword, loadMosque, newSalt, normalizeEmail, patchRegistry, resetWorkspaceStorage, saveMosque,
} from "./workspace"

/**
 * Store demo di browser (localStorage). Pengganti sementara untuk Supabase:
 * setiap aksi di sini kelak menjadi RPC/transaksi database di server.
 * `state` adalah data SATU masjid (masjid aktif); pindah masjid = memuat state lain, jadi data tidak bercampur.
 */

const SEED = buildSeed()

let state: DemoState = SEED
let hydrated = false
setMaster(SEED)
const listeners = new Set<() => void>()

/** Peran dan id pengguna mengikuti sesi masuk + keanggotaan pada masjid ini. */
function bindSession(s: DemoState): DemoState {
  const userId = getRegistry().sessionUserId
  const member = userId ? s.members.find((m) => m.id === userId && m.active) : undefined
  const role: Role = member?.role ?? "pengurus"
  const id = member?.id ?? ""
  return s.role === role && s.userId === id ? s : { ...s, role, userId: id }
}

function read() {
  if (!hydrated && typeof window !== "undefined") {
    hydrated = true
    const reg = getRegistry()
    state = bindSession(loadMosque(reg.activeMosqueId) ?? buildSeed())
    setMaster(state)
  }
  return state
}

/**
 * Membaca state yang sedang aktif TANPA memicu hidrasi dari localStorage.
 * Dipakai fungsi pembantu yang dipanggil saat render: hidrasi hanya boleh terjadi lewat
 * useDemo() (setelah hidrasi React), supaya HTML server dan render pertama klien sama.
 */
function peek() {
  return state
}

function write(next: DemoState) {
  state = next
  setMaster(next)
  saveMosque(getRegistry().activeMosqueId, next)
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

/** "Ahmad · Bendahara" — nama + peran, dipakai untuk audit trail dan kolom "dicatat oleh". */
function currentUser(s: DemoState) {
  const name = s.members.find((m) => m.id === s.userId)?.name ?? "Pengguna"
  return `${name} · ${ROLE_INFO[s.role].label}`
}

/** Anggota yang sedang masuk pada masjid aktif (null bila belum masuk). */
export function meOf(s: DemoState): Member | null {
  return s.members.find((m) => m.id === s.userId && m.active) ?? null
}

/** Nama untuk kolom tanda tangan laporan: bendahara dan ketua pertama yang aktif. */
export function signatories(s: DemoState) {
  const first = (role: Role) => s.members.find((m) => m.role === role && m.active)?.name ?? ""
  return { bendahara: first("bendahara"), ketua: first("ketua"), inspector: s.profile.inspector?.trim() ?? "" }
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
  proofs: Proof[]
  visibility?: Visibility
}

export type FieldErrors = Partial<Record<keyof NewTransaction, string>>

/** Validasi yang sama dipakai form (di klien) dan store (sebagai "server"). */
export function validateTransaction(input: NewTransaction, txs: Transaction[], opts?: { skipBalance?: boolean }): FieldErrors {
  const errors: FieldErrors = {}
  const skipBalance = opts?.skipBalance === true
  const { funds, categories, accounts } = read()
  if (!input.amount || !(input.amount > 0)) errors.amount = "Isi nominal lebih dari Rp0."
  else if (!Number.isSafeInteger(input.amount)) errors.amount = "Nominal harus berupa bilangan rupiah bulat."
  if (!input.date) errors.date = "Pilih tanggal transaksi."
  else if (input.date > DEMO_TODAY) errors.date = "Tanggal tidak boleh di masa depan."
  if (!input.accountId) {
    errors.accountId = input.type === "income" ? "Pilih kas atau rekening tujuan." : "Pilih kas atau rekening asal."
  } else if (!accounts.some((a) => a.id === input.accountId && !a.archived)) {
    errors.accountId = "Kas atau rekening tidak ditemukan atau sudah diarsipkan."
  }

  if (input.type === "transfer") {
    if (!input.toAccountId) errors.toAccountId = "Pilih kas atau rekening tujuan."
    else if (!accounts.some((a) => a.id === input.toAccountId && !a.archived)) errors.toAccountId = "Kas atau rekening tujuan tidak ditemukan atau sudah diarsipkan."
    else if (input.toAccountId === input.accountId) errors.toAccountId = "Tujuan harus berbeda dari kas asal."
    if (!skipBalance && input.accountId && input.amount > 0 && !errors.toAccountId) {
      const available = accountBalance(txs, input.accountId)
      if (input.amount > available) errors.amount = `Saldo ${accountName(input.accountId)} hanya ${rupiah(available)}.`
    }
    return errors
  }

  if (!input.categoryId) errors.categoryId = "Pilih kategori."
  else {
    const cat = categories.find((c) => c.id === input.categoryId)
    if (!cat || cat.archived) errors.categoryId = "Kategori tidak ditemukan atau sudah diarsipkan."
    else if (cat.type !== input.type) errors.categoryId = `Kategori ini untuk ${cat.type === "income" ? "pemasukan" : "pengeluaran"}, bukan ${input.type === "income" ? "pemasukan" : "pengeluaran"}.`
  }
  if (!input.fundId) errors.fundId = "Pilih jenis dana."
  else if (!funds.some((f) => f.id === input.fundId)) errors.fundId = "Jenis dana tidak ditemukan."
  else if (funds.find((f) => f.id === input.fundId)?.archived) errors.fundId = `${funds.find((f) => f.id === input.fundId)?.name} sudah diarsipkan.`

  if (input.type === "expense") {
    if (!input.description.trim()) errors.description = "Tulis keterangan singkat, misalnya barang yang dibeli."
    const fund = funds.find((f) => f.id === input.fundId)
    if (fund?.archived) errors.fundId = `${fund.name} sudah diarsipkan.`
    else if (fund?.restricted && input.categoryId && !fund.allowedCategories?.includes(input.categoryId)) {
      const allowed = fund.allowedCategories?.map((id) => categories.find((c) => c.id === id)?.name).join(", ")
      errors.fundId = allowed
        ? `${fund.name} hanya untuk: ${allowed}.`
        : `Belum ada kategori yang diizinkan untuk ${fund.name}. Atur di Kas & Dana.`
    }
    if (!skipBalance && input.amount > 0 && input.accountId && !errors.amount) {
      const available = accountBalance(txs, input.accountId)
      if (input.amount > available) errors.amount = `Saldo ${accountName(input.accountId)} hanya ${rupiah(available)}.`
    }
    if (!skipBalance && input.amount > 0 && input.fundId && !errors.amount && !errors.fundId) {
      const available = fundBalance(txs, input.fundId)
      if (input.amount > available) errors.fundId = `Saldo ${fund?.name} hanya ${rupiah(available)}.`
    }
  }
  return errors
}

export function needsApproval(input: Pick<NewTransaction, "type" | "amount">) {
  return input.type === "expense" && input.amount >= peek().settings.approvalThreshold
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
    visibility: input.visibility ?? "samar",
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
  return read().categories.find((c) => c.id === input.categoryId)?.name ?? "Transaksi"
}

function updateTx(id: string, patch: (t: Transaction) => Transaction, entry: Omit<AuditEntry, "id" | "at" | "user">) {
  const s = read()
  write({
    ...s,
    transactions: s.transactions.map((t) => (t.id === id ? patch(t) : t)),
    audit: [audit(s, { ...entry, txId: id }), ...s.audit],
  })
}

/**
 * Setelah perubahan, kas dan dana yang tersentuh transaksi ini tidak boleh bersaldo negatif.
 * Saldo dihitung hanya dari transaksi "disetujui", jadi beberapa pengajuan yang masing-masing
 * cukup saat diajukan bisa saling menghabiskan saldo; pengecekan ulang ini menutup celah itu.
 */
function negativeBalanceError(next: Transaction[], tx: Transaction): string | null {
  const { accounts, funds } = read()
  for (const accId of [tx.accountId, tx.toAccountId]) {
    if (!accId) continue
    const bal = accountBalance(next, accId)
    if (bal < 0) return `Saldo ${accounts.find((a) => a.id === accId)?.name ?? accId} akan menjadi ${rupiah(bal)}.`
  }
  if (tx.fundId) {
    const bal = fundBalance(next, tx.fundId)
    if (bal < 0) return `Saldo ${funds.find((f) => f.id === tx.fundId)?.name ?? tx.fundId} akan menjadi ${rupiah(bal)}.`
  }
  return null
}

/** Daftar transaksi andaikan `id` diganti oleh hasil `patch`. */
function withPatched(txs: Transaction[], id: string, patch: (t: Transaction) => Transaction) {
  return txs.map((t) => (t.id === id ? patch(t) : t))
}

/** Alasan pengajuan belum bisa disetujui, atau null jika boleh. Dipakai UI sebelum memulai animasi. */
export function approvalBlocker(id: string): string | null {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx) return "Pengajuan tidak ditemukan."
  if (!can(s.role, "setujui")) return "Hanya Ketua DKM yang dapat menyetujui."
  if (tx.status !== "menunggu") return "Pengajuan ini sudah diputuskan."
  const blocked = negativeBalanceError(withPatched(s.transactions, id, (t) => ({ ...t, status: "disetujui" })), tx)
  return blocked ? `${blocked} Tolak pengajuan ini atau tambah saldo dulu.` : null
}

export function approveTransaction(id: string): Result {
  const blocker = approvalBlocker(id)
  if (blocker) return fail(blocker)
  updateTx(id, (t) => ({ ...t, status: "disetujui" }), {
    action: "Menyetujui pengeluaran", before: "Menunggu persetujuan", after: "Disetujui",
  })
  return { ok: true }
}

export function rejectTransaction(id: string, reason: string) {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx || !can(s.role, "setujui") || tx.status !== "menunggu") return
  updateTx(id, (t) => ({ ...t, status: "ditolak" }), {
    action: "Menolak pengeluaran", before: "Menunggu persetujuan", after: "Ditolak", reason,
  })
}

export function cancelTransaction(id: string, reason: string): Result {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx) return fail("Transaksi tidak ditemukan.")
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat membatalkan transaksi.")
  if (tx.status === "dibatalkan") return fail("Transaksi sudah dibatalkan.")
  if (tx.status === "ditolak") return fail("Transaksi yang ditolak tidak perlu dibatalkan.")
  const blocked = tx.status === "disetujui" ? negativeBalanceError(withPatched(s.transactions, id, (t) => ({ ...t, status: "dibatalkan" })), tx) : null
  if (blocked) return fail(`Tidak bisa dibatalkan, uangnya sudah terpakai. ${blocked}`)
  updateTx(id, (t) => ({ ...t, status: "dibatalkan" }), {
    action: "Membatalkan transaksi", before: statusLabel(tx.status), after: "Dibatalkan", reason,
  })
  return { ok: true }
}

export function correctTransaction(id: string, amount: number, reason: string): Result {
  const s = read()
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx) return fail("Transaksi tidak ditemukan.")
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengoreksi transaksi.")
  if (tx.status === "dibatalkan" || tx.status === "ditolak") return fail("Transaksi yang sudah dibatalkan atau ditolak tidak dapat dikoreksi.")
  if (!Number.isSafeInteger(amount) || amount <= 0) return fail("Isi nominal rupiah bulat lebih dari Rp0.")
  if (amount === tx.amount) return fail("Nominal sama dengan sebelumnya.")
  const { approvalThreshold } = s.settings
  if (tx.type === "expense" && tx.status === "disetujui" && tx.amount < approvalThreshold && amount >= approvalThreshold) {
    return fail(`Nominal ${rupiah(amount)} melewati batas persetujuan ${rupiah(approvalThreshold)}. Batalkan transaksi ini lalu ajukan pengeluaran baru.`)
  }
  const blocked = tx.status === "disetujui" ? negativeBalanceError(withPatched(s.transactions, id, (t) => ({ ...t, amount })), tx) : null
  if (blocked) return fail(`Koreksi ditolak. ${blocked}`)
  updateTx(id, (t) => ({ ...t, amount, corrected: true }), {
    action: "Mengoreksi nominal transaksi", before: rupiah(tx.amount), after: rupiah(amount), reason,
  })
  return { ok: true }
}

export function attachProofs(id: string, proofs: Proof[]) {
  if (!proofs.length || !can(read().role, "tulis")) return
  updateTx(id, (t) => ({ ...t, proofs: [...t.proofs, ...proofs] }), {
    action: "Melampirkan bukti transaksi", after: proofs.map((p) => p.name).join(", "),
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

/* ------------------------------------------------------------------ */
/* Akun, sesi, dan banyak masjid (workspace)                           */
/* ------------------------------------------------------------------ */

/** Data satu masjid dari penyimpanan; masjid bawaan yang belum pernah diubah dibuat dari seed. */
function stateOf(mosqueId: string): DemoState | null {
  // write() selalu menyimpan, jadi penyimpanan adalah sumber kebenaran untuk masjid mana pun
  return loadMosque(mosqueId) ?? (mosqueId === DEFAULT_MOSQUE_ID ? buildSeed() : null)
}

/** Menjadikan masjid `id` sebagai masjid aktif di memori (sesi dibaca dari registry). */
function loadActive(id: string) {
  hydrated = true
  state = bindSession(stateOf(id) ?? buildSeed())
  setMaster(state)
  listeners.forEach((l) => l())
}

let failedLogins = 0
let lockedUntil = 0

export function login(email: string, password: string): Result {
  if (Date.now() < lockedUntil) return fail("Terlalu banyak percobaan. Coba lagi sebentar lagi.")
  const reg = getRegistry()
  const cred = reg.credentials.find((c) => c.email === normalizeEmail(email))
  if (!cred || cred.hash !== hashPassword(password, cred.salt)) {
    if (++failedLogins >= 5) {
      failedLogins = 0
      lockedUntil = Date.now() + 30_000
      return fail("Terlalu banyak percobaan. Coba lagi 30 detik lagi.")
    }
    return fail("Email atau kata sandi salah.")
  }
  failedLogins = 0
  const mine = reg.mosques.filter((m) => stateOf(m.id)?.members.some((mb) => mb.id === cred.userId && mb.active))
  if (!mine.length) return fail("Akun ini tidak aktif di masjid mana pun. Hubungi Ketua DKM.")
  const target = mine.find((m) => m.id === reg.activeMosqueId) ?? mine[0]
  patchRegistry({ sessionUserId: cred.userId, activeMosqueId: target.id })
  loadActive(target.id)
  return { ok: true }
}

export function logout() {
  patchRegistry({ sessionUserId: null })
  loadActive(getRegistry().activeMosqueId)
}

/** Masjid tempat pengguna yang sedang masuk menjadi anggota aktif. */
export function myMosques() {
  const reg = getRegistry()
  const me = reg.sessionUserId
  if (!me) return []
  return reg.mosques.filter((m) => stateOf(m.id)?.members.some((mb) => mb.id === me && mb.active))
}

export function switchMosque(id: string): Result {
  const reg = getRegistry()
  if (!reg.sessionUserId) return fail("Masuk dulu.")
  if (!myMosques().some((m) => m.id === id)) return fail("Anda bukan anggota aktif masjid itu.")
  patchRegistry({ activeMosqueId: id })
  loadActive(id)
  return { ok: true }
}

export function createMosque(input: { name: string; address: string }): Result {
  const s = read()
  const me = meOf(s)
  if (!me) return fail("Masuk dulu.")
  const name = input.name.trim()
  if (!name) return fail("Isi nama masjid.")
  const reg = getRegistry()
  const id = slug(name, reg.mosques.map((m) => m.id))
  const owner: Member = { id: me.id, name: me.name, email: me.email, role: "ketua", active: true, joinedAt: DEMO_TODAY }
  const fresh = buildBlankMosque({ name, address: input.address.trim() }, owner)
  fresh.audit = [{ id: `a${Date.now()}`, at: now(), user: `${me.name} · ${ROLE_INFO.ketua.label}`, action: "Membuat masjid", after: name }]
  saveMosque(id, fresh)
  patchRegistry({ mosques: [...reg.mosques, { id, name }], activeMosqueId: id })
  loadActive(id)
  return { ok: true }
}

/** Menghapus seluruh data di perangkat ini dan kembali ke data demo awal (keluar dari akun). */
export function resetDemo() {
  resetWorkspaceStorage()
  loadActive(getRegistry().activeMosqueId)
}

const MIN_PASSWORD = 8
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function changeOwnPassword(current: string, next: string): Result {
  const s = read()
  const reg = getRegistry()
  const cred = reg.credentials.find((c) => c.userId === s.userId)
  if (!cred) return fail("Akun tidak ditemukan.")
  if (cred.hash !== hashPassword(current, cred.salt)) return fail("Kata sandi saat ini salah.")
  if (next.length < MIN_PASSWORD) return fail(`Kata sandi baru minimal ${MIN_PASSWORD} karakter.`)
  if (next === current) return fail("Kata sandi baru harus berbeda.")
  const salt = newSalt()
  patchRegistry({ credentials: reg.credentials.map((c) => (c.userId === s.userId ? { ...c, salt, hash: hashPassword(next, salt) } : c)) })
  write({ ...s, audit: [audit(s, { action: "Mengubah kata sandi akun" }), ...s.audit] })
  return { ok: true }
}

/* ------------------------------------------------------------------ */
/* Anggota pengurus (hanya Ketua DKM)                                  */
/* ------------------------------------------------------------------ */

export interface NewMember { name: string; email: string; role: Role; password: string }

export function addMember(input: NewMember): Result {
  const s = read()
  if (!can(s.role, "pengurus")) return fail("Hanya Ketua DKM yang dapat mengelola pengurus.")
  const name = input.name.trim()
  const email = normalizeEmail(input.email)
  if (!name) return fail("Isi nama pengurus.")
  if (!EMAIL_RE.test(email)) return fail("Isi alamat email yang valid.")
  if (s.members.some((m) => m.email === email)) return fail("Email itu sudah terdaftar di masjid ini.")
  const reg = getRegistry()
  let cred: Credential | undefined = reg.credentials.find((c) => c.email === email)
  if (!cred) {
    if (input.password.length < MIN_PASSWORD) return fail(`Kata sandi sementara minimal ${MIN_PASSWORD} karakter.`)
    const salt = newSalt()
    cred = { userId: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, email, salt, hash: hashPassword(input.password, salt) }
    patchRegistry({ credentials: [...reg.credentials, cred] })
  }
  const member: Member = { id: cred.userId, name, email, role: input.role, active: true, joinedAt: DEMO_TODAY }
  write({
    ...s, members: [...s.members, member],
    audit: [audit(s, { action: "Menambah pengurus", after: `${name} · ${ROLE_INFO[input.role].label}` }), ...s.audit],
  })
  return { ok: true }
}

function memberGuard(id: string): { s: DemoState; target: Member } | string {
  const s = read()
  if (!can(s.role, "pengurus")) return "Hanya Ketua DKM yang dapat mengelola pengurus."
  const target = s.members.find((m) => m.id === id)
  if (!target) return "Pengurus tidak ditemukan."
  if (target.id === s.userId) return "Anda tidak dapat mengubah akun Anda sendiri di sini."
  return { s, target }
}

export function setMemberRole(id: string, role: Role): Result {
  const g = memberGuard(id)
  if (typeof g === "string") return fail(g)
  const { s, target } = g
  if (target.role === role) return fail("Peran sama dengan sebelumnya.")
  write({
    ...s, members: s.members.map((m) => (m.id === id ? { ...m, role } : m)),
    audit: [audit(s, { action: "Mengubah hak akses", before: `${target.name} · ${ROLE_INFO[target.role].label}`, after: `${target.name} · ${ROLE_INFO[role].label}` }), ...s.audit],
  })
  return { ok: true }
}

export function setMemberActive(id: string, active: boolean): Result {
  const g = memberGuard(id)
  if (typeof g === "string") return fail(g)
  const { s, target } = g
  if (target.active === active) return fail("Status sama dengan sebelumnya.")
  write({
    ...s, members: s.members.map((m) => (m.id === id ? { ...m, active } : m)),
    audit: [audit(s, { action: "Mengubah hak akses", before: `${target.name}: ${target.active ? "aktif" : "nonaktif"}`, after: `${target.name}: ${active ? "aktif" : "nonaktif"}` }), ...s.audit],
  })
  return { ok: true }
}

export function resetMemberPassword(id: string, password: string): Result {
  const g = memberGuard(id)
  if (typeof g === "string") return fail(g)
  const { s, target } = g
  if (password.length < MIN_PASSWORD) return fail(`Kata sandi sementara minimal ${MIN_PASSWORD} karakter.`)
  const reg = getRegistry()
  if (!reg.credentials.some((c) => c.userId === id)) return fail("Akun belum punya kredensial masuk.")
  const salt = newSalt()
  patchRegistry({ credentials: reg.credentials.map((c) => (c.userId === id ? { ...c, salt, hash: hashPassword(password, salt) } : c)) })
  write({ ...s, audit: [audit(s, { action: "Mengatur ulang kata sandi pengurus", after: target.name }), ...s.audit] })
  return { ok: true }
}

/* ------------------------------------------------------------------ */
/* Profil masjid                                                       */
/* ------------------------------------------------------------------ */

export function updateProfile(patch: Partial<MosqueProfile>): Result {
  const s = read()
  if (!can(s.role, "pengaturan")) return fail("Hanya Ketua DKM yang dapat mengubah profil masjid.")
  const next: MosqueProfile = { ...s.profile, ...patch }
  next.name = next.name.trim()
  next.address = next.address.trim()
  next.phone = next.phone?.trim() || undefined
  next.inspector = next.inspector?.trim() || undefined
  if (!next.name) return fail("Isi nama masjid.")
  if (!next.address) return fail("Isi alamat masjid.")
  const labels: [keyof MosqueProfile, string][] = [["name", "Nama"], ["address", "Alamat"], ["phone", "Telepon"], ["inspector", "Pemeriksa"]]
  const changed = labels.filter(([k]) => (next[k] ?? "") !== (s.profile[k] ?? ""))
  const logoChanged = (next.logo ?? "") !== (s.profile.logo ?? "")
  if (!changed.length && !logoChanged) return fail("Tidak ada yang berubah.")
  const before = changed.map(([k, l]) => `${l}: ${s.profile[k] || "—"}`)
  const after = changed.map(([k, l]) => `${l}: ${next[k] || "—"}`)
  if (logoChanged) {
    before.push(`Logo: ${s.profile.logo ? "ada" : "belum ada"}`)
    after.push(`Logo: ${next.logo ? "diganti" : "dihapus"}`)
  }
  write({ ...s, profile: next, audit: [audit(s, { action: "Mengubah profil masjid", before: before.join("; "), after: after.join("; ") }), ...s.audit] })
  if (next.name !== s.profile.name) {
    const reg = getRegistry()
    patchRegistry({ mosques: reg.mosques.map((m) => (m.id === reg.activeMosqueId ? { ...m, name: next.name } : m)) })
  }
  return { ok: true }
}

/* ------------------------------------------------------------------ */
/* Anggaran                                                            */
/* ------------------------------------------------------------------ */

const PERIOD_LABEL: Record<Budget["period"], string> = { bulan: "per bulan", tahun: "per tahun" }

export function saveBudget(input: { id?: string; categoryId: string; period: Budget["period"]; amount: number }, note?: string): Result {
  const s = read()
  if (!can(s.role, "pengaturan")) return fail("Hanya Ketua DKM yang dapat mengatur anggaran.")
  const cat = s.categories.find((c) => c.id === input.categoryId)
  if (!cat || cat.type !== "expense") return fail("Pilih kategori pengeluaran.")
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return fail("Isi anggaran dalam rupiah bulat lebih dari Rp0.")
  if (s.budgets.some((b) => b.id !== input.id && b.categoryId === input.categoryId && b.period === input.period)) {
    return fail(`Anggaran ${cat.name} ${PERIOD_LABEL[input.period]} sudah ada. Ubah yang sudah ada.`)
  }
  const existing = input.id ? s.budgets.find((b) => b.id === input.id) : undefined
  const budget: Budget = { id: existing?.id ?? `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, categoryId: input.categoryId, period: input.period, amount: input.amount }
  write({
    ...s, budgets: existing ? s.budgets.map((b) => (b.id === existing.id ? budget : b)) : [...s.budgets, budget],
    audit: [audit(s, {
      action: existing ? "Mengubah anggaran" : "Membuat anggaran",
      before: existing ? `${cat.name} ${PERIOD_LABEL[existing.period]}: ${rupiah(existing.amount)}` : undefined,
      after: `${cat.name} ${PERIOD_LABEL[budget.period]}: ${rupiah(budget.amount)}`,
      reason: note?.trim() || undefined,
    }), ...s.audit],
  })
  return { ok: true }
}

export function deleteBudget(id: string, note?: string): Result {
  const s = read()
  if (!can(s.role, "pengaturan")) return fail("Hanya Ketua DKM yang dapat mengatur anggaran.")
  const b = s.budgets.find((x) => x.id === id)
  if (!b) return fail("Anggaran tidak ditemukan.")
  write({
    ...s, budgets: s.budgets.filter((x) => x.id !== id),
    audit: [audit(s, { action: "Menghapus anggaran", before: `${categoryName(b.categoryId)} ${PERIOD_LABEL[b.period]}: ${rupiah(b.amount)}`, reason: note?.trim() || undefined }), ...s.audit],
  })
  return { ok: true }
}

/* ------------------------------------------------------------------ */
/* Impor transaksi lama (Excel / CSV)                                  */
/* ------------------------------------------------------------------ */

/**
 * Baris impor sudah dibersihkan dan divalidasi UI, tetapi divalidasi ulang di sini seperti di server.
 * Transaksi impor adalah catatan historis: langsung "disetujui", ditandai `imported`, tanpa bukti wajib.
 * Saldo akhir kas dan dana tidak boleh negatif; selebihnya aturan yang sama dengan pencatatan biasa.
 */
export function importTransactions(rows: NewTransaction[], fileName: string): { ok: true; count: number } | { ok: false; error: string } {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengimpor transaksi.")
  if (!rows.length) return fail("Tidak ada baris yang bisa diimpor.")
  for (const [i, row] of rows.entries()) {
    if (row.type === "transfer") return fail(`Baris ${i + 1}: transfer tidak bisa diimpor.`)
    const errs = validateTransaction(row, s.transactions, { skipBalance: true })
    const first = Object.values(errs)[0]
    if (first) return fail(`Baris ${i + 1}: ${first}`)
  }
  const counters = new Map<string, number>()
  const created: Transaction[] = []
  let seq = s.seq
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date))
  for (const row of sorted) {
    seq += 1
    const prefix = row.type === "income" ? "PM" : "PK"
    const ym = row.date.slice(2, 4) + row.date.slice(5, 7)
    const key = `${prefix}-${ym}`
    const used = counters.get(key) ?? s.transactions.filter((t) => t.number.startsWith(key)).length
    counters.set(key, used + 1)
    created.push({
      id: `t${seq}`,
      number: `${key}-${String(used + 1).padStart(3, "0")}`,
      date: row.date,
      type: row.type,
      amount: row.amount,
      accountId: row.accountId,
      fundId: row.fundId,
      categoryId: row.categoryId,
      description: row.description.trim() || defaultDescription(row),
      counterparty: row.counterparty?.trim() || undefined,
      method: row.method,
      status: "disetujui",
      proofs: [],
      createdBy: currentUser(s),
      createdAt: now(),
      visibility: row.visibility ?? "samar",
      imported: true,
    })
  }
  const next = [...s.transactions, ...created]
  for (const accId of new Set(created.map((t) => t.accountId))) {
    const bal = accountBalance(next, accId)
    if (bal < 0) return fail(`Saldo ${accountName(accId)} akan menjadi ${rupiah(bal)}. Tambahkan baris saldo awal (pemasukan) di berkas, lalu impor lagi.`)
  }
  for (const fId of new Set(created.map((t) => t.fundId).filter((f): f is string => !!f))) {
    const bal = fundBalance(next, fId)
    if (bal < 0) return fail(`Saldo ${fundName(fId)} akan menjadi ${rupiah(bal)}. Tambahkan baris saldo awal (pemasukan) untuk dana ini di berkas, lalu impor lagi.`)
  }
  const income = created.filter((t) => t.type === "income").reduce((n, t) => n + t.amount, 0)
  const expense = created.filter((t) => t.type === "expense").reduce((n, t) => n + t.amount, 0)
  write({
    ...s, seq, transactions: next,
    audit: [audit(s, {
      action: "Mengimpor transaksi",
      after: `${created.length} transaksi dari ${fileName} · masuk ${rupiah(income)}, keluar ${rupiah(expense)}`,
    }), ...s.audit],
  })
  return { ok: true, count: created.length }
}

/* ------------------------------------------------------------------ */

export function accountName(id: string) {
  return peek().accounts.find((a) => a.id === id)?.name ?? "—"
}
export function fundName(id?: string) {
  return peek().funds.find((f) => f.id === id)?.name ?? "—"
}
export function categoryName(id?: string) {
  return peek().categories.find((c) => c.id === id)?.name ?? "—"
}
export function statusLabel(status: Transaction["status"]) {
  return { disetujui: "Disetujui", menunggu: "Menunggu persetujuan", ditolak: "Ditolak", dibatalkan: "Dibatalkan" }[status]
}


/* ------------------------------------------------------------------ */
/* Data induk: kas/rekening, jenis dana, kategori                      */
/* ------------------------------------------------------------------ */

type Result = { ok: true } | { ok: false; error: string }
const fail = (error: string) => ({ ok: false as const, error })

function slug(name: string, taken: string[]) {
  const base = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "item"
  let id = base
  for (let i = 2; taken.includes(id); i++) id = `${base}-${i}`
  return id
}

export interface NewAccount { name: string; kind: Account["kind"]; detail: string; opening: number; fundId?: string }

export function addAccount(input: NewAccount): Result {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengelola kas.")
  const name = input.name.trim()
  if (!name) return fail("Isi nama kas atau rekening.")
  if (s.accounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) return fail("Nama itu sudah dipakai.")
  if (input.opening < 0) return fail("Saldo awal tidak boleh negatif.")
  if (input.opening > 0 && !input.fundId) return fail("Pilih jenis dana untuk saldo awal.")
  const account: Account = { id: slug(name, s.accounts.map((a) => a.id)), name, kind: input.kind, detail: input.detail.trim(), opening: input.opening }
  const funds = input.opening > 0
    ? s.funds.map((f) => (f.id === input.fundId ? { ...f, opening: f.opening + input.opening } : f))
    : s.funds
  write({
    ...s, accounts: [...s.accounts, account], funds,
    audit: [audit(s, {
      action: "Membuat kas/rekening",
      after: `${name}${input.opening > 0 ? ` · saldo awal ${rupiah(input.opening)} (${fundName(input.fundId)})` : ""}`,
    }), ...s.audit],
  })
  return { ok: true }
}

export function updateAccount(id: string, patch: { name?: string; detail?: string; archived?: boolean }): Result {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengelola kas.")
  const acc = s.accounts.find((a) => a.id === id)
  if (!acc) return fail("Kas tidak ditemukan.")
  if (patch.name !== undefined && !patch.name.trim()) return fail("Isi nama kas atau rekening.")
  if (patch.name && s.accounts.some((a) => a.id !== id && a.name.toLowerCase() === patch.name!.trim().toLowerCase())) return fail("Nama itu sudah dipakai.")
  if (patch.archived && accountBalance(s.transactions, id) !== 0) return fail("Saldo harus Rp0 sebelum diarsipkan. Pindahkan dulu lewat transfer.")
  const next = { ...acc, ...patch, name: patch.name?.trim() ?? acc.name, detail: patch.detail?.trim() ?? acc.detail }
  const action = patch.archived === undefined ? "Mengubah kas/rekening" : patch.archived ? "Mengarsipkan kas/rekening" : "Mengaktifkan kas/rekening"
  write({ ...s, accounts: s.accounts.map((a) => (a.id === id ? next : a)), audit: [audit(s, { action, before: acc.name, after: next.name }), ...s.audit] })
  return { ok: true }
}

export interface FundInput { name: string; description: string; restricted: boolean; allowedCategories: string[]; rules: string }

export function addFund(input: FundInput): Result {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengelola jenis dana.")
  const name = input.name.trim()
  if (!name) return fail("Isi nama jenis dana.")
  if (s.funds.some((f) => f.name.toLowerCase() === name.toLowerCase())) return fail("Nama itu sudah dipakai.")
  const fund: Fund = {
    id: slug(name, s.funds.map((f) => f.id)), name, description: input.description.trim(), restricted: input.restricted,
    allowedCategories: input.restricted ? input.allowedCategories : undefined, rules: input.rules.trim() || undefined, opening: 0,
  }
  write({ ...s, funds: [...s.funds, fund], audit: [audit(s, { action: "Membuat jenis dana", after: `${name}${input.restricted ? " (terbatas)" : ""}` }), ...s.audit] })
  return { ok: true }
}

export function updateFund(id: string, patch: Partial<FundInput> & { archived?: boolean }, reason?: string): Result {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengelola jenis dana.")
  const fund = s.funds.find((f) => f.id === id)
  if (!fund) return fail("Jenis dana tidak ditemukan.")
  if (patch.name !== undefined && !patch.name.trim()) return fail("Isi nama jenis dana.")
  if (patch.name && s.funds.some((f) => f.id !== id && f.name.toLowerCase() === patch.name!.trim().toLowerCase())) return fail("Nama itu sudah dipakai.")
  if (patch.archived && fundBalance(s.transactions, id) !== 0) return fail("Saldo dana harus Rp0 sebelum diarsipkan.")
  const restricted = patch.restricted ?? fund.restricted
  const next: Fund = {
    ...fund,
    name: patch.name?.trim() ?? fund.name,
    description: patch.description?.trim() ?? fund.description,
    restricted,
    allowedCategories: restricted ? (patch.allowedCategories ?? fund.allowedCategories ?? []) : undefined,
    rules: patch.rules !== undefined ? patch.rules.trim() || undefined : fund.rules,
    archived: patch.archived ?? fund.archived,
  }
  const changes: string[] = []
  if (next.name !== fund.name) changes.push(`nama: ${fund.name} → ${next.name}`)
  if (next.restricted !== fund.restricted) changes.push(next.restricted ? "dijadikan terbatas" : "dibuat tidak terbatas")
  if (JSON.stringify(next.allowedCategories ?? []) !== JSON.stringify(fund.allowedCategories ?? [])) {
    changes.push(`kategori diizinkan: ${(next.allowedCategories ?? []).map((c) => categoryName(c)).join(", ") || "tidak ada"}`)
  }
  if (next.description !== fund.description) changes.push("deskripsi diubah")
  if (next.rules !== fund.rules) changes.push("aturan penggunaan diubah")
  const action = patch.archived === undefined ? "Mengubah jenis dana" : patch.archived ? "Mengarsipkan jenis dana" : "Mengaktifkan jenis dana"
  write({
    ...s, funds: s.funds.map((f) => (f.id === id ? next : f)),
    audit: [audit(s, { action, before: fund.name, after: changes.join("; ") || next.name, reason: reason || undefined }), ...s.audit],
  })
  return { ok: true }
}

export function addCategory(input: { name: string; type: "income" | "expense"; defaultFund: string }): Result {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengelola kategori.")
  const name = input.name.trim()
  if (!name) return fail("Isi nama kategori.")
  if (s.categories.some((c) => c.type === input.type && c.name.toLowerCase() === name.toLowerCase())) return fail("Kategori itu sudah ada.")
  if (!s.funds.some((f) => f.id === input.defaultFund)) return fail("Pilih jenis dana bawaan.")
  const cat: Category = { id: slug(name, s.categories.map((c) => c.id)), name, type: input.type, defaultFund: input.defaultFund }
  write({ ...s, categories: [...s.categories, cat], audit: [audit(s, { action: "Mengubah kategori", before: "—", after: `Menambah ${input.type === "income" ? "pemasukan" : "pengeluaran"}: ${name}` }), ...s.audit] })
  return { ok: true }
}

export function updateCategory(id: string, patch: { name?: string; defaultFund?: string; archived?: boolean }): Result {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengelola kategori.")
  const cat = s.categories.find((c) => c.id === id)
  if (!cat) return fail("Kategori tidak ditemukan.")
  if (patch.name !== undefined && !patch.name.trim()) return fail("Isi nama kategori.")
  const next = { ...cat, ...patch, name: patch.name?.trim() ?? cat.name }
  write({ ...s, categories: s.categories.map((c) => (c.id === id ? next : c)), audit: [audit(s, { action: "Mengubah kategori", before: cat.name, after: next.archived && !cat.archived ? `${next.name} diarsipkan` : next.name }), ...s.audit] })
  return { ok: true }
}

/* ------------------------------------------------------------------ */
/* Edit transaksi (kategori, dana, keterangan, visibilitas publik)     */
/* ------------------------------------------------------------------ */

export interface TxEdit { categoryId?: string; fundId?: string; description?: string; counterparty?: string; visibility?: Visibility }

const VISIBILITY_LABEL: Record<Visibility, string> = { tampil: "Tampil lengkap", samar: "Disamarkan (hanya kategori)", agregat: "Hanya total agregat" }
export const visibilityLabel = (v: Visibility) => VISIBILITY_LABEL[v]

export function editTransaction(id: string, edit: TxEdit, reason: string): Result {
  const s = read()
  if (!can(s.role, "tulis")) return fail("Peran Anda tidak dapat mengubah transaksi.")
  const tx = s.transactions.find((t) => t.id === id)
  if (!tx) return fail("Transaksi tidak ditemukan.")
  if (tx.status === "dibatalkan" || tx.status === "ditolak") return fail("Transaksi yang sudah dibatalkan atau ditolak tidak dapat diubah.")
  if (!reason.trim()) return fail("Tulis alasan perubahan.")

  const next: Transaction = { ...tx }
  const before: string[] = []
  const after: string[] = []
  const note = (label: string, b: string, a: string) => { before.push(`${label}: ${b || "—"}`); after.push(`${label}: ${a || "—"}`) }

  if (tx.type !== "transfer") {
    if (edit.categoryId !== undefined && edit.categoryId !== tx.categoryId) {
      const cat = s.categories.find((c) => c.id === edit.categoryId)
      if (!cat || cat.type !== (tx.type === "income" ? "income" : "expense")) return fail("Kategori tidak sesuai jenis transaksi.")
      note("Kategori", categoryName(tx.categoryId), cat.name)
      next.categoryId = cat.id
    }
    if (edit.fundId !== undefined && edit.fundId !== tx.fundId) {
      const fund = s.funds.find((f) => f.id === edit.fundId)
      if (!fund) return fail("Pilih jenis dana.")
      if (tx.type === "expense" && fundBalance(s.transactions.filter((t) => t.id !== id), fund.id) < tx.amount && tx.status === "disetujui") {
        return fail(`Saldo ${fund.name} tidak cukup untuk memindahkan pengeluaran ini.`)
      }
      note("Jenis dana", fundName(tx.fundId), fund.name)
      next.fundId = fund.id
    }
    if (tx.type === "expense") {
      const fund = s.funds.find((f) => f.id === next.fundId)
      if (fund?.restricted && next.categoryId && !fund.allowedCategories?.includes(next.categoryId)) {
        return fail(`${fund.name} tidak boleh dipakai untuk kategori ${categoryName(next.categoryId)}.`)
      }
    }
  }
  if (edit.description !== undefined && edit.description.trim() !== tx.description) {
    if (tx.type === "expense" && !edit.description.trim()) return fail("Keterangan pengeluaran wajib diisi.")
    note("Keterangan", tx.description, edit.description.trim())
    next.description = edit.description.trim()
  }
  if (edit.counterparty !== undefined && (edit.counterparty.trim() || undefined) !== tx.counterparty) {
    note(tx.type === "income" ? "Donatur" : "Penerima", tx.counterparty ?? "", edit.counterparty.trim())
    next.counterparty = edit.counterparty.trim() || undefined
  }
  if (edit.visibility !== undefined && edit.visibility !== tx.visibility) {
    note("Tampilan publik", VISIBILITY_LABEL[tx.visibility], VISIBILITY_LABEL[edit.visibility])
    next.visibility = edit.visibility
  }
  if (!before.length) return fail("Tidak ada yang berubah.")
  if (tx.status === "disetujui" && next.fundId !== tx.fundId) {
    const after = s.transactions.map((t) => (t.id === id ? next : t))
    const blocked = [tx.fundId, next.fundId].filter((f): f is string => !!f).find((f) => fundBalance(after, f) < 0)
    if (blocked) return fail(`Saldo ${fundName(blocked)} akan menjadi ${rupiah(fundBalance(after, blocked))}. Pindah dana dibatalkan.`)
  }

  const only = before.length === 1 ? before[0].split(":")[0] : ""
  const action = only === "Kategori" ? "Mengubah kategori transaksi" : only === "Jenis dana" ? "Mengubah jenis dana transaksi" : only === "Tampilan publik" ? "Mengubah tampilan publik" : "Mengedit transaksi"
  write({
    ...s, transactions: s.transactions.map((t) => (t.id === id ? next : t)),
    audit: [audit(s, { action, txId: id, before: before.join("; "), after: after.join("; "), reason: reason.trim() }), ...s.audit],
  })
  return { ok: true }
}

/* ------------------------------------------------------------------ */
/* Pengaturan & cadangan                                               */
/* ------------------------------------------------------------------ */

export function updateSettings(patch: Partial<Settings>, reason: string): Result {
  const s = read()
  if (!can(s.role, "pengaturan")) return fail("Hanya Ketua DKM yang dapat mengubah pengaturan.")
  const next = { ...s.settings, ...patch }
  if (!(next.approvalThreshold > 0)) return fail("Batas persetujuan harus lebih dari Rp0.")
  if (next.lowBalance < 0) return fail("Batas saldo menipis tidak boleh negatif.")
  if (!(next.reconcileDays >= 1)) return fail("Pengingat rekonsiliasi minimal 1 hari.")
  if (!reason.trim()) return fail("Tulis alasan perubahan, misalnya keputusan rapat.")
  const labels: [keyof Settings, string, (n: number) => string][] = [
    ["approvalThreshold", "Batas persetujuan", rupiah], ["lowBalance", "Saldo kas menipis", rupiah], ["reconcileDays", "Pengingat rekonsiliasi", (n) => `${n} hari`],
  ]
  const changed = labels.filter(([k]) => next[k] !== s.settings[k])
  if (!changed.length) return fail("Tidak ada yang berubah.")
  write({
    ...s, settings: next,
    audit: [audit(s, {
      action: "Mengubah pengaturan",
      before: changed.map(([k, l, f]) => `${l}: ${f(s.settings[k])}`).join("; "),
      after: changed.map(([k, l, f]) => `${l}: ${f(next[k])}`).join("; "),
      reason: reason.trim(),
    }), ...s.audit],
  })
  return { ok: true }
}

export function exportBackup() {
  return JSON.stringify({ app: "masjidku", exportedAt: now(), state: read() }, null, 2)
}

export function importBackup(json: string): Result {
  let data: { app?: string; state?: DemoState }
  try { data = JSON.parse(json) } catch { return fail("Berkas bukan cadangan MasjidKu yang valid.") }
  if (data.app !== "masjidku") return fail("Berkas bukan cadangan MasjidKu yang valid.")
  // migrateState menerima cadangan versi 2 dan 3; selain itu dianggap dari versi lain atau rusak
  const st = migrateState(data.state)
  if (!st) return fail("Cadangan ini dari versi lain, rusak, atau isinya tidak lengkap.")
  const s = read()
  if (!can(s.role, "pengaturan")) return fail("Hanya Ketua DKM yang dapat memulihkan cadangan.")
  // Keanggotaan dan akun masuk dikelola langsung, bukan dari cadangan: memulihkan tidak boleh mengunci siapa pun.
  write({
    ...st, role: s.role, userId: s.userId, members: s.members,
    audit: [audit(s, { action: "Memulihkan cadangan data", after: `${st.transactions.length} transaksi` }), ...st.audit],
  })
  const reg = getRegistry()
  if (st.profile.name !== reg.mosques.find((m) => m.id === reg.activeMosqueId)?.name) {
    patchRegistry({ mosques: reg.mosques.map((m) => (m.id === reg.activeMosqueId ? { ...m, name: st.profile.name } : m)) })
  }
  return { ok: true }
}
