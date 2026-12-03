"use client"

import { PageHeader } from "@/components/app/page-header"
import { RestrictedNotice } from "@/components/app/restricted-notice"
import { can, ROLE_INFO } from "@/lib/permissions"
import { useDemo } from "@/lib/store"
import { RecordForm } from "./record-form"

/** Pencatatan hanya untuk Bendahara. Ketua DKM mengawasi, tidak mencatat (PRD §4). */
export function RecordGate() {
  const { role } = useDemo()
  if (!can(role, "tulis")) {
    return (
      <>
        <PageHeader title="Catat transaksi" backHref="/" />
        <RestrictedNotice title={`${ROLE_INFO[role].label} tidak mencatat transaksi`}>
          Pencatatan dilakukan oleh Bendahara. Sebagai Ketua DKM, Anda meninjau, menyetujui pengeluaran besar, dan memantau aktivitas bendahara.
        </RestrictedNotice>
      </>
    )
  }
  return <RecordForm />
}
