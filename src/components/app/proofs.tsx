"use client"

import { useState } from "react"
import { Camera, DownloadSimple, FileText, Paperclip, X } from "@phosphor-icons/react/ssr"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { NativeSelect } from "@/components/app/native-select"
import { DEMO_TODAY } from "@/lib/demo-data"
import { dateTime } from "@/lib/format"
import { PROOF_KINDS, downloadProof, fileToProof, formatSize, proofKindName } from "@/lib/proofs"
import type { Proof, ProofKind } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Pilih jenis bukti, lalu ambil foto atau pilih berkas (boleh banyak). */
export function ProofPicker({ onAdd, defaultKind = "kuitansi", compact, hideKind }: { onAdd: (proofs: Proof[]) => void; defaultKind?: ProofKind; compact?: boolean; hideKind?: boolean }) {
  const [kind, setKind] = useState<ProofKind>(defaultKind)
  const [busy, setBusy] = useState(false)

  async function handle(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    const time = new Date().toTimeString().slice(0, 5)
    const added = await Promise.all([...files].map((f) => fileToProof(f, kind, `${DEMO_TODAY}T${time}`)))
    setBusy(false)
    onAdd(added)
  }

  const box = "flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-card text-sm font-medium has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring"
  return (
    <div className="flex flex-col gap-2">
      {!hideKind && (
        <NativeSelect aria-label="Jenis bukti" value={kind} onChange={(e) => setKind(e.target.value as ProofKind)}>
          {PROOF_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
        </NativeSelect>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className={cn(box, busy && "pointer-events-none opacity-60")}>
          <Camera className="size-4" aria-hidden />
          {compact ? "Foto" : "Ambil foto"}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { handle(e.target.files); e.target.value = "" }} />
        </label>
        <label className={cn(box, busy && "pointer-events-none opacity-60")}>
          <Paperclip className="size-4" aria-hidden />
          Pilih file
          <input type="file" accept="image/*,application/pdf" multiple className="sr-only" onChange={(e) => { handle(e.target.files); e.target.value = "" }} />
        </label>
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">{busy ? "Memproses file…" : hideKind ? "" : "Foto dikompres otomatis. PDF maksimal 600 KB di demo."}</p>
    </div>
  )
}

/** Daftar bukti: gambar mini, ketuk untuk pratinjau dan unduh. */
export function ProofList({ proofs, onRemove }: { proofs: Proof[]; onRemove?: (id: string) => void }) {
  const [open, setOpen] = useState<Proof | null>(null)
  if (!proofs.length) return null
  return (
    <>
      <ul className="grid grid-cols-3 gap-2">
        {proofs.map((p) => (
          <li key={p.id} className="relative aspect-square overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/5">
            <button
              type="button"
              onClick={() => setOpen(p)}
              aria-label={`Buka bukti ${p.name}, ${proofKindName(p.kind)}`}
              className="flex size-full flex-col items-center justify-center focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
              {p.dataUrl && p.mime.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element -- pratinjau data URL lokal
                <img src={p.dataUrl} alt="" className="size-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-1 p-2 text-center text-xs text-muted-foreground">
                  <FileText className="size-6" aria-hidden />
                  <span className="line-clamp-2 break-all">{p.name}</span>
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 truncate bg-card/90 px-1.5 py-0.5 text-[0.6875rem] font-medium">{proofKindName(p.kind)}</span>
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(p.id)}
                aria-label={`Hapus ${p.name}`}
                className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-card/90 ring-1 ring-foreground/10 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="break-all">{open?.name}</DialogTitle>
            <DialogDescription>
              {open && `${proofKindName(open.kind)} · ${formatSize(open.size)} · ${dateTime(open.addedAt)}`}
            </DialogDescription>
          </DialogHeader>
          {open?.dataUrl && open.mime.startsWith("image/") && (
            // eslint-disable-next-line @next/next/no-img-element -- pratinjau data URL lokal
            <img src={open.dataUrl} alt={`Bukti ${open.name}`} className="max-h-[60dvh] w-full rounded-xl object-contain" />
          )}
          {open?.dataUrl && open.mime === "application/pdf" && (
            <iframe src={open.dataUrl} title={`Pratinjau ${open.name}`} className="h-[60dvh] w-full rounded-xl border" />
          )}
          {open && !open.dataUrl && (
            <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground text-pretty">
              {open.size === 0 ? "Ini bukti contoh pada data demo, jadi tidak ada gambarnya." : "File ini tidak bisa dipratinjau di demo (format tidak didukung atau terlalu besar)."}
            </p>
          )}
          {open?.dataUrl && (
            <Button onClick={() => downloadProof(open)}>
              <DownloadSimple aria-hidden />
              Unduh
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
