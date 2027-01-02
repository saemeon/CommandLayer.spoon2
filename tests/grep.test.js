"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { spawnSync } = require("node:child_process")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { setup, tick, plugin } = require("./fakehost.js")

const hit = (file, line, text) => `${file}\x1f${line}\x1f${text}\n`
const WIKI = { kind: "folder", path: "/Users/me/Git/wiki" }

// `rg` answers a search: a result, or a function of rg's arguments.
function launcher({ settings, rg = {}, selection, services } = {}) {
    const calls = []
    const editor = () => ({ name: "editor", commands: [{ id: "editor.open", run: (args) => { calls.push(args) } }] })
    const projects = () => ({
        name: "projects", kinds: { project: "folder" },
        sources: { projects: { mode: "list", kinds: ["project"], rows: () => [{ kind: "project", id: "/Users/me/Git/wiki", label: "wiki", path: "/Users/me/Git/wiki" }] } },
    })
    const files = () => ({
        name: "files",
        sources: { files: { mode: "list", kinds: ["file"], rows: () => [{ kind: "file", id: "/Users/me/notes.md", label: "notes.md", path: "/Users/me/notes.md" }] } },
        context: { finderSelection: () => selection },
    })
    const made = setup([plugin("workbench"), editor, projects, files, plugin("grep")], {
        settings,
        services: {
            home: "/Users/me",
            expand: (file) => file.replace(/^~/, "/Users/me"),
            fs: { isDirectory: (file) => !/\.\w+$/.test(file) },
            ...services,
        },
    })
    made.host.answers = (command, args) => command === "rg" ? (typeof rg === "function" ? rg(args) : rg) : null
    const rows = () => made.host.view.rows.map((row) => [row.label, row.description])
    const search = async (place, text) => {
        made.kernel.executeCommand("grep.searchIn", place ? { place } : {})
        await tick()
        await tick()
        await made.host.type(text)
        await tick()
        await tick()
    }
    return Object.assign(made, { calls, rows, search })
}

describe("grep", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("asks for a folder or file, searches the typed text there and opens the picked line in the editor", async () => {
        const { kernel, host, calls, rows } = launcher({
            settings: '{ "grep.roots": ["~/Papers/"] }',
            rg: { stdout: hit("/Users/me/Git/wiki/raw/a:b.md", 12, "  a network: of banks ") + hit("/Users/me/Git/wiki/index.md", 3, "Networks") },
        })
        kernel.enter({ query: ">search in" })
        await tick()
        await host.pick("Text: Search In…")
        await tick()
        assert.deepEqual(host.labels(), ["~/Papers", "wiki", "notes.md"])
        await host.pick("wiki")
        await tick()
        assert.deepEqual(rows(), [["Search in ~/Git/wiki", "Type at least 3 characters"]])
        await host.type("network")
        await tick()
        await tick()
        assert.deepEqual(rows(), [["a network: of banks", "raw/a:b.md:12"], ["Networks", "index.md:3"]])
        await host.pick("a network: of banks")
        assert.deepEqual(calls, [{ target: "/Users/me/Git/wiki/raw/a:b.md", line: 12 }])
    })

    it("gives rg the text as one argument after --, with the limits of the settings", async () => {
        const { host, search } = launcher({ settings: '{ "grep.maxPerFile": 2, "grep.maxColumns": 80 }' })
        await search(WIKI, "-e $(x) 'y")
        const { command, args } = host.execs.at(-1)
        assert.equal(command, "rg")
        assert.deepEqual(args.slice(args.indexOf("--")), ["--", "-e $(x) 'y", "/Users/me/Git/wiki"])
        assert.equal(args[args.indexOf("--max-count") + 1], "2")
        assert.equal(args[args.indexOf("--max-columns") + 1], "80")
    })

    it("runs nothing for fewer than three characters", async () => {
        const { host, search, rows } = launcher()
        await search(WIKI, " ab ")
        assert.deepEqual(host.execs, [])
        assert.deepEqual(rows(), [["Search in ~/Git/wiki", "Type at least 3 characters"]])
    })

    it("ends the running rg when the text changes and shows the later answer only", async () => {
        const { host, search, rows } = launcher({ rg: (args) => ({ stdout: hit("/Users/me/Git/wiki/a.md", 1, args.at(-2)) }) })
        await search(WIKI, "")
        host.presenter.onQuery("bank")
        host.presenter.onQuery("banks")
        assert.deepEqual(host.execs.map((call) => call.options.signal.aborted), [true, false])
        await tick()
        await tick()
        assert.deepEqual(rows(), [["banks", "a.md:1"]])
    })

    it("gives no rows and logs nothing for an rg that was ended", async () => {
        const { host, kernel } = launcher({ rg: { code: 15 } })
        const source = kernel.getSources().find((each) => each.name === "grep.search")
        const controller = new AbortController()
        const answer = source.rows("bank", {}, controller.signal, { place: WIKI })
        controller.abort()
        assert.deepEqual(await answer, [])
        assert.deepEqual(host.logs, [])
    })

    it("waits for a pause in the typing", async () => {
        const waits = []
        const { host, search } = launcher({ services: { after: (seconds, fn) => { waits.push([seconds, fn]) } } })
        await search(WIKI, "bank")
        assert.deepEqual(host.execs, [])
        assert.equal(waits.at(-1)[0], 0.15)
        waits.at(-1)[1]()
        assert.equal(host.execs.length, 1)
    })

    it("shows at most grep.maxResults lines", async () => {
        const stdout = [1, 2, 3].map((line) => hit("/Users/me/Git/wiki/a.md", line, `bank ${line}`)).join("")
        const { host, search } = launcher({ settings: '{ "grep.maxResults": 2 }', rg: { stdout } })
        await search(WIKI, "bank")
        assert.deepEqual(host.labels(), ["bank 1", "bank 2"])
    })

    it("searches one file, and names it in its rows", async () => {
        const { host, search, rows } = launcher({ rg: { stdout: hit("/Users/me/notes.md", 7, "bank") } })
        await search({ kind: "file", path: "/Users/me/notes.md" }, "bank")
        assert.equal(host.execs.at(-1).args.at(-1), "/Users/me/notes.md")
        assert.deepEqual(rows(), [["bank", "notes.md:7"]])
    })

    it("searches what is selected in Finder without asking where", async () => {
        const selection = { kind: "file", path: "/Users/me/D/a.txt", paths: ["/Users/me/D/a.txt", "/Users/me/D/sub"] }
        const { host, search, rows } = launcher({ selection, rg: { stdout: hit("/Users/me/D/sub/b.txt", 4, "bank") } })
        await search(undefined, "")
        assert.deepEqual(rows(), [["Search in 2 items in ~/D", "Type at least 3 characters"]])
        await host.type("bank")
        await tick()
        await tick()
        assert.deepEqual(host.execs.at(-1).args.slice(-2), ["/Users/me/D/a.txt", "/Users/me/D/sub"])
        assert.deepEqual(rows(), [["bank", "sub/b.txt:4"]])
    })

    it("is offered on a project's row", async () => {
        const { kernel, host, rows } = launcher({ settings: '{ "pickers": { "root": { "sources": ["projects"] } } }' })
        kernel.enter()
        await tick()
        host.highlight("wiki")
        kernel.press("cmd+k")
        await tick()
        await host.pick("Search In…")
        await tick()
        assert.deepEqual(rows(), [["Search in ~/Git/wiki", "Type at least 3 characters"]])
    })

    it("says so when rg is not installed", async () => {
        const { host, search, rows } = launcher({ rg: { code: 127, stderr: "env: rg: No such file or directory\n" } })
        await search(WIKI, "bank")
        assert.deepEqual(rows(), [["ripgrep is not installed", "Search In… runs rg: brew install ripgrep"]])
        assert.equal(host.view.rows[0].enabled, false)
    })

    it("says so when nothing is found", async () => {
        const { host, search, rows } = launcher({ rg: { code: 1 } })
        await search(WIKI, "bank")
        assert.deepEqual(rows(), [["No results for “bank”", "In ~/Git/wiki"]])
        assert.deepEqual(host.logs, [])
    })

    it("shows and logs why rg failed, after the lines it found", async () => {
        const { host, search, rows } = launcher({ rg: { code: 2, stdout: hit("/Users/me/Git/wiki/a.md", 1, "bank"), stderr: "rg: x: Permission denied\nmore\n" } })
        await search(WIKI, "bank")
        assert.deepEqual(rows(), [["bank", "a.md:1"], ["rg: x: Permission denied", "The search in ~/Git/wiki failed"]])
        assert.equal(host.logs.length, 1)
        assert.match(host.logs[0], /rg in ~\/Git\/wiki: rg: x: Permission denied/)
    })

    it("says so when a call by id gives no place to search in", async () => {
        const { host, search, rows } = launcher()
        await search({ kind: "folder" }, "bank")
        assert.deepEqual(rows(), [["No folder or file to search in", undefined]])
        assert.deepEqual(host.execs, [])
    })

    it("takes and reads what the installed rg takes and prints", (t) => {
        if (spawnSync("rg", ["--version"]).error) { t.skip("rg is not on this machine"); return }
        const { searchArgs, parseMatches } = plugin("grep")
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "grep-test-"))
        try {
            const file = path.join(folder, "a:1:b.txt")
            fs.writeFileSync(file, "none\n  --a.c: x\n--abc\n--A.C\n")
            const search = (text) => {
                const result = spawnSync("rg", ["--no-config", ...searchArgs(text, [file], { maxPerFile: 5, maxColumns: 200 })], { encoding: "utf8" })
                return parseMatches(result.stdout, 10)
            }
            // The dot is a dot, and small letters find capitals.
            assert.deepEqual(search("--a.c"), [{ path: file, line: 2, text: "--a.c: x" }, { path: file, line: 4, text: "--A.C" }])
            assert.deepEqual(search("--A.C"), [{ path: file, line: 4, text: "--A.C" }])
        } finally {
            fs.rmSync(folder, { recursive: true })
        }
    })
})
