"use client"

import { useSyncExternalStore } from "react"
import { DEFAULT_MOSQUE_ID, DEMO_MEMBERS, DEMO_PASSWORD, MOSQUE, buildSeed, migrateState } from "./demo-data"
import { sha256Hex } from "./sha256"
import type { DemoState } from "./types"

/**
 * Workspace = lapisan di atas satu masjid: daftar akun (email + kata sandi tersamar), daftar masjid,
 * dan sesi masuk. Semuanya di localStorage sebagai pengganti sementara untuk Supabase Auth + tabel
 * `mosques` / `mosque_members`. Data keuangan tiap masjid disimpan terpisah per kunci, jadi tidak pernah bercampur.
 */

export interface Credential {
  userId: string
  email: string
  salt: string
  hash: string
}

export interface MosqueRef {
  id: string
  name: string
}

export interface Registry {
  version: 1
  mosques: MosqueRef[]
  activeMosqueId: string
  /** null = belum masuk */
  sessionUserId: string | null
  credentials: Credential[]
}

const REGISTRY_KEY = "masjidku-registry-v1"
const MOSQUE_KEY = (id: string) => `masjidku-m-${id}`
const LEGACY_KEY = "masjidku-demo-v2"

export const normalizeEmail = (email: string) => email.trim().toLowerCase()
export const hashPassword = (password: string, salt: string) => sha256Hex(`${salt}:${password}`)
export const newSalt = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`

function seedCredentials(): Credential[] {
  return DEMO_MEMBERS.map((m) => {
    const salt = `demo-${m.id}`
    return { userId: m.id, email: m.email, salt, hash: hashPassword(DEMO_PASSWORD, salt) }
  })
}

function initialRegistry(): Registry {
  return {
    version: 1,
    mosques: [{ id: DEFAULT_MOSQUE_ID, name: MOSQUE.name }],
    activeMosqueId: DEFAULT_MOSQUE_ID,
    sessionUserId: null,
    credentials: seedCredentials(),
  }
}

/** Nilai awal di server dan render hidrasi pertama; tidak pernah ditulis ke penyimpanan. */
const SERVER_REGISTRY: Registry = { ...initialRegistry(), mosques: [{ id: DEFAULT_MOSQUE_ID, name: MOSQUE.name }] }

let registry: Registry = SERVER_REGISTRY
let hydrated = false
const listeners = new Set<() => void>()

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function validRegistry(r: Registry | null): r is Registry {
  return !!r && r.version === 1 && Array.isArray(r.mosques) && r.mosques.length > 0 && Array.isArray(r.credentials) && typeof r.activeMosqueId === "string"
}

export function loadMosque(id: string): DemoState | null {
  if (typeof window === "undefined") return null
  return migrateState(safeParse(window.localStorage.getItem(MOSQUE_KEY(id))))
}

export function saveMosque(id: string, state: DemoState) {
  try {
    window.localStorage.setItem(MOSQUE_KEY(id), JSON.stringify(state))
  } catch {
    // penyimpanan penuh / mode privat: tetap jalan di memori
  }
}

/** Membaca registry dari penyimpanan sekali saja; membawa data demo lama (v2) bila ada. */
export function getRegistry(): Registry {
  if (hydrated || typeof window === "undefined") return registry
  hydrated = true
  const stored = safeParse<Registry>(window.localStorage.getItem(REGISTRY_KEY))
  if (validRegistry(stored)) {
    registry = stored
    return registry
  }
  registry = initialRegistry()
  // Pengguna lama: pindahkan data demo v2 menjadi masjid bawaan, lalu hapus kunci lama.
  const legacy = migrateState(safeParse<{ version?: number }>(window.localStorage.getItem(LEGACY_KEY)))
  if (legacy) {
    saveMosque(DEFAULT_MOSQUE_ID, legacy)
    try {
      window.localStorage.removeItem(LEGACY_KEY)
    } catch {
      // abaikan
    }
  }
  persistRegistry()
  return registry
}

function persistRegistry() {
  try {
    window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry))
  } catch {
    // abaikan
  }
}

export function setRegistry(next: Registry) {
  registry = next
  hydrated = true
  persistRegistry()
  listeners.forEach((l) => l())
}

export function patchRegistry(patch: Partial<Registry>) {
  setRegistry({ ...getRegistry(), ...patch })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useWorkspace() {
  return useSyncExternalStore(subscribe, getRegistry, () => SERVER_REGISTRY)
}

const noopSubscribe = () => () => {}
/** false di server dan saat hidrasi pertama, true setelah klien siap. */
export function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false)
}

/** Hapus semua data aplikasi di perangkat ini dan mulai dari data demo awal. */
export function resetWorkspaceStorage() {
  try {
    const keys: string[] = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && k.startsWith("masjidku-") && k !== "masjidku-theme") keys.push(k)
    }
    keys.forEach((k) => window.localStorage.removeItem(k))
  } catch {
    // abaikan
  }
  registry = initialRegistry()
  hydrated = true
  persistRegistry()
  saveMosque(DEFAULT_MOSQUE_ID, buildSeed())
  listeners.forEach((l) => l())
}
