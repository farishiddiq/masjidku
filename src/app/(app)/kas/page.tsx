import type { Metadata } from "next"
import { Suspense } from "react"
import { AccountsView } from "./accounts-view"

export const metadata: Metadata = { title: "Kas & Dana" }

export default function KasPage() {
  return (
    <Suspense>
      <AccountsView />
    </Suspense>
  )
}
