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
}

export interface Fund {
  id: string
  name: string
  description: string
  /** Dana terbatas hanya boleh dipakai untuk kategori tertentu */
  restricted: boolean
  allowedCategories?: string[]
  opening: number
}

export interface Category {
  id: string
  name: string
  type: "income" | "expense"
  /** Jenis dana yang disarankan saat kategori dipilih */
  defaultFund: string
}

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
  proofs: string[]
  createdBy: string
  createdAt: string
  corrected?: boolean
  /** "publik" tampil di halaman jamaah, "agregat" hanya masuk total */
  visibility: "publik" | "agregat"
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

export interface DemoState {
  version: number
  role: Role
  transactions: Transaction[]
  audit: AuditEntry[]
  reconciliations: Reconciliation[]
  seq: number
}
