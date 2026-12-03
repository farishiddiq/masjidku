import type { Account, AuditEntry, Budget, Category, DemoState, Fund, Member, MosqueProfile, Proof, Transaction } from "./types"

/**
 * DATA DEMO — terisolasi untuk prototipe UI.
 * Semua angka ilustratif, bukan data keuangan riil.
 */

export const MOSQUE: MosqueProfile = {
  name: "Masjid Al-Ikhlas",
  address: "Jl. Melati No. 12, Bandung",
}

/** Id masjid demo bawaan pada workspace */
export const DEFAULT_MOSQUE_ID = "al-ikhlas"

/** Tanggal "hari ini" dikunci agar data demo konsisten */
export const DEMO_TODAY = "2026-11-30"

/** Pengeluaran ≥ nilai ini masuk antrean persetujuan Ketua DKM (configurable) */
export const APPROVAL_THRESHOLD = 500_000

export const USERS = {
  bendahara: "Ahmad · Bendahara",
  ketua: "H. Mahmud · Ketua DKM",
} as const

/** Kata sandi akun demo. Hanya untuk prototipe; ditampilkan di layar masuk. */
export const DEMO_PASSWORD = "demo1234"

export const DEMO_MEMBERS: Member[] = [
  { id: "u-ahmad", name: "Ahmad", email: "ahmad@masjid.demo", role: "bendahara", active: true, joinedAt: "2026-01-05" },
  { id: "u-mahmud", name: "H. Mahmud", email: "mahmud@masjid.demo", role: "ketua", active: true, joinedAt: "2026-01-05" },
  { id: "u-yusuf", name: "Yusuf", email: "yusuf@masjid.demo", role: "pengurus", active: true, joinedAt: "2026-02-14" },
]

export const ACCOUNTS: Account[] = [
  { id: "kas", name: "Kas Masjid", kind: "tunai", detail: "Brankas sekretariat", opening: 4_000_000 },
  { id: "bsi", name: "Bank BSI", kind: "bank", detail: "•••• 4471", opening: 9_000_000 },
  { id: "mandiri", name: "Bank Mandiri", kind: "bank", detail: "•••• 0923", opening: 2_500_000 },
  { id: "qris", name: "QRIS Masjid", kind: "qris", detail: "Kotak infak & papan", opening: 0 },
]

export const FUNDS: Fund[] = [
  { id: "operasional", name: "Dana Operasional", description: "Listrik, air, kebersihan, honor petugas", restricted: false, opening: 6_000_000 },
  {
    id: "pembangunan", name: "Dana Pembangunan", description: "Renovasi dan pembangunan", restricted: true,
    allowedCategories: ["pembangunan", "perawatan"], opening: 7_000_000,
  },
  { id: "sosial", name: "Dana Sosial", description: "Bantuan masyarakat", restricted: false, opening: 1_500_000 },
  { id: "pendidikan", name: "Dana Pendidikan", description: "TPA dan kajian", restricted: false, opening: 1_000_000 },
  { id: "ramadan", name: "Dana Ramadan", description: "Kegiatan Ramadan", restricted: false, opening: 0 },
  {
    id: "zakat", name: "Dana Zakat", description: "Disalurkan sesuai ketentuan zakat", restricted: true,
    allowedCategories: ["sosial"], opening: 0,
  },
  {
    id: "wakaf", name: "Dana Wakaf", description: "Pengelolaan wakaf sesuai ketentuan", restricted: true,
    allowedCategories: ["pembangunan"], opening: 0,
  },
  { id: "qurban", name: "Dana Qurban", description: "Kegiatan Idul Adha", restricted: false, opening: 0 },
  {
    id: "khusus", name: "Dana Khusus", description: "Sesuai amanah donatur", restricted: true,
    allowedCategories: [], rules: "Hanya untuk peruntukan yang disebut donatur. Tentukan kategori yang diizinkan.", opening: 0,
  },
]

export const CATEGORIES: Category[] = [
  { id: "infak-jumat", name: "Infak Jumat", type: "income", defaultFund: "operasional" },
  { id: "infak-harian", name: "Infak Harian", type: "income", defaultFund: "operasional" },
  { id: "sedekah", name: "Sedekah", type: "income", defaultFund: "operasional" },
  { id: "donasi-pembangunan", name: "Donasi Pembangunan", type: "income", defaultFund: "pembangunan" },
  { id: "wakaf", name: "Wakaf", type: "income", defaultFund: "wakaf" },
  { id: "zakat", name: "Zakat", type: "income", defaultFund: "zakat" },
  { id: "donasi-ramadan", name: "Donasi Ramadan", type: "income", defaultFund: "ramadan" },
  { id: "donasi-idul-adha", name: "Donasi Idul Adha", type: "income", defaultFund: "qurban" },
  { id: "sponsor", name: "Sponsor", type: "income", defaultFund: "pendidikan" },
  { id: "pendapatan-lain", name: "Pendapatan Lainnya", type: "income", defaultFund: "operasional" },

  { id: "listrik", name: "Listrik", type: "expense", defaultFund: "operasional" },
  { id: "air", name: "Air", type: "expense", defaultFund: "operasional" },
  { id: "kebersihan", name: "Kebersihan", type: "expense", defaultFund: "operasional" },
  { id: "imam", name: "Imam", type: "expense", defaultFund: "operasional" },
  { id: "muazin", name: "Muazin", type: "expense", defaultFund: "operasional" },
  { id: "khatib", name: "Khatib", type: "expense", defaultFund: "operasional" },
  { id: "operasional", name: "Operasional", type: "expense", defaultFund: "operasional" },
  { id: "perawatan", name: "Perawatan", type: "expense", defaultFund: "pembangunan" },
  { id: "pembangunan", name: "Pembangunan", type: "expense", defaultFund: "pembangunan" },
  { id: "kegiatan", name: "Kegiatan", type: "expense", defaultFund: "operasional" },
  { id: "ramadan", name: "Ramadan", type: "expense", defaultFund: "ramadan" },
  { id: "idul-adha", name: "Idul Adha", type: "expense", defaultFund: "qurban" },
  { id: "pendidikan", name: "Pendidikan", type: "expense", defaultFund: "pendidikan" },
  { id: "sosial", name: "Sosial", type: "expense", defaultFund: "sosial" },
  { id: "konsumsi", name: "Konsumsi", type: "expense", defaultFund: "operasional" },
  { id: "lainnya", name: "Lainnya", type: "expense", defaultFund: "operasional" },
]

export const METHODS = [
  { id: "tunai", name: "Tunai" },
  { id: "transfer", name: "Transfer bank" },
  { id: "qris", name: "QRIS" },
  { id: "ewallet", name: "E-wallet" },
  { id: "lainnya", name: "Lainnya" },
] as const

/* ------------------------------------------------------------------ */
/* Generator data demo Juni–November 2026 (deterministik)              */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function iso(y: number, m: number, d: number) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

function weekdaysOf(y: number, m: number, weekday: number) {
  const days: number[] = []
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  for (let d = 1; d <= last; d++) {
    if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === weekday) days.push(d)
  }
  return days
}

type Draft = Omit<Transaction, "id" | "number" | "createdBy" | "createdAt" | "visibility"> &
  Partial<Pick<Transaction, "visibility">>

/** Rekonsiliasi contoh Kas Masjid 27 Nov: saldo fisik sama dengan saldo sistem pada tanggal itu. */
function kasReconciliation(txs: Transaction[]) {
  const asOf = "2026-11-27"
  const system = txs.reduce((sum, t) => {
    if (t.status !== "disetujui" || t.date > asOf) return sum
    if (t.type === "income" && t.accountId === "kas") return sum + t.amount
    if (t.type === "expense" && t.accountId === "kas") return sum - t.amount
    if (t.type === "transfer") return sum + (t.toAccountId === "kas" ? t.amount : 0) - (t.accountId === "kas" ? t.amount : 0)
    return sum
  }, ACCOUNTS.find((a) => a.id === "kas")!.opening)
  return {
    id: "r-seed-kas", accountId: "kas", at: `${asOf}T16:40`, systemBalance: system, actualBalance: system,
    reason: "", user: USERS.bendahara,
  }
}

/** Naikkan setiap kali bentuk DemoState berubah dan tambahkan langkahnya di migrateState. */
export const STATE_VERSION = 3

/** Masjid baru: kategori dan jenis dana bawaan sesuai PRD, satu kas, tanpa transaksi. */
export function buildBlankMosque(profile: MosqueProfile, owner: Member): DemoState {
  return {
    version: STATE_VERSION,
    role: owner.role,
    userId: owner.id,
    profile,
    members: [owner],
    budgets: [],
    accounts: [{ id: "kas", name: "Kas Masjid", kind: "tunai", detail: "", opening: 0 }],
    funds: FUNDS.map((f) => ({ ...f, opening: 0, allowedCategories: f.allowedCategories ? [...f.allowedCategories] : undefined })),
    categories: CATEGORIES.map((c) => ({ ...c })),
    settings: { approvalThreshold: APPROVAL_THRESHOLD, lowBalance: 0, reconcileDays: 14 },
    transactions: [],
    audit: [],
    reconciliations: [],
    seq: 0,
  }
}

/**
 * Membawa data tersimpan (atau berkas cadangan) dari versi lama ke bentuk terbaru.
 * Mengembalikan null bila bentuknya tidak dikenali.
 */
export function migrateState(raw: unknown): DemoState | null {
  const st = raw as Partial<DemoState> | null
  if (!st || typeof st !== "object") return null
  if (![st.accounts, st.funds, st.categories, st.transactions, st.audit].every(Array.isArray) || !st.settings) return null
  if (typeof st.version !== "number" || st.version > STATE_VERSION || st.version < 2) return null
  return {
    ...(st as DemoState),
    version: STATE_VERSION,
    role: st.role ?? "bendahara",
    userId: st.userId ?? "",
    profile: st.profile ?? { ...MOSQUE },
    members: Array.isArray(st.members) && st.members.length ? st.members : DEMO_MEMBERS.map((m) => ({ ...m })),
    budgets: Array.isArray(st.budgets) ? st.budgets : [],
    reconciliations: Array.isArray(st.reconciliations) ? st.reconciliations : [],
  }
}

export function buildSeed(): DemoState {
  const rand = mulberry32(1447)
  const round = (min: number, max: number, step = 50_000) =>
    Math.round((min + rand() * (max - min)) / step) * step

  const drafts: Draft[] = []
  const add = (d: Draft) => drafts.push(d)
  const proof = (name: string): Proof[] => [
    {
      id: `p-${name}`, name, size: 0, addedAt: "2026-11-01T09:00",
      mime: name.endsWith(".pdf") ? "application/pdf" : "image/jpeg",
      kind: /transfer|mutasi|slip|setoran/.test(name) ? "transfer" : /nota|struk|konsumsi/.test(name) ? "nota" : /berita|penawaran/.test(name) ? "dokumen" : "kuitansi",
    },
  ]

  for (const m of [6, 7, 8, 9, 10, 11]) {
    const y = 2026
    const fridays = weekdaysOf(y, m, 5)
    const mondays = weekdaysOf(y, m, 1)

    fridays.forEach((d, i) =>
      add({
        date: iso(y, m, d), type: "income", amount: round(1_200_000, 2_000_000),
        accountId: "kas", fundId: "operasional", categoryId: "infak-jumat",
        description: `Infak Jumat pekan ke-${i + 1}`, method: "tunai", status: "disetujui", proofs: [],
      }),
    )
    mondays.forEach((d) =>
      add({
        date: iso(y, m, d), type: "income", amount: round(150_000, 350_000),
        accountId: "kas", fundId: "operasional", categoryId: "infak-harian",
        description: "Infak harian kotak amal", method: "tunai", status: "disetujui", proofs: [],
      }),
    )
    add({
      date: iso(y, m, 15), type: "income", amount: round(400_000, 900_000),
      accountId: "qris", fundId: "operasional", categoryId: "sedekah",
      description: "Rekap sedekah QRIS", method: "qris", status: "disetujui", proofs: proof("mutasi-qris.png"),
    })
    add({
      date: iso(y, m, 10), type: "income", amount: round(500_000, 2_000_000, 100_000),
      accountId: "bsi", fundId: "pembangunan", categoryId: "donasi-pembangunan",
      description: "Donasi renovasi tempat wudhu", counterparty: "Hamba Allah", method: "transfer",
      status: "disetujui", proofs: proof("bukti-transfer.jpg"),
    })

    add({
      date: iso(y, m, 12), type: "income", amount: round(400_000, 600_000),
      accountId: "kas", fundId: "pendidikan", categoryId: "sponsor",
      description: "Dukungan kegiatan TPA", method: "tunai", status: "disetujui", proofs: [],
    })
    add({
      date: iso(y, m, 5), type: "expense", amount: round(780_000, 950_000, 10_000),
      accountId: "bsi", fundId: "operasional", categoryId: "listrik",
      description: "Tagihan listrik PLN", counterparty: "PLN", method: "transfer", status: "disetujui",
      proofs: proof("struk-pln.jpg"),
    })
    add({
      date: iso(y, m, 7), type: "expense", amount: round(150_000, 260_000, 10_000),
      accountId: "kas", fundId: "operasional", categoryId: "air",
      description: "Tagihan air PDAM", counterparty: "PDAM", method: "tunai", status: "disetujui",
      proofs: proof("struk-pdam.jpg"),
    })
    add({
      date: iso(y, m, 25), type: "expense", amount: 1_000_000,
      accountId: "kas", fundId: "operasional", categoryId: "imam",
      description: "Honorarium imam rawatib", method: "tunai", status: "disetujui", proofs: proof("tanda-terima-imam.jpg"),
    })
    add({
      date: iso(y, m, 25), type: "expense", amount: 500_000,
      accountId: "kas", fundId: "operasional", categoryId: "muazin",
      description: "Honorarium muazin", method: "tunai", status: "disetujui", proofs: proof("tanda-terima-muazin.jpg"),
    })
    add({
      date: iso(y, m, 14), type: "expense", amount: round(250_000, 400_000, 10_000),
      accountId: "kas", fundId: "operasional", categoryId: "kebersihan",
      description: "Alat dan bahan kebersihan", counterparty: "Toko Berkah", method: "tunai", status: "disetujui",
      proofs: proof("nota-kebersihan.jpg"),
    })
    add({
      date: iso(y, m, 18), type: "expense", amount: 300_000,
      accountId: "kas", fundId: "pendidikan", categoryId: "pendidikan",
      description: "Operasional TPA", method: "tunai", status: "disetujui", proofs: proof("nota-tpa.jpg"),
    })
    add({
      date: iso(y, m, 20), type: "transfer", amount: 4_000_000,
      accountId: "kas", toAccountId: "bsi", description: "Setor kas ke Bank BSI", method: "transfer",
      status: "disetujui", proofs: proof("slip-setoran.jpg"),
    })
  }

  // Kejadian khusus
  add({
    date: "2026-08-12", type: "income", amount: 1_500_000, accountId: "mandiri", fundId: "zakat",
    categoryId: "zakat", description: "Zakat mal", counterparty: "Hamba Allah", method: "transfer",
    status: "disetujui", proofs: proof("bukti-zakat.jpg"),
  })
  add({
    date: "2026-09-08", type: "expense", amount: 1_000_000, accountId: "mandiri", fundId: "zakat",
    categoryId: "sosial", description: "Penyaluran zakat untuk 4 mustahik", method: "transfer",
    status: "disetujui", proofs: proof("berita-acara-zakat.pdf"), visibility: "agregat",
  })
  add({
    date: "2026-08-22", type: "expense", amount: 1_200_000, accountId: "bsi", fundId: "pembangunan",
    categoryId: "perawatan", description: "Perbaikan atap serambi", counterparty: "CV Karya Bangun",
    method: "transfer", status: "disetujui", proofs: proof("kuitansi-atap.jpg"),
  })
  add({
    date: "2026-10-16", type: "expense", amount: 3_500_000, accountId: "bsi", fundId: "pembangunan",
    categoryId: "pembangunan", description: "Keramik tempat wudhu putri", counterparty: "TB Sumber Rejeki",
    method: "transfer", status: "disetujui", proofs: proof("kuitansi-keramik.jpg"),
  })
  add({
    date: "2026-11-21", type: "expense", amount: 1_250_000, accountId: "kas", fundId: "operasional",
    categoryId: "kegiatan", description: "Konsumsi kajian akbar Maulid", method: "tunai",
    status: "disetujui", proofs: proof("nota-konsumsi.jpg"),
  })
  // Untuk laporan khusus Wakaf dan Ramadan
  add({
    date: "2026-10-09", type: "income", amount: 2_000_000, accountId: "bsi", fundId: "wakaf",
    categoryId: "wakaf", description: "Wakaf untuk pembangunan tempat wudhu", counterparty: "Hamba Allah",
    method: "transfer", status: "disetujui", proofs: proof("bukti-wakaf.jpg"),
  })
  add({
    date: "2026-11-10", type: "income", amount: 1_000_000, accountId: "bsi", fundId: "ramadan",
    categoryId: "donasi-ramadan", description: "Donasi persiapan Ramadan 1448 H", counterparty: "Hamba Allah",
    method: "transfer", status: "disetujui", proofs: proof("bukti-donasi-ramadan.jpg"),
  })
  add({
    date: "2026-11-17", type: "income", amount: 450_000, accountId: "qris", fundId: "ramadan",
    categoryId: "donasi-ramadan", description: "Infak QRIS persiapan Ramadan", method: "qris",
    status: "disetujui", proofs: proof("mutasi-qris-ramadan.png"),
  })
  // Menunggu persetujuan
  add({
    date: "2026-11-28", type: "expense", amount: 1_250_000, accountId: "bsi", fundId: "pembangunan",
    categoryId: "perawatan", description: "Pengecatan pagar depan", counterparty: "Pak Dedi",
    method: "transfer", status: "menunggu", proofs: proof("penawaran-cat.jpg"),
  })
  add({
    date: "2026-11-29", type: "expense", amount: 750_000, accountId: "kas", fundId: "pendidikan",
    categoryId: "pendidikan", description: "Mikrofon wireless untuk kajian", counterparty: "Toko Audio Jaya",
    method: "tunai", status: "menunggu", proofs: [],
  })
  // Belum ada bukti
  add({
    date: "2026-11-28", type: "expense", amount: 350_000, accountId: "kas", fundId: "operasional",
    categoryId: "kebersihan", description: "Pembelian sapu, pel, dan cairan pembersih",
    counterparty: "Toko Peralatan", method: "tunai", status: "disetujui", proofs: [],
  })
  add({
    date: "2026-11-26", type: "expense", amount: 200_000, accountId: "kas", fundId: "operasional",
    categoryId: "konsumsi", description: "Air minum jamaah", method: "tunai", status: "disetujui", proofs: [],
  })

  drafts.sort((a, b) => a.date.localeCompare(b.date))

  const counters: Record<string, number> = {}
  const transactions: Transaction[] = drafts.map((d, i) => {
    const ym = d.date.slice(2, 4) + d.date.slice(5, 7)
    const prefix = d.type === "income" ? "PM" : d.type === "expense" ? "PK" : "TF"
    const key = prefix + ym
    counters[key] = (counters[key] ?? 0) + 1
    return {
      visibility: "samar",
      ...d,
      id: `t${i + 1}`,
      number: `${prefix}-${ym}-${String(counters[key]).padStart(3, "0")}`,
      createdBy: USERS.bendahara,
      createdAt: `${d.date}T${String(8 + (i % 10)).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}`,
    }
  })

  // Contoh koreksi dari PRD: nominal 500.000 -> 650.000
  const corrected = transactions.find((t) => t.categoryId === "infak-harian" && t.date.startsWith("2026-11"))
  const audit: AuditEntry[] = []
  if (corrected) {
    corrected.amount = 650_000
    corrected.corrected = true
    audit.push({
      id: "a1", at: `${corrected.date}T19:12`, user: USERS.bendahara, action: "Mengoreksi nominal transaksi",
      txId: corrected.id, before: "Rp500.000", after: "Rp650.000", reason: "Kesalahan input nominal",
    })
  }
  for (const t of transactions.filter((t) => t.status === "menunggu")) {
    audit.push({
      id: `a-${t.id}`, at: t.createdAt, user: USERS.bendahara, action: "Mengajukan pengeluaran",
      txId: t.id, after: t.description,
    })
  }
  audit.push(
    { id: "a-rec", at: "2026-11-27T16:40", user: USERS.bendahara, action: "Rekonsiliasi Kas Masjid", before: "Sesuai sistem", after: "Sesuai, tanpa selisih" },
    { id: "a-role", at: "2026-11-02T09:05", user: USERS.ketua, action: "Mengubah batas persetujuan", before: "Rp1.000.000", after: "Rp500.000", reason: "Keputusan rapat pengurus" },
  )
  audit.sort((a, b) => b.at.localeCompare(a.at))

  const budgets: Budget[] = [
    { id: "b-listrik", categoryId: "listrik", period: "bulan", amount: 1_000_000 },
    { id: "b-kebersihan", categoryId: "kebersihan", period: "bulan", amount: 600_000 },
    { id: "b-kegiatan", categoryId: "kegiatan", period: "bulan", amount: 1_500_000 },
    { id: "b-pembangunan", categoryId: "pembangunan", period: "tahun", amount: 10_000_000 },
  ]

  return {
    version: STATE_VERSION,
    role: "bendahara",
    userId: "",
    profile: { ...MOSQUE, phone: "(022) 555-0123", inspector: "Yusuf (Sekretaris)" },
    members: DEMO_MEMBERS.map((m) => ({ ...m })),
    budgets,
    accounts: ACCOUNTS.map((a) => ({ ...a })),
    funds: FUNDS.map((f) => ({ ...f })),
    categories: CATEGORIES.map((c) => ({ ...c })),
    settings: { approvalThreshold: APPROVAL_THRESHOLD, lowBalance: 1_000_000, reconcileDays: 14 },
    transactions,
    audit,
    reconciliations: [kasReconciliation(transactions)],
    seq: transactions.length,
  }
}
