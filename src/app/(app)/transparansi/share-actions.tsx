"use client"

import Link from "next/link"
import { Copy, Eye, Printer } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"

export function ShareActions({ url }: { url: string }) {
  return (
    <div data-print-hide className="grid grid-cols-2 gap-2">
      <Button
        variant="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            toast.success("Tautan disalin", { description: "Siap dibagikan ke grup WhatsApp." })
          } catch {
            toast.error("Tidak bisa menyalin otomatis", { description: url })
          }
        }}
      >
        <Copy aria-hidden />
        Salin tautan
      </Button>
      <Button variant="outline" onClick={() => window.print()}>
        <Printer aria-hidden />
        Cetak QR
      </Button>
      <Link
        href="/publik"
        className="col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Eye className="size-4" aria-hidden />
        Lihat sebagai jamaah
      </Link>
    </div>
  )
}
