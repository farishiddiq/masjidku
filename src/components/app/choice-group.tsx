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
  return (
    <fieldset aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined}>
      <legend className={cn("mb-2 text-sm font-medium", hideLegend && "sr-only")}>
        {legend}
        {required && <span className="sr-only"> (wajib)</span>}
      </legend>
      <div
        className={cn(
          variant === "chip" && "flex flex-wrap gap-2",
          variant === "segment" && "grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1",
        )}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative flex cursor-pointer items-center justify-center text-sm font-medium select-none has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring",
              variant === "chip" &&
                "min-h-11 rounded-full border border-input bg-card px-4 text-foreground has-[:checked]:border-primary has-[:checked]:bg-accent has-[:checked]:text-accent-foreground",
              variant === "segment" &&
                "min-h-11 rounded-lg px-1 text-muted-foreground has-[:checked]:bg-card has-[:checked]:text-foreground has-[:checked]:shadow-sm",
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
