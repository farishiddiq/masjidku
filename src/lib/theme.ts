"use client"

import { useSyncExternalStore } from "react"
import { crossfade } from "@/lib/motion"

export type ThemePref = "system" | "light" | "dark"
const KEY = "masjidku-theme"
const listeners = new Set<() => void>()
const media = () => window.matchMedia("(prefers-color-scheme: dark)")

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === "light" || v === "dark" ? v : "system"
  } catch {
    return "system"
  }
}

function resolve(pref: ThemePref) {
  return pref === "dark" || (pref === "system" && media().matches) ? "dark" : "light"
}

function apply(pref = readPref()) {
  const dark = resolve(pref) === "dark"
  document.documentElement.classList.toggle("dark", dark)
}

function emit() {
  listeners.forEach((l) => l())
}

let bound = false
function bind() {
  if (bound) return
  bound = true
  media().addEventListener("change", () => {
    apply()
    emit()
  })
  // Cetak/PDF selalu terang agar laporan hemat tinta dan terbaca.
  window.addEventListener("beforeprint", () => document.documentElement.classList.remove("dark"))
  window.addEventListener("afterprint", () => apply())
}

function subscribe(cb: () => void) {
  bind()
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, pref)
  } catch {}
  // View Transitions: seluruh layar crossfade ke tema baru, bukan meloncat (lihat ::view-transition-*(root)).
  crossfade(() => {
    apply(pref)
    emit()
  })
}

/** Pilihan pengguna + tema yang sedang berlaku. Server selalu "system"/"light". */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, readPref, () => "system" as ThemePref)
  const resolved = useSyncExternalStore(subscribe, () => resolve(readPref()), () => "light" as const)
  return { pref, resolved, setPref: setThemePref }
}

/** Dijalankan inline di <head> sebelum cat pertama supaya tidak berkedip terang. */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem("${KEY}");var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`
