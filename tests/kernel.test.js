"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")

// A plugin with a root picker, a palette, apps and folders, and commands on them.
function demo(log = []) {
    return (cl) => ({
        name: "demo",
        configuration: {
            greeting: { type: "string", default: "hello", description: "What to say." },
            size: { type: "number", default: 3, enum: [1, 2, 3] },
        },
        configurationDefaults: { "quickOpen.defaultPicker": "root" },
        commands: [
            { id: "demo.open", title: "Open", category: "App", args: { app: { kind: "app" } }, run: ({ app }) => log.push(`open ${app.id}`) },
            {
                id: "demo.quit", title: "Quit", category: "App", args: { app: { kind: "app", current: "frontmostApp", preferCurrent: true } },
                confirm: "Quit ${app.label}?", run: ({ app }) => log.push(`quit ${app.id}`),
            },
            {
                id: "demo.clone", title: "Clone Repository…", category: "Git",
                args: { repo: { pick: "demo.repos" }, into: { when: "viewItem == 'folder' && writable" } },
                run: ({ repo, into }) => log.push(`clone ${repo.id} into ${into.path}`),
            },
            { id: "demo.search", title: "Search the web for ${query}", args: { query: { text: true } }, run: ({ query }) => log.push(`search ${query}`) },
            { id: "demo.install", title: "Brew: Install", prefix: "brew install ", args: { name: { text: true } }, run: ({ name }) => log.push(`install ${name}`) },
            { id: "demo.toggle", title: "Toggle", after: "stay", run: () => { log.push("toggle"); cl.invalidate("demo.state") } },
            { id: "demo.up", title: "Up", after: "back", run: () => log.push("up") },
            { id: "demo.fail", title: "Fail", run: () => { throw new Error("it broke") } },
            { id: "demo.onlyBrowser", title: "Copy URL", when: "frontmostApp == 'Safari'", run: () => log.push("copy url") },
            { id: "demo.hidden", title: "Hidden", palette: false, run: () => log.push("hidden") },
            { id: "demo.size", title: "Set size", args: { size: { options: [1, 2, 3] } }, run: ({ size }) => log.push(`size ${size}`) },
            {
                id: "demo.rename", title: "Rename", args: { name: { text: true, validate: (text) => /^\w+$/.test(text) ? null : "Only letters and digits" } },
                run: ({ name }) => log.push(`rename ${name}`),
            },
            { id: "other.command", title: "Outside", run: () => {} },
        ],
        sources: {
            "demo.apps": {
                mode: "list", kinds: ["app"], pickers: ["root"],
                rows: () => [
                    { kind: "app", id: "com.apple.Safari", label: "Safari", command: "demo.open" },
                    { kind: "app", id: "com.apple.mail", label: "Mail", command: "demo.open", keywords: ["email"] },
                    { kind: "app", id: "com.apple.Maps", label: "Maps", command: "demo.open" },
                ],
            },
            "demo.folders": {
                mode: "list", kinds: ["folder"],
                rows: () => [
                    { kind: "folder", id: "/a", path: "/a", label: "a" },
                    { kind: "folder", id: "/ro", path: "/ro", label: "ro" },
                ],
            },
            "demo.repos": {
                mode: "search",
                rows: async (query, ctx, signal) => {
                    log.push(`repos "${query}"`)
                    await tick()
                    if (signal.aborted) { log.push(`aborted "${query}"`); return [] }
                    return [{ kind: "repo", id: `me/${query || "all"}`, label: `me/${query || "all"}` }]
                },
            },
            "demo.state": { mode: "list", rows: () => [{ label: `count ${log.filter((l) => l === "toggle").length}`, command: "demo.toggle", key: "state" }] },
        },
        pickers: [
            { name: "root", placeholder: "Search", textCommands: "fallback" },
            { name: "commands", prefix: ">", placeholder: "Run a command", sources: ["commands"] },
            { name: "panel", title: "Panel", sources: ["demo.state", "demo.missing"] },
            { name: "menu", prefix: "menu ", sources: ["demo.folders"], empty: "Nothing here" },
        ],
        keybindings: [
            { key: "alt+space", command: "quickOpen", global: true },
            { key: "cmd+shift+p", command: "quickOpen", args: { query: ">" } },
            { key: "cmd+k", command: "quickOpen.showActions" },
            { key: "cmd+q", command: "demo.quit", when: "viewItem == 'app'" },
            { key: "cmd+enter", command: "demo.quit", when: "viewItem == 'app'" },
        ],
        context: {
            frontmostApp: () => ({ kind: "app", id: "com.apple.finder", label: "Finder" }),
            writable: { item: true, get: (ctx, item) => item.path !== "/ro" },
        },
    })
}

describe("plugins", () => {
    it("registers what a plugin declares, and reports what is wrong", () => {
        const { kernel, problems } = setup([demo()])
        assert.ok(kernel.getCommands().some((c) => c.id === "demo.open"))
        assert.ok(!kernel.getCommands().some((c) => c.id === "other.command"))
        assert.deepEqual(problems.map((p) => `${p.source}: ${p.message}`), [
            'plugin demo: the command "other.command" is outside the plugin\'s name',
            'picker panel: there is no source "demo.missing"',
        ])
    })

    it("leaves nothing behind when a plugin is switched off", () => {
        const { kernel, problems } = setup([demo()], { settings: '{ "demo.enabled": false }' })
        assert.deepEqual(kernel.getCommands().filter((c) => c.plugin === "demo"), [])
        assert.deepEqual(kernel.getSources().map((s) => s.name), ["commands"])
        assert.deepEqual(kernel.getPickers(), [])
        assert.deepEqual(kernel.getKeybindings(), [])
        assert.deepEqual(kernel.chords(), { global: [], open: [] })
        assert.deepEqual(problems, [])
    })

    it("loads from nothing on each start and calls dispose", () => {
        let disposed = 0
        const { kernel } = setup([() => ({ name: "one", commands: [{ id: "one.go", title: "Go", run() {} }], dispose: () => disposed++ })])
        assert.equal(kernel.getCommands().filter((c) => c.plugin === "one").length, 1)
        kernel.start({ settings: '{ "one.enabled": false }' })
        assert.equal(disposed, 1)
        assert.equal(kernel.getCommands().filter((c) => c.plugin === "one").length, 0)
        kernel.start({})
        assert.equal(kernel.getCommands().filter((c) => c.plugin === "one").length, 1)
    })

    it("reports a plugin that throws, has no name, or repeats one", () => {
        const { problems } = setup([() => { throw new Error("boom") }, () => ({}), () => ({ name: "a" }), () => ({ name: "a" })])
        assert.deepEqual(problems.map((p) => p.message), ["a plugin did not load: boom", "a plugin has no name", "the name is used twice"])
    })
})

describe("settings", () => {
    it("uses declared defaults, with valid values over them", () => {
        const { kernel, problems } = setup([demo()], { settings: '{ "demo.greeting": "hi", // comment\n }' })
        assert.equal(kernel.setting("demo.greeting"), "hi")
        assert.equal(kernel.setting("demo.size"), 3)
        assert.equal(kernel.setting("quickOpen.defaultPicker"), "root")
        assert.equal(problems.filter((p) => p.source === "settings.json").length, 0)
    })

    it("reports a wrong type, a value outside the enum and an unknown key, and keeps the default", () => {
        const { kernel, problems } = setup([demo()], { settings: '{ "demo.greeting": 5, "demo.size": 7, "demo.nope": 1 }' })
        assert.equal(kernel.setting("demo.greeting"), "hello")
        assert.equal(kernel.setting("demo.size"), 3)
        assert.deepEqual(problems.filter((p) => p.source === "settings.json").map((p) => p.message), [
            '"demo.greeting" must be string, not number',
            '"demo.size" must be one of 1, 2, 3',
            '"demo.nope" is not a setting',
        ])
    })

    it("reports a file that does not parse and loads with defaults", () => {
        const { kernel, problems } = setup([demo()], { settings: '{ "demo.greeting": }' })
        assert.equal(kernel.setting("demo.greeting"), "hello")
        assert.match(problems.find((p) => p.source === "settings.json").message, /^does not parse: /)
    })

    it("changes, adds and removes pickers from settings", () => {
        const { kernel } = setup([demo()], {
            settings: '{ "pickers": { "commands": { "prefix": ":" }, "menu": { "enabled": false }, "mine": { "prefix": "f ", "sources": ["demo.folders"] } } }',
        })
        const byName = Object.fromEntries(kernel.getPickers().map((p) => [p.name, p]))
        assert.equal(byName.commands.prefix, ":")
        assert.deepEqual(byName.commands.sources, ["commands"])
        assert.equal(byName.menu, undefined)
        assert.deepEqual(byName.mine.sources, ["demo.folders"])
    })

    it("builds a JSON Schema of every declared setting", () => {
        const { kernel } = setup([demo()])
        const schema = kernel.settingsSchema()
        assert.deepEqual(schema.properties["demo.size"], { type: "number", default: 3, enum: [1, 2, 3] })
        assert.equal(schema.properties["demo.enabled"].type, "boolean")
        assert.equal(schema.properties["quickOpen.defaultPicker"].default, "root")
        assert.equal(schema.additionalProperties, false)
    })
})

describe("keybindings", () => {
    it("reads entries in one spelling and lists the chords to bind", () => {
        const { kernel } = setup([demo()])
        assert.deepEqual(kernel.chords(), { global: ["alt+space"], open: ["shift+cmd+p", "cmd+k", "cmd+q"] })
    })

    it("appends a person's entries, and a - entry removes earlier ones", () => {
        const { kernel, problems } = setup([demo()], {
            keybindings: `[
                { "key": "cmd+space", "command": "quickOpen", "global": true },
                { "key": "alt+space", "command": "-quickOpen" },
                { "command": "-demo.quit" },
            ]`,
        })
        assert.deepEqual(kernel.chords().global, ["cmd+space"])
        // The removal named a key, so the cmd+shift+p entry for the same command stays.
        assert.deepEqual(kernel.chords().open, ["shift+cmd+p", "cmd+k"])
        assert.deepEqual(problems.filter((p) => p.source === "keybindings.json"), [])
    })

    it("reports entries that are wrong and does not bind them", () => {
        const { kernel, problems } = setup([demo()], {
            keybindings: `[
                { "key": "cmd+", "command": "demo.open" },
                { "key": "a", "command": "demo.open" },
                { "key": "cmd+b", "command": "demo.open", "when": "(a" },
                { "key": "cmd+j" },
                { "key": "cmd+l", "command": "demo.nothing" },
            ]`,
        })
        assert.deepEqual(problems.filter((p) => p.source === "keybindings.json").map((p) => p.message), [
            'entry 1 (demo.open): the key "cmd+" does not read',
            "entry 2 (demo.open): a is a key the search field needs",
            "entry 3 (demo.open): when: a parenthesis is not closed",
            "entry 4 has no command",
            'cmd+l: there is no command "demo.nothing"',
        ])
        assert.ok(!kernel.chords().open.includes("cmd+b"))
    })

    it("reports a keybindings file that does not parse", () => {
        const { problems } = setup([demo()], { keybindings: "[ { ]" })
        assert.match(problems.find((p) => p.source === "keybindings.json").message, /^does not parse/)
    })

    it("runs only global entries while the launcher is closed", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        assert.equal(kernel.press("cmd+k"), false)
        assert.equal(kernel.press("option+space"), true)
        await tick()
        assert.equal(host.visible, true)
        assert.equal(kernel.isOpen(), true)
    })

    it("walks a chord's entries newest first and runs the first whose when holds", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)], {
            keybindings: '[{ "key": "cmd+q", "command": "demo.toggle", "when": "activePicker == \'commands\'" }]',
        })
        kernel.enter()
        await tick()
        host.highlight("Safari")
        assert.equal(kernel.press("cmd+q"), true)
        await tick()
        // demo.quit took it: its question is on screen, with the highlighted row given.
        assert.equal(host.view.placeholder, "Quit Safari?")
        await host.pick("Yes")
        assert.deepEqual(log, ["quit com.apple.Safari"])

        kernel.enter({ query: ">" })
        await tick()
        kernel.press("cmd+q")
        await tick()
        assert.deepEqual(log, ["quit com.apple.Safari", "toggle"])
    })

    it("takes return with a modifier as a chord on the highlighted row", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter()
        await tick()
        await host.pick("Mail", ["cmd"])
        assert.equal(host.view.placeholder, "Quit Mail?")
        // A modifier with no entry is a plain pick.
        await host.escape()
        await host.pick("Mail", ["alt"])
        assert.deepEqual(log, ["open com.apple.mail"])
    })
})

describe("pickers", () => {
    it("opens the default picker on the rows of the sources that name it", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter()
        await tick()
        assert.equal(host.view.placeholder, "Search")
        assert.deepEqual(host.labels(), ["Safari", "Mail", "Maps"])
    })

    it("filters list rows as you type, by label and keywords", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter()
        await tick()
        await host.type("ma")
        assert.deepEqual(host.labels(), ["Mail", "Maps"])
        await host.type("email")
        assert.deepEqual(host.labels(), ["Mail"])
    })

    it("switches to a picker by its prefix and back when the prefix is edited away", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter()
        await tick()
        await host.type(">")
        assert.equal(host.view.placeholder, "Run a command")
        assert.ok(host.labels().includes("Git: Clone Repository…"))
        assert.ok(!host.labels().includes("Safari"))
        await host.type(">quit")
        assert.deepEqual(host.labels(), ["App: Quit"])
        await host.type("ma")
        assert.deepEqual(host.labels(), ["Mail", "Maps"])
    })

    it("lists commands by when, and leaves out those off the palette", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter({ query: ">" })
        await tick()
        assert.ok(!host.labels().includes("Hidden"))
        assert.ok(!host.labels().includes("Copy URL"))
        assert.ok(!host.labels().includes("Open the launcher"))
        const row = host.view.rows.find((r) => r.label === "Search the web for …")
        assert.ok(row)
    })

    it("shows a command's first chord as its second line", async () => {
        const { kernel, host } = setup([demo()], { keybindings: '[{ "key": "cmd+u", "command": "demo.up" }]' })
        kernel.enter({ query: ">" })
        await tick()
        assert.equal(host.view.rows.find((r) => r.label === "Up").description, "cmd+u")
    })

    it("steps back one level on escape and closes from the first", async () => {
        const { kernel, host } = setup([demo()])
        const closed = kernel.enter()
        await tick()
        await host.type(">clone")
        await host.pick("Git: Clone Repository…")
        assert.equal(host.view.placeholder, "Clone Repository…: repo")
        await host.escape()
        assert.equal(host.view.placeholder, "Run a command")
        assert.equal(host.view.query, ">clone")
        assert.equal(host.visible, true)
        await host.escape()
        await closed
        assert.equal(kernel.isOpen(), false)
        assert.equal(host.visible, false)
    })

    it("closes every level when focus goes to another app", async () => {
        const { kernel, host } = setup([demo()])
        const closed = kernel.enter()
        await tick()
        await host.type(">clone")
        await host.pick("Git: Clone Repository…")
        await host.away()
        await closed
        assert.equal(kernel.isOpen(), false)
    })

    it("opens a picker from a row, with the row as its item, and comes back on escape", async () => {
        const submenu = () => ({
            name: "sub",
            configurationDefaults: { "quickOpen.defaultPicker": "top" },
            sources: {
                "sub.top": { mode: "list", pickers: ["top"], rows: () => [{ label: "Folders ▸", picker: "inner" }] },
                "sub.inner": { mode: "list", pickers: ["inner"], rows: () => [{ label: "one" }, { label: "two" }] },
            },
            pickers: [{ name: "top" }, { name: "inner", title: "Inner" }],
        })
        const { kernel, host } = setup([submenu])
        kernel.enter()
        await tick()
        await host.pick("Folders ▸")
        assert.deepEqual(host.labels(), ["one", "two"])
        assert.equal(host.view.placeholder, "Inner")
        await host.escape()
        assert.deepEqual(host.labels(), ["Folders ▸"])
        assert.equal(kernel.isOpen(), true)
    })

    it("opens a chord's picker with what was typed after the new prefix", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter()
        await tick()
        await host.type("quit")
        kernel.press("cmd+shift+p")
        await tick()
        assert.equal(host.view.query, ">quit")
        assert.deepEqual(host.labels(), ["App: Quit"])
    })

    it("offers the text commands when nothing matches in a picker with fallback", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter()
        await tick()
        await host.type("zzz qqq")
        assert.deepEqual(host.labels(), ["Search the web for zzz qqq", "Brew: Install zzz qqq", "Rename zzz qqq"])
        await host.pick("Search the web for zzz qqq")
        assert.deepEqual(log, ["search zzz qqq"])
        // The palette has no fallback: nothing matching is nothing matching.
        kernel.enter({ query: ">zzz qqq" })
        await tick()
        assert.deepEqual(host.labels(), [])
    })

    it("gives a text command a picker of its own under its prefix", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter()
        await tick()
        await host.type("brew install ripgrep")
        assert.deepEqual(host.labels(), ["Brew: Install ripgrep"])
        await host.pick(0)
        assert.deepEqual(log, ["install ripgrep"])
    })

    it("says so when a picker has no rows", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter({ query: "menu x" })
        await tick()
        assert.deepEqual(host.view.rows, [{ label: "Nothing here", description: undefined, icon: undefined, enabled: false }])
    })

    it("opens on sections, then everything else", async () => {
        const { kernel, host } = setup([demo()], {
            settings: '{ "pickers": { "root": { "sections": [{ "source": "demo.apps", "limit": 1, "title": "Apps" }], "sources": ["demo.folders"] } } }',
        })
        kernel.enter()
        await tick()
        assert.deepEqual(host.view.rows.map((r) => [r.label, r.description]), [
            ["Safari", "Apps"], ["a", undefined], ["ro", undefined], ["Mail", undefined], ["Maps", undefined],
        ])
    })

    it("puts rows picked before first, and saves the picks", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter()
        await tick()
        await host.pick("Maps")
        assert.ok(host.saved.frecency.entries["app:com.apple.Maps"])
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["Maps", "Safari", "Mail"])
        await host.type("ma")
        assert.deepEqual(host.labels(), ["Maps", "Mail"])
    })

    it("starts with the picks the host saved", async () => {
        const state = { frecency: { entries: { "app:com.apple.mail": { rank: 5, last: 999_000 } } } }
        const { kernel, host } = setup([demo()], { state })
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["Mail", "Safari", "Maps"])
    })

    it("alerts when no picker is set as the default", async () => {
        const { kernel, host } = setup([() => ({ name: "bare" })])
        await kernel.enter()
        assert.deepEqual(host.alerts, ["No picker is set as quickOpen.defaultPicker."])
        assert.equal(kernel.isOpen(), false)
    })
})

describe("sources", () => {
    it("asks a list source once per open", async () => {
        let asked = 0
        const counting = () => ({
            name: "c", configurationDefaults: { "quickOpen.defaultPicker": "p" },
            sources: { "c.rows": { mode: "list", pickers: ["p"], rows: () => { asked++; return [{ label: "alpha" }, { label: "beta" }] } } },
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([counting])
        const closed = kernel.enter()
        await tick()
        await host.type("a")
        await host.type("al")
        assert.equal(asked, 1)
        await host.escape()
        await closed
        kernel.enter()
        await tick()
        assert.equal(asked, 2)
    })

    it("asks a search source on each keystroke and cancels the earlier call", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter({ query: ">clone" })
        await tick()
        await host.pick("Git: Clone Repository…")
        await tick()
        assert.deepEqual(host.labels(), ["me/all"])
        // Two keystrokes before the first answers: the first call is cancelled.
        host.presenter.onQuery("a")
        host.presenter.onQuery("ab")
        await tick()
        await tick()
        assert.deepEqual(log, ['repos ""', 'repos "a"', 'repos "ab"', 'aborted "a"'])
        assert.deepEqual(host.labels(), ["me/ab"])
    })

    it("shows a busy row while a search has answered nothing", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter({ query: ">clone" })
        await tick()
        host.presenter.onPick(host.labels().indexOf("Git: Clone Repository…"), [])
        await Promise.resolve()
        await Promise.resolve()
        assert.deepEqual(host.view.rows, [{ label: "Searching…", description: undefined, icon: undefined, enabled: false }])
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["me/all"])
    })

    it("shows a list source's late rows when they land", async () => {
        const late = () => ({
            name: "late", configurationDefaults: { "quickOpen.defaultPicker": "p" },
            sources: {
                "late.now": { mode: "list", pickers: ["p"], rows: () => [{ label: "now" }] },
                "late.later": { mode: "list", pickers: ["p"], rows: async () => { await tick(); return [{ label: "later" }] } },
            },
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([late])
        kernel.enter()
        assert.deepEqual(host.labels(), ["now"])
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["now", "later"])
    })

    it("asks again on invalidate, redraws and keeps the highlighted row", async () => {
        let rows = [{ label: "one" }, { label: "two" }]
        let cl
        const live = (api) => {
            cl = api
            return {
                name: "live", configurationDefaults: { "quickOpen.defaultPicker": "p" },
                sources: { "live.rows": { mode: "list", pickers: ["p"], rows: () => rows } },
                pickers: [{ name: "p" }],
            }
        }
        const { kernel, host } = setup([live])
        kernel.enter()
        await tick()
        host.highlight("two")
        rows = [{ label: "zero" }, { label: "one" }, { label: "two" }]
        cl.invalidate("live.rows")
        assert.deepEqual(host.labels(), ["zero", "one", "two"])
        assert.equal(host.view.selected, 2)
        assert.equal(host.shows, 1)
        // A source no open picker shows: nothing happens.
        cl.invalidate("live.other")
        kernel.hide()
        cl.invalidate("live.rows")
    })

    it("keeps the launcher open after a command with after stay, on fresh rows", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter({ picker: "panel" })
        await tick()
        assert.deepEqual(host.labels(), ["count 0"])
        await host.pick("count 0")
        assert.deepEqual(host.labels(), ["count 1"])
        assert.equal(host.visible, true)
        assert.equal(kernel.isOpen(), true)
    })

    it("shows fresh rows after a command that asked a question and stays", async () => {
        const state = { speed: "slow" }
        const lamp = (cl) => ({
            name: "lamp", configurationDefaults: { "quickOpen.defaultPicker": "lamp" },
            commands: [{
                id: "lamp.speed", title: "Speed", after: "stay", args: { value: { options: ["slow", "fast"] } },
                run: ({ value }) => { state.speed = value; cl.invalidate("lamp.rows") },
            }],
            sources: { "lamp.rows": { mode: "list", pickers: ["lamp"], rows: () => [{ label: `speed ${state.speed}`, key: "speed", command: "lamp.speed" }] } },
            pickers: [{ name: "lamp" }],
        })
        const { kernel, host } = setup([lamp])
        kernel.enter()
        await tick()
        await host.pick("speed slow")
        await host.pick("fast")
        assert.deepEqual(host.labels(), ["speed fast"])
    })

    it("logs a source that throws and shows the other rows", async () => {
        const broken = () => ({
            name: "b", configurationDefaults: { "quickOpen.defaultPicker": "p" },
            sources: {
                "b.bad": { mode: "list", pickers: ["p"], rows: () => { throw new Error("no rows") } },
                "b.good": { mode: "list", pickers: ["p"], rows: () => [{ label: "good" }] },
            },
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([broken])
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["good"])
        assert.deepEqual(host.logs, ["error: source b.bad: no rows"])
    })

    it("hides a row whose when does not hold, and keeps an alwaysShow row", async () => {
        const rows = () => ({
            name: "r", configurationDefaults: { "quickOpen.defaultPicker": "p" },
            sources: {
                "r.rows": {
                    mode: "list", pickers: ["p"], rows: () => [
                        { label: "only typed", when: "hasQuery" }, { label: "plain" }, { label: "status", alwaysShow: true },
                    ],
                },
            },
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([rows])
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["plain", "status"])
        await host.type("typed")
        assert.deepEqual(host.labels(), ["only typed", "status"])
    })
})

describe("the argument loop", () => {
    it("gives the picked row to the argument that takes its kind", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        const closed = kernel.enter()
        await tick()
        await host.pick("Mail")
        await closed
        assert.deepEqual(log, ["open com.apple.mail"])
        assert.equal(kernel.isOpen(), false)
    })

    it("asks for an item from the sources of its kind when picked from the palette", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter({ query: ">open" })
        await tick()
        await host.pick("App: Open")
        assert.deepEqual(host.labels(), ["Safari", "Mail", "Maps"])
        await host.pick("Maps")
        assert.deepEqual(log, ["open com.apple.Maps"])
    })

    it("takes the current item from context when the argument prefers it", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter({ query: ">quit" })
        await tick()
        await host.pick("App: Quit")
        assert.equal(host.view.placeholder, "Quit Finder?")
        await host.pick("Yes")
        assert.deepEqual(log, ["quit com.apple.finder"])
    })

    it("offers on cmd+k the commands that take the row, with the row given", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter()
        await tick()
        host.highlight("Safari")
        kernel.press("cmd+k")
        await tick()
        assert.equal(host.view.placeholder, "Actions for Safari")
        assert.deepEqual(host.labels(), ["Open", "Quit"])
        await host.pick("Quit")
        assert.equal(host.view.placeholder, "Quit Safari?")
        await host.pick("Yes")
        assert.deepEqual(log, ["quit com.apple.Safari"])
    })

    it("comes back from the actions to the row's picker on escape", async () => {
        const { kernel, host } = setup([demo()])
        kernel.enter()
        await tick()
        await host.type("ma")
        host.highlight("Maps")
        kernel.press("cmd+k")
        await tick()
        await host.escape()
        assert.equal(host.view.query, "ma")
        assert.deepEqual(host.labels(), ["Mail", "Maps"])
    })

    it("asks each missing argument in order, and takes an item by a when clause", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter({ query: ">clone" })
        await tick()
        await host.pick("Git: Clone Repository…")
        await tick()
        await host.pick("me/all")
        // Only the folder the clause holds for: /ro is not writable.
        assert.deepEqual(host.labels(), ["a"])
        await host.pick("a")
        assert.deepEqual(log.filter((l) => l.startsWith("clone")), ["clone me/all into /a"])
    })

    it("steps back one argument on escape and leaves from the first", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.enter({ query: ">clone" })
        await tick()
        await host.pick("Git: Clone Repository…")
        await tick()
        await host.pick("me/all")
        assert.equal(host.view.placeholder, "Clone Repository…: into")
        await host.escape()
        await tick()
        assert.equal(host.view.placeholder, "Clone Repository…: repo")
        await host.escape()
        assert.equal(host.view.placeholder, "Run a command")
        assert.equal(log.some((l) => l.startsWith("clone")), false)
    })

    it("uses arguments that were given and asks only for the rest", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        const done = kernel.executeCommand("demo.clone", { repo: { id: "x/y" } })
        await tick()
        assert.equal(host.view.placeholder, "Clone Repository…: into")
        await host.pick("a")
        await done
        assert.deepEqual(log, ["clone x/y into /a"])
        assert.equal(kernel.isOpen(), false)
    })

    it("runs straight away by id when every argument is given, without opening", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        await kernel.executeCommand("demo.open", { app: { kind: "app", id: "x" } })
        assert.deepEqual(log, ["open x"])
        assert.equal(host.shows, 0)
    })

    it("returns what run returned", async () => {
        const { kernel } = setup([() => ({ name: "r", commands: [{ id: "r.value", run: async () => 42 }] })])
        assert.equal(await kernel.executeCommand("r.value"), 42)
    })

    it("asks for confirmation as a last step, and No runs nothing", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        const done = kernel.executeCommand("demo.quit", { app: { kind: "app", id: "x", label: "X" } })
        await tick()
        assert.equal(host.view.placeholder, "Quit X?")
        assert.deepEqual(host.labels(), ["Yes", "No"])
        await host.pick("No")
        await done
        assert.deepEqual(log, [])
        assert.equal(kernel.isOpen(), false)
    })

    it("asks for one of an argument's options and answers with its value", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.executeCommand("demo.size")
        await tick()
        assert.deepEqual(host.labels(), ["1", "2", "3"])
        await host.pick("2")
        assert.deepEqual(log, ["size 2"])
    })

    it("takes typed text for a text argument, and refuses text that does not validate", async () => {
        const log = []
        const { kernel, host } = setup([demo(log)])
        kernel.executeCommand("demo.rename")
        await tick()
        await host.type("not valid")
        assert.deepEqual(host.view.rows.map((r) => [r.label, r.description]), [["not valid", "Only letters and digits"]])
        await host.pick(0)
        assert.deepEqual(host.alerts, ["Only letters and digits"])
        assert.equal(kernel.isOpen(), true)
        await host.type("valid")
        await host.pick(0)
        assert.deepEqual(log, ["rename valid"])
    })

    it("closes the launcher before a command runs", async () => {
        let cl
        const seen = []
        const watch = (api) => {
            cl = api
            return {
                name: "w", configurationDefaults: { "quickOpen.defaultPicker": "p" },
                commands: [{ id: "w.go", title: "Go", run: () => seen.push(cl.isOpen()) }],
                pickers: [{ name: "p", sources: ["commands"] }],
            }
        }
        const { kernel, host } = setup([watch])
        kernel.enter()
        await tick()
        await host.pick("Go")
        assert.deepEqual(seen, [false])
    })

    it("goes up one level after a command with after back", async () => {
        const up = () => ({
            name: "u", configurationDefaults: { "quickOpen.defaultPicker": "top" },
            commands: [{ id: "u.up", title: "Up", after: "back", run() {} }],
            sources: {
                "u.top": { mode: "list", pickers: ["top"], rows: () => [{ label: "Inner ▸", picker: "inner" }] },
                "u.inner": { mode: "list", pickers: ["inner"], rows: () => [{ label: "go up", command: "u.up" }] },
            },
            pickers: [{ name: "top" }, { name: "inner" }],
        })
        const { kernel, host } = setup([up])
        kernel.enter()
        await tick()
        await host.pick("Inner ▸")
        await host.pick("go up")
        assert.deepEqual(host.labels(), ["Inner ▸"])
        assert.equal(kernel.isOpen(), true)
    })

    it("alerts when run throws, once", async () => {
        const { kernel, host } = setup([demo()])
        await kernel.executeCommand("demo.fail")
        assert.deepEqual(host.alerts, ["Could not run Fail: it broke"])
    })

    it("alerts for a command that does not exist", async () => {
        const { kernel, host } = setup([demo()])
        await kernel.executeCommand("demo.nothing")
        assert.deepEqual(host.alerts, ['There is no command "demo.nothing".'])
    })
})

describe("context", () => {
    function withContext(log) {
        let cl
        const factory = (api) => {
            cl = api
            return {
                name: "ctx", configurationDefaults: { "quickOpen.defaultPicker": "p" },
                configuration: { mode: { type: "string", default: "fast" } },
                commands: [
                    { id: "ctx.inBrowser", title: "In browser", when: "url", run() {} },
                    { id: "ctx.fast", title: "Fast", when: "config.ctx.mode == 'fast'", run() {} },
                    { id: "ctx.flag", title: "Flagged", when: "flag", run() {} },
                ],
                sources: {
                    "ctx.rows": { mode: "list", pickers: ["p"], rows: (query, ctx) => [{ label: `url ${ctx.url ?? "none"}` }] },
                },
                pickers: [{ name: "p", sources: ["commands"] }],
                context: {
                    front: () => { log.push("front"); return "Safari" },
                    url: { when: "front == 'Safari'", get: async () => { log.push("url"); await tick(); return "https://x" } },
                    unused: () => { log.push("unused"); return 1 },
                },
            }
        }
        return { factory, api: () => cl }
    }

    it("computes a key only when it is used, once per open", async () => {
        const log = []
        const { kernel, host } = setup([withContext(log).factory])
        const closed = kernel.enter()
        await tick()
        await host.type("u")
        assert.deepEqual(log, ["front", "url"])
        await host.escape()
        await closed
        kernel.enter()
        await tick()
        assert.deepEqual(log, ["front", "url", "front", "url"])
    })

    it("asks again the sources that read a key that resolves late, and draws again", async () => {
        const { kernel, host } = setup([withContext([]).factory])
        kernel.enter()
        assert.deepEqual(host.labels(), ["Fast", "url none"])
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["In browser", "Fast", "url https://x"])
    })

    it("reads settings as config. keys and keys a plugin set", async () => {
        const made = withContext([])
        const { kernel, host } = setup([made.factory], { settings: '{ "ctx.mode": "slow" }' })
        made.api().setContext("flag", true)
        kernel.enter()
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["In browser", "Flagged", "url https://x"])
    })
})
