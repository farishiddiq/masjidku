import type { Metadata } from "next"
import { Suspense } from "react"
import { RouteReveal } from "@/components/app/route-reveal"
import { TransactionsView } from "./transactions-view"

export const metadata: Metadata = { title: "Transaksi" }

export default function TransaksiPage() {
  return (
    <Suspense>
      <RouteReveal>
        <TransactionsView />
      </RouteReveal>
    </Suspense>
  )
}
