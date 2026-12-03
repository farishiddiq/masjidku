import { Mascot } from "@/components/app/mascot"
import type { MosqueProfile } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Logo masjid bila sudah diunggah; kalau belum, maskot Kubi sebagai pengganti. */
export function MosqueLogo({ profile, className }: { profile: Pick<MosqueProfile, "logo" | "name">; className?: string }) {
  if (profile.logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={profile.logo} alt={`Logo ${profile.name}`} className={cn("size-14 rounded-xl object-contain", className)} />
    )
  }
  return <Mascot pose="wave" animated={false} className={cn("size-14 text-foreground", className)} />
}

/** Kop surat laporan (hanya tampil saat dicetak): logo, nama, alamat, telepon. */
export function Letterhead({ profile }: { profile: MosqueProfile }) {
  return (
    <div className="flex items-center gap-3 border-b pb-3">
      <MosqueLogo profile={profile} />
      <div>
        <p className="text-lg font-semibold">{profile.name}</p>
        <p className="text-sm">{profile.address}</p>
        {profile.phone && <p className="text-xs">Telp. {profile.phone}</p>}
      </div>
    </div>
  )
}

/** Kolom tanda tangan: bendahara, ketua, dan pemeriksa bila ada. Hanya tampil saat dicetak oleh pemanggil. */
export function SignatureBlock({ bendahara, ketua, inspector }: { bendahara: string; ketua: string; inspector?: string }) {
  const cols = [
    { role: "Bendahara", name: bendahara },
    { role: "Ketua DKM", name: ketua },
    ...(inspector ? [{ role: "Pemeriksa", name: inspector }] : []),
  ]
  return (
    <div className="mt-10 grid gap-8 text-center text-sm" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
      {cols.map((c) => (
        <div key={c.role}>
          <p>{c.role}</p>
          <p className="mt-14 border-t pt-1">{c.name || "………………"}</p>
        </div>
      ))}
    </div>
  )
}
