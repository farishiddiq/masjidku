import type { Metadata, Viewport } from "next"
import { IBM_Plex_Sans } from "next/font/google"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: { default: "MasjidKu · Keuangan Masjid", template: "%s · MasjidKu" },
  description: "Pencatatan keuangan masjid yang tertib, transparan, dan mudah dipahami jamaah.",
  manifest: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/manifest.webmanifest`,
  appleWebApp: { capable: true, title: "MasjidKu", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f9fbfa",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${plex.variable} antialiased`}>
      <body className="min-h-dvh bg-background">
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  )
}
