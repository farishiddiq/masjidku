import type { Metadata } from "next"
import { Suspense } from "react"
import { RouteReveal } from "@/components/app/route-reveal"
import { TransactionDetailPage } from "./detail-page"

export const metadata: Metadata = { title: "Detail transaksi" }

/*
 * Situs ini diekspor statis (GitHub Pages), jadi ID transaksi yang dibuat saat
 * berjalan tidak bisa menjadi segmen rute. ID dibaca dari ?id=.
 */
export default function Page() {
  return (
    <Suspense>
      <RouteReveal>
        <TransactionDetailPage />
      </RouteReveal>
    </Suspense>
  )
}
