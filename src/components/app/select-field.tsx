"use client"

import { Children, isValidElement, type ReactNode } from "react"
import { Select } from "@base-ui/react/select"
import { CaretDown, Check } from "@phosphor-icons/react/ssr"
import { cn } from "@/lib/utils"

type Option = { value: string; label: string; disabled?: boolean }
type Group = { label?: string; options: Option[] }

/** Base UI memperlakukan null sebagai "tanpa nilai", jadi string kosong ("Semua …") diberi nilai pengganti. */
const EMPTY = "__kosong__"
const toInner = (v: string) => (v === "" ? EMPTY : v)
const toOuter = (v: string) => (v === EMPTY ? "" : v)

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return ""
}

function toOption(el: React.ReactElement<React.ComponentProps<"option">>): Option {
  return { value: String(el.props.value ?? ""), label: textOf(el.props.children), disabled: el.props.disabled }
}

/** Membaca anak <option>/<optgroup> (seperti <select>) menjadi daftar grup. */
function parse(children: ReactNode): Group[] {
  const groups: Group[] = []
  let loose: Group | null = null
  for (const child of Children.toArray(children)) {
    if (!isValidElement(child)) continue
    if (child.type === "optgroup") {
      loose = null
      const props = child.props as React.ComponentProps<"optgroup">
      const options = Children.toArray(props.children)
        .filter((c): c is React.ReactElement<React.ComponentProps<"option">> => isValidElement(c) && c.type === "option")
        .map(toOption)
      groups.push({ label: props.label, options })
    } else if (child.type === "option") {
      if (!loose) groups.push((loose = { options: [] }))
      loose.options.push(toOption(child as React.ReactElement<React.ComponentProps<"option">>))
    }
  }
  return groups
}

/**
 * Dropdown bergaya aplikasi (bukan pemilih bawaan browser), dibangun di atas Select Base UI:
 * keyboard (panah, Home/End, ketik-untuk-mencari), peran listbox, dan fokus sudah ditangani.
 * API-nya sengaja meniru <select>: anak <option>/<optgroup>, onChange(e.target.value).
 * Opsi bernilai "" yang disabled dipakai sebagai placeholder.
 */
export function SelectField({
  id,
  value,
  onChange,
  children,
  className,
  disabled,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
}: {
  id?: string
  value: string
  onChange?: (e: { target: { value: string } }) => void
  children: ReactNode
  className?: string
  disabled?: boolean
  "aria-invalid"?: boolean
  "aria-describedby"?: string
  "aria-label"?: string
}) {
  const groups = parse(children)
  const all = groups.flatMap((g) => g.options)
  const placeholder = all.find((o) => o.value === "" && o.disabled)?.label ?? "Pilih"
  const current = all.find((o) => o.value === value && !(o.value === "" && o.disabled))
  const items = all.filter((o) => !(o.value === "" && o.disabled)).map((o) => ({ value: toInner(o.value), label: o.label }))

  return (
    <Select.Root
      items={items}
      value={current ? toInner(current.value) : null}
      onValueChange={(v) => v != null && onChange?.({ target: { value: toOuter(String(v)) } })}
      disabled={disabled}
    >
      <Select.Trigger
        id={id}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-label={ariaLabel}
        className={cn(
          "flex h-11 w-full items-center gap-2 rounded-xl border border-input bg-card pr-3 pl-3 text-left text-base outline-none select-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-popup-open:border-ring md:text-sm",
          className,
        )}
      >
        <span className={cn("min-w-0 flex-1 truncate", !current && "text-muted-foreground")}>{current?.label ?? placeholder}</span>
        <Select.Icon className="flex shrink-0 text-muted-foreground transition-transform duration-200 in-data-popup-open:rotate-180">
          <CaretDown className="size-4" aria-hidden />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner sideOffset={6} alignItemWithTrigger={false} className="isolate z-50 outline-none">
          <Select.Popup
            className={cn(
              "max-h-[min(var(--available-height),22rem)] w-(--anchor-width) min-w-48 origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none",
              "transition-[opacity,scale] duration-150 ease-(--ease-out-soft) data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
            )}
          >
            <Select.List>
              {groups.map((g, gi) => {
                const options = g.options.filter((o) => !(o.value === "" && o.disabled))
                if (!options.length) return null
                const list = options.map((o) => (
                  <Select.Item
                    key={o.value}
                    value={toInner(o.value)}
                    label={o.label}
                    disabled={o.disabled}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-base outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-muted data-selected:font-semibold data-selected:text-primary md:text-sm"
                  >
                    <Select.ItemText className="min-w-0 flex-1 truncate">{o.label}</Select.ItemText>
                    <Select.ItemIndicator className="flex shrink-0">
                      <Check className="size-4" weight="bold" aria-hidden />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))
                return g.label ? (
                  <Select.Group key={`g${gi}`} className={cn(gi > 0 && "mt-1 border-t pt-1")}>
                    <Select.GroupLabel className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">{g.label}</Select.GroupLabel>
                    {list}
                  </Select.Group>
                ) : (
                  <div key={`g${gi}`}>{list}</div>
                )
              })}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
