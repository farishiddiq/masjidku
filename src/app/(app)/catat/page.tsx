import type { Metadata } from "next"
import { Suspense } from "react"
import { RouteReveal } from "@/components/app/route-reveal"
import { RecordGate } from "./record-gate"

export const metadata: Metadata = { title: "Catat transaksi" }

export default function CatatPage() {
  return (
    <Suspense>
      <RouteReveal>
        <RecordGate />
      </RouteReveal>
    </Suspense>
  )
}
