"use client"

import { useRef, useState } from "react"
import { DownloadSimple, UploadSimple } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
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
import { exportBackup, importBackup, updateSettings, useDemo } from "@/lib/store"

export default function PengaturanPage() {
  const { settings, role } = useDemo()
  const canEdit = can(role, "pengaturan")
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
