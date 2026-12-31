// Copies the parts of another Spoon into this one, as a Spoon cannot load the files of another.
//
//     node tools/copy-spoon.js ~/Git/Spoons2 KeyPanel [commit]
//
// What is committed there goes to `CommandLayer.spoon2/lib/<name>/`, with `source.json` to say
// which version it is. Change such a file in its own repository, then copy again.

"use strict"

const { execFileSync } = require("node:child_process")
const fs = require("node:fs")
const path = require("node:path")

const [repository, name, commit = "HEAD"] = process.argv.slice(2)
if (!repository || !name) throw new Error("say which repository and which Spoon")

const git = (...args) => execFileSync("git", ["-C", repository, ...args], { encoding: "utf8" })
const from = `${name}.spoon2/lib/`
const to = path.join(__dirname, "..", "CommandLayer.spoon2", "lib", name.toLowerCase())

const files = git("ls-tree", "-r", "--name-only", commit, from).trim().split("\n")
    .filter((file) => file.endsWith(".js") && !file.endsWith("/demo.js"))
if (files.length === 0) throw new Error(`${from} has no files at ${commit}`)

for (const old of fs.existsSync(to) ? fs.readdirSync(to, { recursive: true, withFileTypes: true }) : []) {
    if (old.isFile()) fs.unlinkSync(path.join(old.parentPath, old.name))
}
for (const file of files) {
    const target = path.join(to, file.slice(from.length))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, git("show", `${commit}:${file}`))
}
const { version } = JSON.parse(git("show", `${commit}:${name}.spoon2/spoon.json`))
const source = { spoon: name, version, commit: git("rev-parse", "--short", commit).trim() }
fs.writeFileSync(path.join(to, "source.json"), `${JSON.stringify(source, null, 4)}\n`)
console.log(`${name} ${version} (${source.commit}): ${files.length} files`)
