"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { Check, Copy, Eye, Printer } from "@phosphor-icons/react/ssr"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function ShareActions({ url }: { url: string }) {
  // Copy to Clipboard: ikon & label berganti di tempat selama 1,5 detik setelah salinan berhasil.
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <div data-print-hide className="grid grid-cols-2 gap-2">
      <Button
        variant="outline"
        className={cn(copied && "border-positive text-positive hover:text-positive")}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            clearTimeout(timer.current)
            setCopied(true)
            timer.current = setTimeout(() => setCopied(false), 1500)
            toast.success("Tautan disalin", { description: "Siap dibagikan ke grup WhatsApp." })
          } catch {
            toast.error("Tidak bisa menyalin otomatis", { description: url })
          }
        }}
      >
        <span className="relative size-4" aria-hidden>
          <Copy className={cn("absolute inset-0 transition duration-200", copied && "scale-50 opacity-0")} />
          <Check weight="bold" className={cn("absolute inset-0 scale-50 opacity-0 transition duration-200 ease-(--ease-spring)", copied && "scale-100 opacity-100")} />
        </span>
        {/* Dua label ditumpuk di sel grid yang sama: berganti tanpa menggeser tata letak. */}
        <span className="grid">
          <span className={cn("[grid-area:1/1] transition duration-200", copied && "-translate-y-1 opacity-0")} aria-hidden={copied}>Salin tautan</span>
          <span className={cn("[grid-area:1/1] translate-y-1 opacity-0 transition duration-200", copied && "translate-y-0 opacity-100")} aria-hidden={!copied}>
            Tersalin
          </span>
        </span>
      </Button>
      <Button variant="outline" onClick={() => window.print()}>
        <Printer aria-hidden />
        Cetak QR
      </Button>
      <Link
        href="/publik"
        className="press col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Eye className="size-4" aria-hidden />
        Lihat sebagai jamaah
      </Link>
    </div>
  )
}
