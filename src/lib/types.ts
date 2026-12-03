export type TxType = "income" | "expense" | "transfer"
export type TxStatus = "disetujui" | "menunggu" | "ditolak" | "dibatalkan"
export type PaymentMethod = "tunai" | "transfer" | "qris" | "ewallet" | "lainnya"
export type Role = "bendahara" | "ketua"

export interface Account {
  id: string
  name: string
  kind: "tunai" | "bank" | "qris"
  detail: string
  opening: number
  /** Diarsipkan: tidak muncul di formulir, riwayat tetap utuh */
  archived?: boolean
}

export interface Fund {
  id: string
  name: string
  description: string
  /** Dana terbatas hanya boleh dipakai untuk kategori tertentu */
  restricted: boolean
  allowedCategories?: string[]
  /** Aturan penggunaan dana dalam kalimat, untuk pengurus */
  rules?: string
  opening: number
  archived?: boolean
}

export interface Category {
  id: string
  name: string
  type: "income" | "expense"
  /** Jenis dana yang disarankan saat kategori dipilih */
  defaultFund: string
  archived?: boolean
}

export type ProofKind = "kuitansi" | "nota" | "transfer" | "kegiatan" | "dokumen"

export interface Proof {
  id: string
  name: string
  kind: ProofKind
  mime: string
  size: number
  addedAt: string
  /** Gambar kecil / PDF kecil disimpan di browser (demo). Kelak: Supabase Storage private. */
  dataUrl?: string
}

/** tampil = kategori + keterangan; samar = hanya kategori; agregat = hanya masuk total */
export type Visibility = "tampil" | "samar" | "agregat"

export interface Transaction {
  id: string
  number: string
  date: string
  type: TxType
  amount: number
  accountId: string
  /** Hanya untuk transfer */
  toAccountId?: string
  fundId?: string
  categoryId?: string
  description: string
  counterparty?: string
  method: PaymentMethod
  status: TxStatus
  proofs: Proof[]
  createdBy: string
  createdAt: string
  corrected?: boolean
  visibility: Visibility
}

export interface AuditEntry {
  id: string
  at: string
  user: string
  action: string
  txId?: string
  before?: string
  after?: string
  reason?: string
}

export interface Reconciliation {
  id: string
  accountId: string
  at: string
  systemBalance: number
  actualBalance: number
  reason: string
  user: string
}

export interface Settings {
  /** Pengeluaran >= nilai ini menunggu persetujuan Ketua */
  approvalThreshold: number
  /** Pengingat jika saldo satu kas di bawah nilai ini (0 = nonaktif) */
  lowBalance: number
  /** Pengingat rekonsiliasi jika lebih dari sekian hari */
  reconcileDays: number
}

export interface DemoState {
  version: number
  role: Role
  accounts: Account[]
  funds: Fund[]
  categories: Category[]
  settings: Settings
  transactions: Transaction[]
  audit: AuditEntry[]
  reconciliations: Reconciliation[]
  seq: number
}
