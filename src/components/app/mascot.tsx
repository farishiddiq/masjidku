import { useId } from "react"
import { cn } from "@/lib/utils"

/**
 * Kubi — maskot MasjidKu: kubah masjid kecil tanpa wajah.
 * Tidak punya mata atau mulut; "ekspresinya" datang dari pose tangan dan kemiringan badan.
 * Dekoratif (aria-hidden): selalu dipasang bersama teks yang menjelaskan keadaannya.
 *
 *  wave  — menyapa (halaman publik, sambutan)
 *  cheer — semua beres / berhasil (kedua tangan naik, melompat kecil)
 *  look  — mencari / tidak ditemukan (memegang kaca pembesar)
 *  rest  — santai / kosong (miring sedikit, "z z")
 */
export type MascotPose = "wave" | "cheer" | "look" | "rest"

const GOLD = "var(--mascot-gold)"
const BODY = "var(--mascot-body)"
const SHADE = "var(--mascot-shade)"

function Arm({ d }: { d: string }) {
  return <path d={d} fill="none" stroke={BODY} strokeWidth={7} strokeLinecap="round" />
}

export function Mascot({
  pose = "wave",
  animated = true,
  className,
}: {
  pose?: MascotPose
  /** Gerak halus (CSS). Otomatis mati saat perangkat memakai "kurangi gerakan". */
  animated?: boolean
  className?: string
}) {
  const id = useId()
  const maskId = `kubi-crescent-${id}`
  const lift = pose === "cheer" ? -5 : 0
  const tilt = pose === "rest" ? -7 : pose === "look" ? 3 : 0

  return (
    <svg viewBox="-14 -14 152 142" className={cn("size-28", animated && "kubi-anim", className)} aria-hidden focusable="false">
      <defs>
        <mask id={maskId}>
          <rect x="-14" y="-14" width="152" height="142" fill="white" />
          <circle cx="65" cy="10" r="6.5" fill="black" />
        </mask>
      </defs>

      <ellipse className={pose === "cheer" ? "kubi-shadow" : undefined} cx="60" cy="117" rx={pose === "cheer" ? 20 : 28} ry="3.5" fill="currentColor" opacity="0.1" />

      <g transform={`translate(0 ${lift}) rotate(${tilt} 60 110)`}>
        {/* tangan di belakang badan */}
        {pose === "wave" && (
          <>
            <g className="kubi-wave-arm">
              <Arm d="M97 80 Q112 76 113 56" />
              <path d="M118 48 l4 -5 M122 56 l6 -1" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
            </g>
            <Arm d="M23 82 Q14 90 15 100" />
          </>
        )}
        {pose === "cheer" && (
          <>
            <g className="kubi-cheer-l"><Arm d="M23 80 Q8 76 8 54" /></g>
            <g className="kubi-cheer-r"><Arm d="M97 80 Q112 76 112 54" /></g>
          </>
        )}
        {pose === "look" && (
          <>
            <Arm d="M23 82 Q14 90 15 100" />
            <g className="kubi-look-arm">
              <Arm d="M97 82 Q108 80 108 70" />
              <circle cx="108" cy="58" r="10" fill="var(--card)" fillOpacity="0.6" stroke={SHADE} strokeWidth="4" />
              <path d="M115 66 l9 9" stroke={SHADE} strokeWidth="5" strokeLinecap="round" />
            </g>
          </>
        )}
        {pose === "rest" && (
          <>
            <Arm d="M23 84 Q14 92 16 102" />
            <Arm d="M97 84 Q106 92 104 102" />
          </>
        )}

        <g className={pose === "cheer" ? "kubi-hop" : pose === "rest" ? "kubi-breathe" : pose === "look" ? "kubi-sway" : undefined}>
        {/* kaki */}
        <rect x="38" y="104" width="14" height="10" rx="5" fill={SHADE} />
        <rect x="68" y="104" width="14" height="10" rx="5" fill={SHADE} />

        {/* badan: kubah + tiang dasar */}
        <path d="M22 98 C22 66 40 48 60 30 C80 48 98 66 98 98 Z" fill={BODY} />
        <path d="M33 92 C33 72 43 59 55 47" fill="none" stroke="white" strokeOpacity="0.32" strokeWidth="5" strokeLinecap="round" />
        <rect x="18" y="94" width="84" height="14" rx="7" fill={SHADE} />
        {/* pintu lengkung, bukan wajah */}
        <path d="M51 108 V99 a9 9 0 0 1 18 0 V108 Z" fill="var(--background)" fillOpacity="0.92" />

        {/* puncak: tiang + bulan sabit */}
        <path d="M60 30 V20" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
        <circle cx="60" cy="12" r="8.5" fill={GOLD} mask={`url(#${maskId})`} />
        </g>
      </g>

      {pose === "cheer" && (
        <g stroke={GOLD} strokeWidth="3" strokeLinecap="round">
          <path className="kubi-twinkle" style={{ transformOrigin: "20px 26px" }} d="M20 22 v8 M16 26 h8" />
          <path className="kubi-twinkle" style={{ transformOrigin: "100px 22px", animationDelay: "0.5s" }} d="M100 18 v8 M96 22 h8" />
          <path className="kubi-twinkle" style={{ transformOrigin: "104px 42.5px", animationDelay: "1s" }} d="M104 40 v5 M101.5 42.5 h5" strokeWidth="2.5" />
        </g>
      )}
      {pose === "rest" && (
        <g fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path className="kubi-z" d="M92 38 h9 l-9 10 h9" />
          <path className="kubi-z" style={{ animationDelay: "1.2s" }} d="M104 22 h6 l-6 7 h6" strokeWidth="2" />
        </g>
      )}
    </svg>
  )
}

/** Bulan sabit emas di puncak Kubi, dipakai sebagai tanda merek kecil. Dekoratif. */
export function Crescent({ className }: { className?: string }) {
  const id = useId()
  const maskId = `crescent-${id}`
  return (
    <svg viewBox="0 0 24 24" className={cn("size-4", className)} aria-hidden focusable="false">
      <defs>
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <circle cx="16" cy="9.5" r="8" fill="black" />
        </mask>
      </defs>
      <circle cx="11" cy="12" r="9" fill={GOLD} mask={`url(#${maskId})`} />
    </svg>
  )
}
