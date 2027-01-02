"use strict"

// What the plugin `files` changes, with macOS's own programs in a folder of its own; and ejecting a disk.

const { describe, it, before, after } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFile, execFileSync } = require("node:child_process")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

let root = ""
before(() => { root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-files-"))) })
after(() => { fs.rmSync(root, { recursive: true }) })

const NOT_RUN = ["/usr/bin/qlmanage", "/usr/bin/osascript", "/usr/bin/mdfind"]
let count = 0

/** A folder with these files, and the plugin over it. */
function world(files, answers = {}, options = {}) {
    const folder = path.join(root, String(++count))
    fs.mkdirSync(folder)
    for (const name of files) name.endsWith("/") ? fs.mkdirSync(path.join(folder, name)) : fs.writeFileSync(path.join(folder, name), name)
    const revealed = []
    const opened = []
    const system = () => ({ name: "system", commands: [{ id: "system.reveal", run: ({ target }) => { revealed.push(target) } }, { id: "system.open", run: ({ target }) => { opened.push(target) } }] })
    const editor = () => ({ name: "editor", commands: [{ id: "editor.open", run: ({ target }) => { opened.push(`editor ${target}`) } }], context: { clipboard: () => options.clipboard } })
    const made = setup([plugin("workbench"), system, editor, plugin("new"), plugin("files")], {
        settings: options.settings,
        services: {
            home: root, expand: (each) => each, userDir: () => path.join(folder, ".own"), open: async (target, how) => { opened.push(`${how?.text ? "text " : ""}${target}`); return { code: 0 } },
            fs: { exists: fs.existsSync, isDirectory: (each) => fs.existsSync(each) && fs.statSync(each).isDirectory(), list: options.list ?? ((each) => fs.existsSync(each) ? fs.readdirSync(each) : []), read: (each) => fs.readFileSync(each, "utf8"), modified: () => 0 },
        },
    })
    const alerts = []
    made.host.alert = (text) => alerts.push(text)
    made.host.answers = (program, args, options) => NOT_RUN.includes(program) ? answers[program]?.(args, options)
        : new Promise((resolve) => {
            const child = execFile(program, args, { cwd: options?.cwd }, (error, stdout, stderr) => resolve({ code: error ? Number(error.code) || 1 : 0, stdout, stderr }))
            // A program that does not read its input can end before it is written.
            child.stdin?.on("error", () => {})
            if (options?.input !== undefined) child.stdin?.end(options.input)
        })
    const item = (...names) => ({ kind: "file", id: names[0], label: names[0], path: path.join(folder, names[0]), ...(names.length > 1 && { paths: names.map((name) => path.join(folder, name)) }) })
    const run = async (id, args) => { await made.kernel.executeCommand(id, args); await new Promise((resolve) => setTimeout(resolve, 80)) }
    return { ...made, folder, revealed, opened, alerts, item, run, there: () => fs.readdirSync(folder).sort() }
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

    // The disk of this test does not tell capitals apart, so only the list of the folder is made up.
    it("replaces no other file whose name differs in its capitals only", async () => {
        const made = world(["readme.txt"], {}, { list: () => ["README.txt", "readme.txt"] })
        await made.run("files.rename", { target: made.item("readme.txt"), name: "README.txt" })
        assert.deepEqual(made.there(), ["readme.txt"])
        assert.match(made.alerts[0], /has README\.txt already$/)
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

    it("gives two archives that are made at the same time a name each", async () => {
        const made = world(["a.txt", "b.txt", "c.txt"])
        await Promise.all(["b.txt", "c.txt"].map((name) => made.kernel.executeCommand("files.compress", { target: made.item("a.txt", name) })))
        assert.deepEqual(made.there(), ["Archive 2.zip", "Archive.zip", "a.txt", "b.txt", "c.txt"])
    })

    it("gives the archive to the next command, and stops a sequence when it made none", async () => {
        const made = world(["a.txt", "c/", "c/d.txt"])
        const taken = []
        made.kernel.use(() => ({ name: "post", commands: [{ id: "post.send", args: { item: { kind: "file", optional: true } }, run: ({ item }) => { taken.push(item) } }] }))
        made.kernel.start()
        const compressAndSend = (target) => made.run("runCommands", { commands: [{ command: "files.compress", args: { target } }, "post.send"] })
        await compressAndSend(made.item("a.txt"))
        await compressAndSend(made.item("a.txt", "c/d.txt"))
        const path_ = `${made.folder}/a.txt.zip`
        assert.deepEqual(taken, [{ kind: "file", id: path_, path: path_, label: "a.txt.zip" }])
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

    it("brings Quick Look in front of the other windows as soon as it runs, and only while it does", async () => {
        const made = world(["a.txt"], { "/usr/bin/qlmanage": () => new Promise(() => {}) })
        const [asked, waits, answers] = [[], [], [false, false, true]]
        made.host.after = (seconds, fn) => { waits.push(fn) }
        made.host.applications = { ...made.host.applications, bringToFront: (name) => { asked.push(name); return answers.shift() } }
        await made.run("files.quickLook", { target: made.item("a.txt") })
        while (waits.length) waits.shift()()
        assert.deepEqual(asked, ["qlmanage", "qlmanage", "qlmanage"])
    })
})

describe("a new file", () => {
    const there = (made) => made.there().filter((name) => name !== ".own")
    const read = (made, name) => fs.readFileSync(path.join(made.folder, name), "utf8")
    /** A world with these templates, each a text, bytes, or null for a folder. */
    function templates(files, options) {
        const made = world([], {}, options)
        const own = path.join(made.folder, ".own", "templates")
        fs.mkdirSync(own, { recursive: true })
        for (const [name, content] of Object.entries(files)) content === null ? fs.mkdirSync(path.join(own, name)) : fs.writeFileSync(path.join(own, name), content)
        return { ...made, own, make: (template, name) => made.run("files.newFileFromTemplate", { template, name, folder: made.folder }) }
    }

    it("is empty, has the name that was typed, and opens", async () => {
        const made = world(["a/"])
        const folder = { kind: "folder", id: made.folder, path: `${made.folder}/`, label: "x" }
        await made.run("files.newFile", { folder, name: " it's $(new).txt " })
        await made.run("files.newFile", { folder, name: "Makefile" })
        assert.deepEqual(there(made), ["Makefile", "a", "it's $(new).txt"])
        assert.equal(read(made, "Makefile"), "")
        // A file without an ending has no default app.
        assert.deepEqual(made.opened, [`${made.folder}/it's $(new).txt`, `text ${made.folder}/Makefile`])
        assert.deepEqual(made.alerts, [])
    })

    it("replaces no file, also one that came in between, and takes no path as a name", async () => {
        const made = world(["a.txt"])
        for (const name of ["a.txt", "../b.txt", " ", ".."]) await made.run("files.newFile", { folder: made.folder, name })
        assert.deepEqual(there(made), ["a.txt"])
        assert.equal(made.alerts.length, 4)
        made.host.fs.exists = () => false
        await made.run("files.newFile", { folder: made.folder, name: "a.txt" })
        assert.equal(read(made, "a.txt"), "a.txt")
        assert.match(made.alerts[4], /^Could not make a\.txt: /)
        assert.deepEqual(made.opened, [])
    })

    it("is opened in the editor or shown in Finder, as the setting says", async () => {
        for (const [how, opened, revealed] of [["edit", ["editor "], []], ["reveal", [], [""]]]) {
            const made = world([], {}, { settings: `{ "files.afterNew": "${how}" }` })
            await made.run("files.newFile", { folder: made.folder, name: "a.txt" })
            assert.deepEqual([made.opened, made.revealed], [opened, revealed].map((each) => each.map((start) => `${start}${made.folder}/a.txt`)), how)
        }
    })

    it("copies a template that is no text byte by byte, and gives the name its ending", async () => {
        const bytes = Buffer.from([0x50, 0x4b, 0, 0xff, 0x24, 0x7b, ...Buffer.from("date}")])
        const made = templates({ "Letter.docx": bytes, "Deck.key": null })
        fs.writeFileSync(path.join(made.own, "Deck.key", "index"), "x")
        await made.make("Letter.docx", "To Anna 01.01.2027")
        await made.make("Letter.docx", "other.dotx")
        await made.make("Deck.key", "Talk")
        assert.deepEqual(there(made), ["Talk.key", "To Anna 01.01.2027.docx", "other.dotx"])
        assert.deepEqual(fs.readFileSync(path.join(made.folder, "To Anna 01.01.2027.docx")), bytes)
        assert.equal(read(made, "Talk.key/index"), "x")
    })

    it("fills in the placeholders of a text, and leaves those that are none of the launcher's", async () => {
        const made = templates({ "run.sh": "# ${date:YYYY} ${clipboard}\necho ${HOME} ${user.name} ${NAME:-x}\n" }, { clipboard: "${HOME}'s $1" })
        fs.chmodSync(path.join(made.own, "run.sh"), 0o755)
        await made.make("run.sh", "a")
        assert.equal(read(made, "a.sh"), `# ${new Date().getFullYear()} \${HOME}'s $1\necho \${HOME} \${user.name} \${NAME:-x}\n`)
        assert.ok(fs.statSync(path.join(made.folder, "a.sh")).mode & 0o100, "it can be run, as the template")
    })

    it("is not made when a placeholder has no value, or the template is gone", async () => {
        const made = templates({ "a.md": "${clipboard}" })
        await made.make("a.md", "b")
        await made.make("c.md", "b")
        assert.deepEqual(there(made), [])
        assert.match(made.alerts[0], /^There is no clipboard now, which the template needs/)
        assert.match(made.alerts[1], /^There is no template c\.md in /)
    })

    it("makes the folder of the templates and opens it", async () => {
        const made = world([])
        await made.run("files.openTemplates")
        assert.ok(fs.statSync(path.join(made.folder, ".own/templates")).isDirectory())
        assert.deepEqual(made.opened, [path.join(made.folder, ".own/templates")])
    })

    it("asks for the template, the folder and the name from the list of new things", async () => {
        const made = templates({ "Letter.md": "Dear", ".DS_Store": "" })
        made.kernel.enter({ query: "new " })
        await tick()
        assert.deepEqual(made.host.labels(), ["New File…", "New File from Template…", "New Folder…", "Open Templates Folder", "Letter.md"])
        await made.host.pick("Letter.md")
        await tick()
        assert.equal(made.host.view.placeholder, "In which folder · New File from Template 1/2")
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
