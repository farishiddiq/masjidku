import { cn } from "@/lib/utils"

const STRIP = "0123456789".split("")

/**
 * Rolling Numbers (odometer): setiap digit menggulir ke nilai barunya, hanya digit yang berubah yang bergerak.
 * Menerima teks yang sudah diformat (mis. "+Rp1.250.000"); tanda, "Rp", dan pemisah tetap diam.
 * Tidak beranimasi saat pertama tampil, jadi angka sebenarnya langsung terbaca.
 * Pembaca layar mendapat teks utuh; pita digit disembunyikan.
 */
export function RollingNumber({ value, className }: { value: string; className?: string }) {
  const chars = [...value]
  let digitIndex = 0
  const digitsFromRight = chars.map((ch) => (/\d/.test(ch) ? 1 : 0)).reverse()
  const rank: number[] = []
  for (const d of digitsFromRight) rank.push(d ? digitIndex++ : -1)
  rank.reverse()

  return (
    <span className={cn("tabular-nums whitespace-nowrap", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="select-none">
        {chars.map((ch, i) => {
          // Kunci dihitung dari kanan supaya roda satuan tetap roda yang sama saat jumlah digit bertambah.
          const fromRight = chars.length - i
          if (rank[i] < 0) return <span key={`s${fromRight}${ch}`}>{ch}</span>
          return (
            <span key={`d${fromRight}`} className="roll-digit">
              <span className="invisible">0</span>
              <span
                className="roll-strip"
                // Roda digit kanan bergerak lebih dulu; jeda kecil per digit membuatnya bergelombang ke kiri.
                style={{ translate: `0 ${-Number(ch) * 10}%`, transitionDelay: `${Math.min(rank[i], 8) * 25}ms` }}
              >
                {STRIP.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          )
        })}
      </span>
    </span>
  )
}
