export type TxType = "income" | "expense" | "transfer"
export type TxStatus = "disetujui" | "menunggu" | "ditolak" | "dibatalkan"
export type PaymentMethod = "tunai" | "transfer" | "qris" | "ewallet" | "lainnya"
/** pengurus = anggota DKM lain (mis. sekretaris): melihat saja */
export type Role = "bendahara" | "ketua" | "pengurus"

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
  /** Diimpor dari berkas lama: catatan historis, tidak melewati persetujuan dan tidak wajib berbukti */
  imported?: boolean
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

export interface MosqueProfile {
  name: string
  address: string
  phone?: string
  /** Logo kecil (data URL) untuk kop laporan dan halaman publik */
  logo?: string
  /** Nama pemeriksa / sekretaris untuk kolom tanda tangan ketiga (opsional) */
  inspector?: string
}

/** Keanggotaan pengurus pada satu masjid. Kredensial login disimpan terpisah (workspace). */
export interface Member {
  /** Sama dengan id akun login */
  id: string
  name: string
  email: string
  role: Role
  active: boolean
  joinedAt: string
}

/** Anggaran satu kategori pengeluaran per bulan atau per tahun berjalan */
export interface Budget {
  id: string
  categoryId: string
  period: "bulan" | "tahun"
  amount: number
}

export interface DemoState {
  version: number
  /** Peran pengguna yang sedang masuk; diisi ulang dari keanggotaan setiap login / ganti masjid */
  role: Role
  /** Id akun yang sedang masuk pada masjid ini */
  userId: string
  profile: MosqueProfile
  members: Member[]
  budgets: Budget[]
  accounts: Account[]
  funds: Fund[]
  categories: Category[]
  settings: Settings
  transactions: Transaction[]
  audit: AuditEntry[]
  reconciliations: Reconciliation[]
  seq: number
}
