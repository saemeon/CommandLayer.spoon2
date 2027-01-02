#!/usr/bin/env node
// Runs the checks of `checks.js` in the running Hammerspoon 2: a launcher with the real Mac behind
// it and no window. It takes neither the keyboard nor the screen, and leaves the person's launcher
// and files alone. It starts them with `hs2`, Hammerspoon 2's command line tool, or gives a
// line for the console of Hammerspoon 2 where `hs2` is off.
//
// With `--keys` it runs the checks on keys with real keys, in the real window. A dialog asks the
// person at this Mac first, each time, and no answer means no. ctrl+c here ends it early.
//
// Usage: npm run test:app [-- <word of a check's name>]
//        npm run test:keys [-- <word of a check's name>]
// Several words have a comma between them.

"use strict"

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFileSync, spawn, spawnSync } = require("node:child_process")

const words = process.argv.slice(2)
const keys = words.includes("--keys")
// A check that fails waits five seconds first, and there are more than forty.
const LONGEST = 240_000

// The files that the checks read.
const FILES = {
    "fruit/apples.txt": "one line\na red apple\n",
    "fruit/späte Äpfel.txt": "Boskoop, an apple for the winter\n",
    "stones.txt": "granite\n",
    // The one in TextEdit, for real keys. It has a folder of its own, as checks count the files here.
    "editor/command layer checks.txt": "",
    "data.csv": "name,height\nAnna,170\nBen,182\n",
    "two pages.pdf": pdfOf("first page", "second page"),
}

/** A PDF with a line of text on each page. */
function pdfOf(...lines) {
    const page = (index) => 4 + 2 * index
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        `<< /Type /Pages /Count ${lines.length} /Kids [${lines.map((_, index) => `${page(index)} 0 R`).join(" ")}] >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        ...lines.flatMap((line, index) => {
            // Spaces after the text, so that there is something to pack.
            const drawn = `BT /F1 24 Tf 72 700 Td (${line}) Tj ET${" ".repeat(5000)}`
            return [
                `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${page(index) + 1} 0 R >>`,
                `<< /Length ${drawn.length} >>\nstream\n${drawn}\nendstream`,
            ]
        }),
    ]
    let text = "%PDF-1.4\n"
    const places = objects.map((object, index) => {
        const place = text.length
        text += `${index + 1} 0 obj\n${object}\nendobj\n`
        return place
    })
    const end = text.length
    text += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${places.map((place) => `${String(place).padStart(10, "0")} 00000 n \n`).join("")}`
    return `${text}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${end}\n%%EOF\n`
}

/** A repository with a branch that is only on its remote, which is a folder too. */
function makeRepository(folder) {
    const git = (...args) => execFileSync("git", ["-C", folder, "-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" })
    fs.mkdirSync(folder, { recursive: true })
    execFileSync("git", ["init", "--quiet", "--bare", `${folder}.remote`])
    git("init", "--quiet", "--initial-branch=main")
    git("config", "user.name", "Test")
    git("config", "user.email", "test@example.com")
    git("commit", "--quiet", "--allow-empty", "-m", "first")
    git("remote", "add", "origin", `${folder}.remote`)
    git("switch", "--quiet", "-c", "feature")
    fs.writeFileSync(path.join(folder, "feature.txt"), "from the remote\n")
    git("add", ".")
    git("commit", "--quiet", "-m", "second")
    git("push", "--quiet", "origin", "main", "feature")
    git("switch", "--quiet", "main")
    git("branch", "--quiet", "-D", "feature")
}

/** A picture and a video of a second, drawn by ffmpeg. Without it, the checks that need them are skipped. */
function makePictures(folder) {
    const draw = (...args) => spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=duration=1:size=640x360:rate=12", ...args], { stdio: "ignore" })
    draw("-frames:v", "1", path.join(folder, "picture.png"))
    draw("-c:v", "libx264", "-crf", "1", "-pix_fmt", "yuv420p", path.join(folder, "film.mp4"))
}

// Hammerspoon keeps the files that it has loaded by their path, so each run gets a new folder. With
// real keys its path is typed, so it is a short one.
const dir = fs.realpathSync(fs.mkdtempSync(path.join(keys ? "/tmp" : os.tmpdir(), "commandlayer-")))
const root = path.join(__dirname, "../..")
for (const name of ["CommandLayer.spoon2", "tests/person.js", "tests/app"]) fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true })
for (const [name, text] of Object.entries(FILES)) {
    const file = path.join(dir, "files", name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, text)
}
// The Spoon from its repository, as the one that is loaded can be older. Without it, its check is skipped.
const richChooser = path.resolve(process.env.SPOONS2 ?? path.join(root, "../Spoons2"), "RichChooser.spoon2")
if (fs.existsSync(richChooser)) fs.cpSync(richChooser, path.join(dir, "RichChooser.spoon2"), { recursive: true })
makeRepository(path.join(dir, "files/repository"))
makePictures(path.join(dir, "files"))
// A program that listens on a port, for a check to find and to quit. It ends by itself after the run.
const listener = spawn(process.execPath, ["-e", `require("node:http").createServer().listen(0, "127.0.0.1", function () { require("node:fs").writeFileSync(${JSON.stringify(path.join(dir, "port.json"))}, String(this.address().port)) })`], { stdio: "ignore" })
fs.writeFileSync(path.join(dir, "asked.json"), JSON.stringify({ keys, only: words.find((word) => word !== "--keys") ?? "" }))

const result = path.join(dir, "result.json")
const started = Date.now()
const line = `require(${JSON.stringify(path.join(dir, "tests/app/inside.js"))})`
const { status, error } = spawnSync("hs2", ["--no-prompt"], { input: `${line}\n`, stdio: ["pipe", "ignore", "ignore"], timeout: 10_000 })
// Without hs2 the person starts the checks, so that no other program needs control over Hammerspoon.
if (error || status !== 0) console.log(`hs2 does not answer. Paste this into the console of Hammerspoon 2 within four minutes:\n\n${line}\n`)
if (keys) {
    console.log("A dialog on this Mac asks whether the checks may take the keyboard.")
    // Hammerspoon sees the file before its next key, and closes its own things first.
    process.on("SIGINT", () => fs.writeFileSync(path.join(dir, "stop"), ""))
}
const timer = setInterval(() => {
    const isDone = fs.existsSync(result)
    if (!isDone && Date.now() - started < LONGEST) return
    clearInterval(timer)
    if (isDone) report(JSON.parse(fs.readFileSync(result, "utf8")))
    else {
        console.error("No result. Is Hammerspoon 2 running, and was its config reloaded meanwhile? Its console says more.")
        process.exitCode = 1
    }
    listener.kill()
    fs.rmSync(dir, { recursive: true })
}, 100)

function report(checks) {
    for (const { name, ms, error, skipped } of checks) console.log(error ? `FAIL  ${name}\n      ${error}` : skipped ? `skip  ${name}: ${skipped}` : `ok    ${name} (${ms} ms)`)
    const failed = checks.filter(({ error }) => error).length
    const skipped = checks.filter((each) => each.skipped).length
    console.log(`${checks.length - failed - skipped} passed, ${failed} failed, ${skipped} skipped`)
    if (failed || !checks.length) process.exitCode = 1
}
