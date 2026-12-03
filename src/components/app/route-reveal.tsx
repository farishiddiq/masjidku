"use client"

import { ViewTransition } from "react"
import { getNavDirection } from "@/lib/motion"

/**
 * Halaman yang membaca useSearchParams harus dibungkus <Suspense> (ekspor statis), sehingga isinya baru muncul
 * SETELAH transisi rute selesai; tanpa ini isi halaman "meloncat" masuk. ViewTransition dengan enter di dalam
 * Suspense menganimasikan kemunculan itu (pola "Suspense reveal" di panduan View Transitions Next.js),
 * memakai arah navigasi yang dicatat saat tautan diklik.
 */
export function RouteReveal({ children }: { children: React.ReactNode }) {
  const dir = getNavDirection()
  return (
    <ViewTransition enter={dir === "forward" ? "vt-forward" : dir === "back" ? "vt-back" : "vt-reveal"} default="none">
      <div>{children}</div>
    </ViewTransition>
  )
}
