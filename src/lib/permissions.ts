import type { Role } from "./types"

/**
 * Hak akses sesuai PRD §4:
 *  - Bendahara  = operator: mencatat & mengelola transaksi, bukti, rekonsiliasi, laporan.
 *  - Ketua DKM  = pengawas: melihat semua, menyetujui pengeluaran, memantau bendahara,
 *                 audit trail, kelola pengurus. Tidak mencatat atau mengubah transaksi.
 */
export type Capability = "tulis" | "setujui" | "audit" | "pengurus" | "pengaturan"

const CAN: Record<Role, Capability[]> = {
  bendahara: ["tulis"],
  ketua: ["setujui", "audit", "pengurus", "pengaturan"],
}

export function can(role: Role, capability: Capability) {
  return CAN[role].includes(capability)
}

export const ROLE_INFO: Record<Role, { label: string; tagline: string; initials: string; name: string }> = {
  bendahara: { label: "Bendahara", tagline: "Mencatat & mengelola keuangan", initials: "AH", name: "Ahmad" },
  ketua: { label: "Ketua DKM", tagline: "Mengawasi & menyetujui", initials: "HM", name: "H. Mahmud" },
}

/** Matriks hak akses yang ditampilkan di halaman Peran & hak akses. */
export const PERMISSION_MATRIX: { label: string; hint?: string; bendahara: boolean; ketua: boolean; jamaah: boolean }[] = [
  { label: "Mencatat pemasukan, pengeluaran, transfer", bendahara: true, ketua: false, jamaah: false },
  { label: "Koreksi, batalkan, unggah bukti", hint: "Selalu meninggalkan jejak audit", bendahara: true, ketua: false, jamaah: false },
  { label: "Rekonsiliasi kas & rekening", bendahara: true, ketua: false, jamaah: false },
  { label: "Melihat saldo, transaksi, dan laporan lengkap", bendahara: true, ketua: true, jamaah: false },
  { label: "Menyetujui / menolak pengeluaran besar", bendahara: false, ketua: true, jamaah: false },
  { label: "Audit trail seluruh aktivitas", hint: "Bendahara hanya melihat histori per transaksi", bendahara: false, ketua: true, jamaah: false },
  { label: "Mengelola anggota pengurus", bendahara: false, ketua: true, jamaah: false },
  { label: "Mengelola kas, jenis dana, dan kategori", hint: "Membuat, mengubah, mengarsipkan", bendahara: true, ketua: false, jamaah: false },
  { label: "Mengubah pengaturan (batas persetujuan, pengingat)", bendahara: false, ketua: true, jamaah: false },
  { label: "Ringkasan keuangan publik", bendahara: true, ketua: true, jamaah: true },
]
