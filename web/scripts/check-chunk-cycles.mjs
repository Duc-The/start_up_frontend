// Fails the build when built JS chunks import each other in a loop (a static-import cycle).
// Such a loop let a chunk run before the code it needs was ready, and the page went blank
// ("C is not a function" on the directions page).
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const dir = join(import.meta.dirname, "..", "dist", "assets")
const files = readdirSync(dir).filter((f) => f.endsWith(".js"))
const graph = new Map(
  files.map((f) => {
    const code = readFileSync(join(dir, f), "utf8")
    // Static imports only: `import{..}from"./x.js"` and `import"./x.js"`.
    const deps = [...code.matchAll(/import(?:\{[^}]*\}|\*\s*as\s*\w+|\s*\w+)?\s*from\s*"\.\/([^"]+\.js)"|import\s*"\.\/([^"]+\.js)"/g)]
      .map((m) => m[1] || m[2])
      .filter((d) => d !== f)
    return [f, new Set(deps)]
  })
)

const cycles = []
const state = new Map()
function visit(f, path) {
  state.set(f, "open")
  for (const d of graph.get(f) || []) {
    if (state.get(d) === "open") cycles.push([...path.slice(path.indexOf(d)), d].join(" -> "))
    else if (!state.has(d)) visit(d, [...path, d])
  }
  state.set(f, "done")
}
for (const f of files) if (!state.has(f)) visit(f, [f])

if (cycles.length) {
  console.error("Các file JS sau khi build đang import vòng tròn lẫn nhau:\n" + cycles.join("\n"))
  console.error("Sửa nhóm codeSplitting trong vite.config.ts để các gói này nằm cùng một file.")
  process.exit(1)
}
console.log(`Không có import vòng tròn giữa ${files.length} file JS.`)
