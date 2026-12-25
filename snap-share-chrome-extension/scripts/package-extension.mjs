import fs from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const publicDir = path.join(projectDir, "public")
const extensionDir = path.join(publicDir, "snapshare-extension")
const manifestPath = path.join(extensionDir, "manifest.json")
const packagePath = path.join(projectDir, "package.json")
const zipPath = path.join(publicDir, "snapshare-extension.zip")

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"))

if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) {
  throw new Error(`Invalid extension version: ${manifest.version}`)
}

if (manifest.version !== packageJson.version) {
  throw new Error(
    `Version mismatch: manifest.json is ${manifest.version}, package.json is ${packageJson.version}`,
  )
}

fs.rmSync(zipPath, { force: true })

const result = spawnSync("zip", ["-r", zipPath, "snapshare-extension"], {
  cwd: publicDir,
  stdio: "inherit",
})

if (result.status !== 0) {
  throw new Error(`Failed to package extension (exit code ${result.status})`)
}

console.log(`Packaged SnapShare ${manifest.version} at ${path.relative(projectDir, zipPath)}`)
