import type { Role } from "./types"

/**
 * Hak akses sesuai PRD §4:
 *  - Bendahara  = operator: mencatat & mengelola transaksi, bukti, rekonsiliasi, laporan, impor.
 *  - Ketua DKM  = pengawas: melihat semua, menyetujui pengeluaran, memantau bendahara,
 *                 audit trail, kelola pengurus, profil, anggaran. Tidak mencatat atau mengubah transaksi.
 *  - Pengurus   = anggota DKM lain (mis. sekretaris): melihat transaksi dan laporan, tanpa mengubah apa pun.
 */
export type Capability = "tulis" | "setujui" | "audit" | "pengurus" | "pengaturan"

const CAN: Record<Role, Capability[]> = {
  bendahara: ["tulis"],
  ketua: ["setujui", "audit", "pengurus", "pengaturan"],
  pengurus: [],
}

export function can(role: Role, capability: Capability) {
  return CAN[role].includes(capability)
}

export const ROLES: Role[] = ["bendahara", "ketua", "pengurus"]

export const ROLE_INFO: Record<Role, { label: string; tagline: string; initials: string }> = {
  bendahara: { label: "Bendahara", tagline: "Mencatat & mengelola keuangan", initials: "BD" },
  ketua: { label: "Ketua DKM", tagline: "Mengawasi & menyetujui", initials: "KT" },
  pengurus: { label: "Pengurus", tagline: "Melihat transaksi & laporan", initials: "PG" },
}

/** Inisial dari nama orang: "H. Mahmud" -> "HM", "Ahmad" -> "AH" */
export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "?"
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[words.length - 1][0]).toUpperCase()
}

type Matrix = { label: string; hint?: string; bendahara: boolean; ketua: boolean; pengurus: boolean; jamaah: boolean }

/** Matriks hak akses yang ditampilkan di halaman Peran & hak akses. */
export const PERMISSION_MATRIX: Matrix[] = [
  { label: "Mencatat pemasukan, pengeluaran, transfer", bendahara: true, ketua: false, pengurus: false, jamaah: false },
  { label: "Koreksi, batalkan, unggah bukti", hint: "Selalu meninggalkan jejak audit", bendahara: true, ketua: false, pengurus: false, jamaah: false },
  { label: "Impor transaksi lama dari Excel / CSV", bendahara: true, ketua: false, pengurus: false, jamaah: false },
  { label: "Rekonsiliasi kas & rekening", bendahara: true, ketua: false, pengurus: false, jamaah: false },
  { label: "Melihat saldo, transaksi, dan laporan lengkap", bendahara: true, ketua: true, pengurus: true, jamaah: false },
  { label: "Menyetujui / menolak pengeluaran besar", bendahara: false, ketua: true, pengurus: false, jamaah: false },
  { label: "Audit trail seluruh aktivitas", hint: "Bendahara hanya melihat histori per transaksi", bendahara: false, ketua: true, pengurus: false, jamaah: false },
  { label: "Mengelola anggota pengurus", hint: "Menambah, mengubah peran, menonaktifkan", bendahara: false, ketua: true, pengurus: false, jamaah: false },
  { label: "Mengelola kas, jenis dana, dan kategori", hint: "Membuat, mengubah, mengarsipkan", bendahara: true, ketua: false, pengurus: false, jamaah: false },
  { label: "Profil masjid, anggaran, batas persetujuan, pengingat", bendahara: false, ketua: true, pengurus: false, jamaah: false },
  { label: "Ringkasan keuangan publik", bendahara: true, ketua: true, pengurus: true, jamaah: true },
]
