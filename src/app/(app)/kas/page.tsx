import type { Metadata } from "next"
import { Suspense } from "react"
import { RouteReveal } from "@/components/app/route-reveal"
import { AccountsView } from "./accounts-view"

export const metadata: Metadata = { title: "Kas & Dana" }

export default function KasPage() {
  return (
    <Suspense>
      <RouteReveal>
        <AccountsView />
      </RouteReveal>
    </Suspense>
  )
}
