#!/usr/bin/env node
// Runs the checks of `checks.js` in the running Hammerspoon 2: a launcher with the real Mac behind
// it and no window. It takes neither the keyboard nor the screen, and leaves the person's launcher
// and files alone. It needs `hs2`, Hammerspoon 2's command line tool.
//
// Usage: npm run test:app [-- <word of a check's name>]

"use strict"

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFileSync } = require("node:child_process")

const LONGEST = 60_000

// The files that the checks read.
const FILES = {
    "fruit/apples.txt": "one line\na red apple\n",
    "fruit/späte Äpfel.txt": "Boskoop, an apple for the winter\n",
    "stones.txt": "granite\n",
}

// Hammerspoon keeps the files that it has loaded by their path, so each run gets a new folder.
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-")))
const root = path.join(__dirname, "../..")
for (const name of ["CommandLayer.spoon2", "tests/person.js", "tests/app"]) fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true })
for (const [name, text] of Object.entries(FILES)) {
    const file = path.join(dir, "files", name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, text)
}
fs.writeFileSync(path.join(dir, "only.json"), JSON.stringify(process.argv[2] ?? ""))

const result = path.join(dir, "result.json")
const started = Date.now()
execFileSync("hs2", ["--no-prompt"], { input: `require(${JSON.stringify(path.join(dir, "tests/app/inside.js"))})\n`, stdio: ["pipe", "ignore", "inherit"], timeout: 10_000 })
const timer = setInterval(() => {
    const isDone = fs.existsSync(result)
    if (!isDone && Date.now() - started < LONGEST) return
    clearInterval(timer)
    if (isDone) report(JSON.parse(fs.readFileSync(result, "utf8")))
    else {
        console.error("No result. Is Hammerspoon 2 running, and was its config reloaded meanwhile? Its console says more.")
        process.exitCode = 1
    }
    fs.rmSync(dir, { recursive: true })
}, 100)

function report(checks) {
    for (const { name, ms, error } of checks) console.log(error ? `FAIL  ${name}\n      ${error}` : `ok    ${name} (${ms} ms)`)
    const failed = checks.filter(({ error }) => error).length
    console.log(`${checks.length - failed} passed, ${failed} failed`)
    if (failed || !checks.length) process.exitCode = 1
}
