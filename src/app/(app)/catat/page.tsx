import type { Metadata } from "next"
import { Suspense } from "react"
import { RecordForm } from "./record-form"

export const metadata: Metadata = { title: "Catat transaksi" }

export default function CatatPage() {
  return (
    <Suspense>
      <RecordForm />
    </Suspense>
  )
}
