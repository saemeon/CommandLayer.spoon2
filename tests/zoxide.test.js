"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const FOLDERS = "/Users/me/work/notes\n/Users/me/Downloads\n/Users/me\n/srv/app\n"

function launcher({ settings, answer = { stdout: FOLDERS }, add, more } = {}) {
    const calls = []
    const others = ["system", "editor", "terminal"].map((name) => () => ({
        name,
        commands: { system: ["open", "reveal", "copy"], editor: ["open"], terminal: ["open"] }[name]
            .map((id) => ({ id: `${name}.${id}`, run: (args) => { calls.push([`${name}.${id}`, args]) } })),
    }))
    // A command of some other plugin, and a row that runs it.
    if (more) others.push(() => ({
        name: "more",
        commands: [{ id: "more.go", title: "More", args: more.args, run: () => {} }],
        sources: { more: { mode: "list", pickers: ["root"], rows: () => more.row ? [more.row] : [] } },
    }))
    const made = setup([plugin("workbench"), plugin("apps"), plugin("files"), plugin("projects"), plugin("zoxide"), ...others], {
        settings,
        services: {
            home: "/Users/me",
            fs: { read: () => null, modified: () => 0, exists: () => true, isDirectory: () => true },
            applications: { running: () => [], frontmost: () => ({ id: "com.example.app", name: "Front" }) },
        },
    })
    const state = { answer }
    made.host.answers = (command, args) => command !== "zoxide" ? null : args[0] === "add" ? add : state.answer
    const asked = (verb) => made.host.execs.filter((call) => call.command === "zoxide" && call.args[0] === verb).map((call) => call.args)
    const open = async () => {
        made.kernel.enter({ query: "zoxide " })
        await tick()
        await tick()
    }
    return Object.assign(made, { calls, state, asked, open })
}

describe("zoxide", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("lists zoxide's folders behind the prefix, in its order", async () => {
        const { host, open, asked } = launcher()
        await open()
        assert.deepEqual(host.view.rows.map((row) => [row.kind, row.id, row.label, row.description]), [
            ["folder", "/Users/me/work/notes", "notes", "~/work/notes"],
            ["folder", "/Users/me/Downloads", "Downloads", "~/Downloads"],
            ["folder", "/Users/me", "me", "~"],
            ["folder", "/srv/app", "app", "/srv/app"],
        ])
        assert.deepEqual(asked("query"), [["query", "--list"]])
    })

    it("keeps zoxide's order after a pick, since zoxide counts it", async () => {
        const { host, open } = launcher()
        await open()
        await host.pick("app")
        await open()
        assert.deepEqual(host.labels(), ["notes", "Downloads", "me", "app"])
    })

    it("finds a folder by the name of a parent", async () => {
        const { host, open } = launcher()
        await open()
        await host.type("zoxide work")
        assert.deepEqual(host.labels(), ["notes"])
    })

    it("opens the folder picked and counts it with zoxide add", async () => {
        const { host, open, calls, asked } = launcher()
        await open()
        await host.pick("notes")
        await tick()
        assert.deepEqual(calls, [["system.open", { target: "/Users/me/work/notes" }]])
        assert.deepEqual(asked("add"), [["add", "/Users/me/work/notes"]])
    })

    it("counts each folder that a command for several gets", async () => {
        const { host, kernel, open, asked } = launcher()
        await open()
        kernel.press("cmd+shift+s")
        for (const label of ["notes", "app"]) await host.pick(label)
        kernel.press("cmd+k")
        await tick()
        await host.pick("Copy Path")
        for (let i = 0; i < 6; i++) await tick()
        assert.deepEqual(asked("add"), [["add", "/Users/me/work/notes"], ["add", "/srv/app"]])
    })

    it("counts nothing with zoxide.learn off", async () => {
        const { host, open, calls, asked } = launcher({ settings: '{ "zoxide.learn": false }' })
        await open()
        await host.pick("notes")
        await tick()
        assert.equal(calls.length, 1)
        assert.deepEqual(asked("add"), [])
    })

    it("logs why zoxide could not count a folder", async () => {
        const { host, open } = launcher({ add: { code: 1, stderr: "zoxide: not a directory\n" } })
        await open()
        await host.pick("notes")
        await tick()
        assert.ok(host.logs.some((line) => line.startsWith("error: ") && line.includes("zoxide add: zoxide: not a directory")), host.logs.join("\n"))
    })

    it("offers the files commands on a folder, and runs them with it", async () => {
        const { kernel, host, open, calls } = launcher()
        await open()
        host.highlight("notes")
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels().sort(), ["Compress", "Copy", "Copy Path", "Go into Folder", "Go to Enclosing Folder", "Move to…", "New File from Template…", "New File…", "New Folder…", "Open", "Open in Editor", "Open in Terminal", "Quick Look", "Rename…", "Reveal in Finder", "Run without History", "Select Several", "Show Newest in Folder"])
        await host.pick("Open in Terminal")
        assert.deepEqual(calls, [["terminal.open", { target: "/Users/me/work/notes" }]])
    })

    it("counts a folder once when another command gets it through cmd+k", async () => {
        const { kernel, host, open, calls, asked } = launcher()
        await open()
        host.highlight("notes")
        kernel.press("cmd+k")
        await tick()
        await host.pick("Open in Terminal")
        await tick()
        assert.equal(calls.length, 1)
        assert.deepEqual(asked("add"), [["add", "/Users/me/work/notes"]])
    })

    it("counts a project opened from the projects list", async () => {
        const { kernel, host, calls, asked } = launcher()
        kernel.enter({ query: "projects " })
        await tick()
        await tick()
        await host.pick("app")
        await tick()
        assert.deepEqual(calls, [["editor.open", { target: "/srv/app" }]])
        assert.deepEqual(asked("add"), [["add", "/srv/app"]])
    })

    it("counts a folder given as the answer to a question", async () => {
        const { kernel, host, asked } = launcher({ more: { args: { note: { options: ["a"] }, folder: { kind: "folder", pick: "zoxide" } } } })
        kernel.enter({ query: ">more" })
        await tick()
        await host.pick("More")
        await host.pick("a")
        await tick()
        await tick()
        await host.pick("Downloads")
        await tick()
        assert.deepEqual(asked("add"), [["add", "/Users/me/Downloads"]])
    })

    it("counts one folder for one pick, though the command got two", async () => {
        const args = { from: { kind: "folder", path: "/srv/a" }, to: { kind: "folder", path: "/srv/b" } }
        const { kernel, host, asked } = launcher({ more: { row: { label: "two folders", command: "more.go", args } } })
        kernel.enter()
        await tick()
        await host.pick("two folders")
        await tick()
        assert.deepEqual(asked("add"), [["add", "/srv/a"]])
    })

    it("counts no file, app, remote project, folder without a path, or path that is only a text", async () => {
        for (const thing of [
            { kind: "file", path: "/srv/a.txt" }, { kind: "app", path: "/Applications/Notes.app" },
            { kind: "remoteProject", path: "/srv/far" }, { kind: "folder", id: "x" }, "/srv/text", null,
        ]) {
            const { kernel, host, asked } = launcher({ more: { row: { label: "thing", command: "more.go", args: { thing } } } })
            kernel.enter()
            await tick()
            await host.pick("thing")
            await tick()
            assert.deepEqual(asked("add"), [], JSON.stringify(thing))
            assert.deepEqual(host.logs.filter((line) => /zoxide|picked/.test(line)), [])
        }
    })

    it("counts nothing from another list with zoxide.learn off", async () => {
        const { kernel, host, calls, asked } = launcher({ settings: '{ "zoxide.learn": false }' })
        kernel.enter({ query: "projects " })
        await tick()
        await tick()
        await host.pick("app")
        await tick()
        assert.equal(calls.length, 1)
        assert.deepEqual(asked("add"), [])
    })

    it("logs nothing about a folder it cannot count because zoxide is not installed", async () => {
        const row = { label: "a folder", command: "more.go", args: { folder: { kind: "folder", path: "/srv/a" } } }
        const { kernel, host, asked } = launcher({ add: { code: 127, stderr: "env: zoxide: No such file or directory" }, more: { row } })
        kernel.enter()
        await tick()
        await host.pick("a folder")
        await tick()
        await tick()
        assert.equal(asked("add").length, 1)
        assert.deepEqual(host.logs.filter((line) => /zoxide|picked/.test(line)), [])
    })

    it("shows the kept list at once and draws a changed answer", async () => {
        const { kernel, host, open, state } = launcher()
        await open()
        await host.escape()
        state.answer = { stdout: "/srv/new\n/srv/app\n" }
        kernel.enter({ query: "zoxide " })
        assert.deepEqual(host.labels(), ["notes", "Downloads", "me", "app"])
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["new", "app"])
    })

    it("says in a row that zoxide is not installed, also while typing, and shows folders once it is", async () => {
        const { host, open, state } = launcher({ answer: { code: 127, stderr: "env: zoxide: No such file or directory" } })
        await open()
        await host.type("zoxide notes")
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.enabled]), [["zoxide is not installed", false]])
        await host.escape()
        state.answer = { stdout: FOLDERS }
        await open()
        assert.equal(host.labels()[0], "notes")
    })

    it("shows the first line of any other error of zoxide", async () => {
        const { host, open } = launcher({ answer: { code: 1, stderr: "zoxide: could not read database\nmore\n" } })
        await open()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.enabled]), [["zoxide: could not read database", false]])
    })

    it("says that there are no folders when zoxide has none", async () => {
        const { host, open } = launcher({ answer: { stdout: "" } })
        await open()
        assert.deepEqual(host.labels(), ["No folders"])
    })

    it("leaves the projects their zoxide folders when it is switched off", async () => {
        const { kernel, host, problems } = launcher({ settings: '{ "zoxide.enabled": false }' })
        assert.deepEqual(problems, [])
        assert.ok(!kernel.getPickers().some((picker) => picker.name === "zoxide"))
        kernel.enter({ query: "projects " })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["notes", "Downloads", "me", "app"])
    })
})
