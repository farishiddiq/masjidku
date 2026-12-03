// Build statis untuk GitHub Pages: next build dengan basePath, lalu siapkan folder out/.
import { spawnSync } from "node:child_process"
import { writeFileSync } from "node:fs"

const basePath = process.env.PAGES_BASE_PATH ?? "/masjidku"

const result = spawnSync("npx", ["next", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, NEXT_PUBLIC_BASE_PATH: basePath },
})
if (result.status !== 0) process.exit(result.status ?? 1)

writeFileSync("out/.nojekyll", "") // jangan olah folder _next dengan Jekyll
console.log(`\nSelesai. Folder out/ siap dipublikasikan di ${basePath}/`)
