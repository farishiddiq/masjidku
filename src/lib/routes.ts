/** Alamat detail transaksi. Pakai ?id= karena situs diekspor statis. */
export function txHref(id: string) {
  return `/transaksi/detail?id=${encodeURIComponent(id)}`
}
