"use strict"

// What the plugin `files` changes, with macOS's own programs in a folder of its own; and ejecting a disk.

const { describe, it, before, after } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFile, execFileSync } = require("node:child_process")
const { setup, plugin, tick } = require("./fakehost.js")

let root = ""
before(() => { root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-files-"))) })
after(() => { fs.rmSync(root, { recursive: true }) })

const NOT_RUN = ["/usr/bin/qlmanage", "/usr/bin/osascript", "/usr/bin/mdfind"]
let count = 0

/** A folder with these files, and the plugin over it. */
function world(files, answers = {}) {
    const folder = path.join(root, String(++count))
    fs.mkdirSync(folder)
    for (const name of files) name.endsWith("/") ? fs.mkdirSync(path.join(folder, name)) : fs.writeFileSync(path.join(folder, name), name)
    const revealed = []
    const system = () => ({ name: "system", commands: [{ id: "system.reveal", run: ({ target }) => { revealed.push(target) } }] })
    const made = setup([plugin("workbench"), system, plugin("files")], {
        services: { home: root, expand: (each) => each, fs: { exists: fs.existsSync, isDirectory: (each) => fs.existsSync(each) && fs.statSync(each).isDirectory(), list: () => [], read: () => null, modified: () => 0 } },
    })
    const alerts = []
    made.host.alert = (text) => alerts.push(text)
    made.host.answers = (program, args, options) => NOT_RUN.includes(program) ? answers[program]?.(args, options)
        : new Promise((resolve) => execFile(program, args, { cwd: options?.cwd }, (error, stdout, stderr) => resolve({ code: error ? Number(error.code) || 1 : 0, stdout, stderr })))
    const item = (...names) => ({ kind: "file", id: names[0], label: names[0], path: path.join(folder, names[0]), ...(names.length > 1 && { paths: names.map((name) => path.join(folder, name)) }) })
    const run = async (id, args) => { await made.kernel.executeCommand(id, args); await new Promise((resolve) => setTimeout(resolve, 80)) }
    return { ...made, folder, revealed, alerts, item, run, there: () => fs.readdirSync(folder).sort() }
}

describe("changing files", () => {
    it("renames a file, and keeps its ending when none is typed", async () => {
        const made = world(["a.txt", "b.txt", "d/"])
        await made.run("files.rename", { target: made.item("a.txt"), name: " new name " })
        await made.run("files.rename", { target: made.item("b.txt"), name: "b.md" })
        await made.run("files.rename", { target: { ...made.item("d"), kind: "folder" }, name: "e" })
        assert.deepEqual(made.there(), ["b.md", "e", "new name.txt"])
        assert.deepEqual(made.alerts, ["Renamed to new name.txt", "Renamed to b.md", "Renamed to e"])
    })

    it("replaces no file, and takes no name that is a path", async () => {
        const made = world(["a.txt", "b.txt"])
        for (const name of ["b", "../x", " ", ".."]) await made.run("files.rename", { target: made.item("a.txt"), name })
        assert.deepEqual(made.there(), ["a.txt", "b.txt"])
        assert.equal(fs.readFileSync(path.join(made.folder, "b.txt"), "utf8"), "b.txt")
        assert.equal(made.alerts.length, 4)
        assert.match(made.alerts[0], /has b\.txt already$/)
    })

    it("changes only the capital letters of a name", async () => {
        const made = world(["readme.txt"])
        await made.run("files.rename", { target: made.item("readme.txt"), name: "README.txt" })
        assert.deepEqual(made.there(), ["README.txt"])
    })

    it("compresses one file and several, and replaces no archive", async () => {
        const made = world(["a.txt", "-b.txt", "c/", ".DS_Store"])
        const listed = (name) => execFileSync("/usr/bin/zipinfo", ["-1", path.join(made.folder, name)], { encoding: "utf8" }).trim().split("\n").sort()
        await made.run("files.compress", { target: made.item("a.txt") })
        await made.run("files.compress", { target: made.item("a.txt") })
        await made.run("files.compress", { target: made.item("a.txt", "-b.txt", "c") })
        assert.deepEqual(made.alerts, ["Made a.txt.zip", "Made a.txt 2.zip", "Made Archive.zip"])
        assert.deepEqual(listed("a.txt.zip"), ["a.txt"])
        assert.deepEqual(listed("Archive.zip"), ["-b.txt", "a.txt", "c/"])
    })

    it("makes a folder and shows it, but not a second one of that name", async () => {
        const made = world(["a/"])
        const folder = { kind: "folder", id: made.folder, path: `${made.folder}/`, label: "x" }
        for (const name of ["b", "a"]) await made.run("files.newFolder", { folder, name })
        assert.deepEqual(made.there(), ["a", "b"])
        assert.deepEqual(made.revealed, [`${made.folder}/b`])
        assert.match(made.alerts[0], /has a already$/)
    })

    it("shows Quick Look for all that is selected, one panel at a time", async () => {
        const signals = []
        const made = world(["a.txt", "b.txt"], { "/usr/bin/qlmanage": (args, { signal }) => { signals.push([args, signal]); return new Promise(() => {}) } })
        await made.run("files.quickLook", { target: made.item("a.txt", "b.txt") })
        await made.run("files.quickLook", { target: made.item("b.txt") })
        assert.deepEqual(signals.map(([args, signal]) => [args.map((each) => path.basename(each)), signal.aborted]), [[["-p", "a.txt", "b.txt"], true], [["-p", "b.txt"], false]])
    })
})

describe("ejecting a disk", () => {
    async function eject(answer, disk) {
        const alerts = []
        const made = setup([plugin("workbench"), plugin("system")], { services: { ejectable: () => [{ path: "/Volumes/Stick", name: "Stick", isLocal: true, size: 31.9e9 }, { path: "/Volumes/share", name: "share", isLocal: false, size: 0 }] } })
        made.host.alert = (text) => alerts.push(text)
        made.host.answers = () => answer
        const settle = async () => { for (let turn = 0; turn < 10; turn++) await tick() }
        made.kernel.executeCommand("system.eject")
        await settle()
        const rows = made.host.view.rows.map((row) => [row.label, row.description])
        await made.host.pick(disk)
        await settle()
        return { rows, alerts, ran: made.host.execs.map(({ command, args }) => [command, ...args]) }
    }

    it("lists the disks and ejects the picked one", async () => {
        const { rows, alerts, ran } = await eject({ code: 0 }, "Stick")
        assert.deepEqual(rows, [["Stick", "32 GB"], ["share", "Network"]])
        assert.deepEqual([ran, alerts], [[["/usr/sbin/diskutil", "eject", "/Volumes/Stick"]], ["Stick can be removed"]])
    })

    it("unmounts a share, and says why a disk stays", async () => {
        const { alerts, ran } = await eject({ code: 1, stderr: "Volume is busy\nmore" }, "share")
        assert.deepEqual([ran, alerts], [[["/usr/sbin/diskutil", "unmount", "/Volumes/share"]], ["share stays: Volume is busy"]])
    })
})
