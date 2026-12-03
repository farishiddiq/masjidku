// Build statis untuk GitHub Pages: next build dengan basePath, lalu siapkan folder out/.
import { spawnSync } from "node:child_process"
import { copyFileSync, readdirSync, writeFileSync } from "node:fs"
import path from "node:path"

const basePath = process.env.PAGES_BASE_PATH ?? "/masjidku"

const result = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, NEXT_PUBLIC_BASE_PATH: basePath },
})
if (result.status !== 0) process.exit(result.status ?? 1)

writeFileSync("out/.nojekyll", "") // jangan olah folder _next dengan Jekyll

/*
 * Prefetch segmen Next.js meminta nama datar bertitik, mis.
 *   lainnya/__next.!KGFwcCk.lainnya.__PAGE__.txt
 * padahal ekspor statis menulisnya bersarang:
 *   lainnya/__next.!KGFwcCk/lainnya/__PAGE__.txt
 * Server Next menerjemahkan ini sendiri; GitHub Pages hanya melayani file, jadi tanpa salinan datar
 * setiap prefetch berakhir 404. Salin tiap berkas di dalam folder __next.* ke nama datarnya.
 */
function flattenSegmentFiles(dir) {
  let copied = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const full = path.join(dir, entry.name)
    if (entry.name.startsWith("__next.")) {
      for (const rel of readdirSync(full, { recursive: true, withFileTypes: true })) {
        if (!rel.isFile()) continue
        const parts = path.relative(full, path.join(rel.parentPath, rel.name)).split(path.sep)
        copyFileSync(path.join(rel.parentPath, rel.name), path.join(dir, [entry.name, ...parts].join(".")))
        copied++
      }
    } else {
      copied += flattenSegmentFiles(full)
    }
  }
  return copied
}
const flattened = flattenSegmentFiles("out")
console.log(`Prefetch segmen: ${flattened} berkas disalin ke nama datar.`)

console.log(`\nSelesai. Folder out/ siap dipublikasikan di ${basePath}/`)
