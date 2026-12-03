"use client"

import { useRef, useState } from "react"
import { flushSync } from "react-dom"
import { Popover } from "@base-ui/react/popover"
import { CalendarBlank, CaretLeft, CaretRight } from "@phosphor-icons/react/ssr"
import { DEMO_TODAY } from "@/lib/demo-data"
import { cn } from "@/lib/utils"

/* Semua hitungan tanggal memakai UTC dan string "YYYY-MM-DD", sehingga zona waktu perangkat tidak menggeser hari. */
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`)
const toIso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (iso: string, n: number) => toIso(new Date(toDate(iso).getTime() + n * 86_400_000))
function addMonths(iso: string, n: number) {
  const d = toDate(iso)
  const day = d.getUTCDate()
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, last))
  return toIso(target)
}
const monthOf = (iso: string) => iso.slice(0, 7)
/** Senin = 0 … Minggu = 6 (minggu di Indonesia dimulai Senin). */
const weekday = (iso: string) => (toDate(iso).getUTCDay() + 6) % 7

const fmtTrigger = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
const fmtFull = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
const fmtMonth = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" })
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]

/**
 * Pemilih tanggal bergaya aplikasi (bukan kalender bawaan browser).
 * Tombol pemicu tampil seperti isian lain; kalender terbuka di popover.
 * Keyboard: panah (hari/minggu), PageUp/PageDown (bulan), Home/End (awal/akhir minggu), Enter/Spasi memilih, Esc menutup.
 */
export function DateField({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = "Pilih tanggal",
  clearable,
  className,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
  placeholder?: string
  /** Tampilkan tombol "Kosongkan" (untuk filter yang boleh kosong). */
  clearable?: boolean
  className?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}) {
  const [open, setOpen] = useState(false)
  const popupRef = useRef<HTMLDivElement>(null)
  const clamp = (iso: string) => (min && iso < min ? min : max && iso > max ? max : iso)
  const start = clamp(value || DEMO_TODAY)
  const [focus, setFocus] = useState(start)
  const view = monthOf(focus)
  const outOfRange = (iso: string) => Boolean((min && iso < min) || (max && iso > max))

  function moveFocus(next: string) {
    const target = clamp(next)
    // Render sinkron lalu fokus langsung: bila bulan berganti, tombol yang sedang fokus hilang dari DOM,
    // dan popover akan menarik fokus ke wadahnya kalau kita menunggu frame berikutnya.
    flushSync(() => setFocus(target))
    popupRef.current?.querySelector<HTMLButtonElement>(`[data-day="${target}"]`)?.focus()
  }

  function pick(iso: string) {
    if (outOfRange(iso)) return
    onChange(iso)
    setOpen(false)
  }

  // 6 baris × 7 hari, dimulai dari Senin pada/sebelum tanggal 1.
  const first = `${view}-01`
  const gridStart = addDays(first, -weekday(first))
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const weeks = Array.from({ length: 6 }, (_, w) => days.slice(w * 7, w * 7 + 7))

  const prevDisabled = Boolean(min && monthOf(addMonths(first, -1)) < monthOf(min))
  const nextDisabled = Boolean(max && monthOf(addMonths(first, 1)) > monthOf(max))
  const todayAllowed = !outOfRange(DEMO_TODAY)

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setFocus(clamp(value || DEMO_TODAY))
        setOpen(next)
      }}
    >
      <Popover.Trigger
        id={id}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-label={value ? undefined : placeholder}
        className={cn(
          "flex h-11 w-full items-center gap-2 rounded-xl border border-input bg-card px-3 text-left text-base outline-none select-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-popup-open:border-ring md:text-sm",
          className,
        )}
      >
        <CalendarBlank className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className={cn("min-w-0 flex-1 truncate tabular-nums", !value && "text-muted-foreground")}>
          {value ? fmtTrigger.format(toDate(value)) : placeholder}
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        {/* Di HP kalender menjadi lembar di bawah layar (zona jempol, tak pernah terpotong); di layar lebar tetap popover. */}
        <Popover.Backdrop className="fixed inset-0 z-50 bg-black/30 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 sm:hidden dark:bg-black/60" />
        <Popover.Positioner
          sideOffset={6}
          align="start"
          // Tetap di bawah; bila ruang kurang, geser naik secukupnya (jangan pindah ke samping menutupi sidebar).
          collisionAvoidance={{ side: "shift", align: "shift" }}
          collisionPadding={12}
          className="isolate z-50 outline-none max-sm:inset-x-0! max-sm:top-auto! max-sm:bottom-0! max-sm:left-0! max-sm:fixed! max-sm:transform-none!"
        >
          <Popover.Popup
            ref={popupRef}
            initialFocus={() => popupRef.current?.querySelector<HTMLElement>('[data-day][tabindex="0"]') ?? true}
            className={cn(
              "bg-popover p-3 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none",
              "w-full rounded-t-3xl pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-[translate,opacity] duration-250 ease-(--ease-out-soft) data-ending-style:translate-y-8 data-ending-style:opacity-0 data-starting-style:translate-y-8 data-starting-style:opacity-0",
              "sm:w-[21rem] sm:origin-(--transform-origin) sm:rounded-2xl sm:pb-3 sm:transition-[opacity,scale] sm:duration-150 sm:data-ending-style:translate-y-0 sm:data-ending-style:scale-95 sm:data-starting-style:translate-y-0 sm:data-starting-style:scale-95",
            )}
          >
            <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/30 sm:hidden" aria-hidden />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setFocus(clamp(addMonths(focus, -1)))}
                disabled={prevDisabled}
                aria-label="Bulan sebelumnya"
                className="press flex size-11 items-center justify-center rounded-xl hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-30"
              >
                <CaretLeft className="size-5" aria-hidden />
              </button>
              <Popover.Title className="text-sm font-semibold capitalize" aria-live="polite">
                {fmtMonth.format(toDate(first))}
              </Popover.Title>
              <button
                type="button"
                onClick={() => setFocus(clamp(addMonths(focus, 1)))}
                disabled={nextDisabled}
                aria-label="Bulan berikutnya"
                className="press flex size-11 items-center justify-center rounded-xl hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-30"
              >
                <CaretRight className="size-5" aria-hidden />
              </button>
            </div>

            <table
              role="grid"
              className="mt-2 w-full table-fixed border-collapse"
              onKeyDown={(e) => {
                const keys: Record<string, () => string> = {
                  ArrowLeft: () => addDays(focus, -1),
                  ArrowRight: () => addDays(focus, 1),
                  ArrowUp: () => addDays(focus, -7),
                  ArrowDown: () => addDays(focus, 7),
                  PageUp: () => addMonths(focus, -1),
                  PageDown: () => addMonths(focus, 1),
                  Home: () => addDays(focus, -weekday(focus)),
                  End: () => addDays(focus, 6 - weekday(focus)),
                }
                const next = keys[e.key]
                if (!next) return
                e.preventDefault()
                moveFocus(next())
              }}
            >
              <thead>
                <tr>
                  {WEEKDAYS.map((d, i) => (
                    <th key={d} scope="col" className={cn("pb-1 text-center text-xs font-medium text-muted-foreground", i === 6 && "text-negative")}>
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week) => (
                  <tr key={week[0]}>
                    {week.map((iso) => {
                      const inMonth = monthOf(iso) === view
                      const selected = iso === value
                      const today = iso === DEMO_TODAY
                      const disabled = outOfRange(iso)
                      return (
                        <td key={iso} role="gridcell" aria-selected={selected} className="p-0.5 text-center">
                          <button
                            type="button"
                            data-day={iso}
                            tabIndex={iso === focus ? 0 : -1}
                            disabled={disabled}
                            aria-label={fmtFull.format(toDate(iso))}
                            aria-current={today ? "date" : undefined}
                            onClick={() => pick(iso)}
                            onFocus={() => setFocus(iso)}
                            className={cn(
                              "press relative mx-auto flex size-11 items-center sm:size-10 justify-center rounded-full text-sm tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-30",
                              !inMonth && "text-muted-foreground/60",
                              !selected && !disabled && "hover:bg-muted",
                              today && !selected && "font-semibold text-primary ring-1 ring-primary/40 ring-inset",
                              selected && "bg-primary font-semibold text-primary-foreground shadow-sm",
                            )}
                          >
                            {Number(iso.slice(8))}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2">
              {clearable && value ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange("")
                    setOpen(false)
                  }}
                  className="press min-h-11 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                >
                  Kosongkan
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => pick(DEMO_TODAY)}
                disabled={!todayAllowed}
                className="press min-h-11 rounded-xl px-3 text-sm font-medium text-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-40"
              >
                Hari ini
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
