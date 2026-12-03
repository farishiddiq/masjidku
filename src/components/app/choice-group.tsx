import { cn } from "@/lib/utils"

/**
 * Grup pilihan berbasis <input type="radio"> native — dapat dinavigasi
 * keyboard (panah), terbaca screen reader, dan target sentuh ≥ 44px.
 */
export function ChoiceGroup<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  error,
  errorId,
  required,
  variant = "chip",
  hideLegend,
  extra,
}: {
  name: string
  legend: string
  options: { value: T; label: string; hint?: string }[]
  value: T | ""
  onChange: (value: T) => void
  error?: string
  errorId?: string
  required?: boolean
  variant?: "chip" | "segment"
  hideLegend?: boolean
  /** Elemen tambahan di akhir baris pilihan, mis. tombol "Lainnya". */
  extra?: React.ReactNode
}) {
  const selected = options.findIndex((o) => o.value === value)
  return (
    <fieldset aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined}>
      <legend className={cn("mb-2 text-sm font-medium", hideLegend && "sr-only")}>
        {legend}
        {required && <span className="sr-only"> (wajib)</span>}
      </legend>
      <div
        className={cn(
          variant === "chip" && "flex flex-wrap gap-2",
          variant === "segment" && "relative grid gap-1 rounded-xl bg-muted p-1",
        )}
        style={variant === "segment" ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` } : undefined}
      >
        {variant === "segment" && selected >= 0 && (
          /*
           * Segmented Control: satu sorotan yang bergeser ke pilihan baru (translate saja, sedikit memantul).
           * Kolom sama lebar, jadi posisi & lebarnya bisa dihitung CSS tanpa mengukur DOM:
           * lebar = (lebar isi − celah) / n, geser = indeks × (lebar sendiri + celah 0.25rem).
           */
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-1 left-1 rounded-lg bg-card shadow-sm transition-[translate] duration-300 ease-(--ease-spring-soft)"
            style={{
              width: `calc((100% - 0.5rem - ${options.length - 1} * 0.25rem) / ${options.length})`,
              translate: `calc(${selected} * (100% + 0.25rem)) 0`,
            }}
          />
        )}
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative flex cursor-pointer items-center justify-center text-sm font-medium select-none has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring",
              variant === "chip" &&
                "press min-h-11 rounded-full border border-input bg-card px-4 text-foreground has-[:checked]:border-primary has-[:checked]:bg-accent has-[:checked]:text-accent-foreground",
              variant === "segment" &&
                "min-h-11 rounded-lg px-1 text-muted-foreground duration-300 has-[:checked]:text-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            <span className="truncate">{option.label}</span>
            {option.hint && <span className="sr-only">, {option.hint}</span>}
          </label>
        ))}
        {extra}
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}
