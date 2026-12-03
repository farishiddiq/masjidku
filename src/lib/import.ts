import { strFromU8, unzipSync } from "fflate"

/**
 * Membaca berkas Excel (.xlsx) dan CSV menjadi tabel teks, lalu menafsirkan kolom
 * tanggal, keterangan, dan nominal buku kas masjid yang formatnya beragam.
 * Semua berjalan di browser; tidak ada yang dikirim ke server.
 */

export type Table = string[][]

export const MAX_FILE_BYTES = 5_000_000
export const MAX_ROWS = 5000

/* ------------------------------------------------------------------ */
/* Pembaca berkas                                                      */
/* ------------------------------------------------------------------ */

export async function readTable(file: File): Promise<Table> {
  if (file.size > MAX_FILE_BYTES) throw new Error("Berkas terlalu besar (maksimal 5 MB).")
  const name = file.name.toLowerCase()
  let table: Table
  if (name.endsWith(".xlsx")) table = parseXlsx(new Uint8Array(await file.arrayBuffer()))
  else if (name.endsWith(".csv") || name.endsWith(".txt") || name.endsWith(".tsv")) table = parseCsv(await file.text())
  else if (name.endsWith(".xls")) throw new Error("Format .xls lama belum didukung. Simpan ulang sebagai .xlsx atau .csv dari Excel.")
  else throw new Error("Pilih berkas .xlsx atau .csv.")
  if (table.length > MAX_ROWS + 20) throw new Error(`Terlalu banyak baris (maksimal ${MAX_ROWS}). Pecah berkas menjadi beberapa bagian.`)
  return table
}

/** CSV dengan pemisah otomatis (titik koma, koma, atau tab), kutip ganda, dan BOM. */
export function parseCsv(input: string): Table {
  const text = input.replace(/^﻿/, "")
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ""
  const counts = { ";": 0, ",": 0, "\t": 0 }
  let quoted = false
  for (const ch of firstLine) {
    if (ch === '"') quoted = !quoted
    else if (!quoted && ch in counts) counts[ch as keyof typeof counts]++
  }
  const delim = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]) as string

  const rows: Table = []
  let row: string[] = []
  let cell = ""
  let inQuotes = false
  const endCell = () => { row.push(cell); cell = "" }
  const endRow = () => { endCell(); rows.push(row); row = [] }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++ } else inQuotes = false
      } else cell += ch
    } else if (ch === '"' && cell === "") inQuotes = true
    else if (ch === delim) endCell()
    else if (ch === "\n") endRow()
    else if (ch === "\r") { /* abaikan */ }
    else cell += ch
  }
  if (cell !== "" || row.length) endRow()
  return trimTable(rows)
}

const decodeXml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&")

function attrsOf(tag: string) {
  const out: Record<string, string> = {}
  for (const m of tag.matchAll(/([\w:.-]+)="([^"]*)"/g)) out[m[1]] = decodeXml(m[2])
  return out
}

function textOf(xml: string) {
  return decodeXml([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""))
}

function colIndex(ref: string) {
  let n = 0
  for (const ch of ref.replace(/\d+/g, "")) n = n * 26 + (ch.toUpperCase().charCodeAt(0) - 64)
  return n - 1
}

/** Lembar pertama sebuah .xlsx. Mendukung string bersama, string sebaris, dan angka. */
export function parseXlsx(bytes: Uint8Array): Table {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(bytes, { filter: (f) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(f.name) })
  } catch {
    throw new Error("Berkas Excel tidak bisa dibuka. Pastikan formatnya .xlsx yang valid.")
  }
  const read = (name: string) => (files[name] ? strFromU8(files[name]) : "")

  // Cari lembar pertama lewat workbook -> relasi; jika gagal pakai sheet1.xml
  let sheetPath = "xl/worksheets/sheet1.xml"
  const firstSheet = read("xl/workbook.xml").match(/<sheet\b[^>]*>/)?.[0]
  const rid = firstSheet ? attrsOf(firstSheet)["r:id"] : undefined
  if (rid) {
    for (const m of read("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)) {
      const a = attrsOf(m[0])
      if (a.Id === rid && a.Target) sheetPath = a.Target.startsWith("/") ? a.Target.slice(1) : `xl/${a.Target}`
    }
  }
  const sheet = read(sheetPath)
  if (!sheet) throw new Error("Lembar pertama tidak ditemukan di berkas Excel.")

  const shared = [...read("xl/sharedStrings.xml").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]))

  const rows: Table = []
  for (const rowMatch of sheet.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const cells: string[] = []
    const body = rowMatch[1] ?? ""
    for (const c of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = attrsOf(c[1])
      const inner = c[2] ?? ""
      let value = ""
      if (a.t === "s") value = shared[Number(inner.match(/<v>([\s\S]*?)<\/v>/)?.[1])] ?? ""
      else if (a.t === "inlineStr") value = textOf(inner)
      else if (a.t === "e") value = ""
      else {
        const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? ""
        value = a.t === "b" ? (v === "1" ? "TRUE" : "FALSE") : decodeXml(v)
      }
      const idx = a.r ? colIndex(a.r) : cells.length
      while (cells.length < idx) cells.push("")
      cells[idx] = value
    }
    rows.push(cells)
  }
  return trimTable(rows)
}

function trimTable(rows: Table): Table {
  const kept = rows.map((r) => r.map((c) => c.replace(/ /g, " ").trim()))
  while (kept.length && kept[kept.length - 1].every((c) => c === "")) kept.pop()
  const width = Math.max(0, ...kept.map((r) => r.length))
  return kept.map((r) => [...r, ...Array(width - r.length).fill("")])
}

/* ------------------------------------------------------------------ */
/* Penafsir nilai                                                      */
/* ------------------------------------------------------------------ */

const MONTH_WORDS: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4,
  mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12,
}

function validIso(y: number, m: number, d: number) {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

/** Mengembalikan YYYY-MM-DD, atau null bila tidak terbaca. Format hari-bulan-tahun dianggap gaya Indonesia. */
export function parseDate(raw: string): string | null {
  const s = raw.trim().toLowerCase()
  if (!s) return null
  // Nomor seri tanggal Excel (hari sejak 1899-12-30)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const n = Math.floor(Number(s))
    if (n < 20000 || n > 80000) return null
    const dt = new Date(Date.UTC(1899, 11, 30 + n))
    return validIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ t].*)?$/)
  if (m) return validIso(Number(m[1]), Number(m[2]), Number(m[3]))
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?:[ t].*)?$/)
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return validIso(y, Number(m[2]), Number(m[1]))
  }
  m = s.match(/^(\d{1,2})[ -]([a-z]+)\.?[ -,]*(\d{2}|\d{4})$/)
  if (m && MONTH_WORDS[m[2]]) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
    return validIso(y, MONTH_WORDS[m[2]], Number(m[1]))
  }
  return null
}

/** "Rp 1.250.000", "1,250,000", "1250000", "(350.000)", "-350000" → angka rupiah bulat; null bila bukan angka. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/rp\.?/gi, "").replace(/\s/g, "")
  if (!s) return null
  let negative = false
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1) }
  if (s.startsWith("-")) { negative = !negative; s = s.slice(1) }
  else if (s.startsWith("+")) s = s.slice(1)
  if (!/^[\d.,]+$/.test(s)) return null
  const dots = (s.match(/\./g) ?? []).length
  const commas = (s.match(/,/g) ?? []).length
  let normalized: string
  if (dots && commas) {
    const decimalIsComma = s.lastIndexOf(",") > s.lastIndexOf(".")
    normalized = decimalIsComma ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "")
  } else if (dots) {
    // 1.250.000 atau 1.250 = ribuan (gaya Indonesia); 1250.5 = desimal
    normalized = /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : dots === 1 ? s : ""
  } else if (commas) {
    normalized = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : commas === 1 ? s.replace(",", ".") : ""
  } else normalized = s
  if (!normalized) return null
  const n = Number(normalized)
  if (!Number.isFinite(n)) return null
  const rounded = Math.round(n)
  if (rounded > Number.MAX_SAFE_INTEGER / 1000) return null
  return negative ? -rounded : rounded
}

/* ------------------------------------------------------------------ */
/* Pemetaan kolom                                                      */
/* ------------------------------------------------------------------ */

export type AmountMode = "dua" | "jenis" | "bertanda"

export interface ColumnMap {
  date: number
  description: number
  mode: AmountMode
  income: number
  expense: number
  amount: number
  kind: number
  category: number
  party: number
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "")

const SYNONYMS: Record<keyof Omit<ColumnMap, "mode">, string[]> = {
  date: ["tanggal", "tgl", "date", "waktu", "tanggaltransaksi"],
  description: ["keterangan", "uraian", "deskripsi", "description", "perihal", "rincian", "ket", "transaksi", "catatan"],
  income: ["pemasukan", "masuk", "penerimaan", "uangmasuk", "income", "in", "kasmasuk"],
  expense: ["pengeluaran", "keluar", "pembayaran", "uangkeluar", "expense", "out", "belanja", "kaskeluar"],
  amount: ["nominal", "jumlah", "amount", "total", "rp", "nilai"],
  kind: ["jenis", "tipe", "type", "jenistransaksi", "mutasi"],
  category: ["kategori", "category", "pos", "akun"],
  party: ["donatur", "penerima", "pihak", "nama", "dari", "kepada", "sumber"],
}

/** Baris judul = baris (dalam 15 baris pertama) yang paling banyak cocok dengan kata kunci kolom. */
export function findHeaderRow(table: Table): number {
  let best = 0
  let bestScore = -1
  table.slice(0, 15).forEach((row, i) => {
    const cells = row.map(norm)
    const score = (Object.values(SYNONYMS) as string[][]).filter((words) => cells.some((c) => words.includes(c))).length
    if (score > bestScore) { best = i; bestScore = score }
  })
  return best
}

export function detectColumns(header: string[]): ColumnMap {
  const cells = header.map(norm)
  const find = (key: keyof typeof SYNONYMS, taken: number[] = []) => {
    for (const word of SYNONYMS[key]) {
      const i = cells.findIndex((c, idx) => c === word && !taken.includes(idx))
      if (i >= 0) return i
    }
    return -1
  }
  const date = find("date")
  const description = find("description", [date])
  const income = find("income")
  const expense = find("expense")
  const kind = find("kind")
  const amount = find("amount", [income, expense])
  const category = find("category", [description])
  const party = find("party", [description, category])
  const mode: AmountMode = income >= 0 && expense >= 0 ? "dua" : kind >= 0 && amount >= 0 ? "jenis" : "bertanda"
  return { date, description, mode, income, expense, amount, kind, category, party }
}

export function isMapComplete(map: ColumnMap) {
  if (map.date < 0) return false
  if (map.mode === "dua") return map.income >= 0 && map.expense >= 0
  if (map.mode === "jenis") return map.amount >= 0 && map.kind >= 0
  return map.amount >= 0
}

/* ------------------------------------------------------------------ */
/* Baris                                                               */
/* ------------------------------------------------------------------ */

export interface ParsedRow {
  /** Nomor baris di berkas (mulai 1), untuk pesan galat */
  line: number
  date: string | null
  type: "income" | "expense" | null
  amount: number | null
  description: string
  categoryText: string
  party: string
  problems: string[]
}

const INCOME_WORDS = /^(masuk|pemasukan|penerimaan|income|in|cr|kredit)/
const EXPENSE_WORDS = /^(keluar|pengeluaran|pembayaran|expense|out|belanja|db|debet|debit)/
const SUMMARY_ROW = /^(total|jumlah|saldo|sub ?total|grand ?total)/i

export function parseRows(table: Table, headerIndex: number, map: ColumnMap): { rows: ParsedRow[]; skipped: number } {
  const cell = (row: string[], i: number) => (i >= 0 ? row[i] ?? "" : "")
  const rows: ParsedRow[] = []
  let skipped = 0
  for (let r = headerIndex + 1; r < table.length; r++) {
    const row = table[r]
    if (row.every((c) => c === "")) continue
    const dateText = cell(row, map.date)
    const description = cell(row, map.description)
    if (SUMMARY_ROW.test(dateText) || (!dateText && SUMMARY_ROW.test(description || row.find((c) => c) || ""))) {
      skipped++
      continue
    }
    const problems: string[] = []
    const date = parseDate(dateText)
    if (!date) problems.push(dateText ? `Tanggal "${dateText}" tidak terbaca` : "Tanggal kosong")

    let type: ParsedRow["type"] = null
    let amount: number | null = null
    if (map.mode === "dua") {
      const inc = parseAmount(cell(row, map.income))
      const exp = parseAmount(cell(row, map.expense))
      if (inc && exp) problems.push("Pemasukan dan pengeluaran sama-sama terisi")
      else if (inc && inc > 0) { type = "income"; amount = inc }
      else if (exp && exp > 0) { type = "expense"; amount = exp }
      else problems.push("Nominal kosong atau nol")
    } else if (map.mode === "jenis") {
      const kind = cell(row, map.kind).toLowerCase().trim()
      const n = parseAmount(cell(row, map.amount))
      if (INCOME_WORDS.test(kind)) type = "income"
      else if (EXPENSE_WORDS.test(kind)) type = "expense"
      else problems.push(kind ? `Jenis "${cell(row, map.kind)}" tidak dikenali (pakai Masuk / Keluar)` : "Jenis kosong")
      if (n === null || n === 0) problems.push("Nominal kosong atau nol")
      else amount = Math.abs(n)
    } else {
      const n = parseAmount(cell(row, map.amount))
      if (n === null || n === 0) problems.push("Nominal kosong atau nol")
      else { type = n > 0 ? "income" : "expense"; amount = Math.abs(n) }
    }
    rows.push({
      line: r + 1, date, type, amount, description,
      categoryText: cell(row, map.category), party: cell(row, map.party), problems,
    })
  }
  return { rows, skipped }
}

/** Nama kategori dari berkas → id kategori: cocok persis, lalu saling memuat; null bila tidak ada yang cocok. */
export function matchCategory<T extends { id: string; name: string }>(text: string, list: T[]): T | null {
  const t = norm(text)
  if (!t) return null
  return list.find((c) => norm(c.name) === t) ?? list.find((c) => norm(c.name).includes(t) || t.includes(norm(c.name))) ?? null
}

/** Kunci untuk mendeteksi baris yang sudah pernah ada (tanggal + jenis + nominal + keterangan + kas). */
export function dedupeKey(date: string, type: string, amount: number, description: string, accountId: string) {
  return `${date}|${type}|${amount}|${norm(description)}|${accountId}`
}
