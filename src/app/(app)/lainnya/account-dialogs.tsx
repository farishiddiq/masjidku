"use client"

import { useState } from "react"
import { Check, Plus } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { shakeInvalid } from "@/lib/motion"
import { changeOwnPassword, createMosque, myMosques, switchMosque, useDemo } from "@/lib/store"
import { useWorkspace } from "@/lib/workspace"
import { cn } from "@/lib/utils"

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [error, setError] = useState("")

  function close(o: boolean) {
    if (!o) {
      setCurrent("")
      setNext("")
      setError("")
    }
    onOpenChange(o)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const res = changeOwnPassword(current, next)
    if (!res.ok) {
      setError(res.error)
      shakeInvalid()
      return
    }
    toast.success("Kata sandi diubah")
    close(false)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Ganti kata sandi</DialogTitle>
            <DialogDescription>Minimal 8 karakter. Perubahan tercatat di audit trail tanpa menyimpan kata sandinya.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="pw-lama">Kata sandi saat ini</Label>
            <Input id="pw-lama" type="password" autoComplete="current-password" value={current} onChange={(e) => { setCurrent(e.target.value); setError("") }} aria-invalid={error ? true : undefined} aria-describedby={error ? "pw-error" : undefined} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="pw-baru">Kata sandi baru</Label>
            <Input id="pw-baru" type="password" autoComplete="new-password" value={next} onChange={(e) => { setNext(e.target.value); setError("") }} aria-invalid={error ? true : undefined} />
          </div>
          {error && <p id="pw-error" role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <Button type="button" variant="outline" onClick={() => close(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function MosqueSwitcherDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const reg = useWorkspace()
  useDemo() // ikut render ulang saat keanggotaan berubah
  const mine = myMosques()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState("")
  const [address, setAddress] = useState("")
  const [error, setError] = useState("")

  function close(o: boolean) {
    if (!o) {
      setAdding(false)
      setName("")
      setAddress("")
      setError("")
    }
    onOpenChange(o)
  }

  function pick(id: string, label: string) {
    if (id === reg.activeMosqueId) return close(false)
    const res = switchMosque(id)
    if (!res.ok) return toast.error(res.error)
    toast.success(`Berpindah ke ${label}`)
    close(false)
  }

  function add(e: React.FormEvent) {
    e.preventDefault()
    const res = createMosque({ name, address })
    if (!res.ok) {
      setError(res.error)
      shakeInvalid()
      return
    }
    toast.success("Masjid dibuat", { description: "Anda menjadi Ketua DKM. Lengkapi profil dan tambahkan bendahara." })
    close(false)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{adding ? "Tambah masjid" : "Masjid saya"}</DialogTitle>
          <DialogDescription>
            {adding ? "Data tiap masjid terpisah penuh: kas, dana, transaksi, dan pengurusnya." : "Pilih masjid yang ingin Anda kelola."}
          </DialogDescription>
        </DialogHeader>

        {adding ? (
          <form onSubmit={add} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="m-nama">Nama masjid</Label>
              <Input id="m-nama" value={name} onChange={(e) => { setName(e.target.value); setError("") }} placeholder="Contoh: Masjid Nurul Huda" aria-invalid={error ? true : undefined} aria-describedby={error ? "m-error" : undefined} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="m-alamat">Alamat (opsional)</Label>
              <Input id="m-alamat" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Jalan, kota" />
            </div>
            {error && <p id="m-error" role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
              <Button type="button" variant="outline" onClick={() => setAdding(false)}>Kembali</Button>
              <Button type="submit">Buat masjid</Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {mine.map((m) => {
                const active = m.id === reg.activeMosqueId
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => pick(m.id, m.name)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "press flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 text-left ring-1 ring-foreground/10 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
                        active && "bg-accent text-accent-foreground ring-primary/40",
                      )}
                    >
                      <span className="min-w-0 truncate text-sm font-medium">{m.name}</span>
                      {active && <Check className="size-4 shrink-0" weight="bold" aria-label="Aktif" />}
                    </button>
                  </li>
                )
              })}
            </ul>
            <Button variant="outline" onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Tambah masjid
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
