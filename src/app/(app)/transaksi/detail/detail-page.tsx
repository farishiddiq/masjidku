"use client"

import { useSearchParams } from "next/navigation"
import { TransactionDetail } from "./transaction-detail"

export function TransactionDetailPage() {
  const id = useSearchParams().get("id") ?? ""
  return <TransactionDetail id={id} />
}
