"use client"

import { Check, Minus } from "@phosphor-icons/react/ssr"
import { PageHeader } from "@/components/app/page-header"
import { USERS } from "@/lib/demo-data"
import { can, PERMISSION_MATRIX, ROLE_INFO } from "@/lib/permissions"
import { useDemo } from "@/lib/store"
import type { Role } from "@/lib/types"
import { cn } from "@/lib/utils"

const COLUMNS: { key: "bendahara" | "ketua" | "jamaah"; label: string }[] = [
  { key: "bendahara", label: "Bendahara" },
  { key: "ketua", label: "Ketua" },
  { key: "jamaah", label: "Jamaah" },
]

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
  const { role } = useDemo()
  const info = ROLE_INFO[role]
  const mine = PERMISSION_MATRIX.filter((m) => m[role as Role])
  const others = PERMISSION_MATRIX.filter((m) => !m[role as Role])

  return (
    <>
      <PageHeader title="Peran & hak akses" backHref="/lainnya" />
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

        <section aria-labelledby="matriks" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="matriks" className="text-sm font-semibold">Hak akses per peran</h2>
          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">Perbandingan hak akses Bendahara, Ketua DKM, dan Jamaah</caption>
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="pb-2 text-left font-medium">Kemampuan</th>
                {COLUMNS.map((c) => (
                  <th key={c.key} scope="col" className={cn("w-16 pb-2 text-center font-medium", c.key === role && "text-foreground")}>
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

        <section aria-labelledby="anggota" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="anggota" className="text-sm font-semibold">Anggota pengurus</h2>
          {can(role, "pengurus") ? (
            <>
              <ul className="mt-3 divide-y">
                {(["bendahara", "ketua"] as const).map((r) => (
                  <li key={r} className="flex items-center gap-3 py-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground" aria-hidden>
                      {ROLE_INFO[r].initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{USERS[r].split(" · ")[0]}</span>
                      <span className="block text-xs text-muted-foreground">{ROLE_INFO[r].label}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground text-pretty">
                Mengundang pengurus baru dan mengubah peran akan aktif setelah aplikasi terhubung ke database. Setiap perubahan hak akses wajib tercatat di audit trail.
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground text-pretty">Hanya Ketua DKM yang dapat mengelola anggota pengurus.</p>
          )}
        </section>
      </div>
    </>
  )
}
