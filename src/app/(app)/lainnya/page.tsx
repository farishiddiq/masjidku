"use client"

import Link from "next/link"
import { useState } from "react"
import { CaretRight as ChevronRight, Globe, ClockCounterClockwise as History, Bank as Landmark, QrCode, ArrowCounterClockwise as RotateCcw, Gear, Paperclip, ShieldCheck, UsersThree } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { ChoiceGroup } from "@/components/app/choice-group"
import { PageHeader } from "@/components/app/page-header"
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { MOSQUE, USERS } from "@/lib/demo-data"
import { can, ROLE_INFO } from "@/lib/permissions"
import { resetDemo, setRole, useDemo } from "@/lib/store"
import { type ThemePref, useTheme } from "@/lib/theme"
import type { Role } from "@/lib/types"

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ""

export default function LainnyaPage() {
  const { role, transactions } = useDemo()
  const { pref, setPref } = useTheme()
  const [resetOpen, setResetOpen] = useState(false)
  const pending = transactions.filter((t) => t.status === "menunggu").length

  const isKetua = can(role, "setujui")
  const menu = [
    { href: "/kas", label: "Kas & Dana", hint: isKetua ? "Saldo & jenis dana (hanya baca)" : "Saldo, rekonsiliasi, jenis dana", icon: Landmark },
    {
      href: "/persetujuan",
      label: isKetua ? "Persetujuan" : "Status persetujuan",
      hint: pending ? (isKetua ? `${pending} menunggu keputusan Anda` : `${pending} menunggu Ketua DKM`) : "Tidak ada antrean",
      icon: ShieldCheck,
      badge: pending,
    },
    ...(can(role, "audit") ? [{ href: "/audit", label: "Audit trail", hint: "Aktivitas bendahara & seluruh perubahan", icon: History }] : []),
    { href: "/bukti", label: "Bukti transaksi", hint: "Foto kuitansi, nota, dan dokumen", icon: Paperclip },
    { href: "/pengaturan", label: "Pengaturan", hint: isKetua ? "Batas persetujuan, pengingat, cadangan" : "Aturan berlaku & cadangan data", icon: Gear },
    { href: "/peran", label: "Peran & hak akses", hint: isKetua ? "Hak akses & anggota pengurus" : "Apa yang dapat Anda lakukan", icon: UsersThree },
    { href: "/transparansi", label: "QR transparansi", hint: "Cetak untuk papan & kotak infak", icon: QrCode },
    { href: "/publik", label: "Halaman publik", hint: "Tampilan untuk jamaah", icon: Globe },
  ]

  return (
    <>
      <PageHeader title="Lainnya" />
      <div className="flex flex-col gap-6 px-4 pt-2">
        <section aria-labelledby="profil" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 pb-1">
              <h2 id="profil" className="text-sm text-muted-foreground">{MOSQUE.name}</h2>
              <p className="mt-0.5 font-semibold">{USERS[role]}</p>
              <p className="text-xs text-muted-foreground text-pretty">{ROLE_INFO[role].tagline}</p>
            </div>
            {/* Maskot dekoratif; peran sudah dijelaskan teks di sebelahnya. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${BASE_PATH}/mascot/kubi-pengurus.png`}
              alt=""
              width={290}
              height={560}
              decoding="async"
              className="-mt-6 h-32 w-auto shrink-0 select-none drop-shadow-sm"
            />
          </div>
          <div className="mt-4">
            <ChoiceGroup<Role>
              name="peran"
              legend="Masuk sebagai (demo)"
              variant="segment"
              value={role}
              onChange={(r) => {
                setRole(r)
                toast.success(`Sekarang sebagai ${ROLE_INFO[r].label}`, { description: ROLE_INFO[r].tagline })
              }}
              options={[
                { value: "bendahara", label: "Bendahara" },
                { value: "ketua", label: "Ketua DKM" },
              ]}
            />
          </div>
        </section>

        <section aria-labelledby="tampilan" className="rounded-2xl bg-card p-4 ring-1 ring-foreground/5">
          <h2 id="tampilan" className="sr-only">Tampilan</h2>
          <ChoiceGroup<ThemePref>
            name="tampilan"
            legend="Tampilan"
            variant="segment"
            value={pref}
            onChange={setPref}
            options={[
              { value: "system", label: "Otomatis" },
              { value: "light", label: "Terang" },
              { value: "dark", label: "Gelap" },
            ]}
          />
          <p className="mt-2 text-xs text-muted-foreground text-pretty">Otomatis mengikuti pengaturan perangkat. Laporan yang dicetak selalu terang.</p>
        </section>

        <nav aria-label="Menu lainnya">
          <ul className="divide-y overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/5">
            {menu.map((m) => (
              <li key={m.href}>
                <Link
                  href={m.href}
                  transitionTypes={["nav-forward"]} data-nav="forward"
                  className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground" aria-hidden>
                    <m.icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{m.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{m.hint}</span>
                  </span>
                  {m.badge ? (
                    <span className="rounded-full bg-warning-surface px-2 py-0.5 text-xs font-semibold text-warning tabular-nums">{m.badge}</span>
                  ) : null}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="demo" className="flex flex-col gap-3">
          <h2 id="demo" className="text-sm font-semibold">Data demo</h2>
          <p className="text-sm text-muted-foreground text-pretty">
            Prototipe ini menyimpan data di perangkat Anda. Belum terhubung ke server.
          </p>
          <Button variant="outline" onClick={() => setResetOpen(true)} className="w-fit">
            <RotateCcw aria-hidden />
            Reset data demo
          </Button>
        </section>
      </div>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset data demo?</AlertDialogTitle>
            <AlertDialogDescription>
              Semua transaksi, koreksi, dan rekonsiliasi yang Anda buat di perangkat ini akan hilang dan kembali ke data awal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <Button
              variant="destructive"
              onClick={() => {
                resetDemo()
                setResetOpen(false)
                toast.success("Data demo dikembalikan ke awal")
              }}
            >
              Reset
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
