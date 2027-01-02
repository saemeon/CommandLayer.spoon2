"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFile, execFileSync } = require("node:child_process")
const { setup, tick, plugin } = require("./fakehost.js")

const SIPS = "/usr/bin/sips"
const wait = async (times = 12) => { for (let i = 0; i < times; i++) await tick() }

// Files as names in memory. sips makes the file that `--out` names, unless `refuse` has a word on the picture.
function launcher({ files = [], selection, refuse = {}, settings } = {}) {
    const there = new Set(files)
    const alerts = []
    const others = () => ({
        name: "others", context: { finderSelection: () => selection },
        sources: { others: { mode: "list", kinds: ["file"], rows: () => files.map((each) => ({ kind: "file", id: each, path: each, label: each.split("/").pop() })) } },
    })
    const made = setup([plugin("workbench"), others, plugin("sips")], {
        settings, services: { home: "/me", expand: (each) => each.replace(/^~/, "/me"), fs: { exists: (each) => there.has(each) } },
    })
    made.host.alert = (text) => alerts.push(text)
    made.host.answers = (command, args) => {
        const [from, , to] = args.slice(-3)
        if (from in refuse) return refuse[from]
        there.add(to)
        return { stdout: `${from}\n  ${to}\n` }
    }
    const run = async (id, args) => { made.kernel.executeCommand(id, args); await wait() }
    return Object.assign(made, { alerts, run, there, ran: () => made.host.execs.map((call) => [call.command, ...call.args]) })
}
const file = (...paths) => ({ kind: "file", id: paths[0], path: paths[0], label: paths[0], ...(paths.length > 1 ? { paths } : {}) })

describe("sips", () => {
    it("resizes the picture selected in Finder to a size of the setting", async () => {
        const made = launcher({ files: ["/p/a.b.JPG"], selection: file("/p/a.b.JPG"), settings: '{ "sips.sizes": [300, 900] }' })
        assert.deepEqual(made.problems, [])
        await made.run("sips.resize")
        assert.deepEqual(made.host.labels(), ["300 pixels", "900 pixels"])
        await made.host.pick("900 pixels")
        await wait()
        assert.deepEqual(made.ran(), [[SIPS, "--resampleHeightWidthMax", "900", "/p/a.b.JPG", "--out", "/p/a.b 900px.JPG"]])
        assert.deepEqual(made.alerts, ["Made a.b 900px.JPG"])
    })

    it("gives the new pictures to the next command, and stops a sequence when one failed", async () => {
        const sent = []
        const made = launcher({ files: ["/p/a.png", "/p/b.png", "/p/bad.png"], selection: file("/p/front.png"), refuse: { "/p/bad.png": { code: 1, stderr: "Error: no" } } })
        made.kernel.use(() => ({ name: "post", commands: [{ id: "post.send", args: { item: { kind: "file", current: "finderSelection" } }, run: ({ item }) => { sent.push(item) } }] }))
        made.kernel.start()
        const resizeAndSend = (picture) => made.run("runCommands", { commands: [{ command: "sips.resize", args: { picture, size: 30 } }, "post.send"] })
        await resizeAndSend(file("/p/a.png"))
        await resizeAndSend(file("/p/a.png", "/p/b.png"))
        assert.deepEqual(sent, [
            { kind: "file", id: "/p/a 30px.png", path: "/p/a 30px.png", label: "a 30px.png" },
            { kind: "file", id: "/p/a 30px 2.png", path: "/p/a 30px 2.png", label: "a 30px 2.png", paths: ["/p/a 30px 2.png", "/p/b 30px.png"] },
        ])
        await resizeAndSend(file("/p/a.png", "/p/bad.png"))
        await resizeAndSend(file("/p/notes.txt"))
        assert.equal(sent.length, 2)
    })

    it("takes a typed size, and refuses what is none", async () => {
        const made = launcher({ files: ["/p/a.png"], selection: file("/p/a.png") })
        await made.run("sips.resize")
        await made.host.type("12.5")
        assert.match(made.host.view.rows[0].description, /number of pixels/)
        await made.host.type("750")
        await made.host.pick("750")
        await wait()
        assert.deepEqual(made.ran().map((call) => [call[2], call.at(-1)]), [["750", "/p/a 750px.png"]])
        await made.run("sips.resize", { picture: file("/p/a.png"), size: "0" })
        assert.equal(made.ran().length, 1)
        assert.equal(made.alerts.at(-1), '"0" is no size in pixels')
    })

    it("never writes over a file, also when two pictures would get one name", async () => {
        const made = launcher({ files: ["/p/a.png", "/p/a.tif", "/p/a.jpg", "/p/a 2.jpg"] })
        await made.run("sips.convert", { picture: file("/p/a.png", "/p/a.tif"), format: "JPEG" })
        assert.deepEqual(made.ran().map((call) => call.slice(1)), [
            ["--setProperty", "format", "jpeg", "/p/a.png", "--out", "/p/a 3.jpg"],
            ["--setProperty", "format", "jpeg", "/p/a.tif", "--out", "/p/a 4.jpg"],
        ])
        assert.deepEqual(made.alerts, ["Made 2 pictures"])
    })

    it("gives two runs at the same time a name each", async () => {
        const made = launcher({ files: ["/p/a.png"] })
        await Promise.all([1, 2].map(() => made.kernel.executeCommand("sips.rotate", { picture: file("/p/a.png"), degrees: 90 })))
        assert.deepEqual(made.ran().map((call) => call.at(-1)), ["/p/a rotated.png", "/p/a rotated 2.png"])
    })

    it("converts only what has another format", async () => {
        const made = launcher({ files: ["/p/a.jpeg", "/p/b.heic"] })
        await made.run("sips.convert", { picture: file("/p/a.jpeg", "/p/b.heic", "/p/c.txt"), format: "JPEG" })
        assert.deepEqual(made.ran().map((call) => call.at(-1)), ["/p/b.jpg"])
        await made.run("sips.convert", { picture: file("/p/a.jpeg"), format: "JPEG" })
        assert.equal(made.ran().length, 1)
        assert.deepEqual(made.alerts, ["Made b.jpg", "a.jpeg is JPEG already"])
    })

    it("says what sips could not do, and goes on with the next picture", async () => {
        const made = launcher({ files: ["/p/a.webp", "/p/b.png", "/p/gone.png"], refuse: {
            "/p/a.webp": { code: 13, stderr: "Error: Can't write format: org.webmproject.webp\nError 13: an unknown error occurred\n" },
            "/p/gone.png": { code: 0, stderr: "Warning: /p/gone.png not a valid file - skipping\n" },
        } })
        await made.run("sips.rotate", { picture: file("/p/a.webp", "/p/gone.png", "/p/b.png"), degrees: 270 })
        assert.deepEqual(made.alerts, ["Made b rotated.png\na.webp: Can't write format: org.webmproject.webp\ngone.png: sips could not read it"])
    })

    it("is offered on a picture and not on another file", async () => {
        const made = launcher({ files: ["/p/a.png", "/p/b.txt"], selection: file("/p/b.txt") })
        await made.run("sips.rotate")
        assert.deepEqual(made.host.labels(), ["a.png"])
        await made.host.pick("a.png", ["cmd"])
        await wait()
        await made.host.pick("To the Left")
        await wait()
        assert.deepEqual(made.ran().map((call) => call.slice(1, 4)), [["--rotate", "270", "/p/a.png"]])
    })

    it("works with the real sips", { skip: fs.existsSync(SIPS) ? false : "sips is a part of macOS" }, async () => {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-sips-"))
        try {
            // One red pixel, made larger to 60 by 40.
            const small = path.join(folder, "small.png")
            const picture = path.join(folder, "a.png")
            fs.writeFileSync(small, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"))
            execFileSync(SIPS, ["--resampleHeightWidth", "40", "60", small, "--out", picture], { stdio: "ignore" })
            const before = fs.readFileSync(picture)
            const { kernel } = setup([plugin("workbench"), plugin("sips")], { services: {
                expand: (each) => each, fs: { exists: fs.existsSync },
                exec: (command, args) => new Promise((resolve) => { execFile(command, args, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, stdout, stderr })) }),
            } })
            await kernel.executeCommand("sips.resize", { picture: file(picture), size: 30 })
            await kernel.executeCommand("sips.rotate", { picture: file(picture), degrees: 90 })
            for (const format of ["JPEG", "HEIC", "TIFF"]) await kernel.executeCommand("sips.convert", { picture: file(picture), format })
            const about = (name) => execFileSync(SIPS, ["-g", "format", "-g", "pixelWidth", "-g", "pixelHeight", path.join(folder, name)], { encoding: "utf8" })
                .split("\n").slice(1).filter(Boolean).map((line) => line.split(": ")[1]).join(" ")
            assert.deepEqual(["a 30px.png", "a rotated.png", "a.jpg", "a.heic", "a.tiff"].map(about), ["png 30 20", "png 40 60", "jpeg 60 40", "heic 60 40", "tiff 60 40"])
            assert.deepEqual(fs.readFileSync(picture), before)
        } finally {
            fs.rmSync(folder, { recursive: true })
        }
    })
})
