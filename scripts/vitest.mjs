// Runs vitest from an upper-case drive path. On Windows a terminal opened as `c:\...` (VS Code does this) makes vitest
// load itself twice, once per drive-letter spelling, and every test fails with "Vitest failed to find the runner".
import { spawnSync } from "node:child_process"
import path from "node:path"

const cwd = process.platform === "win32" && /^[a-z]:/.test(process.cwd()) ? process.cwd()[0].toUpperCase() + process.cwd().slice(1) : process.cwd()
const bin = path.join(cwd, "node_modules", "vitest", "vitest.mjs")
const res = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { cwd, stdio: "inherit" })
process.exit(res.status ?? 1)
