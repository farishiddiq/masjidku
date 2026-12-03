"use client"

import { useEffect, useState } from "react"
import QRCode from "qrcode"
import { MosqueLogo } from "@/components/app/mosque-logo"
import { useDemo } from "@/lib/store"
import { ShareActions } from "./share-actions"

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ""

/*
 * Situs diekspor statis, jadi alamat jamaah dihitung di browser dari alamat
 * yang sedang dibuka, bukan dari header server.
 */
export function QrCard() {
  const { profile } = useDemo()
  const [qr, setQr] = useState<{ url: string; svg: string } | null>(null)

  useEffect(() => {
    const url = `${window.location.origin}${BASE_PATH}/publik/`
    QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#0f2b22", light: "#ffffff" } }).then((svg) =>
      setQr({ url, svg }),
    )
  }, [])

  return (
    <div className="flex flex-col gap-4 px-4 pt-2">
      <section className="flex flex-col items-center gap-4 rounded-2xl bg-card p-6 text-center ring-1 ring-foreground/5">
        <div className="flex flex-col items-center gap-2">
          {profile.logo && <MosqueLogo profile={profile} className="size-16" />}
          <p className="text-lg font-semibold text-balance">{profile.name}</p>
          <p className="text-sm text-muted-foreground">Scan untuk melihat laporan keuangan</p>
        </div>
        {qr ? (
          <div
            role="img"
            aria-label={`Kode QR menuju ${qr.url}`}
            className="size-56 [&>svg]:size-full"
            dangerouslySetInnerHTML={{ __html: qr.svg }}
          />
        ) : (
          <div className="size-56 rounded-xl bg-muted" aria-hidden />
        )}
        <p className="max-w-full truncate text-xs text-muted-foreground">{qr?.url ?? "Menyiapkan tautan…"}</p>
      </section>
      {qr && <ShareActions url={qr.url} />}
      <p className="text-sm text-muted-foreground text-pretty">
        Cetak di papan pengumuman, kotak infak, atau laporan bulanan. Jamaah tidak perlu memasang aplikasi.
      </p>
    </div>
  )
}
