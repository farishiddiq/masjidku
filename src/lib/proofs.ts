import type { Proof, ProofKind } from "./types"

export const PROOF_KINDS: { id: ProofKind; name: string }[] = [
  { id: "kuitansi", name: "Foto kuitansi" },
  { id: "nota", name: "Foto nota" },
  { id: "transfer", name: "Screenshot transfer" },
  { id: "kegiatan", name: "Foto kegiatan" },
  { id: "dokumen", name: "Dokumen pendukung" },
]
export const proofKindName = (k: ProofKind) => PROOF_KINDS.find((p) => p.id === k)?.name ?? k

/** Demo: bukti disimpan di browser, jadi dibatasi. Kelak diganti Supabase Storage (private). */
const MAX_EDGE = 1280
const MAX_PDF_BYTES = 600_000

const uid = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const dataUrlBytes = (url: string) => Math.round(((url.length - url.indexOf(",") - 1) * 3) / 4)

function readAsDataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

async function shrinkImage(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL("image/jpeg", 0.72)
}

export async function fileToProof(file: File, kind: ProofKind, addedAt: string): Promise<Proof> {
  const base = { id: uid(), name: file.name, kind, addedAt }
  try {
    if (file.type.startsWith("image/")) {
      const dataUrl = await shrinkImage(file)
      return { ...base, mime: "image/jpeg", size: dataUrlBytes(dataUrl), dataUrl }
    }
    if (file.type === "application/pdf" && file.size <= MAX_PDF_BYTES) {
      return { ...base, mime: file.type, size: file.size, dataUrl: await readAsDataUrl(file) }
    }
  } catch {
    // HEIC atau berkas rusak: simpan metadata saja
  }
  return { ...base, mime: file.type || "application/octet-stream", size: file.size }
}

/** Logo masjid: gambar dikecilkan ke 320px dan disimpan sebagai PNG agar latar transparan tetap utuh. */
export async function fileToLogo(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Pilih berkas gambar (PNG atau JPG).")
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL("image/png")
}

export function downloadProof(p: Proof) {
  if (!p.dataUrl) return
  const a = document.createElement("a")
  a.href = p.dataUrl
  a.download = p.name
  a.click()
}

export function formatSize(bytes: number) {
  if (!bytes) return "Contoh data"
  return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1).replace(".", ",")} MB`
}
