"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const service = require("../CommandLayer.spoon2/host/services/opendocument.js")

const FINDER = "com.apple.finder"

describe("file commands on the open document", () => {
    /** Runs a command by id, as a key of its own does, and gives what it did. */
    async function run(id, { front = "com.apple.Preview", finder = "", document = null } = {}) {
        const did = { copied: [], files: [], opened: [] }
        const { kernel, host, problems } = setup(["workbench", "apps", "system", "files"].map(plugin), { services: {
            home: "/me", expand: (path) => path,
            fs: { isDirectory: () => false, modified: () => 0, read: () => null, exists: () => true, list: () => [] },
            applications: { running: () => [], frontmost: () => ({ id: front, name: "Front" }) },
            openDocument: () => document,
            openers: () => [{ path: "/Applications/Skim.app", name: "Skim", isDefault: false }],
            clipboard: { write: (text) => did.copied.push(text), writeFiles: (paths) => { did.files.push(paths); return true } },
            open: async (target, options) => { did.opened.push([target, options.reveal]); return { code: 0, stdout: "", stderr: "" } },
        } })
        assert.deepEqual(problems, [])
        host.answers = (command, args) => command === "/usr/bin/osascript" && args[1].includes("get selection") ? { stdout: finder } : {}
        kernel.executeCommand(id)
        for (let i = 0; i < 8; i++) await tick()
        return { ...did, host, asks: host.visible && host.view.placeholder }
    }

    it("takes it when a command runs by a key", async () => {
        const document = "/me/a b.pdf"
        assert.deepEqual((await run("files.copyPath", { document })).copied, [document])
        assert.deepEqual((await run("files.copy", { document })).files, [[document]])
        assert.deepEqual((await run("files.revealInFinder", { document })).opened, [[[document], true]])
        const look = await run("files.quickLook", { document })
        assert.deepEqual(look.host.execs.find(({ command }) => command.endsWith("qlmanage")).args, ["-p", document])
        assert.equal((await run("system.openWith", { document })).asks, "Open with")
    })

    it("takes what is selected in Finder there, and never a document", async () => {
        assert.deepEqual((await run("files.copyPath", { front: FINDER, finder: "/me/x\n/me/y\n", document: "/me/a.pdf" })).copied, ["/me/x\n/me/y"])
        const none = await run("files.copyPath", { front: FINDER, document: "/me/a.pdf" })
        assert.deepEqual([none.copied, none.asks], [[], "Search files by name · ⇧⌘S selects several"])
    })

    it("asks for a file without a document, and for what changes a file also with one", async () => {
        assert.equal((await run("files.copyPath")).asks, "Search files by name · ⇧⌘S selects several")
        for (const id of ["files.rename", "files.compress", "files.moveTo"]) {
            assert.equal((await run(id, { document: "/me/a.pdf" })).asks.split(" · ")[0], "Search files by name", id)
        }
    })
})

describe("the open document service", () => {
    afterEach(() => { delete globalThis.hs })

    function read({ address = "file:///me/a.pdf", uti = "com.adobe.pdf", exists = true, pid = 7, app = true, window = true, timeout = 0, throws = false } = {}) {
        const asked = []
        const element = (answers) => ({
            attributeValue(name) {
                asked.push([name, world.accessibilityTimeout])
                if (throws) throw new Error("no answer")
                return answers[name] ?? null
            },
        })
        const front = { pid }
        const world = {
            accessibilityTimeout: timeout,
            appinfo: { pid: 1 },
            application: { frontmost: () => app ? front : null },
            ax: { applicationElement: (of) => of === front ? element({ AXFocusedWindow: window ? element({ AXDocument: address }) : null }) : null },
            fs: { exists: () => exists, fileUTI: () => uti },
        }
        globalThis.hs = /** @type {any} */ (world)
        let path
        let error = null
        try { path = service().openDocument() } catch (caught) { error = caught.message }
        return { path, error, asked, after: world.accessibilityTimeout }
    }

    it("gives the path of the document, decoded", () => {
        assert.equal(read().path, "/me/a.pdf")
        assert.equal(read({ address: "file://localhost/me/%C3%9Cbung%20%231.txt" }).path, "/me/Übung #1.txt")
    })

    it("gives a document that macOS keeps as a folder, and no folder of a terminal", () => {
        assert.equal(read({ address: "file:///me/Notes.rtfd/", uti: "com.apple.rtfd" }).path, "/me/Notes.rtfd")
        assert.equal(read({ address: "file:///me/project/", uti: "public.folder" }).path, null)
        assert.equal(read({ uti: null }).path, null)
    })

    it("gives nothing for a new document, a web page, another computer and a file that is gone", () => {
        for (const address of [null, "", 5, "https://example.com/a.pdf", "file://server/a.pdf", "file:///me/%E0%A4%A", "/me/a.pdf"]) {
            assert.equal(read({ address }).path, null, String(address))
        }
        assert.equal(read({ exists: false }).path, null)
    })

    it("gives nothing without an app or a window, and asks Hammerspoon itself nothing", () => {
        assert.equal(read({ app: false }).path, null)
        assert.equal(read({ window: false }).path, null)
        assert.deepEqual([read({ pid: 1 }).path, read({ pid: 1 }).asked], [null, []])
    })

    it("waits at most 0.1 seconds for each answer, and puts the person's timeout back", () => {
        for (const [timeout, used] of [[0, 0.1], [2, 0.1], [0.05, 0.05]]) {
            const { asked, after } = read({ timeout })
            assert.deepEqual([asked, after], [[["AXFocusedWindow", used], ["AXDocument", used]], timeout])
        }
        const failed = read({ timeout: 2, throws: true })
        assert.deepEqual([failed.error, failed.after], ["no answer", 2])
    })
})
