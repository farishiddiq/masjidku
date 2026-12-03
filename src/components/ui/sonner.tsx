"use client"

import { useTheme } from "@/lib/theme"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { Info as InfoIcon, Warning as TriangleAlertIcon, XCircle as OctagonXIcon, CircleNotch as Loader2Icon } from "@phosphor-icons/react/ssr"

const Toaster = ({ ...props }: ToasterProps) => {
  const { pref } = useTheme()

  return (
    <Sonner
      theme={pref as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        // Checkmark Draw: lingkaran tergambar, lalu centangnya (pathLength=1 → dasharray cukup 1).
        success: (
          <svg viewBox="0 0 24 24" className="check-draw size-4" aria-hidden>
            <circle cx="12" cy="12" r="9.5" pathLength={1} />
            <path d="M8 12.4l2.7 2.7L16 9.6" pathLength={1} />
          </svg>
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          description: "!text-muted-foreground",
          actionButton: "!bg-primary !text-primary-foreground !rounded-lg !h-8 !px-3",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
