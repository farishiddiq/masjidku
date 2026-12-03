import type { Metadata } from "next"
import { PublicView } from "./public-view"

export const metadata: Metadata = {
  title: "Transparansi keuangan",
  description: "Laporan keuangan masjid untuk jamaah.",
}

export default function PublikPage() {
  return <PublicView />
}
