#!/usr/bin/env node
// Keeps tools/plugin-versions.json: the version of each shipped plugin, the day of it, and a sum of its code,
// to find a change without a new version. It is run by `npm run versions`.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { execFileSync } = require("node:child_process")
const { ROOT, shipped } = require("./lib/plugin-facts.js")
const { sourceOf, versionsOf } = require("./lib/plugin-source.js")

const VERSIONS = "tools/plugin-versions.json"

/** The versions that the plugins have now, compared with those of the last commit. */
function versions() {
    let before = {}
    try { before = JSON.parse(execFileSync("git", ["show", `HEAD:${VERSIONS}`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })) } catch { /* The first time, or without git. */ }
    const now = new Date()
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-")
    return versionsOf(shipped().plugins.map(({ name, version }) => ({ name, version, ...sourceOf(name) })), before, today)
}

module.exports = { VERSIONS, versions }

if (require.main === module) {
    const { versions: now, mistakes } = versions()
    for (const mistake of mistakes) console.error(mistake)
    if (mistakes.length) process.exit(1)
    fs.writeFileSync(path.join(ROOT, VERSIONS), `{\n${Object.entries(now).sort(([a], [b]) => a < b ? -1 : 1).map(([name, each]) => `  ${JSON.stringify(name)}: ${JSON.stringify(each)}`).join(",\n")}\n}\n`)
}
