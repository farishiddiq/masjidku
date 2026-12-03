import type { Metadata } from "next"
import { PageHeader } from "@/components/app/page-header"
import { QrCard } from "./qr-card"

export const metadata: Metadata = { title: "QR transparansi" }

export default function TransparansiPage() {
  return (
    <>
      <PageHeader title="QR transparansi" backHref="/lainnya" />
      <QrCard />
    </>
  )
}
