"use client"

import { flushSync } from "react-dom"

/** Pengguna meminta "kurangi gerakan" di pengaturan sistem. */
export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/* Error Shake: enam ayunan yang makin kecil lalu kembali ke titik awal ("tidak"), 400ms, maks 8px. */
const SHAKE_FRAMES = [0, -0.86, 0.71, -0.57, 0.43, -0.29, 0.14, 0].map((k) => ({ transform: `translateX(${k * 8}px)` }))

export function shake(el: Element | null | undefined) {
  if (!el || prefersReducedMotion()) return
  // WAAPI memulai ulang dengan bersih di setiap panggilan, tanpa trik reflow.
  el.animate(SHAKE_FRAMES, { duration: 400, easing: "cubic-bezier(.36,.07,.19,.97)" })
}

/**
 * Goyangkan semua isian bertanda aria-invalid setelah React selesai merender pesan galatnya.
 * Gerak hanya penguat: teks galat dan warna tetap yang menyampaikan maknanya.
 */
export function shakeInvalid(scope?: ParentNode | null) {
  requestAnimationFrame(() => {
    ;(scope ?? document).querySelectorAll('[aria-invalid="true"], p[role="alert"]').forEach((el) => shake(el))
  })
}

/**
 * FLIP lewat View Transitions API: elemen bertanda data-vt-name diberi nama hanya selama transisi ini
 * (supaya tidak ikut tertangkap terpisah saat pindah halaman), lalu perubahan state dijalankan sinkron.
 * Browser tanpa dukungan atau "kurangi gerakan": perubahan langsung terjadi.
 */
export function animateListChange(update: () => void) {
  if (typeof document === "undefined" || !("startViewTransition" in document) || prefersReducedMotion()) {
    update()
    return
  }
  const named = () => document.querySelectorAll<HTMLElement>("[data-vt-name]")
  named().forEach((el) => {
    el.style.viewTransitionName = el.dataset.vtName ?? ""
    el.style.setProperty("view-transition-class", "vt-item")
  })
  const t = document.startViewTransition(() => flushSync(update))
  t.finished.finally(() =>
    named().forEach((el) => {
      el.style.viewTransitionName = ""
      el.style.removeProperty("view-transition-class")
    }),
  )
}

/*
 * Arah navigasi terakhir ("forward" | "back"), dicatat saat tautan bertanda data-nav diklik.
 * Dipakai RouteReveal: halaman di dalam <Suspense> baru muncul setelah transisi rute selesai,
 * dan tipe transisi React tidak ikut terbawa ke momen itu.
 */
let navDirection: "forward" | "back" | null = null
export function setNavDirection(dir: "forward" | "back" | null) {
  navDirection = dir
}
export function getNavDirection() {
  return navDirection
}

/** Crossfade satu layar penuh untuk perubahan global seperti ganti tema. */
export function crossfade(update: () => void) {
  if (typeof document === "undefined" || !("startViewTransition" in document) || prefersReducedMotion()) {
    update()
    return
  }
  // Tanda untuk CSS: crossfade layar penuh hanya berlaku untuk transisi ini, bukan perpindahan halaman.
  const root = document.documentElement
  root.dataset.vt = "crossfade"
  const t = document.startViewTransition(update)
  t.finished.finally(() => { delete root.dataset.vt })
}
