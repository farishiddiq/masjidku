"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Suspense, useEffect, ViewTransition } from "react"
import { ChartBar as ChartColumn, DotsThree as Ellipsis, Globe, ClockCounterClockwise as History, House, Bank as Landmark, Paperclip, Plus, Receipt as ReceiptText, ShieldCheck, Target } from "@phosphor-icons/react/ssr"
import { cn } from "@/lib/utils"
import { AuthGate } from "@/components/app/auth-gate"
import { can, initialsOf, ROLE_INFO } from "@/lib/permissions"
import { setNavDirection } from "@/lib/motion"
import { meOf, useDemo } from "@/lib/store"
import type { Role } from "@/lib/types"

/*
 * z-index scale (tetap): header 10 · bottom nav / sidebar 20 · overlay & dialog 50
 */

type NavItem = { href: string; label: string; icon: typeof House; primary?: boolean }

function mobileNav(role: Role): NavItem[] {
  const center: NavItem =
    role === "ketua"
      ? { href: "/persetujuan", label: "Setujui", icon: ShieldCheck, primary: true }
      : role === "pengurus"
        ? { href: "/kas", label: "Kas", icon: Landmark, primary: true }
        : { href: "/catat", label: "Catat", icon: Plus, primary: true }
  return [
    { href: "/", label: "Beranda", icon: House },
    { href: "/transaksi", label: "Transaksi", icon: ReceiptText },
    center,
    { href: "/laporan", label: "Laporan", icon: ChartColumn },
    { href: "/lainnya", label: "Lainnya", icon: Ellipsis },
  ]
}

function desktopNav(role: Role): NavItem[] {
  return [
    { href: "/", label: "Dashboard", icon: House },
    { href: "/transaksi", label: "Transaksi", icon: ReceiptText },
    { href: "/kas", label: "Kas & Dana", icon: Landmark },
    { href: "/laporan", label: "Laporan", icon: ChartColumn },
    { href: "/anggaran", label: "Anggaran", icon: Target },
    { href: "/bukti", label: "Bukti transaksi", icon: Paperclip },
    { href: "/persetujuan", label: role === "ketua" ? "Persetujuan" : "Status persetujuan", icon: ShieldCheck },
    ...(can(role, "audit") ? [{ href: "/audit", label: "Audit trail", icon: History }] : []),
    { href: "/lainnya", label: "Lainnya", icon: Ellipsis },
  ]
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <Shell>{children}</Shell>
    </AuthGate>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={<Sidebar pathname="" />}>
        <SidebarWithPath />
      </Suspense>

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-2xl pb-[calc(5.5rem+env(safe-area-inset-bottom))] has-[[data-fullscreen-form]]:pb-0 lg:pb-12">
          <RouteTransition>{children}</RouteTransition>
        </main>
      </div>

      <Suspense fallback={<BottomNav pathname="" />}>
        <BottomNavWithPath />
      </Suspense>
    </div>
  )
}

/**
 * View Transitions API (lewat <ViewTransition> React), dikunci pada pathname: setiap pindah rute,
 * halaman lama "exit" dan halaman baru "enter" — juga antar-rute bersarang seperti /transaksi ↔ /transaksi/detail.
 *  - nav-forward (buka detail/formulir): geser masuk dari kanan
 *  - nav-back (tombol Kembali): geser masuk dari kiri
 *  - lainnya (pindah tab, tombol back browser): crossfade singkat
 * Menu bawah & sidebar punya view-transition-name sendiri sehingga tetap diam di atas konten yang bergeser.
 * Browser tanpa dukungan: halaman berganti seperti biasa. "Kurangi gerakan": dimatikan di globals.css.
 */
function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  useEffect(() => {
    // Catat arah dari tautan yang diklik (data-nav); tautan lain & tombol back browser = tanpa arah.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]")
      if (!link) return
      const dir = link.getAttribute("data-nav")
      setNavDirection(dir === "forward" || dir === "back" ? dir : null)
    }
    const onPop = () => setNavDirection(null)
    document.addEventListener("click", onClick, true)
    window.addEventListener("popstate", onPop)
    return () => {
      document.removeEventListener("click", onClick, true)
      window.removeEventListener("popstate", onPop)
    }
  }, [])
  return (
    <ViewTransition
      key={pathname}
      enter={{ "nav-forward": "vt-forward", "nav-back": "vt-back", default: "vt-fade" }}
      exit={{ "nav-forward": "vt-forward", "nav-back": "vt-back", default: "vt-fade" }}
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  )
}

function useShellState() {
  const state = useDemo()
  const { transactions, role, profile } = state
  return { role, mosqueName: profile.name, initials: initialsOf(meOf(state)?.name ?? ""), pending: transactions.filter((t) => t.status === "menunggu").length }
}

function SidebarWithPath() {
  return <Sidebar pathname={usePathname()} />
}

function BottomNavWithPath() {
  return <BottomNav pathname={usePathname()} />
}

function Sidebar({ pathname }: { pathname: string }) {
  const { role, pending, mosqueName, initials } = useShellState()
  return (
    <aside
      data-print-hide
      style={{ viewTransitionName: "app-sidebar" }}
      className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r bg-card px-4 py-6 lg:flex"
    >
      <div className="px-2">
        <p className="text-xs font-medium text-muted-foreground">Keuangan</p>
        <p className="text-base font-semibold text-balance">{mosqueName}</p>
        <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
          <span className="font-semibold">{initials}</span>
          {ROLE_INFO[role].label}
        </p>
      </div>
      {role !== "pengurus" && <Link
        href={role === "ketua" ? "/persetujuan" : "/catat"}
        transitionTypes={["nav-forward"]} data-nav="forward"
        className="press mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        {role === "ketua" ? <ShieldCheck className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
        {role === "ketua" ? "Tinjau persetujuan" : "Catat transaksi"}
        {role === "ketua" && pending > 0 && (
          <span key={pending} className="badge-pop rounded-full bg-primary-foreground px-2 text-xs font-semibold text-primary tabular-nums">{pending}</span>
        )}
      </Link>}
      <nav aria-label="Menu utama" className="mt-6">
        <ul className="flex flex-col gap-1">
          {desktopNav(role).map((item) => {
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
                  {item.href === "/persetujuan" && role === "ketua" && pending > 0 && (
                    <span key={pending} className="badge-pop rounded-full bg-warning-surface px-2 text-xs font-semibold text-warning tabular-nums">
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
  const { role, pending } = useShellState()
  if (pathname.startsWith("/catat")) return null
  return (
    <nav
      aria-label="Menu utama"
      data-print-hide
      style={{ viewTransitionName: "app-nav" }}
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-safe lg:hidden"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {mobileNav(role).map((item) => {
          const active = isActive(pathname, item.href)
          if (item.primary) {
            return (
              <li key={item.href} className="flex justify-center">
                <Link
                  href={item.href}
                  transitionTypes={["nav-forward"]} data-nav="forward"
                  className="flex flex-col items-center gap-1 pt-1.5 pb-2 text-xs font-medium text-foreground focus-visible:outline-none [&:focus-visible>span]:ring-3 [&:focus-visible>span]:ring-ring"
                >
                  <span className="press relative flex h-9 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground [:active>&]:scale-96">
                    <item.icon className="size-5" aria-hidden />
                    {role === "ketua" && pending > 0 && (
                      <span key={pending} className="badge-pop badge-pulse absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-warning px-1 text-[0.6875rem] leading-5 font-semibold text-background tabular-nums" aria-hidden>
                        {pending}
                      </span>
                    )}
                  </span>
                  {item.label}
                  {role === "ketua" && pending > 0 && <span className="sr-only">, {pending} menunggu keputusan Anda</span>}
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
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
