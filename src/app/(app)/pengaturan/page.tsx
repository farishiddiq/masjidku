"use client"

import { useRef, useState } from "react"
import { DownloadSimple, ImageSquare, Trash, UploadSimple } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { MosqueLogo } from "@/components/app/mosque-logo"
import { PageHeader } from "@/components/app/page-header"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { DEMO_TODAY } from "@/lib/demo-data"
import { downloadText } from "@/lib/export"
import { formatDigits, parseDigits, rupiah } from "@/lib/format"
import { shakeInvalid } from "@/lib/motion"
import { can } from "@/lib/permissions"
import { fileToLogo } from "@/lib/proofs"
import { exportBackup, importBackup, signatories, updateProfile, updateSettings, useDemo } from "@/lib/store"

export default function PengaturanPage() {
  const state = useDemo()
  const { settings, role, profile } = state
  const canEdit = can(role, "pengaturan")
  const sign = signatories(state)
  const [pName, setPName] = useState(profile.name)
  const [pAddress, setPAddress] = useState(profile.address)
  const [pPhone, setPPhone] = useState(profile.phone ?? "")
  const [pInspector, setPInspector] = useState(profile.inspector ?? "")
  const [pError, setPError] = useState("")
  const logoRef = useRef<HTMLInputElement>(null)

  function saveProfile() {
    const res = updateProfile({ name: pName, address: pAddress, phone: pPhone, inspector: pInspector })
    if (!res.ok) {
      setPError(res.error)
      return shakeInvalid()
    }
    setPError("")
    toast.success("Profil masjid disimpan", { description: "Tampil di kop laporan, halaman publik, dan QR." })
  }

  async function pickLogo(file: File) {
    try {
      const logo = await fileToLogo(file)
      const res = updateProfile({ logo })
      if (!res.ok) toast.error(res.error)
      else toast.success("Logo diperbarui")
    } catch (e) {
      toast.error("Logo tidak bisa dipakai", { description: e instanceof Error ? e.message : "Coba gambar PNG atau JPG lain." })
    }
  }
  const [threshold, setThreshold] = useState(String(settings.approvalThreshold))
  const [low, setLow] = useState(String(settings.lowBalance))
  const [days, setDays] = useState(String(settings.reconcileDays))
  const [reason, setReason] = useState("")
  const [error, setError] = useState("")
  const [pendingFile, setPendingFile] = useState<{ name: string; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function save() {
    const res = updateSettings({ approvalThreshold: Number(threshold || 0), lowBalance: Number(low || 0), reconcileDays: Number(days || 0) }, reason)
    if (!res.ok) {
      setError(res.error)
      return shakeInvalid()
    }
    setError("")
    setReason("")
    toast.success("Pengaturan disimpan", { description: "Berlaku untuk pengajuan berikutnya dan tercatat di audit trail." })
  }

  return (
    <>
      <PageHeader title="Pengaturan" backHref="/lainnya" />
      <div className="flex flex-col gap-4 px-4 pt-2">
        <section aria-labelledby="profil-masjid" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="profil-masjid" className="text-sm font-semibold">Profil masjid</h2>
          {!canEdit && (
            <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground text-pretty">
              Hanya Ketua DKM yang dapat mengubah profil. Nilai di bawah hanya untuk dibaca.
            </p>
          )}
          <div className="mt-3 flex items-center gap-3">
            <MosqueLogo profile={profile} className="size-16 shrink-0 rounded-2xl bg-muted p-1" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Logo</p>
              <p className="text-xs text-muted-foreground text-pretty">{profile.logo ? "Tampil di kop laporan dan halaman publik." : "Belum ada logo. Maskot Kubi dipakai sebagai pengganti."}</p>
            </div>
          </div>
          {canEdit && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => logoRef.current?.click()}>
                <ImageSquare aria-hidden />
                {profile.logo ? "Ganti logo" : "Unggah logo"}
              </Button>
              <Button variant="outline" disabled={!profile.logo} onClick={() => { updateProfile({ logo: undefined }); toast.success("Logo dihapus") }}>
                <Trash aria-hidden />
                Hapus
              </Button>
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ""
                  if (file) void pickLogo(file)
                }}
              />
            </div>
          )}
          <div className="mt-4 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-nama">Nama masjid</Label>
              <Input id="p-nama" disabled={!canEdit} value={pName} onChange={(e) => { setPName(e.target.value); setPError("") }} aria-invalid={pError ? true : undefined} aria-describedby={pError ? "p-error" : undefined} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-alamat">Alamat</Label>
              <Textarea id="p-alamat" rows={2} disabled={!canEdit} value={pAddress} onChange={(e) => { setPAddress(e.target.value); setPError("") }} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-telp">Telepon (opsional)</Label>
              <Input id="p-telp" inputMode="tel" disabled={!canEdit} value={pPhone} onChange={(e) => setPPhone(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="p-periksa">Pemeriksa / sekretaris (opsional)</Label>
              <Input id="p-periksa" disabled={!canEdit} value={pInspector} onChange={(e) => setPInspector(e.target.value)} placeholder="Nama untuk kolom tanda tangan ketiga" />
            </div>
            <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground text-pretty">
              Kolom tanda tangan laporan otomatis memakai nama pengurus aktif: Bendahara <strong>{sign.bendahara || "belum ada"}</strong>, Ketua DKM <strong>{sign.ketua || "belum ada"}</strong>. Atur di Pengurus & hak akses.
            </p>
            {canEdit && (
              <>
                {pError && <p id="p-error" role="alert" className="text-sm text-destructive">{pError}</p>}
                <Button onClick={saveProfile}>Simpan profil</Button>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="aturan" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="aturan" className="text-sm font-semibold">Persetujuan & pengingat</h2>
          {!canEdit && (
            <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground text-pretty">
              Hanya Ketua DKM yang dapat mengubah pengaturan. Nilai di bawah hanya untuk dibaca.
            </p>
          )}
          <div className="mt-3 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-batas">Pengeluaran mulai dari ini menunggu persetujuan Ketua</Label>
              <Input id="s-batas" inputMode="numeric" disabled={!canEdit} value={formatDigits(threshold)} onChange={(e) => setThreshold(parseDigits(e.target.value))} className="tabular-nums" aria-describedby="s-batas-h" />
              <p id="s-batas-h" className="text-xs text-muted-foreground text-pretty">
                Di bawah {rupiah(Number(threshold || 0))} langsung dibukukan. Nilai ini contoh, sesuaikan dengan kebijakan pengurus.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-low">Ingatkan jika saldo satu kas di bawah</Label>
              <Input id="s-low" inputMode="numeric" disabled={!canEdit} value={formatDigits(low)} onChange={(e) => setLow(parseDigits(e.target.value))} className="tabular-nums" />
              <p className="text-xs text-muted-foreground">Isi 0 untuk mematikan pengingat saldo menipis.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="s-hari">Ingatkan rekonsiliasi setiap (hari)</Label>
              <Input id="s-hari" inputMode="numeric" disabled={!canEdit} value={days} onChange={(e) => setDays(parseDigits(e.target.value))} className="tabular-nums" />
            </div>
            {canEdit && (
              <>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="s-alasan">Alasan perubahan</Label>
                  <Textarea id="s-alasan" rows={2} value={reason} onChange={(e) => { setReason(e.target.value); setError("") }} placeholder="Contoh: keputusan rapat pengurus" aria-invalid={error ? true : undefined} aria-describedby={error ? "s-error" : undefined} />
                  {error && <p id="s-error" role="alert" className="text-sm text-destructive">{error}</p>}
                </div>
                <Button onClick={save}>Simpan pengaturan</Button>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="cadangan" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="cadangan" className="text-sm font-semibold">Cadangan data</h2>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            Simpan salinan seluruh transaksi, kas, dana, kategori, bukti, dan audit trail ke satu berkas. Setelah terhubung ke database, cadangan berjalan otomatis di server.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => downloadText(`masjidku-cadangan-${DEMO_TODAY}.json`, exportBackup())}>
              <DownloadSimple aria-hidden />
              Unduh cadangan
            </Button>
            <Button variant="outline" disabled={!canEdit} onClick={() => fileRef.current?.click()}>
              <UploadSimple aria-hidden />
              Pulihkan
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              tabIndex={-1}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ""
                if (file) setPendingFile({ name: file.name, text: await file.text() })
              }}
            />
          </div>
          {!canEdit && <p className="mt-2 text-xs text-muted-foreground">Memulihkan cadangan hanya untuk Ketua DKM.</p>}
        </section>
      </div>

      <AlertDialog open={pendingFile !== null} onOpenChange={(open) => !open && setPendingFile(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Pulihkan dari {pendingFile?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Seluruh data saat ini diganti dengan isi cadangan. Pemulihan tercatat di audit trail.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const res = importBackup(pendingFile!.text)
                if (res.ok) toast.success("Data dipulihkan dari cadangan")
                else toast.error("Gagal memulihkan", { description: res.error })
                setPendingFile(null)
              }}
            >
              Pulihkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
