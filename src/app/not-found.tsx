import type { Metadata } from "next"
import Link from "next/link"
import { Mascot } from "@/components/app/mascot"

export const metadata: Metadata = { title: "Halaman tidak ditemukan" }

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <Mascot pose="look" className="size-36 text-foreground" />
      <h1 className="text-xl font-semibold text-balance">Halaman tidak ditemukan</h1>
      <p className="text-sm text-muted-foreground text-pretty">Alamatnya mungkin salah atau halamannya sudah dipindahkan.</p>
      <Link href="/" className="mt-2 inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground">
        Kembali ke Beranda
      </Link>
    </main>
  )
}
