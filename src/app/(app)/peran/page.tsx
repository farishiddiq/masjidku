"use client"

import { useState } from "react"
import { Check, Minus, Plus } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { ChoiceGroup } from "@/components/app/choice-group"
import { PageHeader } from "@/components/app/page-header"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { shakeInvalid } from "@/lib/motion"
import { can, initialsOf, PERMISSION_MATRIX, ROLE_INFO, ROLES } from "@/lib/permissions"
import { addMember, meOf, resetMemberPassword, setMemberActive, setMemberRole, useDemo } from "@/lib/store"
import type { Member, Role } from "@/lib/types"
import { cn } from "@/lib/utils"
import { normalizeEmail, useWorkspace } from "@/lib/workspace"

const COLUMNS: { key: Role | "jamaah"; label: string }[] = [
  { key: "bendahara", label: "Bendahara" },
  { key: "ketua", label: "Ketua" },
  { key: "pengurus", label: "Pengurus" },
  { key: "jamaah", label: "Jamaah" },
]

const ROLE_OPTIONS = ROLES.map((r) => ({ value: r, label: ROLE_INFO[r].label }))

function Mark({ yes }: { yes: boolean }) {
  return yes ? (
    <>
      <Check className="mx-auto size-4 text-positive" weight="bold" aria-hidden />
      <span className="sr-only">Bisa</span>
    </>
  ) : (
    <>
      <Minus className="mx-auto size-4 text-muted-foreground" aria-hidden />
      <span className="sr-only">Tidak</span>
    </>
  )
}

export default function PeranPage() {
  const state = useDemo()
  const { role, members } = state
  const me = meOf(state)
  const info = ROLE_INFO[role]
  const manage = can(role, "pengurus")
  const mine = PERMISSION_MATRIX.filter((m) => m[role])
  const others = PERMISSION_MATRIX.filter((m) => !m[role])
  const [editing, setEditing] = useState<Member | null>(null)
  const [adding, setAdding] = useState(false)

  const sorted = [...members].sort((a, b) => Number(b.active) - Number(a.active) || ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.name.localeCompare(b.name))

  return (
    <>
      <PageHeader title={manage ? "Pengurus & hak akses" : "Peran & hak akses"} backHref="/lainnya" />
      <div className="flex flex-col gap-4 px-4 pt-2">
        <section aria-labelledby="peran-saya" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <p className="text-xs text-muted-foreground">Anda masuk sebagai</p>
          <h2 id="peran-saya" className="text-lg font-semibold">{info.label}</h2>
          <p className="text-sm text-muted-foreground">{info.tagline}</p>

          <h3 className="mt-4 text-xs font-semibold text-muted-foreground">Yang dapat Anda lakukan</h3>
          <ul className="mt-2 flex flex-col gap-2 text-sm">
            {mine.map((m) => (
              <li key={m.label} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-positive" weight="bold" aria-hidden />
                <span>{m.label}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 text-xs font-semibold text-muted-foreground">Dilakukan peran lain</h3>
          <ul className="mt-2 flex flex-col gap-2 text-sm text-muted-foreground">
            {others.map((m) => (
              <li key={m.label} className="flex gap-2">
                <Minus className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {m.label}
                  {m.hint && <span className="block text-xs">{m.hint}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="anggota" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="anggota" className="text-sm font-semibold">Anggota pengurus</h2>
            {manage && (
              <Button size="sm" onClick={() => setAdding(true)}>
                <Plus aria-hidden />
                Tambah
              </Button>
            )}
          </div>
          <ul className="mt-3 divide-y">
            {sorted.map((m) => {
              const row = (
                <>
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground", !m.active && "opacity-50")} aria-hidden>
                    {initialsOf(m.name)}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-medium">
                      {m.name}
                      {m.id === me?.id && <span className="ml-2 text-xs font-semibold text-primary">Anda</span>}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {ROLE_INFO[m.role].label}{!m.active && " · Nonaktif"}{manage && ` · ${m.email}`}
                    </span>
                  </span>
                </>
              )
              return (
                <li key={m.id}>
                  {manage && m.id !== me?.id ? (
                    <button
                      type="button"
                      onClick={() => setEditing(m)}
                      aria-label={`Kelola ${m.name}`}
                      className="flex min-h-16 w-full items-center gap-3 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                    >
                      {row}
                      <span className="text-xs font-medium text-primary">Kelola</span>
                    </button>
                  ) : (
                    <div className="flex min-h-16 items-center gap-3 py-3">{row}</div>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground text-pretty">
            {manage
              ? "Setiap penambahan, perubahan peran, dan penonaktifan tercatat di audit trail. Pengurus nonaktif tidak bisa masuk, tetapi riwayat kerjanya tetap utuh."
              : "Hanya Ketua DKM yang dapat mengelola anggota pengurus."}
          </p>
        </section>

        <section aria-labelledby="matriks" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="matriks" className="text-sm font-semibold">Hak akses per peran</h2>
          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">Perbandingan hak akses Bendahara, Ketua DKM, Pengurus, dan Jamaah</caption>
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="pb-2 text-left font-medium">Kemampuan</th>
                {COLUMNS.map((c) => (
                  <th key={c.key} scope="col" className={cn("w-14 pb-2 text-center text-[0.6875rem] font-medium", c.key === role && "text-foreground")}>
                    {c.label}
                    {c.key === role && <span className="block text-[0.6875rem] font-semibold text-primary">Anda</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_MATRIX.map((m) => (
                <tr key={m.label} className="border-t align-top">
                  <th scope="row" className="py-2.5 pr-2 text-left font-normal text-pretty">{m.label}</th>
                  {COLUMNS.map((c) => (
                    <td key={c.key} className={cn("py-2.5 text-center", c.key === role && "bg-accent/50")}>
                      <Mark yes={m[c.key]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <AddMemberDialog open={adding} onOpenChange={setAdding} />
      <ManageMemberDialog member={editing} onClose={() => setEditing(null)} />
    </>
  )
}

function AddMemberDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const reg = useWorkspace()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<Role>("bendahara")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const known = email.includes("@") && reg.credentials.some((c) => c.email === normalizeEmail(email))

  function close(o: boolean) {
    if (!o) {
      setName(""); setEmail(""); setRole("bendahara"); setPassword(""); setError("")
    }
    onOpenChange(o)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const res = addMember({ name, email, role, password })
    if (!res.ok) {
      setError(res.error)
      shakeInvalid()
      return
    }
    toast.success(`${name.trim()} ditambahkan sebagai ${ROLE_INFO[role].label}`, {
      description: known ? "Memakai akun yang sudah ada." : "Berikan email dan kata sandi sementara kepada yang bersangkutan.",
    })
    close(false)
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Tambah pengurus</DialogTitle>
            <DialogDescription>Pengurus bisa masuk dengan email dan kata sandi sementara, lalu menggantinya sendiri.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="n-nama">Nama</Label>
            <Input id="n-nama" value={name} onChange={(e) => { setName(e.target.value); setError("") }} autoComplete="off" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="n-email">Email</Label>
            <Input id="n-email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => { setEmail(e.target.value); setError("") }} autoComplete="off" />
          </div>
          <ChoiceGroup<Role> name="peran-baru" legend="Peran" options={ROLE_OPTIONS} value={role} onChange={setRole} />
          <p className="-mt-2 text-xs text-muted-foreground text-pretty">{ROLE_INFO[role].tagline}.</p>
          {known ? (
            <p className="rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground text-pretty">Email ini sudah punya akun. Kata sandinya tidak berubah.</p>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="n-pass">Kata sandi sementara</Label>
              <Input id="n-pass" value={password} onChange={(e) => { setPassword(e.target.value); setError("") }} autoComplete="off" placeholder="Minimal 8 karakter" />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <Button type="button" variant="outline" onClick={() => close(false)}>Batal</Button>
            <Button type="submit">Tambahkan</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ManageMemberDialog({ member, onClose }: { member: Member | null; onClose: () => void }) {
  const { members } = useDemo()
  // Ambil data terbaru supaya dialog ikut berubah setelah peran/status diubah
  const live = member ? members.find((m) => m.id === member.id) ?? member : null
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")

  function close() {
    setPassword("")
    setError("")
    onClose()
  }

  if (!live) return null

  function run(res: { ok: true } | { ok: false; error: string }, message: string) {
    if (!res.ok) {
      setError(res.error)
      shakeInvalid()
      return
    }
    setError("")
    toast.success(message)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{live.name}</DialogTitle>
          <DialogDescription>{live.email}</DialogDescription>
        </DialogHeader>

        <ChoiceGroup<Role>
          name="peran-ubah"
          legend="Peran"
          options={ROLE_OPTIONS}
          value={live.role}
          onChange={(r) => run(setMemberRole(live.id, r), `Peran ${live.name} menjadi ${ROLE_INFO[r].label}`)}
        />
        <p className="-mt-2 text-xs text-muted-foreground text-pretty">{ROLE_INFO[live.role].tagline}.</p>

        <div className="flex flex-col gap-2 border-t pt-4">
          <Label htmlFor="r-pass">Atur ulang kata sandi</Label>
          <div className="flex gap-2">
            <Input id="r-pass" value={password} onChange={(e) => { setPassword(e.target.value); setError("") }} placeholder="Kata sandi sementara baru" autoComplete="off" aria-invalid={error ? true : undefined} />
            <Button
              variant="outline"
              onClick={() => {
                const res = resetMemberPassword(live.id, password)
                run(res, "Kata sandi diatur ulang")
                if (res.ok) setPassword("")
              }}
            >
              Atur
            </Button>
          </div>
        </div>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
          <Button
            variant={live.active ? "destructive" : "default"}
            onClick={() => run(setMemberActive(live.id, !live.active), live.active ? `${live.name} dinonaktifkan` : `${live.name} diaktifkan kembali`)}
          >
            {live.active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
          <Button variant="outline" onClick={close}>Selesai</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
