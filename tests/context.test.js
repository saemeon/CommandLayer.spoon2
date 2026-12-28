"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const FINDER = "com.apple.finder"
const BRAVE = "com.brave.Browser"
const WINDOW = { id: 7, title: "Notes", app: "Editor", appId: "com.example.editor", screen: { x: 0, y: 0, w: 1000, h: 800 } }
const ALL = ["workbench", "apps", "system", "files", "browser", "selection", "windows", "context"]

/** A launcher with every plugin the four keys come from, and a world for them to read. */
function launcher({ front = "com.example.editor", finder = "", page = "", text = null, focused = WINDOW, plugins = ALL, ...options } = {}) {
    const state = { copied: [], focused: [], closed: [] }
    const services = {
        home: "/Users/me",
        expand: (path) => path,
        fs: { isDirectory: (path) => path.endsWith("Folder"), modified: () => 0, read: () => null, exists: () => false, list: () => [] },
        applications: { running: () => [], frontmost: () => ({ id: front, name: "Front", path: "/Applications/Front.app" }) },
        selection: { read: () => text },
        clipboard: { read: () => "", write: (value) => state.copied.push(value) },
        windows: { list: () => [], focused: () => focused, focus: (id) => state.focused.push(id), close: (id) => state.closed.push(id) },
    }
    const made = setup(plugins.map(plugin), { services, ...options })
    made.host.answers = (command, args) => {
        if (command !== "/usr/bin/osascript") return {}
        if (args[1].includes("get selection")) return { stdout: finder }
        return { stdout: args[1].includes("active tab of front window") ? page : "" }
    }
    return Object.assign(made, { state })
}

/** Lets a program answer, and what waits for it run. */
const settled = async () => { for (let i = 0; i < 4; i++) await tick() }

/** Opens the launcher, then the picker with its key, as a person does. */
async function open(world) {
    const made = launcher(world)
    made.kernel.enter()
    await tick()
    assert.equal(made.kernel.press("cmd+."), true)
    await settled()
    return made
}

const shown = (host) => host.view.rows.map((row) => [row.label, row.description])

describe("context", () => {
    it("loads without problems, with its key for the open launcher only", () => {
        const { kernel, problems } = launcher()
        assert.deepEqual(problems, [])
        assert.ok(kernel.chords().open.includes("cmd+."))
        assert.ok(!kernel.chords().global.includes("cmd+."))
    })

    it("lists the page, the selected text and the window, in that order, the first highlighted", async () => {
        const { host } = await open({ front: BRAVE, page: "https://example.com/a\nExample\n", text: " two\n  words " })
        assert.equal(host.view.query, "context ")
        assert.deepEqual(shown(host), [
            ["Example", "Page in front · Brave · example.com"],
            ["Selected text", "two words"],
            ["Notes", "In front · Window · Editor"],
        ])
        assert.equal(host.view.selected, 0)
    })

    it("lists Finder's selection first, with the file's icon", async () => {
        const { host } = await open({ front: FINDER, finder: "/Users/me/a.pdf\n" })
        assert.deepEqual(shown(host), [["a.pdf", "In Finder"], ["Notes", "In front · Window · Editor"]])
        assert.deepEqual(host.view.rows[0].icon, { file: "/Users/me/a.pdf" })
    })

    it("keeps the order after a row was used", async () => {
        const made = launcher({ text: "word" })
        for (let i = 0; i < 2; i++) {
            made.kernel.enter({ query: "context " })
            await settled()
            assert.deepEqual(made.host.labels(), ["Selected text", "Notes"])
            await made.host.pick("Notes")
            await made.host.pick("Close")
            await settled()
        }
    })

    it("opens the actions of a picked row, as cmd+k does, and runs none of its own", async () => {
        const { host, kernel, state } = await open()
        await host.pick("Notes")
        assert.equal(host.visible, true)
        assert.equal(host.view.placeholder, "Actions for Notes")
        const picked = host.labels()
        assert.ok(picked.includes("Close") && picked.includes("Left Half"), picked.join())
        assert.deepEqual(state.focused, [])
        await host.escape()
        await settled()
        assert.deepEqual(host.labels(), ["Notes"])
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels(), picked)
        await host.pick("Close")
        assert.deepEqual(state.closed, [7])
    })

    it("gives an action the whole of Finder's selection", async () => {
        const { host, state } = await open({ front: FINDER, finder: "/Users/me/a.pdf\n/Users/me/b.pdf\n/Users/me/Folder/\n" })
        assert.deepEqual(shown(host)[0], ["a.pdf", "In Finder · 3 selected"])
        await host.pick("a.pdf")
        await host.pick("Copy Path")
        await settled()
        assert.deepEqual(state.copied, ["/Users/me/a.pdf\n/Users/me/b.pdf\n/Users/me/Folder"])
    })

    it("gives an action the page with its own title", async () => {
        const { host, state } = await open({ front: BRAVE, page: "https://example.com/a\nExample\n" })
        await host.pick("Example")
        await host.pick("Copy as Markdown Link")
        assert.deepEqual(state.copied, ["[Example](https://example.com/a)"])
    })

    it("gives an action the text as it was selected", async () => {
        const { host, state } = await open({ text: "two\nlines " })
        await host.pick("Selected text")
        assert.deepEqual(host.labels().sort(), ["Copy", "Look Up", "Search the Web"])
        await host.pick("Copy")
        await settled()
        assert.deepEqual(state.copied, ["two\nlines "])
    })

    it("shows the actions of the most specific thing in small tiles at the pointer", async () => {
        const { host, kernel, state } = launcher({ text: "word" })
        const run = async () => { kernel.executeCommand("context.showActionsAtPointer"); await settled() }
        await run()
        const panel = host.presenters.pointerPanel
        assert.equal(host.visible, false)
        assert.equal(panel.view.placeholder, "Actions for Selected text")
        assert.deepEqual(panel.view.rows.map((row) => row.label).sort(), ["Copy", "Look Up", "Search the Web"])
        panel.onPick(panel.view.rows.findIndex((row) => row.label === "Copy"), [])
        await settled()
        assert.deepEqual([state.copied, kernel.isOpen(), panel.view], [["word"], false, null])
        // From the first level, back closes.
        await run()
        kernel.escape()
        await settled()
        assert.equal(kernel.isOpen(), false)
    })

    it("does so when picked in the launcher too, and says when there is nothing", async () => {
        const made = launcher({ focused: null })
        made.kernel.enter({ query: ">at pointer" })
        await settled()
        await made.host.pick("Context: Show Actions at Pointer")
        await settled()
        assert.deepEqual(made.host.alerts, ["Nothing is in front"])
        const other = launcher()
        other.kernel.enter({ query: ">at pointer" })
        await settled()
        await other.host.pick("Context: Show Actions at Pointer")
        await settled()
        assert.equal(other.host.presenters.pointerPanel.view.placeholder, "Actions for Notes")
    })

    it("says so when there is nothing", async () => {
        const { host } = await open({ focused: null })
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.enabled]), [["Nothing in front", false]])
    })

    it("lists the others when a plugin that gives a key is switched off", async () => {
        const world = { front: BRAVE, page: "https://example.com/a\nExample\n", text: "word" }
        const without = { browser: ["Selected text", "Notes"], selection: ["Example", "Notes"], windows: ["Example", "Selected text"] }
        for (const [name, labels] of Object.entries(without)) {
            const { host, problems } = await open({ ...world, settings: `{ "${name}.enabled": false }` })
            assert.deepEqual(problems, [], name)
            assert.deepEqual(host.labels(), labels, name)
        }
        const finder = await open({ front: FINDER, finder: "/Users/me/a.pdf\n", settings: '{ "files.enabled": false }' })
        assert.deepEqual(finder.host.labels(), ["Notes"])
    })

    it("opens from any app on a global key of the person's own", async () => {
        const { host, kernel, problems } = launcher({
            text: "word", keybindings: '[{ "key": "ctrl+.", "command": "quickOpen", "args": { "query": "context " }, "global": true }]',
        })
        assert.deepEqual(problems, [])
        assert.ok(kernel.chords().global.includes("ctrl+."))
        assert.equal(kernel.press("ctrl+."), true)
        await settled()
        assert.deepEqual(host.labels(), ["Selected text", "Notes"])
    })
})
