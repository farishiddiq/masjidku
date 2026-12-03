const rupiahFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 })

/** Rp2.500.000 — tanpa spasi, sesuai gaya penulisan di PRD */
export function rupiah(value: number) {
  const sign = value < 0 ? "-" : ""
  return `${sign}Rp${rupiahFormatter.format(Math.abs(value))}`
}

/** +Rp2.500.000 / -Rp350.000 */
export function signedRupiah(value: number) {
  if (value === 0) return rupiah(0)
  return `${value > 0 ? "+" : "-"}Rp${rupiahFormatter.format(Math.abs(value))}`
}

/** 8,3 jt · 750 rb — untuk sumbu grafik */
export function compactRupiah(value: number) {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    const n = abs / 1_000_000
    return `${value < 0 ? "-" : ""}${n.toLocaleString("id-ID", { maximumFractionDigits: n >= 10 ? 0 : 1 })} jt`
  }
  if (abs >= 1_000) return `${value < 0 ? "-" : ""}${Math.round(abs / 1_000)} rb`
  return String(value)
}

/** "2500000" -> "2.500.000" untuk tampilan input */
export function formatDigits(digits: string) {
  if (!digits) return ""
  return rupiahFormatter.format(Number(digits))
}

export function parseDigits(input: string) {
  return input.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 13)
}

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]

function parts(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number)
  return { y, m, d }
}

export function monthName(month: number) {
  return MONTHS[month - 1]
}
export function monthShort(month: number) {
  return MONTHS_SHORT[month - 1]
}

/** 27 November 2026 */
export function longDate(iso: string) {
  const { y, m, d } = parts(iso)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** 27 Nov */
export function shortDate(iso: string) {
  const { m, d } = parts(iso)
  return `${d} ${MONTHS_SHORT[m - 1]}`
}

/** Jumat, 27 November 2026 */
export function dayDate(iso: string) {
  const { y, m, d } = parts(iso)
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${DAYS[day]}, ${d} ${MONTHS[m - 1]} ${y}`
}

/** 29 Nov 2026 · 10:32 */
export function dateTime(isoDateTime: string) {
  const { y, m, d } = parts(isoDateTime)
  const time = isoDateTime.slice(11, 16)
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}${time ? ` · ${time}` : ""}`
}

export function monthKey(iso: string) {
  return iso.slice(0, 7)
}

export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}
