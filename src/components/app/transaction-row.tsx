import { txHref } from "@/lib/routes"
import Link from "next/link"
import { ArrowDownLeft, ArrowsLeftRight as ArrowLeftRight, ArrowUpRight, Clock, Paperclip } from "@phosphor-icons/react/ssr"
import { cn } from "@/lib/utils"
import { rupiah, shortDate } from "@/lib/format"
import { needsProof } from "@/lib/ledger"
import { accountName, categoryName, fundName } from "@/lib/store"
import type { Transaction } from "@/lib/types"

export function TxIcon({ type, className }: { type: Transaction["type"]; className?: string }) {
  const Icon = type === "income" ? ArrowDownLeft : type === "expense" ? ArrowUpRight : ArrowLeftRight
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full",
        type === "income" && "bg-accent text-positive",
        type === "expense" && "bg-muted text-foreground",
        type === "transfer" && "bg-muted text-muted-foreground",
        className,
      )}
      aria-hidden
    >
      <Icon className="size-5" weight="bold" aria-hidden />
    </span>
  )
}

export function TxAmount({ tx, className }: { tx: Transaction; className?: string }) {
  const muted = tx.status === "ditolak" || tx.status === "dibatalkan"
  return (
    <span
      className={cn(
        "font-semibold whitespace-nowrap tabular-nums",
        tx.type === "income" && "text-positive",
        tx.type === "expense" && "text-negative",
        tx.type === "transfer" && "text-foreground",
        muted && "text-muted-foreground line-through",
        className,
      )}
    >
      {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
      {rupiah(tx.amount)}
    </span>
  )
}

export function txSubtitle(tx: Transaction, withFund = true) {
  if (tx.type === "transfer") return `${accountName(tx.accountId)} → ${accountName(tx.toAccountId ?? "")}`
  return withFund ? `${categoryName(tx.categoryId)} · ${fundName(tx.fundId).replace("Dana ", "")}` : categoryName(tx.categoryId)
}

export function TransactionRow({ tx, showDate = true, withFund = true }: { tx: Transaction; showDate?: boolean; withFund?: boolean }) {
  const pending = tx.status === "menunggu"
  const missingProof = needsProof(tx)
  return (
    <li>
      <Link
        href={txHref(tx.id)}
        transitionTypes={["nav-forward"]} data-nav="forward"
        className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
      >
        <TxIcon type={tx.type} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{tx.description}</p>
          <p className="truncate text-xs text-muted-foreground">
            {showDate && <span className="tabular-nums">{shortDate(tx.date)} · </span>}
            {txSubtitle(tx, withFund)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <TxAmount tx={tx} className="text-sm" />
          {pending ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-warning">
              <Clock className="size-3" aria-hidden />
              Menunggu
            </span>
          ) : tx.status === "ditolak" || tx.status === "dibatalkan" ? (
            <span className="text-xs text-muted-foreground">{tx.status === "ditolak" ? "Ditolak" : "Dibatalkan"}</span>
          ) : missingProof ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-warning">
              <Paperclip className="size-3" aria-hidden />
              Tanpa bukti
            </span>
          ) : null}
        </div>
      </Link>
    </li>
  )
}
