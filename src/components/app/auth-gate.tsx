"use client"

import { useState } from "react"
import { Eye, EyeSlash } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { Mascot } from "@/components/app/mascot"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DEMO_MEMBERS, DEMO_PASSWORD } from "@/lib/demo-data"
import { shakeInvalid } from "@/lib/motion"
import { ROLE_INFO } from "@/lib/permissions"
import { login, meOf, useDemo } from "@/lib/store"
import { hashPassword, useHydrated, useWorkspace } from "@/lib/workspace"

/**
 * Seluruh aplikasi (selain halaman publik) hanya tampil bagi pengurus yang sudah masuk.
 * Ini gerbang di sisi klien untuk prototipe; keamanan sungguhan (server + RLS) datang bersama backend.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const ready = useHydrated()
  const reg = useWorkspace()
  const state = useDemo()
  if (!ready) return <div className="min-h-dvh" aria-busy="true" />
  if (!reg.sessionUserId || !meOf(state)) return <LoginScreen />
  return <>{children}</>
}

function LoginScreen() {
  const reg = useWorkspace()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [error, setError] = useState("")

  // Tombol akun demo hanya muncul selama kata sandi akun itu masih kata sandi demo.
  const demoAccounts = DEMO_MEMBERS.filter((m) => {
    const cred = reg.credentials.find((c) => c.email === m.email)
    return cred && cred.hash === hashPassword(DEMO_PASSWORD, cred.salt)
  })

  function submit(e: string, p: string) {
    const res = login(e, p)
    if (!res.ok) {
      setError(res.error)
      shakeInvalid()
      return
    }
    setError("")
    toast.success("Berhasil masuk")
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10 pt-safe">
      <div className="flex flex-col items-center gap-2 text-center">
        <Mascot pose="wave" className="size-28 text-foreground" />
        <h1 className="text-2xl font-semibold">MasjidKu</h1>
        <p className="text-sm text-muted-foreground text-pretty">Catatan keuangan masjid yang rapi dan transparan.</p>
      </div>

      <form
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault()
          if (!email.trim() || !password) {
            setError("Isi email dan kata sandi.")
            shakeInvalid()
            return
          }
          submit(email, password)
        }}
        className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/5"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="l-email">Email</Label>
          <Input
            id="l-email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError("") }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "l-error" : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="l-pass">Kata sandi</Label>
          <div className="relative">
            <Input
              id="l-pass"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError("") }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "l-error" : undefined}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={show}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
            >
              {show ? <EyeSlash className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
        {error && <p id="l-error" role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" size="lg">Masuk</Button>
      </form>

      {demoAccounts.length > 0 && (
        <section aria-labelledby="demo-akun" className="rounded-2xl bg-muted/60 p-4">
          <h2 id="demo-akun" className="text-sm font-semibold">Coba sebagai</h2>
          <p className="mt-1 text-xs text-muted-foreground text-pretty">
            Akun demo, kata sandi <span className="font-mono">{DEMO_PASSWORD}</span>. Ketuk untuk langsung masuk.
          </p>
          <ul className="mt-3 grid gap-2">
            {demoAccounts.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => submit(m.email, DEMO_PASSWORD)}
                  className="press flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-card px-4 text-left ring-1 ring-foreground/5 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{m.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{m.email}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">{ROLE_INFO[m.role].label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-center text-xs text-muted-foreground text-pretty">
        Prototipe: akun dan data tersimpan di perangkat ini. Masuk sungguhan lewat server menyusul bersama backend.
      </p>
    </div>
  )
}
