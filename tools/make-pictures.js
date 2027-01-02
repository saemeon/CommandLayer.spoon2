#!/usr/bin/env node
// Draws the pictures of the README into `assets`, except the animation and the settings window. RichChooser draws them
// in the running Hammerspoon 2, as only there it has the icons of the Mac. It opens nothing and changes nothing else.
//
// Usage: npm run pictures

"use strict"

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFileSync, spawnSync } = require("node:child_process")
const { SPOONS2 } = require("./lib/examples.js")
const { pictures } = require("./lib/pictures.js")

const ASSETS = path.join(__dirname, "..", "assets")
// Also for a person who pastes the line.
const LONGEST = 240_000

const INSIDE = `
const given = JSON.parse(hs.fs.read(__dirname + "/given.json"))
let result
try {
    const { draw } = require("./RichChooser.spoon2/lib/svg.js")
    const { drawing } = require("./RichChooser.spoon2/lib/icondata.js")
    result = { files: Object.fromEntries(Object.entries(given).map(([name, { options }]) => [name, draw({ ...options, drawing })])) }
} catch (error) { result = { error: String(error) } }
// It is there once it is complete.
hs.fs.write(__dirname + "/part.json", JSON.stringify(result))
hs.fs.move(__dirname + "/part.json", __dirname + "/result.json")
`

/** The icons in an SVG with no more pixels than they need. macOS gives 256 a side. */
function smaller(svg, side, dir) {
    const file = path.join(dir, "icon.png")
    return svg.replace(/(data:image\/png;base64,)([^"]+)/g, (_, start, data) => {
        fs.writeFileSync(file, Buffer.from(data, "base64"))
        execFileSync("sips", ["-Z", String(side), file], { stdio: "ignore" })
        return start + fs.readFileSync(file).toString("base64")
    })
}

async function main() {
    const spoon = path.join(SPOONS2, "RichChooser.spoon2")
    if (!fs.existsSync(spoon)) throw new Error("the repository Spoons2 is not beside this one, nor in SPOONS2")
    const given = await pictures()
    // Hammerspoon keeps the files that it has loaded by their path, so each run gets a new folder.
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-pictures-")))
    try {
        fs.cpSync(spoon, path.join(dir, "RichChooser.spoon2"), { recursive: true })
        fs.writeFileSync(path.join(dir, "given.json"), JSON.stringify(given))
        fs.writeFileSync(path.join(dir, "inside.js"), INSIDE)
        const line = `require(${JSON.stringify(path.join(dir, "inside.js"))})`
        const { status, error } = spawnSync("hs2", ["--no-prompt"], { input: `${line}\n`, stdio: ["pipe", "ignore", "ignore"], timeout: 10_000 })
        if (error || status !== 0) console.log(`hs2 does not answer. Paste this into the console of Hammerspoon 2 within four minutes:\n\n${line}\n`)
        const result = path.join(dir, "result.json")
        for (const end = Date.now() + LONGEST; !fs.existsSync(result); await new Promise((done) => { setTimeout(done, 100) })) {
            if (Date.now() > end) throw new Error("no result. Is Hammerspoon 2 running? Its console says more")
        }
        const { files, error: wrong } = JSON.parse(fs.readFileSync(result, "utf8"))
        if (wrong) throw new Error(wrong)
        for (const [name, drawn] of Object.entries(files)) {
            const svg = smaller(drawn, given[name].side, dir)
            fs.writeFileSync(path.join(ASSETS, name), svg)
            console.log(`assets/${name} (${Math.round(svg.length / 1024)} KB)`)
        }
    } finally { fs.rmSync(dir, { recursive: true }) }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
