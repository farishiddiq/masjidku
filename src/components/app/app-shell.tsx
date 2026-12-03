"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense } from "react"
import { ChartBar as ChartColumn, DotsThree as Ellipsis, Globe, ClockCounterClockwise as History, House, Bank as Landmark, Plus, Receipt as ReceiptText, ShieldCheck } from "@phosphor-icons/react/ssr"
import { cn } from "@/lib/utils"
import { MOSQUE } from "@/lib/demo-data"
import { useDemo } from "@/lib/store"

/*
 * z-index scale (tetap): header 10 · bottom nav / sidebar 20 · overlay & dialog 50
 */

const MOBILE_NAV = [
  { href: "/", label: "Beranda", icon: House },
  { href: "/transaksi", label: "Transaksi", icon: ReceiptText },
  { href: "/catat", label: "Catat", icon: Plus, primary: true },
  { href: "/laporan", label: "Laporan", icon: ChartColumn },
  { href: "/lainnya", label: "Lainnya", icon: Ellipsis },
]

const DESKTOP_NAV = [
  { href: "/", label: "Dashboard", icon: House },
  { href: "/transaksi", label: "Transaksi", icon: ReceiptText },
  { href: "/kas", label: "Kas & Dana", icon: Landmark },
  { href: "/laporan", label: "Laporan", icon: ChartColumn },
  { href: "/persetujuan", label: "Persetujuan", icon: ShieldCheck },
  { href: "/audit", label: "Audit trail", icon: History },
  { href: "/lainnya", label: "Lainnya", icon: Ellipsis },
]

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={<Sidebar pathname="" />}>
        <SidebarWithPath />
      </Suspense>

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-2xl pb-[calc(5.5rem+env(safe-area-inset-bottom))] has-[[data-fullscreen-form]]:pb-0 lg:pb-12">
          {children}
        </main>
      </div>

      <Suspense fallback={<BottomNav pathname="" />}>
        <BottomNavWithPath />
      </Suspense>
    </div>
  )
}

function usePendingCount() {
  const { transactions } = useDemo()
  return transactions.filter((t) => t.status === "menunggu").length
}

function SidebarWithPath() {
  return <Sidebar pathname={usePathname()} />
}

function BottomNavWithPath() {
  return <BottomNav pathname={usePathname()} />
}

function Sidebar({ pathname }: { pathname: string }) {
  const pending = usePendingCount()
  return (
    <aside
      data-print-hide
      className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r bg-card px-4 py-6 lg:flex"
    >
      <div className="px-2">
        <p className="text-xs font-medium text-muted-foreground">Keuangan</p>
        <p className="text-base font-semibold text-balance">{MOSQUE.name}</p>
      </div>
      <Link
        href="/catat"
        className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Plus className="size-4" aria-hidden />
        Catat transaksi
      </Link>
      <nav aria-label="Menu utama" className="mt-6">
        <ul className="flex flex-col gap-1">
          {DESKTOP_NAV.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
                    active && "bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <item.icon className="size-5" aria-hidden />
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/persetujuan" && pending > 0 && (
                    <span className="rounded-full bg-warning-surface px-2 text-xs font-semibold text-warning tabular-nums">
                      {pending}
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      <Link
        href="/publik"
        className="mt-auto flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Globe className="size-5" aria-hidden />
        Halaman publik
      </Link>
    </aside>
  )
}

function BottomNav({ pathname }: { pathname: string }) {
  const pending = usePendingCount()
  if (pathname.startsWith("/catat")) return null
  return (
    <nav
      aria-label="Menu utama"
      data-print-hide
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {MOBILE_NAV.map((item) => {
          const active = isActive(pathname, item.href)
          if (item.primary) {
            return (
              <li key={item.href} className="flex justify-center">
                <Link
                  href={item.href}
                  className="flex flex-col items-center gap-1 pt-1.5 pb-2 text-xs font-medium text-foreground focus-visible:outline-none [&:focus-visible>span]:ring-3 [&:focus-visible>span]:ring-ring"
                >
                  <span className="flex h-9 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <item.icon className="size-5" aria-hidden />
                  </span>
                  {item.label}
                </Link>
              </li>
            )
          }
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground focus-visible:bg-muted focus-visible:outline-none",
                  active && "text-primary",
                )}
              >
                <item.icon className="size-6" weight={active ? "fill" : "regular"} aria-hidden />
                {item.label}
                {item.href === "/lainnya" && pending > 0 && (
                  <>
                    <span className="absolute top-2 left-1/2 ml-2 size-2 rounded-full bg-warning" aria-hidden />
                    <span className="sr-only">, {pending} transaksi menunggu persetujuan</span>
                  </>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
