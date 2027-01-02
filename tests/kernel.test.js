"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const path = require("node:path")
const fs = require("node:fs")
const { setup, tick, plugin } = require("./fakehost.js")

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

describe("the keywords of a command", () => {
    it("find it as its title does, below a title", async () => {
        const lamp = () => ({ name: "lamp", commands: [{ id: "lamp.a", title: "Toggle Lamp", keywords: ["light"], run: () => {} }, { id: "lamp.b", title: "Light Show", run: () => {} }], pickers: [{ name: "all", sources: ["commands"] }] })
        const { kernel, host, problems } = setup([lamp])
        kernel.enter({ picker: "all" })
        await tick()
        await host.type("light")
        assert.deepEqual([host.labels(), problems], [["Light Show", "Toggle Lamp"], []])
    })
})

describe("the keys cmd+1 to cmd+0", () => {
    const ran = []
    const list = () => ({
        name: "list", commands: [{ id: "list.go", title: "Go To…", args: { place: { kind: "place" } }, run: ({ place }) => { ran.push(place.label) } }, { id: "list.mark", title: "Mark", args: { place: { kind: "place", canPickMany: true } }, run: () => {} }],
        sources: { "list.places": { mode: "list", kinds: ["place"], rows: () => Array.from({ length: 11 }, (_, index) => ({ kind: "place", id: `${index}`, label: `Place ${String(index + 1).padStart(2, "0")}`, command: "list.go", enabled: index !== 3 })) } },
        pickers: [{ name: "places", title: "Places", sources: ["list.places"] }],
    })
    const opened = async (settings = {}, keybindings = "[]", more = {}) => {
        const made = setup([plugin("workbench"), list], { settings: JSON.stringify(settings), keybindings })
        Object.assign(made.host.presenter, { drawsKeys: true }, more)
        made.kernel.enter({ picker: "places" })
        await tick()
        return made
    }

    it("run the row at that place, and nothing where there is none", async () => {
        const { kernel, host } = await opened()
        await host.type("place 11")
        kernel.press("cmd+2")
        await tick()
        assert.equal(host.visible, true, "one row is found, so there is no second")
        await host.type("")
        kernel.press("cmd+4")
        await tick()
        assert.equal(host.visible, true, "the fourth cannot be used")
        kernel.press("cmd+9")
        await tick()
        assert.deepEqual([host.visible, ran], [false, ["Place 09"]])
        kernel.enter({ picker: "places" })
        await tick()
        kernel.press("cmd+0")
        await tick()
        assert.deepEqual([host.visible, ran], [false, ["Place 09", "Place 10"]])
    })

    it("are shown on the rows, without one that has another use, until a person switches them off", async () => {
        const keys = ({ host }) => host.view.rows.map(({ keybinding }) => keybinding?.join(""))
        assert.deepEqual(keys(await opened({ "quickOpen.showRowKeys": false })), Array(11).fill(undefined))
        const mine = JSON.stringify([{ key: "cmd+2", command: "list.mark" }])
        assert.deepEqual(keys(await opened({}, mine)), ["⌘1", undefined, "⌘3", "⌘4", "⌘5", "⌘6", "⌘7", "⌘8", "⌘9", "⌘0", undefined])
        // One that draws no keys would have them in the description of every row.
        assert.ok((await opened({}, "[]", { drawsKeys: false })).host.view.rows.every(({ keybinding, description = "" }) => !keybinding && !description.includes("⌘")))
    })

    it("are shown on the line below the rows as a key that is on the keyboard, and as F19 when there is no other", async () => {
        const commands = async (keys) => (await opened({}, JSON.stringify(keys), { drawsFooter: true })).host.view.footer(0).buttons[1].keys.join("")
        const remote = { key: "f19", command: "quickOpen.showActions" }
        assert.equal(await commands([remote]), "⌘K")
        assert.equal(await commands([remote, { key: "cmd+j", command: "quickOpen.showActions" }, { key: "shift+f13", command: "quickOpen.showActions" }]), "⌘J")
        assert.equal(await commands([remote, { key: "cmd+k", command: "-quickOpen.showActions" }, { key: "right", command: "-quickOpen.showActions" }]), "F19")
    })

    it("leave the line below the rows to say what return does, and the key for more", async () => {
        const { host, kernel } = await opened({}, "[]", { drawsFooter: true })
        const said = (index = host.selected) => { const { text, buttons } = host.view.footer(index); return [text, ...buttons.map(({ label, keys }) => `${label} ${keys.join("")}`)] }
        assert.deepEqual([said(0), said(3)], [["Places", "Go To ↩", "Commands ⌘K"], ["Places"]])
        kernel.press("shift+cmd+s")
        assert.deepEqual(said(), ["0 selected", "Select ↩", "Commands ⌘K", "Cancel esc"])
        host.presenter.onButton("quickOpen.accept", 0)
        await tick()
        assert.deepEqual(said(0), ["1 selected", "Deselect ↩", "Commands ⌘K", "Cancel esc"])
        host.presenter.onButton("quickOpen.back", 0)
        await tick()
        assert.deepEqual(said(0), ["Places", "Go To ↩", "Commands ⌘K"])
        host.presenter.onButton("quickOpen.showActions", 1)
        await tick()
        assert.ok(host.labels().includes("Mark"))
        assert.deepEqual(said(0).slice(1), ["Run ↩"])
        host.presenter.onButton("quickOpen.accept", 0)
        await tick()
        assert.equal(host.visible, false)
    })
})

describe("a context key whose condition leads back to itself", () => {
    it("has no value, and leaves the commands in the list", async () => {
        const loop = () => ({
            name: "loop", context: { one: { when: "!two", get: () => true }, two: { when: "one", get: () => true }, self: { get: (ctx) => ctx.self === undefined } },
            commands: [{ id: "loop.go", title: "Go", when: "!one || self", run: () => {} }, { id: "loop.two", title: "Two", when: "two", run: () => {} }],
        })
        const { host, kernel } = setup([plugin("workbench"), loop])
        kernel.enter({ picker: "commands" })
        await tick()
        assert.deepEqual([host.labels().includes("Go"), host.logs], [true, []])
    })
})

describe("what a condition asks of the open list", () => {
    const conditions = ["isSelecting", "!isSelecting", "isActions", "!isActions", "hasCompletion", "isCompact", "hasQuery"]
    const list = () => ({
        name: "list", commands: [{ id: "list.go", title: "Go", args: { place: { kind: "place", canPickMany: true } }, run: () => {} }, { id: "list.quiet", run: () => {} }],
        sources: { "list.places": { mode: "list", rows: () => [{ kind: "place", id: "a", label: "a", completion: "abc" }, ...conditions.map((when) => ({ kind: "place", id: when, label: `a ${when}`, completion: "abc", when }))] } },
        pickers: [{ name: "places", title: "Places", sources: ["list.places"] }],
    })
    const opened = async (given, picker) => {
        const made = setup([plugin("workbench"), list], given)
        Object.assign(made.host.presenter, { drawsFooter: true, drawsKeys: true })
        made.kernel.enter({ picker })
        await tick()
        return made
    }

    it("is known for a row too", async () => {
        const { host, kernel } = await opened({}, "places")
        const holds = () => host.labels().filter((label) => label !== "a").map((label) => label.slice(2)).sort()
        assert.deepEqual(holds(), ["!isActions", "!isSelecting"])
        kernel.press("shift+cmd+s")
        assert.deepEqual(holds(), ["!isActions", "isSelecting"])
        await host.type("a")
        assert.deepEqual(holds(), ["!isActions", "hasCompletion", "hasQuery", "isSelecting"])
    })

    it("does not hide a key beside its command, and below the rows only one that does nothing now", async () => {
        for (const when of conditions) {
            const made = await opened({ settings: JSON.stringify({ "quickOpen.footerCommands": ["list.go"], "quickOpen.showRowKeys": false }), keybindings: JSON.stringify([{ key: "cmd+j", command: "list.go", when }]) }, "commands")
            assert.deepEqual(made.host.view.rows.find(({ id }) => id === "list.go").keybinding, ["⌘", "J"], when)
            made.kernel.hide()
            made.kernel.enter({ picker: "places" })
            await tick()
            assert.deepEqual(made.host.view.footer(0).buttons[0].keys, when.startsWith("!") ? ["⌘", "J"] : [], when)
        }
    })

    it("is changed by an extension that calls a key of the launcher, which hears if no list was open", async () => {
        const { host, kernel } = await opened({}, "places")
        assert.equal(await kernel.executeCommand("quickOpen.toggleSelectionMode"), true)
        assert.equal(host.view.footer(0).text, "0 selected")
        assert.equal(await kernel.executeCommand("quickOpen.back"), true)
        await tick()
        assert.deepEqual([kernel.isOpen(), host.view.footer(0).text], [true, "Places"], "it ends the selection first, as the key does")
        assert.equal(await kernel.executeCommand("quickOpen.back"), true)
        await tick()
        assert.equal(kernel.isOpen(), false)
        assert.equal(await kernel.executeCommand("quickOpen.back"), false)
        assert.match(host.logs.at(-1), /"quickOpen.back" did nothing/)
    })

    it("names a command without a title below the rows by its id", async () => {
        const { host } = await opened({ settings: JSON.stringify({ "quickOpen.footerCommands": ["list.quiet"] }) }, "places")
        assert.deepEqual(host.view.footer(0).buttons.map(({ label }) => label), ["list.quiet"])
    })
})

describe("the setting quickOpen.footerCommands", () => {
    const ran = []
    const list = () => ({
        name: "list", commands: [
            { id: "list.go", title: "Go To…", args: { place: { kind: "place" } }, run: ({ place }) => { ran.push(place.label) } },
            { id: "list.mark", title: "Mark…", args: { place: { kind: "place", when: "label != 'Rome'" } }, run: ({ place }) => { ran.push(`mark ${place.label}`) } },
            { id: "list.say", title: "Say", args: { word: {} }, run: ({ word }) => { ran.push(word) } },
            { id: "list.never", title: "Never", when: "config.list.x", run: () => {} },
        ],
        sources: { "list.places": { mode: "list", kinds: ["place"], rows: () => ["Oslo", "Rome"].map((label) => ({ kind: "place", id: label, label, command: "list.go", enabled: true })) } },
        pickers: [{ name: "places", title: "Places", sources: ["list.places"] }],
    })
    const opened = async (footer, keybindings = []) => {
        ran.length = 0
        const made = setup([plugin("workbench"), list], { settings: JSON.stringify({ "quickOpen.footerCommands": footer }), keybindings: JSON.stringify(keybindings) })
        made.host.presenter.drawsFooter = true
        made.kernel.enter({ picker: "places" })
        await tick()
        return { ...made, said: (index = 0) => made.host.view.footer(index).buttons.map(({ label, keys }) => [label, ...keys].join(" ")) }
    }

    it("gives the commands, their titles and the keys they have now", async () => {
        const { said, problems } = await opened(["quickOpen.accept", { command: "list.mark" }, { command: "list.say", title: "Hi", args: { word: "hi" } }, { command: "quickOpen.showActions", title: "More" }],
            [{ key: "cmd+m", command: "list.mark" }, { key: "cmd+j", command: "list.say", args: { word: "hi" } }, { key: "cmd+i", command: "list.say", args: { word: "no" } }])
        assert.deepEqual([said(), problems], [["Go To ↩", "Mark ⌘ M", "Hi ⌘ J", "More ⌘ K"], []])
    })
    it("leaves out what cannot be used on the row or now", async () => {
        const { said } = await opened(["quickOpen.accept", "list.mark", "list.never"])
        assert.deepEqual([said(0), said(1)], [["Go To ↩", "Mark"], ["Go To ↩"]])
    })
    it("runs the command of a clicked button, with its arguments or for the row", async () => {
        const { host, kernel, said } = await opened([{ command: "quickOpen.accept", title: "Travel" }, "list.mark", { command: "list.say", args: { word: "hi" } }, "quickOpen.selectNext", "quickOpen.showActions"])
        const click = async (place) => { host.presenter.onButton(host.view.footer(0).buttons[place].id, 0); await tick() }
        assert.equal(said()[0], "Travel ↩")
        await click(3)
        assert.equal(host.selected, 1, "a control of the launcher works too")
        for (const place of [0, 1, 2]) {
            await click(place)
            if (!host.visible) { kernel.enter({ picker: "places" }); await tick() }
        }
        assert.deepEqual(ran, ["Oslo", "mark Oslo", "hi"])
        await click(4)
        assert.ok(!said().some((label) => label.startsWith("Commands")), "the commands on a row have none of their own here")
    })
    it("keeps the line of the selection mode, which says how to end it", async () => {
        const { said, kernel } = await opened(["list.mark"])
        kernel.press("shift+cmd+s")
        assert.deepEqual(said(), ["Select ↩", "Commands ⌘ K", "Cancel esc"])
    })
    it("names a command that does not exist, and leaves it out", async () => {
        const { said, problems } = await opened(["quickOpen.accept", { command: "list.gone", title: "Gone" }])
        assert.deepEqual(said(), ["Go To ↩"])
        assert.deepEqual(problems.map(({ message }) => message), ['quickOpen.footerCommands, entry 2: there is no command "list.gone"'])
    })
})

describe("a key that the search field has too", () => {
    const things = () => ({
        name: "things", commands: [{ id: "things.open", title: "Open", args: { thing: { kind: "thing" } }, run: () => {} }],
        sources: { "things.all": { mode: "list", kinds: ["thing"], pickers: ["root", "things"], rows: () => [{ kind: "thing", id: "1", label: "Apple", command: "things.open" }, { label: "No kind", value: 1 }] } },
        pickers: [{ name: "things", title: "Things" }],
    })
    const KEYS = JSON.stringify([{ key: "space", command: "quickOpen", args: { picker: "things" }, when: "activePicker == 'root'" }, { key: "backspace", command: "quickOpen.hide" }])
    const at = (text, from = text.length, length = 0) => ({ text, from, length })
    const opened = async (query = "") => {
        const made = setup([plugin("workbench"), things], { keybindings: KEYS })
        made.kernel.enter({ query })
        await tick()
        return made
    }

    it("is the launcher's only where the field has no use for it", async () => {
        const { kernel, host, problems } = await opened()
        assert.deepEqual([problems, kernel.chords().field.sort(), kernel.chords().open.filter((chord) => ["space", "left", "right", "backspace"].includes(chord))], [[], ["backspace", "left", "right", "space"], []])
        await host.type("app")
        const refused = [["space", at("app")], ["backspace", at("app")], ["right", at("app", 1)], ["right", at("app", 0, 3)], ["left", at("app", 0)], ["right", at("appl")], ["right", at("か")]]
        for (const [key, field] of refused) assert.equal(kernel.pressInField(key, field), false, `${key} ${JSON.stringify(field)}`)
        assert.equal(kernel.pressInField("right", at("app")), true)
        await tick()
        assert.deepEqual([host.view.placeholder, kernel.pressInField("right", at(""))], ["Commands for Apple", false])
        await host.type("op")
        assert.deepEqual([kernel.pressInField("left", at("op")), kernel.pressInField("left", at("op", 0))], [false, true])
        await tick()
        assert.equal(host.view.query, "app")
        await host.type("")
        assert.equal(kernel.pressInField("space", at("", 0)), true)
        await tick()
        assert.deepEqual([host.labels(), kernel.pressInField("space", at("", 0)), kernel.pressInField("backspace", at("", 0))], [["Apple", "No kind"], false, true])
        await tick()
        assert.equal(host.visible, false)
        assert.equal(kernel.pressInField("space", at("", 0)), false, "the launcher is closed")
    })

    it("stays with a list that is walked through sideways, and with one of keys only", async () => {
        for (const flag of ["ownsArrows", "keysOnly"]) {
            const { kernel, host } = await opened("app")
            host.presenter[flag] = true
            assert.equal(kernel.pressInField("right", at("app")), false, flag)
        }
    })

    it("cannot work everywhere, and a letter never", () => {
        const { problems } = setup([plugin("workbench")], { keybindings: JSON.stringify([{ key: "space", command: "quickOpen", global: true }, { key: "a", command: "quickOpen.hide" }] ) })
        assert.equal(problems.length, 2)
        for (const { message } of problems) assert.match(message, /is a key the search field needs/)
    })
})

describe("what Tab completes", () => {
    const lists = () => ({
        name: "lists", commands: [{ id: "lists.say", title: "Say Aloud", prefix: "say ", args: { text: { text: true } }, run: () => {} }],
        sources: { "lists.paths": { mode: "search", kinds: ["path"], pickers: ["paths"], rows: () => [{ kind: "path", id: "1", label: "Documents", completion: "~/Documents/" }] }, "lists.ways": { mode: "list", pickers: ["root"], rows: () => [{ label: "Path List", picker: "paths" }, { label: "Zoo", command: "quickOpen", args: { query: "zoo " } }] } },
        pickers: [{ name: "paths", title: "Path List", prefix: "paths " }],
    })
    const completed = async (query) => {
        const { kernel, host } = setup([plugin("workbench"), lists])
        Object.assign(host.presenter, { drawsHint: true })
        kernel.enter({ query: "" })
        await tick()
        await host.type(query)
        await tick()
        const hint = host.view.hint(host.selected)
        kernel.press("tab")
        await tick()
        return [hint, host.view.query]
    }

    it("is the word of a list or a command, and the rest of a path after that word", async () => {
        assert.deepEqual(await completed("PAT"), ["paths ", "paths "])
        assert.deepEqual(await completed("zo"), ["zoo ", "zoo "])
        assert.deepEqual(await completed("sa"), ["say ", "say "])
        assert.deepEqual(await completed("paths ~/do"), ["paths ~/Documents/", "paths ~/Documents/"])
    })

    it("is nothing when the text is another one or complete, and Tab then does nothing", async () => {
        for (const query of ["aloud", "paths ~/Documents/", "paths other"]) assert.deepEqual(await completed(query), [null, query])
        assert.equal((await completed("path l"))[0], null, "found by its title, which begins otherwise")
    })
})

describe("commands of one title", () => {
    it("show their key in the description, as keys where the presenter draws them, or not at all", async () => {
        const lamp = () => ({ name: "lamp", context: { lampOn: () => true }, commands: [{ id: "lamp.toggle", title: "Toggle Lamp", toggled: "lampOn", run: () => {} }], keybindings: [{ key: "shift+cmd+l", command: "lamp.toggle" }], pickers: [{ name: "all", sources: ["commands"] }] })
        const row = async (drawsKeys, settings) => {
            const { kernel, host } = setup([lamp], { settings: JSON.stringify(settings) })
            Object.assign(host.presenter, { drawsKeys })
            kernel.enter({ picker: "all" })
            await tick()
            const { description, keybinding } = host.view.rows[0]
            return [description, keybinding]
        }
        assert.deepEqual(await row(false, {}), ["On  ⇧⌘L", undefined])
        assert.deepEqual(await row(true, {}), ["On", ["⇧", "⌘", "L"]])
        for (const drawsKeys of [true, false]) assert.deepEqual(await row(drawsKeys, { "quickOpen.showKeybindings": false }), ["On", undefined])
    })

    it("show their ids", async () => {
        const two = () => ({ name: "two", commands: ["a", "b", "c"].map((id) => ({ id: `two.${id}`, title: { a: "Same", b: "same…", c: "Other" }[id], run: () => {} })), keybindings: [{ key: "cmd+b", command: "two.b" }], pickers: [{ name: "all", sources: ["commands"] }] })
        const { kernel, host } = setup([two])
        kernel.enter({ picker: "all" })
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [["Other", undefined], ["Same", "two.a"], ["same…", "two.b  ⌘B"]])
    })
})

describe("the state beside a command", () => {
    const launcher = async (settings, late = false) => {
        const state = { on: false, reads: 0, answer: null }
        const lamp = () => ({
            name: "lamp", configurationDefaults: { "quickOpen.defaultPicker": "all" },
            commands: [
                { id: "lamp.toggle", title: "Toggle Lamp", toggled: "lampOn", after: "stay", run: () => { state.on = !state.on } },
                { id: "lamp.slow", title: "Slow", toggled: "!lampOn", after: "stay", run: async () => { await tick(); state.on = !state.on } },
                { id: "lamp.buy", title: "Buy Lamp", run: () => {} },
            ],
            keybindings: [{ key: "cmd+l", command: "lamp.toggle" }],
            context: { lampOn: () => { state.reads++; return late ? new Promise((resolve) => { state.answer = () => resolve(state.on) }) : state.on } },
            pickers: [{ name: "all", sources: ["commands"] }, { name: "named", commands: ["lamp.toggle"] }],
        })
        const made = setup([lamp], { settings: JSON.stringify(settings ?? {}) })
        const beside = (label) => made.host.view.rows.find((row) => row.label === label).description
        return { ...made, state, beside }
    }

    it("is shown with its key, and read anew after the command ran", async () => {
        const { kernel, host, beside, problems } = await launcher()
        assert.deepEqual(problems, [])
        kernel.enter()
        await tick()
        assert.deepEqual(["Toggle Lamp", "Slow", "Buy Lamp"].map(beside), ["Off  ⌘L", "On", undefined])
        await host.pick("Toggle Lamp")
        assert.deepEqual(["Toggle Lamp", "Slow"].map(beside), ["On  ⌘L", "Off"])
        await host.pick("Slow")
        await tick()
        await tick()
        assert.equal(beside("Toggle Lamp"), "Off  ⌘L")
    })

    it("comes later when it is slow to read, in a list that names its commands too", async () => {
        for (const picker of ["all", "named"]) {
            const { kernel, beside, state } = await launcher({}, true)
            kernel.enter({ picker })
            await tick()
            assert.equal(beside("Toggle Lamp"), "⌘L")
            state.on = true
            state.answer()
            await tick()
            assert.equal(beside("Toggle Lamp"), "On  ⌘L", picker)
        }
    })

    it("is not read when the setting is off, and a wrong clause is a problem", async () => {
        const { kernel, beside, state } = await launcher({ "quickOpen.showToggled": false })
        kernel.enter()
        await tick()
        assert.deepEqual([beside("Toggle Lamp"), state.reads], ["⌘L", 0])
        const wrong = setup([() => ({ name: "z", commands: [{ id: "z.a", title: "A", toggled: "a &&", run: () => {} }] })])
        assert.match(wrong.problems[0].message, /z\.a: toggled: /)
    })
})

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
        assert.deepEqual(kernel.chords(), { global: [], open: [], taps: [], field: [] })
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

    it("names the plugin in a problem that is reported while it loads", () => {
        const { problems } = setup([
            (cl) => { cl.problem("early"); return { name: "good" } },
            (cl) => { cl.problem("before it fails"); throw new Error("boom") },
        ])
        assert.deepEqual(problems.map(({ source, message }) => [source, message]), [
            ["plugin good", "early"], ["plugin", "before it fails"], ["plugin", "a plugin did not load: boom"],
        ])
    })

    it("takes settings and keybindings of only comments as empty files", () => {
        assert.deepEqual(setup([], { settings: "// later", keybindings: "/* later */" }).problems, [])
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
            'demo.greeting: must be string, not number',
            'demo.size: must be one of 1, 2, 3',
            '"demo.nope" is not a setting',
        ])
    })

    it("takes the line that names the schema for an editor", () => {
        const { kernel, problems } = setup([demo()], { settings: '{ "$schema": "./settings.schema.json", "demo.greeting": "hi" }' })
        assert.equal(kernel.setting("demo.greeting"), "hi")
        assert.deepEqual(problems.filter((p) => p.source === "settings.json"), [])
        assert.deepEqual(kernel.settingsSchema().properties.$schema, { type: "string" })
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
        assert.equal(schema.properties["quickOpen.style"].properties.borderColor.format, "color-hex")
        assert.equal(schema.additionalProperties, false)
    })
})

describe("keybindings", () => {
    it("reads entries in one spelling and lists the chords to bind", () => {
        const { kernel } = setup([demo()])
        assert.deepEqual(kernel.chords(), { global: ["alt+space"], open: ["shift+cmd+p", "cmd+k", "cmd+q"], taps: [], field: [] })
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

    it("removes only the keys with the same condition when the removal has one, and says when there is none", () => {
        const [one, two] = [
            { key: "cmd+u", command: "demo.open", when: "frontmostApp == 'a'" },
            { key: "cmd+u", command: "demo.open", when: "online" },
        ]
        const keysOf = (...removals) => {
            const { kernel, problems } = setup([demo()], { keybindings: JSON.stringify([one, two, ...removals]) })
            return {
                left: kernel.getKeybindings().filter((entry) => entry.command === "demo.open").map((entry) => entry.when),
                said: problems.filter((p) => p.source === "keybindings.json").map((p) => p.message),
            }
        }
        assert.deepEqual(keysOf({ key: "cmd+u", command: "-demo.open", when: "frontmostApp=='a'" }), { left: ["online"], said: [] })
        assert.deepEqual(keysOf({ command: "-demo.open", when: "online" }), { left: ["frontmostApp == 'a'"], said: [] })
        assert.deepEqual(keysOf({ key: "cmd+u", command: "-demo.open" }), { left: [], said: [] })
        assert.deepEqual(keysOf({ key: "cmd+u", command: "-demo.open", when: "offline" }), {
            left: ["frontmostApp == 'a'", "online"], said: ['cmd+u: no key of "demo.open" has the condition "offline", so nothing is removed'],
        })
    })

    it("shows a key beside a command only while its condition holds", async () => {
        let app = "com.a"
        const plugin = () => ({
            name: "z", commands: ["one", "two", "three"].map((name) => ({ id: `z.${name}`, title: name, run() {} })),
            context: { front: () => app },
            pickers: [{ name: "root", sources: ["commands"] }, { name: "view", commands: ["z.one"] }],
            keybindings: [
                { key: "cmd+1", command: "z.one" },
                { key: "cmd+2", command: "z.one", when: "front == 'com.a'" },
                { key: "cmd+3", command: "z.two", when: "front == 'com.a'" },
                { key: "cmd+4", command: "z.three", when: "viewItem == 'app'" },
            ],
        })
        const { kernel, host } = setup([plugin])
        const shown = async (picker) => {
            kernel.enter({ picker })
            await tick()
            const found = Object.fromEntries(host.view.rows.map((row) => [row.label, row.description]))
            host.presenter.onDismiss?.("away")
            await tick()
            return found
        }
        const first = await shown("root")
        assert.deepEqual([first.one, first.two], ["⌘2", "⌘3"])
        // Whether this one works depends on the row, so it is shown.
        assert.equal(first.three, "⌘4")
        app = "com.b"
        const second = await shown("root")
        assert.deepEqual([second.one, second.two], ["⌘1", undefined])
        assert.equal((await shown("view")).one, "⌘1")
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
            'entry 1 (demo.open): the key "cmd+" does not read: write one key, with ctrl, alt, shift or cmd before it, such as "shift+cmd+p"',
            "entry 2 (demo.open): a is a key the search field needs",
            "entry 3 (demo.open): when: a parenthesis is not closed",
            "entry 4 has no command",
            'cmd+l: there is no command "demo.nothing"',
        ])
        assert.ok(!kernel.chords().open.includes("cmd+b"))
    })

    // What is said of these entries, and how many keys they give the command.
    const said = (...entries) => {
        const { kernel, problems } = setup([demo()], { keybindings: JSON.stringify(entries) })
        return [problems.filter((p) => p.source === "keybindings.json").map((p) => p.message), kernel.getKeybindings().filter((entry) => entry.source === "keybindings.json").length]
    }

    it("leaves out an entry with a field that there is not, so that a key never loses its condition", () => {
        const entry = { key: "ctrl+alt+u", command: "demo.open", global: true }
        const fields = "; an entry can have key, command, args, when and global"
        assert.deepEqual(said({ ...entry, wehn: "online" }), [[`entry 1 (demo.open) is left out: there is no field "wehn"${fields}`], 0])
        assert.deepEqual(said({ key: "ctrl+alt+u", command: "demo.open", systemWide: true }), [['entry 1 (demo.open) is left out: "systemWide" is called "global" here'], 0])
        assert.deepEqual(said({ ...entry, global: "yes" }), [['entry 1 (demo.open) is left out: "global" must be true or false'], 0])
        for (const args of ["text", ["a"], null]) assert.deepEqual(said({ ...entry, args }), [['entry 1 (demo.open) is left out: "args" must be an object, such as { "picker": "files" }'], 0])
        assert.deepEqual(said({ ...entry, a: 1, global: 1 })[0].length, 2)
        assert.deepEqual(said({ ...entry, args: {}, when: "screenCount" })[1], 1)
    })

    it("says which key there is not, and what to write", () => {
        const of = (key) => said({ key, command: "demo.open" })
        const wrong = (text) => [[`entry 1 (demo.open): ${text}`], 0]
        assert.deepEqual(of("cmd+bananas"), wrong('there is no key "bananas"'))
        assert.deepEqual(of("cmd+pagdown"), wrong('there is no key "pagdown"; did you mean "pagedown"?'))
        assert.deepEqual(of("cmd+[Slash]"), wrong('there is no key "[slash]"; write "slash"'))
        assert.deepEqual(of("cmd+[KeyA]"), wrong('there is no key "[keya]"; write "a"'))
        assert.deepEqual(of("cmd+numpad1"), wrong('there is no key "numpad1"; write "pad1"'))
        assert.deepEqual(of("cmd+k cmd+s"), wrong('the key "cmd+k cmd+s" does not read: after the first key only single letters or digits can follow, such as "cmd+k s"'))
        assert.deepEqual(of(undefined), wrong('there is no "key"'))
        assert.deepEqual(of(5), wrong("the key 5 does not read: it must be text"))
        for (const key of ["enter", "Return"]) assert.deepEqual(of(key), wrong(`enter alone runs the highlighted row; for one kind of row name the kind, such as "when": "viewItem == 'file'", or add a modifier, such as cmd+enter`))
        for (const key of ["cmd+enter", "cmd+backspace", "cmd+forwarddelete", "cmd+pad1", "f20", "cmd+comma", "cmd+é", "cmd+لا", "cmd+§", "cmd++", "hyper+volup"]) assert.deepEqual(of(key), [[], 1], key)
    })

    it("says what a command without a name means", () => {
        for (const command of ["", "-"]) assert.deepEqual(said({ key: "cmd+j", command }), [[`entry 1: the command "${command}" names nothing; to take a key away, write "-" and the id of its command, such as "-quickOpen"`], 0])
    })

    it("says when a removal removes nothing, but for a plugin that is off", () => {
        assert.deepEqual(said({ key: "cmd+j", command: "-demo.oepn" })[0], ['cmd+j: there is no command "demo.oepn", so nothing is removed'])
        assert.deepEqual(said({ key: "cmd+j", command: "-demo.open" })[0], ['cmd+j: "demo.open" has no such key, so nothing is removed'])
        assert.deepEqual(said({ command: "-demo.open" })[0], ['"demo.open" has no key, so nothing is removed'])
        const { problems } = setup([demo()], { settings: '{ "demo.enabled": false }', keybindings: '[{ "key": "cmd+k", "command": "-demo.open" }]' })
        assert.deepEqual(problems.filter((p) => p.source === "keybindings.json"), [])
    })

    it("names what the condition of a global key asks for and nothing has", () => {
        const context = () => ({ name: "context", displayName: "Context", configuration: { size: { type: "number", default: 1 } }, context: { frontmostAppName: () => "Mail", isBig: { item: true, get: () => true } } })
        const of = (when, global = true, settings = undefined) => setup([demo(), context], { settings, keybindings: JSON.stringify([{ key: "ctrl+alt+u", command: "demo.open", when, global }]) }).problems.filter((p) => p.source === "keybindings.json").map((p) => p.message)
        assert.deepEqual(of("frontmostAppNam == 'Safari'"), ['ctrl+alt+u: when: there is no context key "frontmostAppNam"; did you mean "frontmostAppName"?'])
        assert.deepEqual(of("config.context.siz == 2"), ['ctrl+alt+u: when: there is no setting "context.siz"; did you mean "context.size"?'])
        assert.deepEqual(of("frontmostAppName == 'Safari'", true, '{ "context.enabled": false }'), ['ctrl+alt+u: when: the plugin Context, with the context key "frontmostAppName", is off'])
        // What a row has is not known here.
        for (const clause of ["frontmostAppName == Safari && config.context.size", "viewItem == 'file' && path", "isBig && size", "hasQuery"]) assert.deepEqual(of(clause), [], clause)
        assert.deepEqual(of("frontmostAppNam", false), [])
    })

    it("takes no name of JavaScript's own for a setting", () => {
        const { problems } = setup([demo()], { settings: '{ "constructor": 1, "toString": 2, "workbench.settings.applyToAllProfiles": ["valueOf"] }' })
        assert.deepEqual(problems.filter((p) => p.source === "settings.json").map((p) => p.message), ['"constructor" is not a setting', '"toString" is not a setting', 'workbench.settings.applyToAllProfiles: "valueOf" is not a setting'])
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

    it("shows the actions of an item in a question, and none for a plain answer", async () => {
        const log = []
        const { kernel, host } = setup([demo(log), () => ({
            name: "ask",
            commands: [{ id: "ask.which", title: "Ask", args: { app: { kind: "app", placeholder: "Which app" } }, run: ({ app }) => { log.push(`ask ${app.label}`) } }],
        })])
        kernel.executeCommand("ask.which")
        await tick()
        assert.equal(host.view.placeholder, "Which app")
        host.highlight("Safari")
        kernel.press("cmd+k")
        await tick()
        assert.equal(host.view.placeholder, "Commands for Safari")
        // Back leads to the question, which still takes its answer.
        await host.escape()
        assert.equal(host.view.placeholder, "Which app")
        host.highlight("Safari")
        kernel.press("cmd+q")
        await tick()
        assert.equal(kernel.isOpen(), true)
        kernel.press("cmd+k")
        await tick()
        await host.pick("Quit")
        assert.equal(host.view.placeholder, "Quit Safari?")
        await host.pick("Yes")
        assert.deepEqual(log, ["quit com.apple.Safari"])
        assert.equal(kernel.isOpen(), false)

        kernel.executeCommand("demo.size")
        await tick()
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels(), ["1", "2", "3"])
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
        assert.equal(host.view.rows.find((r) => r.label === "Up").description, "⌘U")
    })

    it("steps back one level on escape and closes from the first", async () => {
        const { kernel, host } = setup([demo()])
        const closed = kernel.enter()
        await tick()
        await host.type(">clone")
        await host.pick("Git: Clone Repository…")
        assert.equal(host.view.placeholder, "repo · Clone Repository 1/2")
        await host.escape()
        assert.equal(host.view.placeholder, "Run a command")
        assert.equal(host.view.query, ">clone")
        assert.equal(host.visible, true)
        await host.escape()
        await closed
        assert.equal(kernel.isOpen(), false)
        assert.equal(host.visible, false)
    })

    it("closes on the key that opened it, and moves on a key of another list", async () => {
        const { kernel, host } = setup([demo()], { keybindings: '[{ "key": "cmd+j", "command": "quickOpen", "args": { "query": ">" }, "global": true }]' })
        kernel.press("alt+space")
        await tick()
        assert.equal(kernel.isOpen(), true)
        kernel.press("cmd+j")
        await tick()
        assert.equal(host.view.query, ">")
        assert.equal(kernel.isOpen(), true)
        kernel.press("alt+space")
        await tick()
        assert.equal(kernel.isOpen(), false)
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

    it("takes the longest prefix of several commands, whichever comes first", async () => {
        const log = []
        const command = (id, prefix) => ({ id, title: id + " ${query}", prefix, args: { query: { text: true } }, run: ({ query }) => { log.push(`${id} ${query}`) } })
        for (const order of [["g ", "g h "], ["g h ", "g "]]) {
            const { kernel, host } = setup([() => ({
                name: "g", configurationDefaults: { "quickOpen.defaultPicker": "p" }, pickers: [{ name: "p" }],
                commands: order.map((prefix) => command(prefix === "g " ? "g.web" : "g.hub", prefix)),
            })])
            kernel.enter()
            await tick()
            await host.type("g h foo")
            await host.pick(0)
            kernel.enter()
            await tick()
            await host.type("g foo")
            await host.pick(0)
        }
        assert.deepEqual(log, ["g.hub foo", "g.web foo", "g.hub foo", "g.web foo"])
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
        assert.deepEqual(host.view.rows.map((r) => [r.label, r.section]), [
            ["Safari", "Apps"], ["a", undefined], ["ro", undefined], ["Mail", undefined], ["Maps", undefined],
        ])
    })

    it("keeps the sections a source gives, with the row used last first in its own", async () => {
        const days = () => ({
            name: "days", commands: [{ id: "days.go", title: "Go", run: () => {} }], pickers: [{ name: "days" }],
            sources: { "days.rows": { mode: "list", pickers: ["days"], rows: () => [["Tea", "Today"], ["Call", "Today"], ["Run", "Tomorrow"], ["Swim", "Tomorrow"]].map(([label, section]) => ({ key: label, label, section, command: "days.go" })) } },
        })
        const { kernel, host } = setup([days, plugin("ranking")])
        const rows = () => host.view.rows.map((row) => [row.label, row.section])
        kernel.enter({ picker: "days" })
        await tick()
        await host.pick("Swim")
        kernel.enter({ picker: "days" })
        await tick()
        assert.deepEqual(rows(), [["Tea", "Today"], ["Call", "Today"], ["Swim", "Tomorrow"], ["Run", "Tomorrow"]])
        await host.type("a")
        assert.deepEqual(rows(), [["Tea", undefined], ["Call", undefined]])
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

    it("ranks the list once for a text, and not again for each answer of a search", async () => {
        const ranked = []
        let given = 0
        const mixed = () => ({
            name: "mixed", configurationDefaults: { "quickOpen.defaultPicker": "p", "quickOpen.ranker": "counting" },
            rankers: { counting: { rank: (found, text) => { ranked.push(text); return found.map((entry) => ({ ...entry, section: "Ranked" })) } } },
            sources: {
                "mixed.list": { mode: "list", pickers: ["p"], rows: () => [{ label: "foo one" }, { label: "other" }] },
                "mixed.search": { mode: "search", pickers: ["p"], rows: async (query) => { await tick(); return query ? [{ label: `found ${query}` }] : [] } },
                "mixed.late": { mode: "list", pickers: ["p"], rows: async () => { await tick(); await tick(); given++; return [{ label: "foo late" }] } },
            },
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([mixed])
        kernel.enter()
        for (let i = 0; i < 4; i++) await tick()
        ranked.length = 0
        host.presenter.onQuery("foo")
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(host.labels(), ["foo one", "foo late", "found foo"])
        assert.deepEqual(host.view.rows.map(({ section, positions }) => [section, positions]), [["Ranked", [0, 1, 2]], ["Ranked", [0, 1, 2]], [undefined, undefined]])
        assert.deepEqual([ranked, given], [["foo"], 1])
        // A list that lands is ranked.
        await host.escape()
        kernel.enter({ query: "foo" })
        ranked.length = 0
        for (let i = 0; i < 6; i++) await tick()
        assert.deepEqual(host.labels(), ["foo one", "foo late", "found foo"])
        assert.ok(ranked.includes("foo"))
    })

    it("takes the rows of the last text away when the search for the next one does not answer", async () => {
        const timers = []
        const answers = {}
        const slow = () => ({
            name: "slow", configurationDefaults: { "quickOpen.defaultPicker": "p" }, pickers: [{ name: "p" }],
            sources: { "slow.search": { mode: "search", pickers: ["p"], rows: (query) => new Promise((resolve) => { answers[query] = (label) => resolve([{ label }]) }) } },
        })
        const { kernel, host } = setup([slow], { services: { after: (seconds, fn) => { timers.push([seconds, fn]) } } })
        const wait = async (most) => { for (const [seconds, fn] of timers.splice(0)) if (seconds <= most) fn(); await tick() }
        kernel.enter()
        await host.type("foo")
        answers.foo("Delete foo")
        await tick()
        await host.type("zzz")
        // For a moment they stay, so that the list does not flicker.
        assert.deepEqual(host.labels(), ["Delete foo"])
        await wait(1)
        assert.deepEqual(host.labels(), ["Searching…"])
        answers.zzz("zzz")
        await tick()
        assert.deepEqual(host.labels(), ["zzz"])
        // An answer in time is not taken away, and no text has no old rows.
        await host.type("a")
        answers.a("a")
        await tick()
        await wait(1)
        assert.deepEqual(host.labels(), ["a"])
        await host.type("")
        assert.deepEqual(host.labels(), ["Searching…"])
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

    it("puts a search's row with `first` above the matching rows, once, and its other rows below", async () => {
        const { kernel, host } = setup([demo(), () => ({
            name: "order",
            sources: {
                "order.list": { mode: "list", pickers: ["order"], rows: () => [{ label: "ab match" }, { label: "ab link", key: "link" }] },
                "order.search": { mode: "search", pickers: ["order"], rows: (query) => query ? [{ label: "found" }, { label: "ab link", key: "link", first: true }] : [] },
            },
            pickers: [{ name: "order", prefix: "o " }],
        })])
        kernel.enter({ query: "o " })
        await tick()
        await host.type("o ab")
        assert.deepEqual(host.labels(), ["ab link", "ab match", "found"])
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
        assert.equal(host.view.placeholder, "Commands for Safari")
        assert.deepEqual(host.labels(), ["Open", "Quit", "Run without History"])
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
        assert.equal(host.view.placeholder, "into · Clone Repository 2/2")
        await host.escape()
        await tick()
        assert.equal(host.view.placeholder, "repo · Clone Repository 1/2")
        await host.escape()
        assert.equal(host.view.placeholder, "Run a command")
        assert.equal(log.some((l) => l.startsWith("clone")), false)
    })

    it("says which of several questions it is, and counts none that answers itself", async () => {
        const one = { options: ["a", "b"], placeholder: "Pick" }
        const args = { first: one, maybe: { text: true, optional: true }, front: { kind: "file", current: "here" }, gone: { ...one, current: "nothing" }, last: { text: true, placeholder: "Name" } }
        const asks = () => ({ name: "q", commands: [{ id: "q.make", title: "Make It…", args, run() {} }], context: { here: () => ({ kind: "file", id: "f", label: "f" }), nothing: () => undefined } })
        const { kernel, host } = setup([asks])
        const ask = async (given) => { kernel.executeCommand("quickOpen.hide"); kernel.executeCommand("q.make", given); await tick(); await tick() }
        await ask({})
        assert.equal(host.view.placeholder, "Pick · Make It 1/3")
        await host.pick("a")
        await tick()
        assert.equal(host.view.placeholder, "Pick · Make It 2/3")
        await ask({ first: "a" })
        assert.equal(host.view.placeholder, "Pick · Make It 1/2")
        await ask({ first: "a", gone: "b" })
        assert.equal(host.view.placeholder, "Name", "a single question")
        host.presenter.drawsFooter = true
        await ask({})
        assert.deepEqual([host.view.placeholder, host.view.footer(0).text], ["Pick", "Make It 1/3"])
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

    it("takes a key in a confirmation for no answer", async () => {
        const log = []
        const files = () => ({ name: "files", pickers: [{ name: "files", title: "Files", prefix: "files " }], sources: { files: { mode: "list", pickers: ["files"], rows: () => [{ label: "a.txt" }] } } })
        const { kernel, host } = setup([demo(log), files], { keybindings: '[{ "key": "cmd+k", "command": "quickOpen.showActions" }, { "key": "cmd+p", "command": "quickOpen", "args": { "query": "files " } }]' })
        kernel.enter()
        kernel.executeCommand("demo.quit", { app: { kind: "app", id: "x", label: "X" } })
        await tick()
        assert.deepEqual(host.labels(), ["Yes", "No"])
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels(), ["Yes", "No"])
        kernel.press("cmd+p")
        for (let i = 0; i < 5; i++) await tick()
        assert.deepEqual(log, [])
        // Asked from a list, the key goes on to the other list.
        kernel.enter({ query: ">" })
        await tick()
        await host.pick("App: Quit")
        await tick()
        assert.deepEqual(host.labels(), ["Yes", "No"])
        kernel.press("cmd+p")
        for (let i = 0; i < 5; i++) await tick()
        assert.deepEqual(host.labels(), ["a.txt"])
        assert.deepEqual(log, [])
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
        assert.deepEqual(host.labels(), ["Fast", "In browser", "url https://x"])
    })

    it("reads settings as config. keys and keys a plugin set", async () => {
        const made = withContext([])
        const { kernel, host } = setup([made.factory], { settings: '{ "ctx.mode": "slow" }' })
        made.api().setContext("flag", true)
        kernel.enter()
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["Flagged", "In browser", "url https://x"])
    })
})

describe("core gaps", () => {
    const base = { configurationDefaults: { "quickOpen.defaultPicker": "p" } }

    it("gives a question's sources the answers given before, and waits for slow options", async () => {
        const log = []
        let land
        const repo = () => ({
            name: "repo", ...base,
            commands: [
                { id: "repo.checkout", title: "Checkout", args: { repository: { options: ["a", "b"] }, branch: { pick: "repo.branches" } }, run: (values) => log.push(values) },
                { id: "repo.tag", title: "Tag", args: { repository: { options: ["a", "b"] }, tag: { options: ({ repository }) => new Promise((resolve) => { land = () => resolve([`${repository}-v1`]) }) } }, run: (values) => log.push(values) },
            ],
            sources: { "repo.branches": { mode: "list", rows: async (query, ctx, signal, given) => [{ label: `${given.repository}/main`, value: "main" }] } },
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([repo])
        kernel.executeCommand("repo.checkout")
        await tick()
        await host.pick("b")
        await tick()
        assert.deepEqual(host.labels(), ["b/main"])
        await host.pick("b/main")
        assert.deepEqual(log, [{ repository: "b", branch: "main" }])
        kernel.executeCommand("repo.tag", { repository: "a" })
        await tick()
        assert.deepEqual(host.labels(), ["Searching…"])
        land()
        await tick()
        assert.deepEqual(host.labels(), ["a-v1"])
    })

    it("tells the sources of a picker opened by a row which row", async () => {
        const stacks = () => ({
            name: "s", ...base,
            sources: {
                "s.stacks": { mode: "list", pickers: ["p"], rows: () => [{ label: "web", id: "web", picker: "detail" }] },
                "s.detail": { mode: "list", pickers: ["detail"], rows: (query, ctx, signal, given) => [{ label: `restart ${given.item.id}` }] },
            },
            pickers: [{ name: "p" }, { name: "detail" }],
        })
        const { kernel, host } = setup([stacks])
        kernel.enter()
        await tick()
        await host.pick("web")
        assert.deepEqual(host.labels(), ["restart web"])
    })

    const lamp = (state, more = {}) => (cl) => ({
        name: "lamp", ...base,
        commands: [
            { id: "lamp.set", title: "Set", after: "back", args: { value: { text: true, optional: true } }, run: ({ value }) => { state.level = value ?? "high"; cl.invalidate("lamp.rows") } },
            { id: "lamp.slow", title: "Slow", after: "stay", run: () => new Promise((resolve) => { state.finish = () => { state.done = true; cl.invalidate("lamp.rows"); resolve() } }) },
            { id: "lamp.up", title: "Up", after: "stay", run: () => { state.ups = (state.ups ?? 0) + 1; cl.invalidate("lamp.rows") } },
        ],
        sources: {
            "lamp.rows": { mode: "list", pickers: ["p"], rows: () => [
                { label: "Status", key: "status", description: `${state.level ?? "low"} ${state.ups ?? 0}${state.done ? " done" : ""}`, picker: "levels" },
                { label: "Up", key: "up", command: "lamp.up" },
                { label: "Slow", key: "slow", command: "lamp.slow" },
            ] },
            "lamp.levels": { mode: "list", pickers: ["levels"], rows: () => [{ label: "high", key: "high", command: "lamp.set" }] },
        },
        pickers: [{ name: "p", ...more }, { name: "levels" }],
        keybindings: more.keybindings,
    })

    it("shows the parent's new value after a child picker's command went back", async () => {
        const state = {}
        const { kernel, host } = setup([lamp(state)])
        kernel.enter()
        await tick()
        await host.pick("Status")
        await host.pick("high")
        assert.equal(host.view.rows.find((row) => row.label === "Status").description, "high 0")
    })

    it("keeps the highlight on the row after a command that stays, and after its actions", async () => {
        const state = {}
        const { kernel, host } = setup([lamp(state, { order: "given", keybindings: [{ key: "cmd+k", command: "quickOpen.showActions" }] })])
        kernel.enter()
        await tick()
        await host.pick("Up")
        assert.equal(host.view.rows[host.view.selected].label, "Up")
        host.highlight("Slow")
        kernel.press("cmd+k")
        await tick()
        await host.escape()
        assert.equal(host.view.rows[host.view.selected].label, "Slow")
    })

    it("keeps a picker's rows in the order given when it says so", async () => {
        const ordered = {}
        const first = setup([lamp(ordered, { order: "given" })])
        first.kernel.enter()
        await tick()
        await first.host.pick("Up")
        await first.host.pick("Up")
        assert.deepEqual(first.host.labels(), ["Status", "Up", "Slow"])
        await first.host.type("s")
        assert.deepEqual(first.host.labels(), ["Status", "Slow"])
        const byUse = setup([lamp({}), plugin("ranking")])
        byUse.kernel.enter()
        await tick()
        await byUse.host.pick("Up")
        assert.deepEqual(byUse.host.labels(), ["Up", "Status", "Slow"])
    })

    it("takes keys while a command that stays is still running", async () => {
        const state = {}
        const { kernel, host } = setup([lamp(state, { order: "given" })])
        kernel.enter()
        await tick()
        await host.pick("Slow")
        assert.equal(host.visible, true)
        await host.pick("Up")
        assert.equal(state.ups, 1)
        state.finish()
        await tick()
        assert.equal(host.view.rows[0].description, "low 1 done")
    })

    it("waits for a command that another command runs from the open launcher", async () => {
        const state = {}
        const order = []
        const outer = (cl) => ({
            name: "outer",
            commands: [{ id: "outer.run", title: "Outer", after: "stay", run: async () => { await cl.executeCommand("lamp.slow"); order.push("after") } }],
            sources: { "outer.rows": { mode: "list", pickers: ["p"], rows: () => [{ label: "Outer", command: "outer.run" }] } },
        })
        const { kernel, host } = setup([lamp(state), outer])
        kernel.enter()
        await tick()
        await host.pick("Outer")
        assert.deepEqual(order, [])
        state.finish()
        await tick()
        assert.deepEqual(order, ["after"])
    })

    it("still waits for a command run by id", async () => {
        const state = {}
        const { kernel } = setup([lamp(state)])
        let returned = false
        kernel.executeCommand("lamp.slow").then(() => { returned = true })
        await tick()
        assert.equal(returned, false)
        state.finish()
        await tick()
        assert.equal(returned, true)
    })

    it("moves the highlight and accepts it by key", async () => {
        const state = {}
        const keybindings = [
            { key: "ctrl+n", command: "quickOpen.selectNext" }, { key: "ctrl+p", command: "quickOpen.selectPrevious" },
            { key: "ctrl+y", command: "quickOpen.accept" },
        ]
        const { kernel, host } = setup([lamp(state, { order: "given", keybindings })])
        kernel.enter()
        await tick()
        kernel.press("ctrl+p")
        assert.equal(host.view.selected, 2)
        kernel.press("ctrl+n")
        kernel.press("ctrl+n")
        assert.equal(host.view.selected, 1)
        assert.deepEqual(host.labels(), ["Status", "Up", "Slow"])
        kernel.press("ctrl+y")
        await tick()
        assert.equal(state.ups, 1)
    })

    it("lets the entry that is not global win while the launcher is open", async () => {
        const log = []
        const keys = () => ({
            name: "k", ...base,
            commands: [{ id: "k.inside", title: "Inside", after: "stay", run: () => log.push("inside") }],
            sources: { "k.rows": { mode: "list", pickers: ["p", "other"], rows: () => [{ label: "row" }] } },
            pickers: [{ name: "p" }, { name: "other" }],
            keybindings: [{ key: "f19", command: "k.inside" }, { key: "f19", command: "quickOpen", args: { picker: "other" }, global: true }],
        })
        const { kernel, host } = setup([keys])
        kernel.press("f19")
        await tick()
        assert.equal(host.visible, true)
        assert.deepEqual(log, [])
        kernel.press("f19")
        await tick()
        assert.deepEqual(log, ["inside"])
    })

    it("waits a source's delay before it searches, and searches once", async () => {
        const timers = []
        const calls = []
        const slow = () => ({
            name: "slow", ...base,
            sources: { "slow.search": { mode: "search", delay: 0.2, pickers: ["p"], rows: (query) => { calls.push(query); return query ? [{ label: `found ${query}` }] : [] } } },
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([slow], { services: { after: (seconds, fn) => timers.push([seconds, fn]) } })
        kernel.enter()
        await tick()
        for (const text of ["g", "gi", "git"]) await host.type(text)
        assert.deepEqual(calls, [""])
        assert.deepEqual(timers.map((timer) => timer[0]), [0.2, 0.2, 0.2])
        for (const [, fn] of timers) fn()
        await tick()
        assert.deepEqual(calls, ["", "git"])
        assert.deepEqual(host.labels(), ["found git"])
    })

    it("asks a confirmation that takes time to word", async () => {
        const log = []
        const sure = () => ({
            name: "sure", ...base,
            commands: [{ id: "sure.go", title: "Go", confirm: async () => { await tick(); return "Really?" }, run: () => log.push("go") }],
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([sure])
        kernel.executeCommand("sure.go")
        await tick()
        await tick()
        assert.equal(host.view.placeholder, "Really?")
        await host.pick("Yes")
        assert.deepEqual(log, ["go"])
    })

    it("refreshes a lower picker when a context key it read resolves late", async () => {
        let resolve
        const late = () => ({
            name: "late", ...base,
            commands: [{ id: "late.ask", title: "Ask", after: "stay", args: { x: { options: ["one"] } }, run: () => {} }],
            sources: { "late.rows": { mode: "list", pickers: ["p"], rows: (query, ctx) => [{ label: `page ${ctx.page ?? "?"}`, key: "page", command: "late.ask" }] } },
            pickers: [{ name: "p" }],
            context: { page: () => new Promise((done) => { resolve = done }) },
        })
        const { kernel, host } = setup([late])
        kernel.enter()
        await tick()
        await host.pick("page ?")
        resolve("home")
        await tick()
        await host.pick("one")
        assert.deepEqual(host.labels(), ["page home"])
    })
})

describe("preview", () => {
    const made = (settings = { "quickOpen.preview": true }) => {
        const drawn = []
        const shows = { doc: async ({ label }) => { if (label === "Bad") throw new Error("gone"); return { text: `in ${label}` } } }
        const docs = () => ({
            name: "docs", configurationDefaults: { "quickOpen.defaultPicker": "root" }, previews: shows, pickers: [{ name: "root", order: "given" }],
            sources: { "docs.rows": { mode: "list", pickers: ["root"], rows: () => [...["One", "Two", "Bad"].map((label) => ({ kind: "doc", id: label, label })), { kind: "other", id: "x", label: "Other" }] } },
        })
        const all = setup([docs], { settings: JSON.stringify(settings) })
        Object.assign(all.host.presenter, { preview: (content) => { drawn.push(content) } })
        const highlight = async (label) => { all.host.highlight(label); all.host.presenter.onHighlight(all.host.selected); await tick() }
        return { ...all, drawn, highlight }
    }

    it("shows the highlighted row, and nothing for one that has none or fails", async () => {
        const { kernel, drawn, highlight, problems } = made()
        assert.deepEqual(problems, [])
        kernel.enter()
        await tick()
        await highlight("One")
        await highlight("One")
        assert.deepEqual(drawn, [{ text: "in One" }])
        await highlight("Other")
        await highlight("Bad")
        assert.deepEqual(drawn.slice(1), [null, null])
    })

    it("drops one that comes after the highlight has moved on, or the launcher has closed", async () => {
        const { kernel, drawn, highlight } = made()
        kernel.enter()
        await tick()
        await Promise.all([highlight("One"), highlight("Two")])
        assert.deepEqual(drawn, [{ text: "in Two" }])
        const late = highlight("One")
        kernel.hide()
        await late
        assert.equal(drawn.length, 1)
    })

    it("is off as shipped", async () => {
        const { kernel, drawn, highlight } = made({})
        kernel.enter()
        await tick()
        await highlight("One")
        assert.deepEqual(drawn, [])
    })
})

describe("a plugin that needs a program", () => {
    const here = new Set()
    const made = (settings, keybindings) => {
        here.clear()
        /** @type {string[]} */
        const ran = []
        const tool = () => ({
            name: "tool", requires: ["toolInstalled"], context: { toolInstalled: { title: "Tool", instant: true, get: () => here.has("tool"), hint: "brew install tool" } }, pickers: [{ name: "tool", title: "Tool", prefix: "tool " }],
            commands: [{ id: "tool.go", title: "Go Fast", run: () => { ran.push("tool") } }, { id: "tool.on", title: "On This", args: { item: { kind: "x" } }, run: () => {} }],
        })
        const other = () => ({ name: "other", configurationDefaults: { "quickOpen.defaultPicker": "root" }, pickers: [{ name: "root", placeholder: "Search" }, { name: "palette", prefix: ">", sources: ["commands"] }], keybindings: [{ key: "cmd+k", command: "quickOpen.showActions" }], commands: [{ id: "other.go", title: "Let Things Go", run: () => { ran.push("other") } }, { id: "other.on", title: "Zoom", args: { item: { kind: "x" } }, run: () => {} }],
            sources: { "other.rows": { mode: "list", pickers: ["root"], rows: () => [{ kind: "x", id: "1", label: "X" }] } } })
        const all = setup([tool, other], { settings, keybindings })
        /** @type {string[]} */
        const alerts = []
        all.host.alert = (text) => alerts.push(text)
        const rows = () => all.host.view.rows.map((row) => row.description === undefined ? row.label : `${row.label} (${row.description})`)
        const open = async (query) => { all.kernel.hide(); all.kernel.enter({ query }); for (let i = 0; i < 5; i++) await tick(); return rows() }
        return Object.assign(all, { ran, alerts, rows, open })
    }

    it("has its commands last, whatever is typed, with what is missing", async () => {
        const { open, rows, host, kernel } = made()
        // "Go Fast" is the better match.
        assert.deepEqual(await open(">go"), ["Let Things Go", "Go Fast (Needs Tool)"])
        await open("")
        host.highlight("X")
        kernel.press("cmd+k")
        await tick()
        await tick()
        assert.deepEqual(rows(), ["Zoom", "On This (Needs Tool)"])
    })

    it("says what to install in place of running, by a pick or a key, until it is there", async () => {
        const { open, host, kernel, ran, alerts, problems } = made(undefined, '[{ "key": "ctrl+t", "command": "tool.go", "global": true }]')
        assert.deepEqual(problems, [])
        await open(">go")
        await host.pick("Go Fast")
        kernel.hide()
        kernel.press("ctrl+t")
        await tick()
        assert.deepEqual([ran, alerts], [[], Array(2).fill("This needs Tool: brew install tool")])
        here.add("tool")
        assert.deepEqual(await open(">go"), ["Go Fast (⌃T)", "Let Things Go"])
        await host.pick("Go Fast")
        assert.deepEqual(ran, ["tool"])
    })
})

describe("a plugin that ships switched off", () => {
    const quiet = () => ({ name: "quiet", displayName: "Quiet", configurationDefaults: { "quiet.enabled": false }, configuration: { size: { type: "number", default: 1 } }, commands: [{ id: "quiet.go", title: "Go", run: () => {} }] })

    it("is not loaded until the person switches it on", () => {
        const off = setup([quiet], { settings: '{ "quiet.size": 2 }' })
        assert.deepEqual(off.problems, [])
        assert.ok(!off.kernel.getCommands().some((each) => each.id === "quiet.go"))
        assert.equal(off.kernel.settingsSchema().properties["quiet.enabled"].default, false)
        const on = setup([quiet], { settings: '{ "quiet.enabled": true }' })
        assert.ok(on.kernel.getCommands().some((each) => each.id === "quiet.go"))
    })

    it("is named in the mistake about a key for it", () => {
        const { problems } = setup([quiet], { keybindings: '[{ "key": "ctrl+g", "command": "quiet.go", "global": true }]' })
        assert.deepEqual(problems.map((each) => each.message), ['ctrl+g: the plugin Quiet, with the command "quiet.go", is off'])
    })
})

describe("presenters", () => {
    // A second presenter, as small as the contract allows: it keeps what it was given.
    const second = (seen, broken = false) => {
        const presenter = {
            onQuery: null, onPick: null, onDismiss: null,
            show(view) { if (broken) throw new Error("no window"); seen.view = view; seen.visible = true },
            update(view) { seen.view = view },
            hide() { seen.visible = false },
            highlighted: () => seen.view?.selected ?? 0,
        }
        seen.presenter = presenter
        return presenter
    }
    const plugin = (presenter, name = "plain") => () => ({
        name: "p",
        configurationDefaults: { "quickOpen.defaultPicker": "p" },
        commands: [{ id: "p.go", title: "Go", after: "stay", run: () => {} }],
        sources: {
            "p.rows": { mode: "list", pickers: ["p"], rows: () => [
                { label: "Alpha", kind: "letter", id: "a", command: "p.go" }, { label: "Beta", kind: "letter", id: "b", keywords: ["alphabet"] },
            ] },
            "p.top": { mode: "list", pickers: ["p"], rows: () => [{ label: "Gamma", id: "g" }, { label: "Delta", id: "d" }] },
        },
        pickers: [{ name: "p", sections: [{ source: "p.top", title: "Top" }] }],
        presenters: { [name]: presenter },
    })

    it("gives the presenter the style of the settings, and shows what is wrong in it", async () => {
        const styleOf = async (style) => {
            const made = setup([plugin(second({}))], { settings: JSON.stringify({ "quickOpen.style": style }) })
            made.kernel.enter()
            await tick()
            return [made.host.view.style, made.problems.map((problem) => `${problem.source}: ${problem.message}`)]
        }
        const good = { borderColor: "#FF9500", selectionColor: "#0a84ff73", borderWidth: 0, cornerRadius: 18, textColor: "#FFFFFF" }
        assert.deepEqual(await styleOf(good), [good, []])
        assert.deepEqual(await styleOf({}), [undefined, []])
        const [style, problems] = await styleOf({ borderColor: "orange", backgroundColor: "#12345", textSize: 0, borderWidth: "2", cornerRadius: -1, colour: "#FF9500", textColor: "#FFFFFF" })
        assert.deepEqual(style, { textColor: "#FFFFFF", textSize: 0 })
        assert.deepEqual(problems.map((text) => text.split(";")[0]), [
            'settings.json: quickOpen.style.borderColor: must be a colour such as #FF9500 or #FF950080',
            'settings.json: quickOpen.style.backgroundColor: must be a colour such as #FF9500 or #FF950080',
            "settings.json: quickOpen.style.textSize: is now the setting \"chooser.textSize\"",
            "settings.json: quickOpen.style.borderWidth: must be number, not string",
            "settings.json: quickOpen.style.cornerRadius: is too small",
            'settings.json: quickOpen.style: there is no "colour"',
        ])
    })

    it("draws with the presenter the setting names, and takes its picks", async () => {
        const seen = {}
        const { kernel, host } = setup([plugin(second(seen))], { settings: '{ "quickOpen.presenter": "plain" }' })
        kernel.enter()
        await tick()
        assert.equal(host.visible, false)
        assert.deepEqual(seen.view.rows.map((row) => row.label), ["Gamma", "Delta", "Alpha", "Beta"])
        seen.presenter.onQuery("al")
        seen.presenter.onPick(0, [])
        await tick()
        assert.equal(kernel.isOpen(), true)
        seen.presenter.onDismiss("escape")
        await tick()
        assert.equal(seen.visible, false)
        assert.equal(kernel.isOpen(), false)
        assert.equal(seen.presenter.onPick, null)
    })

    // The built-in list, and tiles that one picker asks for.
    const both = (seen, more = {}, broken = false) => {
        const tiles = () => ({
            name: "t", keybindings: [{ key: "cmd+k", command: "quickOpen.showActions" }],
            configurationDefaults: { "quickOpen.defaultPicker": "home" },
            commands: [
                { id: "t.how", title: "How", args: { way: { options: ["fast", "slow"] } }, run: () => {} },
                { id: "t.sure", title: "Sure", confirm: "Really?", run: () => {} },
                { id: "t.find", title: "Find", args: { thing: { pick: "t.rows" } }, run: () => {} },
                { id: "t.name", title: "Name", args: { name: { text: true } }, run: () => {} },
            ],
            sources: { "t.rows": { mode: "list", pickers: ["tiles"], rows: () => [
                { label: "How", id: "h", command: "t.how", mnemonic: "h", repeat: true }, { label: "Sure", id: "s", command: "t.sure" },
                { label: "Find", id: "f", command: "t.find" }, { label: "Name", id: "n", command: "t.name" },
            ] } },
            pickers: [{ name: "home", textCommands: "fallback" }, { name: "tiles", prefix: "t ", presenter: "tiles", ...more }],
        })
        return setup([tiles], { services: { presenters: { tiles: second(seen, broken) } } })
    }

    it("draws one picker with the presenter it names, and what needs a field with the list", async () => {
        const seen = {}
        const { kernel, host } = both(seen)
        const drawn = () => [host.visible, Boolean(seen.visible)]
        for (const [row, query, onTiles] of [["How", "", true], ["Sure", "", true], ["Find", "", false], ["Name", "", false]]) {
            kernel.enter({ picker: "tiles", query })
            await tick()
            assert.deepEqual(drawn(), [false, true])
            assert.equal(host.presenter.onPick, null)
            seen.presenter.onPick(seen.view.rows.findIndex((each) => each.label === row), [])
            await tick()
            assert.deepEqual(drawn(), [!onTiles, onTiles], row)
            kernel.escape()
            await tick()
            assert.deepEqual(drawn(), [false, true])
            kernel.escape()
            await tick()
            assert.deepEqual([...drawn(), kernel.isOpen()], [false, false, false])
        }
    })

    it("goes on with the list when the picker's prefix is typed, and gives a row's key along", async () => {
        const seen = {}
        const { kernel, host } = both(seen)
        seen.presenter.keysOnly = true
        kernel.enter()
        await tick()
        await host.type("t ")
        assert.deepEqual([host.visible, seen.visible, host.labels()], [true, undefined, ["How", "Sure", "Find", "Name"]])
        assert.deepEqual(host.view.rows.map((row) => [row.mnemonic, row.repeat]).slice(0, 2), [["h", true], [undefined, undefined]])
    })

    it("changes to the presenter of a list whose prefix is typed when it takes text, and back", async () => {
        const seen = {}
        const { kernel, host } = both(seen)
        kernel.enter()
        await tick()
        await host.type("t ")
        assert.deepEqual([host.visible, seen.visible, seen.view.query, host.presenter.onQuery], [false, true, "t ", null])
        seen.presenter.onQuery("t na")
        assert.deepEqual([seen.view.query, seen.view.rows.map((row) => row.label)], ["t na", ["Name"]])
        seen.presenter.onQuery("t")
        assert.deepEqual([host.visible, seen.visible, host.view.query, seen.presenter.onQuery], [true, false, "t", null])
        kernel.escape()
        await tick()
        kernel.enter({ query: "t " })
        await tick()
        assert.deepEqual([host.visible, seen.visible], [false, true])
    })

    it("asks no question with a presenter for lists only, draws actions over it, and is no choice for the launcher", async () => {
        const seen = {}
        const { kernel, host } = both(seen)
        seen.presenter.listsOnly = true
        assert.ok(!kernel.settingsSchema().properties["quickOpen.presenter"].enum.includes("tiles"))
        for (const row of ["How", "Sure"]) {
            kernel.enter({ query: "t " })
            await tick()
            seen.presenter.onPick(seen.view.rows.findIndex((each) => each.label === row), [])
            await tick()
            assert.deepEqual([host.visible, seen.visible], [true, false], row)
            kernel.escape()
            await tick()
            assert.deepEqual([host.visible, seen.visible], [false, true], row)
            kernel.hide()
        }
        kernel.enter({ query: "t " })
        await tick()
        const list = seen.view
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual([seen.visible, seen.view.over === list], [true, true])
    })

    it("draws a picker with the list when its presenter breaks, and says which is missing", async () => {
        const made = both({}, {}, true)
        for (let i = 0; i < 2; i++) {
            made.kernel.enter({ picker: "tiles" })
            await tick()
            assert.equal(made.host.visible, true)
            await made.host.escape()
        }
        assert.deepEqual(made.kernel.getProblems().map((entry) => entry.message), ['the presenter "tiles" failed: no window'])
        // A shipped list may name one that is off; a person's own list may not.
        assert.deepEqual(both({}, { presenter: "gone" }).problems, [])
        const own = setup([demo()], { settings: '{ "pickers": { "mine": { "sources": ["commands"], "presenter": "gone" } } }' })
        assert.ok(own.problems.some((entry) => entry.message === 'there is no presenter "gone"'))
    })

    it("lets the escape key reach a presenter that has none of its own", async () => {
        const seen = {}
        const { kernel } = setup([plugin(second(seen))], { settings: '{ "quickOpen.presenter": "plain" }' })
        kernel.enter()
        await tick()
        kernel.escape()
        await tick()
        assert.equal(kernel.isOpen(), false)
    })

    it("gives a presenter the kind, the id, the section and the matched letters of a row", async () => {
        const seen = {}
        const { kernel } = setup([plugin(second(seen))], { settings: '{ "quickOpen.presenter": "plain" }' })
        kernel.enter()
        await tick()
        assert.deepEqual(seen.view.rows.map((row) => [row.label, row.kind, row.id, row.section]),
            [["Gamma", undefined, "g", "Top"], ["Delta", undefined, "d", "Top"], ["Alpha", "letter", "a", undefined], ["Beta", "letter", "b", undefined]])
        seen.presenter.onQuery("aph")
        const alpha = seen.view.rows.find((row) => row.label === "Alpha")
        assert.deepEqual(alpha.positions, [0, 2, 3])
        seen.presenter.onQuery("alph")
        // Beta matches by its keyword; none of the matched letters is in its label.
        assert.deepEqual(seen.view.rows.find((row) => row.label === "Beta").positions, [])
    })

    it("uses the host's presenter by default, and when the named one is missing or breaks", async () => {
        const plain = setup([plugin(second({}))])
        plain.kernel.enter()
        await tick()
        assert.equal(plain.host.visible, true)
        assert.deepEqual(plain.kernel.getProblems(), [])

        const missing = setup([plugin(second({}))], { settings: '{ "quickOpen.presenter": "none" }' })
        missing.kernel.enter()
        await tick()
        assert.equal(missing.host.visible, true)
        assert.match(missing.kernel.getProblems()[0].message, /^quickOpen.presenter: must be one of "", "plain"/)

        const broken = setup([plugin(second({}, true))], { settings: '{ "quickOpen.presenter": "plain" }' })
        broken.kernel.enter()
        await tick()
        assert.equal(broken.host.visible, true)
        assert.deepEqual(broken.host.labels(), ["Gamma", "Delta", "Alpha", "Beta"])
        assert.match(broken.kernel.getProblems()[0].message, /presenter "plain".*no window/)
        await broken.host.pick("Alpha")
        assert.equal(broken.kernel.isOpen(), true)
    })
})

describe("a plugin with an odd declaration", () => {
    const CASES = [
        [{ configuration: { x: null } }, "configuration, x: must be an object"], [{ configuration: "abc" }, '"configuration" must be an object'],
        [{ commands: [null] }, "commands, entry 1: must be an object"], [{ commands: {} }, '"commands" must be a list'],
        [{ sources: { "bad.x": null } }, "sources, bad.x: must be an object"], [{ pickers: [null] }, "pickers, entry 1: must be an object"],
        [{ pickers: {} }, '"pickers" must be a list'], [{ presenters: { a: null } }, "presenters, a: must be an object"],
        [{ commands: [{ id: "bad.go", title: 5, run() {} }] }, 'bad.go: "title" must be a text'], [{ pickers: [{ name: "p", prefix: 5 }] }, 'p: "prefix" must be a text'],
        [{ configurationDefaults: { "quickOpen.style": null } }, "configurationDefaults: quickOpen.style: must be object, not null"],
        [{ configuration: { x: { type: "array", default: "abc" } } }, "the default of bad.x: must be array, not string"],
        [{ get commands() { throw new Error("no") } }, "a plugin did not load: no"],
    ]
    for (const [declaration, message] of CASES) {
        it(`says "${message}" and loads the others`, () => {
            const { kernel, problems } = setup([() => Object.assign(Object.create(null, Object.getOwnPropertyDescriptors(declaration)), { name: "bad" }), demo()])
            assert.deepEqual(problems.map((each) => each.message).filter((each) => each === message), [message])
            assert.equal(kernel.setting("demo.greeting"), "hello")
            kernel.enter()
        })
    }
})

describe("review fixes", () => {
    const things = (more = {}) => () => ({
        name: "t",
        configurationDefaults: { "quickOpen.defaultPicker": "p" },
        commands: [{ id: "t.act", title: "Act", args: { target: { kind: "thing" } }, run: () => {} }],
        sources: {
            "t.rows": { mode: "list", pickers: ["p"], kinds: ["thing"], rows: () => [
                { label: "to other", key: "s", command: "quickOpen", args: { picker: "other", query: "in" } },
                { label: "thing", kind: "thing", id: "t" },
                { label: "plain", key: "plain" },
                { label: "hide", key: "h", command: "quickOpen.hide" },
            ] },
            "t.other": { mode: "list", pickers: ["other"], rows: () => [{ label: "in other", key: "o", command: "quickOpen.back" }, { label: "far", key: "f" }] },
        },
        pickers: [{ name: "p" }, { name: "other" }],
        ...more,
    })

    it("lets a picked row run the picker's own controls", async () => {
        const { kernel, host } = setup([things()])
        kernel.enter()
        await tick()
        await host.pick("to other")
        assert.deepEqual(host.labels(), ["in other"])
        assert.equal(host.view.query, "in")
        await host.pick("in other")
        assert.equal(kernel.isOpen(), false)
        kernel.enter()
        await tick()
        await host.pick("hide")
        assert.equal(kernel.isOpen(), false)
    })

    it("opens the actions of a picked row that has no command, when it has actions", async () => {
        const { kernel, host } = setup([things()])
        kernel.enter()
        await tick()
        await host.pick("thing")
        assert.deepEqual(host.labels(), ["Act"])
        assert.equal(host.view.placeholder, "Commands for thing")
        await host.escape()
        await host.pick("plain")
        // Nothing can be done with it, so the picker stays as it is.
        assert.deepEqual(host.labels().sort(), ["hide", "plain", "thing", "to other"])
        assert.equal(host.view.placeholder, "")
    })

    it("reports a field it does not know, with the place it is in", () => {
        const wrong = () => ({
            name: "w", surprise: 1,
            commands: [{ id: "w.go", title: "Go", afterwards: "stay", args: { x: { options: ["a"], choices: [] } }, run: () => {} }],
            sources: { "w.rows": { mode: "list", row: () => [], rows: () => [] } },
            pickers: [{ name: "w", orders: "given" }],
        })
        const { problems } = setup([wrong])
        assert.deepEqual(problems.map((entry) => entry.message), [
            'there is no field "surprise"', 'w.go: there is no field "afterwards"', 'w.go, argument x: there is no field "choices"',
            'the source "w.rows": there is no field "row"', 'the picker "w": there is no field "orders"',
        ])
        assert.equal(problems[0].source, "plugin w")
    })
})

describe("command icons", () => {
    it("draws a command's icon on its row in the palette, in the actions and as a text command", async () => {
        const iconed = () => ({
            name: "i",
            configurationDefaults: { "quickOpen.defaultPicker": "p" },
            commands: [
                { id: "i.act", title: "Act", icon: { symbol: "bolt" }, args: { target: { kind: "thing" } }, run: () => {} },
                { id: "i.plain", title: "Plain", run: () => {} },
                { id: "i.find", title: "Find ${query}", icon: { symbol: "magnifyingglass" }, prefix: "f ", args: { text: { text: true } }, run: () => {} },
            ],
            sources: { "i.rows": { mode: "list", pickers: ["p"], kinds: ["thing"], rows: () => [{ label: "thing", kind: "thing", id: "t" }] } },
            pickers: [{ name: "p", sources: ["commands"] }],
        })
        const { kernel, host, problems } = setup([iconed])
        assert.deepEqual(problems, [])
        kernel.enter()
        await tick()
        const icons = () => Object.fromEntries(host.view.rows.map((row) => [row.label, row.icon]))
        assert.deepEqual(icons(), { thing: undefined, Act: { symbol: "bolt" }, Plain: undefined, "Find …": { symbol: "magnifyingglass" } })
        await host.type("f x")
        assert.deepEqual(icons(), { "Find x": { symbol: "magnifyingglass" } })
        await host.type("")
        await host.pick("thing")
        assert.deepEqual(icons(), { Act: { symbol: "bolt" } })
    })
})

describe("icon themes", () => {
    const themed = (theme) => () => ({
        name: "t",
        configurationDefaults: { "quickOpen.defaultPicker": "p" },
        commands: [{ id: "t.go", title: "Go", icon: { symbol: "bolt" }, run: () => {} }],
        sources: { "t.rows": { mode: "list", pickers: ["p"], rows: () => [
            { label: "known", key: "k", icon: { symbol: "arrow.down" } }, { label: "other", key: "o", icon: { symbol: "star" } },
            { label: "app", key: "a", icon: { app: "com.apple.finder" } }, { label: "none", key: "n" },
        ] } },
        pickers: [{ name: "p", sources: ["commands"], order: "given" }],
        iconThemes: { letters: theme },
    })
    const letters = (icon) => icon.symbol === "arrow.down" ? { font: "letters", glyph: "D" } : icon.symbol === "bolt" ? { font: "letters", glyph: "B" } : undefined
    const icons = (host) => Object.fromEntries(host.view.rows.map((row) => [row.label, row.icon]))

    it("leaves icons as they are when no theme is chosen", async () => {
        const { kernel, host, problems } = setup([themed(letters)])
        assert.deepEqual(problems, [])
        kernel.enter()
        await tick()
        assert.deepEqual(icons(host).known, { symbol: "arrow.down" })
        assert.deepEqual(kernel.getProblems(), [])
    })

    it("forgets the theme of a plugin that was switched off", async () => {
        const other = () => ({ name: "o", configurationDefaults: { "quickOpen.defaultPicker": "q" }, sources: { "o.rows": { mode: "list", pickers: ["q"], rows: () => [{ label: "row", icon: { symbol: "arrow.down" } }] } }, pickers: [{ name: "q" }] })
        const { kernel, host } = setup([themed(letters), other], { settings: '{ "quickOpen.iconTheme": "letters" }' })
        kernel.start({ settings: '{ "quickOpen.iconTheme": "letters", "t.enabled": false }', keybindings: null })
        kernel.enter()
        await tick()
        assert.deepEqual(icons(host).row, { symbol: "arrow.down" })
        assert.match(kernel.getProblems()[0].message, /^quickOpen.iconTheme: must be one of ""/)
    })

    it("lets the chosen theme draw the icons it knows, with the icon it replaces as the fallback", async () => {
        const { kernel, host } = setup([themed(letters)], { settings: '{ "quickOpen.iconTheme": "letters" }' })
        kernel.enter()
        await tick()
        assert.deepEqual(icons(host), {
            known: { font: "letters", glyph: "D", fallback: { symbol: "arrow.down" } },
            other: { symbol: "star" }, app: { app: "com.apple.finder" }, none: undefined,
            Go: { font: "letters", glyph: "B", fallback: { symbol: "bolt" } },
        })
    })

    it("keeps the icons and shows a problem when the theme is missing or breaks", async () => {
        const missing = setup([themed(letters)], { settings: '{ "quickOpen.iconTheme": "nope" }' })
        missing.kernel.enter()
        await tick()
        assert.deepEqual(icons(missing.host).known, { symbol: "arrow.down" })
        assert.deepEqual(missing.kernel.getProblems().map((entry) => entry.message), ['quickOpen.iconTheme: must be one of "", "letters"'])
        missing.kernel.hide()
        missing.kernel.enter()
        await tick()
        assert.equal(missing.kernel.getProblems().length, 1)

        const broken = setup([themed(() => { throw new Error("bad table") })], { settings: '{ "quickOpen.iconTheme": "letters" }' })
        broken.kernel.enter()
        await tick()
        assert.deepEqual(icons(broken.host).known, { symbol: "arrow.down" })
        assert.deepEqual(broken.kernel.getProblems().map((entry) => entry.message), ['the icon theme "letters" failed: bad table'])
    })
})

describe("a command's prefix", () => {
    it("shows the text argument's placeholder in the field, or the title without its ${query}", async () => {
        const typed = () => ({
            name: "x",
            configurationDefaults: { "quickOpen.defaultPicker": "p" },
            commands: [
                { id: "x.a", title: "Install ${query}", prefix: "a ", args: { query: { text: true, placeholder: "Formula" } }, run: () => {} },
                { id: "x.b", title: "Find ${query}", prefix: "b ", args: { query: { text: true } }, run: () => {} },
            ],
            pickers: [{ name: "p" }],
        })
        const { kernel, host } = setup([typed])
        kernel.enter()
        await tick()
        await host.type("a ")
        assert.equal(host.view.placeholder, "Formula")
        await host.type("b ")
        assert.equal(host.view.placeholder, "Find …")
    })
})

describe("a command that takes an item and text", () => {
    it("shows its title in the actions with … for ${query}", async () => {
        const both = () => ({
            name: "y",
            configurationDefaults: { "quickOpen.defaultPicker": "p" },
            commands: [{ id: "y.find", title: "Find ${query} in it", args: { thing: { kind: "thing" }, query: { text: true } }, run: () => {} }],
            sources: { "y.rows": { mode: "list", kinds: ["thing"], pickers: ["p"], rows: () => [{ kind: "thing", label: "one" }] } },
            pickers: [{ name: "p" }],
            keybindings: [{ key: "cmd+k", command: "quickOpen.showActions" }],
        })
        const { kernel, host } = setup([both])
        kernel.enter()
        await tick()
        kernel.press("cmd+k")
        await tick()
        assert.deepEqual(host.labels(), ["Find … in it"])
    })
})

describe("a key made of several keys", () => {
    const KEYS = [
        { key: "Ctrl + Alt + K m p", command: "m.play", global: true },
        { key: "ctrl+alt+k m n", command: "m.next", global: true },
        { key: "ctrl+alt+k L", command: "quickOpen", args: { picker: "root" }, global: true },
        { key: "ctrl+alt+k q", command: "quickOpen", args: { query: "f " }, global: true },
        { key: "ctrl+alt+k t", command: "m.on", when: "!on", global: true },
        { key: "ctrl+alt+k t", command: "m.off", when: "on", global: true },
        { key: "ctrl+alt+k v", command: "m.volume", args: { by: 2 }, global: true },
    ]
    function guide(entries = KEYS, settings = {}) {
        const log = []
        const made = setup([(cl) => (cl.setContext("on", false), {
            name: "m", configurationDefaults: { "quickOpen.guidePresenter": "keyPanel" },
            commands: [
                { id: "m.play", title: "Play/Pause", icon: { symbol: "play" }, run: () => { log.push("play") } },
                { id: "m.next", title: "Next", run: () => { log.push("next") } },
                { id: "m.volume", title: "Volume", args: { by: { options: [1, 2] } }, run: ({ by }) => { log.push(by) } },
                { id: "m.on", title: "On", after: "stay", run: () => { cl.setContext("on", true) } },
                { id: "m.off", title: "Off", run: () => {} },
            ],
            pickers: [{ name: "root", title: "Everything", sources: ["commands"] }, { name: "f", title: "Files", prefix: "f " }],
        })], { settings: JSON.stringify({ "quickOpen.defaultPicker": "root", ...settings }), keybindings: JSON.stringify(entries) })
        const panel = made.host.presenters.keyPanel
        const labels = () => panel.view?.rows.map((row) => `${row.mnemonic} ${row.label}`)
        const press = async (letter) => { panel.onPick(panel.view.rows.findIndex((row) => row.mnemonic === letter), []); await tick() }
        return Object.assign(made, { log, panel, labels, press })
    }

    it("binds the first key, and shows what can follow it, by name", async () => {
        const { kernel, host, labels, panel, problems } = guide()
        assert.deepEqual(problems, [])
        assert.deepEqual(kernel.chords(), { global: ["ctrl+alt+k"], open: [], taps: [], field: [] })
        assert.equal(kernel.press("ctrl+alt+k"), true)
        await tick()
        assert.equal(host.visible, false)
        assert.equal(panel.view.placeholder, "⌃⌥K")
        assert.deepEqual(labels(), ["m Play/Pause, Next…", "l Everything", "q Files", "t On", "v Volume"])
    })

    it("runs the command at the last key, with its arguments, and goes back a key with escape", async () => {
        const { kernel, labels, panel, press, log } = guide()
        kernel.press("ctrl+alt+k")
        await tick()
        await press("m")
        assert.equal(panel.view.placeholder, "⌃⌥K M")
        assert.deepEqual(labels(), ["p Play/Pause", "n Next"])
        kernel.escape()
        await tick()
        assert.equal(labels().length, 5)
        await press("m")
        await press("n")
        assert.equal(kernel.isOpen(), false)
        kernel.press("ctrl+alt+k")
        await tick()
        await press("v")
        assert.deepEqual(log, ["next", 2])
    })

    it("opens a picker, also from an open launcher", async () => {
        const { kernel, host, panel, press } = guide()
        kernel.enter()
        await tick()
        assert.equal(kernel.press("ctrl+alt+k"), true)
        await tick()
        assert.equal(host.visible, false)
        await press("l")
        assert.deepEqual([panel.view, host.visible, host.view.rows.length], [null, true, 5])
    })

    it("reads only letters and digits after the first key, and only for every app", () => {
        const { problems, kernel } = guide([
            { key: "ctrl+k cmd+p", command: "m.play", global: true }, { key: "ctrl+k p", command: "m.play" }, { key: "k p", command: "m.play", global: true },
            { key: "ctrl+f", command: "m.next", global: true }, { key: "ctrl+f p", command: "m.play", global: true }, { key: "ctrl+f1 p", command: "m.play", global: true },
        ])
        assert.deepEqual(problems.map((entry) => entry.message), [
            'entry 1 (m.play): the key "ctrl+k cmd+p" does not read: after the first key only single letters or digits can follow, such as "ctrl+k s"',
            'entry 2 (m.play): several keys in a row need "global": true',
            "entry 3 (m.play): k is a key the search field needs",
            "ctrl+f p: ctrl+f already runs m.next",
        ])
        assert.equal(kernel.press("ctrl+k"), false)
    })

    it("names a group of keys as the settings say, and waits before it is drawn", async () => {
        const { kernel, labels, panel, press, problems } = guide(KEYS, { "quickOpen.keyGroups": { "alt+ctrl+K M": { title: "Media", icon: { symbol: "play" } } } })
        assert.deepEqual(problems, [])
        kernel.press("ctrl+alt+k")
        await tick()
        assert.equal(labels()[0], "m Media")
        assert.deepEqual(panel.view.rows[0].icon, { symbol: "play" })
        assert.equal(panel.view.delay, 0.2)
        await press("m")
        assert.equal(panel.view.placeholder, "Media")
        const off = guide(KEYS, { "quickOpen.guideDelay": 0 })
        off.kernel.press("ctrl+alt+k")
        await tick()
        assert.equal("delay" in off.panel.view, false)
    })

    it("says which name belongs to no key, and which has no title", () => {
        const group = { title: "x" }
        const { problems } = guide(KEYS, { "quickOpen.keyGroups": { "ctrl+alt+k z": group, "ctrl+alt+k": group, "a b c+": group, "ctrl+alt+k m": "Media" } })
        assert.deepEqual(problems.map((entry) => entry.message), [
            "quickOpen.keyGroups.ctrl+alt+k m: must be object, not string",
            'quickOpen.keyGroups: no key goes on from "ctrl+alt+k z"', 'quickOpen.keyGroups: no key goes on from "ctrl+alt+k"',
            'quickOpen.keyGroups: no key goes on from "a b c+"',
        ])
    })

    it("tells the presenter what a pick leads to: more rows, or the same ones", async () => {
        const { kernel, panel } = guide()
        kernel.press("ctrl+alt+k")
        await tick()
        assert.deepEqual(panel.view.rows.map((row) => [row.mnemonic, row.next]), [["m", "level"], ["l", "level"], ["q", "level"], ["t", "stay"], ["v", undefined]])
    })

    it("can be removed, and is shown by the presenter the setting names", async () => {
        const { kernel, labels } = guide([...KEYS, { key: "ctrl+alt+k m p", command: "-m.play" }], { "quickOpen.guidePresenter": "gone" })
        kernel.press("ctrl+alt+k")
        await tick()
        assert.equal(labels().length, 5)
        assert.match(kernel.getProblems().map((entry) => entry.message).join("\n"), /^quickOpen.guidePresenter: must be one of [^\n]*$/)
    })
})

describe("a picker that names its commands", () => {
    function view(entries, more = {}) {
        const log = []
        const made = setup([(cl) => ({
            name: "m",
            commands: [
                { id: "m.play", title: "Play/Pause", category: "Media", icon: { symbol: "play" }, run: () => { log.push("play") } },
                { id: "m.volume", title: "Volume…", args: { by: { options: [1, -1] } }, run: ({ by }) => { log.push(by) } },
                { id: "m.off", title: "Off", when: "on", run: () => { log.push("off"); cl.setContext("on", false) } },
                { id: "m.on", title: "On", when: "!on", after: "stay", run: () => { log.push("on"); cl.setContext("on", true) } },
            ],
            keybindings: [{ key: "cmd+p", command: "m.play" }],
        })], { settings: JSON.stringify({ "quickOpen.defaultPicker": "media", pickers: { media: { commands: entries, ...more } } }) })
        return Object.assign(made, { log })
    }

    it("shows them in the order written, by their own name and icon or the entry's", async () => {
        const { kernel, host } = view(["m.volume", "m.play", { command: "m.volume", title: "Louder", args: { by: 1 }, icon: { symbol: "plus" }, mnemonic: "k", repeat: true }])
        for (let i = 0; i < 2; i++) {
            kernel.enter()
            await tick()
            assert.deepEqual(host.view.rows.map((row) => [row.label, row.icon?.symbol, row.description, row.mnemonic, row.repeat]), [
                ["Volume…", undefined, undefined, undefined, undefined], ["Play/Pause", "play", "⌘P", undefined, undefined], ["Louder", "plus", undefined, "k", true],
            ])
            await host.pick("Play/Pause")
        }
    })

    it("runs one with the entry's arguments, and closes or stays as the entry or the command says", async () => {
        const { kernel, host, log } = view([{ command: "m.volume", title: "Louder", args: { by: 1 }, after: "stay" }, "m.play"])
        kernel.enter()
        await tick()
        await host.pick("Louder")
        await host.pick("Louder")
        assert.equal(kernel.isOpen(), true)
        await host.pick("Play/Pause")
        assert.equal(kernel.isOpen(), false)
        assert.deepEqual(log, [1, 1, "play"])
    })

    it("offers a command only while its when clause holds", async () => {
        const { kernel, host } = view(["m.on", "m.off"])
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["On"])
        await host.pick("On")
        assert.deepEqual(host.labels(), ["Off"])
    })

    it("says when two entries have the same key, but not for commands that are there in turn", () => {
        const { problems } = view([{ command: "m.play", mnemonic: "p" }, { picker: "media", mnemonic: "P" }, { command: "m.on", mnemonic: "o" }, { command: "m.off", mnemonic: "o" }])
        assert.deepEqual(problems.map((entry) => entry.message), ['m.play and media have the same key "p"'])
    })

    it("names a picker or a field there is not", () => {
        const { problems } = view([{ picker: "gone" }, { picker: "media", to: 1 }])
        assert.deepEqual(problems.map((entry) => entry.message), ['there is no picker "gone"', 'media: there is no field "to"'])
    })

    it("says which command or field there is not, and shows the rest", async () => {
        const { kernel, host, problems } = view(["m.gone", null, { command: "m.play", colour: "red" }])
        assert.deepEqual(problems.map((entry) => entry.message), ['there is no command "m.gone"', 'there is no command "undefined"', 'm.play: there is no field "colour"'])
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["Play/Pause"])
    })
})

describe("what a plugin can learn about the launcher", () => {
    // A plugin that keeps its `cl` and every pick, beside one it watches.
    function watched(more = {}, options) {
        const picks = []
        const got = {}
        const watcher = (cl) => { got.cl = cl; return { name: "watcher", picked: (pick) => { picks.push(pick) } } }
        const other = (cl) => ({
            name: "z",
            configuration: { size: { type: "number", default: 3, description: "How big." } },
            configurationDefaults: { "quickOpen.defaultPicker": "p" },
            commands: [
                { id: "z.go", title: "Go", args: { thing: { kind: "thing" }, how: { options: ["fast", "slow"] } }, run: (args) => { args.how = "changed" } },
                { id: "z.outer", title: "Outer", run: () => cl.executeCommand("z.inner") },
                { id: "z.inner", run: () => {} },
                { id: "z.find", title: "Find ${query}", args: { query: { text: true } }, run: () => {} },
            ],
            sources: { "z.rows": { mode: "list", kinds: ["thing"], pickers: ["p"], rows: () => [{ kind: "thing", id: "one", label: "one", command: "z.go" }] } },
            pickers: [{ name: "p", sources: ["commands"], textCommands: "fallback" }],
            keybindings: [{ key: "cmd+i", command: "z.inner" }],
            ...more,
        })
        return { ...setup([watcher, other], options), picks, got }
    }

    it("tells of a picked command with every answer, before the command can change them", async () => {
        const { kernel, host, picks } = watched()
        kernel.enter()
        await tick()
        await host.pick("one")
        assert.deepEqual(picks, [])
        await host.pick("slow")
        assert.deepEqual(picks.map(({ command, args, row }) => [command, args.thing.id, args.how, row.label]), [["z.go", "one", "slow", "one"]])
    })

    it("tells of typed text, and not of keys or of commands that commands run", async () => {
        const { kernel, host, picks } = watched()
        kernel.enter()
        await tick()
        await host.type("zzqq")
        await host.pick("Find zzqq")
        kernel.enter()
        await tick()
        await host.pick("Outer")
        kernel.enter()
        await tick()
        kernel.press("cmd+i")
        await tick()
        await kernel.executeCommand("z.inner")
        assert.deepEqual(picks.map((pick) => [pick.command, pick.args]), [["z.find", { query: "zzqq" }], ["z.outer", {}]])
    })

    it("runs the command when a plugin fails to hear of it", async () => {
        const { kernel, host } = watched({ picked: () => { throw new Error("deaf") } })
        kernel.enter()
        await tick()
        await host.pick("Outer")
        assert.deepEqual(host.alerts, [])
        assert.deepEqual(host.logs, ["error: z: picked: deaf"])
    })

    it("lists every setting with its value and whether settings.json sets it", () => {
        const { got } = watched({}, { settings: '{ "z.size": 5, "watcher.enabled": true }' })
        const all = got.cl.getConfiguration()
        assert.deepEqual(all.find((entry) => entry.key === "z.size"), { key: "z.size", value: 5, modified: true, type: "number", default: 3, description: "How big." })
        assert.equal(all.find((entry) => entry.key === "z.enabled").modified, false)
        assert.equal(all.find((entry) => entry.key === "quickOpen.defaultPicker").value, "p")
        assert.deepEqual(all.map((entry) => entry.key), all.map((entry) => entry.key).toSorted((a, b) => a.localeCompare(b)))
    })

    it("names the context keys, without those of a row", () => {
        const { got } = watched({ context: { front: () => "a", ofRow: { item: true, get: () => 1 } } })
        got.cl.setContext("mode", "b")
        assert.deepEqual(got.cl.getContextKeys(), ["front", "mode"])
    })

    it("times each source and context key until its answer is there", async () => {
        const made = watched({
            context: { slow: async () => { await tick(); made.host.time += 40; return 1 } },
            sources: { "z.rows": { mode: "list", pickers: ["p"], rows: (query, ctx) => { made.host.time += 7; return ctx.slow ? [{ label: "one" }] : [] } } },
        })
        made.kernel.enter()
        for (let i = 0; i < 4; i++) await tick()
        const figures = Object.fromEntries(made.got.cl.getPerformance().map((entry) => [entry.name, entry]))
        assert.deepEqual(figures["source z.rows"], { name: "source z.rows", count: 2, total: 14, max: 7, last: 7, median: 7, p90: 7 })
        assert.ok(figures["context key slow"].last >= 40)
        assert.equal(made.got.cl.getPerformance()[0].name, "context key slow")
        made.got.cl.resetPerformance()
        assert.deepEqual(made.got.cl.getPerformance(), [])
    })

    it("works out the figures from the latest hundred times", () => {
        const store = require("../CommandLayer.spoon2/core/performance.js").create()
        store.add("a", 1000)
        for (let i = 1; i <= 100; i++) store.add("a", i)
        assert.deepEqual(store.timings(), [{ name: "a", count: 101, total: 6050, max: 1000, last: 100, median: 50, p90: 90 }])
    })

    it("lets only the chosen levels reach the console", () => {
        const { host, got: { cl } } = watched()
        const both = () => { host.logs.length = 0; cl.log("error", "e"); cl.log("info", "i"); return host.logs.length }
        assert.equal(both(), 2)
        for (const [level, count] of [["error", 1], ["loud", 1], ["off", 0], ["info", 2]]) {
            cl.setLogLevel(level)
            assert.equal(both(), count, level)
        }
        assert.deepEqual([cl.getLogLevels(), cl.getLogLevel()], [["off", "error", "info"], "info"])
    })
})

describe("a list without a source", () => {
    const source = (name) => () => ({ name, sources: { [name]: { mode: "list", pickers: ["root"], rows: () => [{ kind: "x", id: name, label: name }] } } })
    const root = () => ({ name: "base", pickers: [{ name: "root" }] })
    const start = (settings) => setup([root, source("one"), source("two")], { settings: JSON.stringify({ "quickOpen.defaultPicker": "root", ...settings }) })

    it("shows the others", async () => {
        const { kernel, host, problems } = start({ pickers: { root: { without: ["one"] } } })
        assert.deepEqual(problems, [])
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["two"])
    })

    it("leaves out a command and a list, in a list and in a view", async () => {
        const parts = () => ({
            name: "p", commands: ["a", "b"].map((id) => ({ id: `p.${id}`, title: id, run() {} })),
            sources: { "p.rows": { mode: "list", pickers: ["root"], rows: () => [{ label: "a", key: "a", command: "p.a" }, { label: "b", key: "b", command: "p.b" }, { label: "sub", key: "s", picker: "p.sub" }] } },
            pickers: [{ name: "p.sub", title: "sub" }, { name: "p.view", title: "view", commands: ["p.a", "p.b", { picker: "p.sub" }] }],
        })
        const shown = async (picker, without) => {
            const { kernel, host, problems } = setup([root, parts], { settings: JSON.stringify({ "quickOpen.defaultPicker": "root", pickers: { [picker]: { without } } }) })
            assert.deepEqual(problems, [])
            kernel.enter({ picker })
            await tick()
            return host.labels()
        }
        assert.deepEqual(await shown("root", ["p.a", "p.sub"]), ["b"])
        assert.deepEqual(await shown("p.view", ["p.a", "p.sub"]), ["b"])
    })

    it("checks the fields a person sets, and describes them in the schema", () => {
        const made = start({ pickers: { root: { order: "sideways", colour: "red", title: "Mine", enabled: true } } })
        assert.deepEqual(made.problems.map((problem) => problem.message), [
            'pickers.root.order: must be one of "use", "given"',
            made.problems[1].message,
        ])
        assert.match(made.problems[1].message, /^pickers.root: there is no "colour"; there are prefix, /)
        const { properties, definitions } = made.kernel.settingsSchema()
        assert.deepEqual(properties.pickers.properties.root, { description: "Mine", $ref: "#/definitions/pickers" })
        assert.deepEqual(definitions.pickers.properties.sources.items.enum, ["commands", "one", "two"])
        assert.deepEqual(definitions.pickers.properties.sections.items.properties.source.enum, ["commands", "one", "two"])
    })

    it("says nothing about what belongs to a plugin that is off", () => {
        assert.deepEqual(start({ "one.enabled": false, pickers: { root: { without: ["one"] } } }).problems, [])
    })

    it("names a source that does not exist, and a section that is not in the list", () => {
        assert.match(start({ pickers: { root: { without: ["three"] } } }).problems[0].message, /no source, command or list "three"/)
        assert.match(start({ pickers: { root: { without: ["one"], sections: [{ source: "one" }] } } }).problems[0].message, /sections: "one" is not a source of this list/)
    })
})

describe("runCommands", () => {
    function steps(commands, keybindings) {
        const ran = []
        const plugin = () => ({
            name: "s", commands: [
                { id: "s.one", run: async (args) => { await tick(); ran.push(["one", args]) } }, { id: "s.two", run: (args) => { ran.push(["two", args]) } },
                { id: "s.throws", run() { throw new Error("no") } }, { id: "s.fails", run: () => ({ code: 2 }) },
                { id: "s.asks", args: { it: { options: ["a"] } }, run: ({ it }) => { ran.push(["asks", it]) } },
            ],
        })
        const made = setup([plugin], { keybindings })
        const run = async () => { const done = made.kernel.executeCommand("runCommands", { commands }); for (let i = 0; i < 6; i++) await tick(); return done }
        return { ...made, ran, run }
    }

    it("runs them one after the other, with their arguments", async () => {
        const made = steps(["s.one", { command: "s.two", args: { a: 1 } }])
        await made.run()
        assert.deepEqual(made.ran, [["one", {}], ["two", { a: 1 }]])
    })

    for (const id of ["s.throws", "s.fails", "s.none"]) {
        it(`stops at ${id}`, async () => {
            const made = steps(["s.one", id, "s.two"])
            await made.run()
            assert.deepEqual(made.ran.map(([name]) => name), ["one"])
        })
    }

    it("stops when a question is left", async () => {
        const made = steps(["s.asks", "s.two"])
        made.run()
        for (let i = 0; i < 4; i++) await tick()
        await made.host.escape()
        for (let i = 0; i < 4; i++) await tick()
        assert.deepEqual(made.ran, [])
    })

    describe("the item that a command returns", () => {
        const PHOTO = { kind: "photo", id: "new", label: "new", isSmall: true }
        async function sequence(commands, returned = PHOTO) {
            const ran = []
            const take = (name) => (args) => { ran.push([name, args.it?.id ?? args.it]) }
            const { kernel, host } = setup([() => ({
                name: "s", context: { front: () => ({ kind: "photo", id: "front", label: "front", isSmall: true }) },
                commands: [
                    { id: "s.make", run: () => returned },
                    { id: "s.send", args: { it: { kind: "photo", current: "front" } }, run: take("send") },
                    { id: "s.large", title: "Large", args: { it: { kind: "photo", when: "!isSmall", current: "front" } }, run: take("large") },
                    { id: "s.read", args: { it: { kind: "text", optional: true } }, run: take("read") },
                    { id: "s.last", run: take("last") },
                ],
            })])
            kernel.executeCommand("runCommands", { commands })
            for (let i = 0; i < 20; i++) await tick()
            return { ran, alerts: host.alerts }
        }

        it("goes to the next command, which takes it by its kind", async () => {
            assert.deepEqual((await sequence(["s.make", "s.send"])).ran, [["send", "new"]])
        })

        it("leaves an argument that the step names, and a command that takes another kind", async () => {
            assert.deepEqual((await sequence(["s.make", { command: "s.send", args: { it: "mine" } }])).ran, [["send", "mine"]])
            assert.deepEqual((await sequence(["s.make", "s.read"])).ran, [["read", undefined]])
        })

        it("goes to the next one only", async () => {
            assert.deepEqual((await sequence(["s.make", "s.last", "s.send"])).ran, [["last", undefined], ["send", "front"]])
        })

        it("stops when the command cannot use it, and takes nothing in its place", async () => {
            assert.deepEqual(await sequence(["s.make", "s.large", "s.last"]), { ran: [], alerts: ["Large does not work on new now"] })
        })

        it("is no item without a kind", async () => {
            for (const value of [["a"], "photo", { id: "new" }, null]) assert.deepEqual((await sequence(["s.make", "s.send"], value)).ran, [["send", "front"]])
        })
    })

    it("names a command of a keybinding that does not exist", () => {
        const made = steps([], JSON.stringify([{ key: "cmd+j", command: "runCommands", args: { commands: ["s.one", { command: "s.gone" }] } }]))
        assert.deepEqual(made.problems.map((each) => each.message), ['cmd+j: there is no command "s.gone"'])
    })
})

describe("selecting several rows", () => {
    async function world({ settings = {}, keybindings = [] } = {}) {
        const ran = []
        const take = (name) => (args) => { ran.push([name, Object.fromEntries(Object.entries(args).map(([key, value]) => [key, Array.isArray(value) ? value.map((each) => each.id ?? each) : value?.id ?? value]))]) }
        const many = { kind: ["file", "folder"], canPickMany: true }
        const made = setup([plugin("workbench"), () => ({
            name: "s", commands: [
                { id: "s.open", title: "Open", args: { target: { kind: ["file", "folder"] } }, run: take("open") },
                { id: "s.copy", title: "Copy", args: { target: many }, run: take("copy") },
                { id: "s.print", title: "Print", args: { target: { ...many, kind: "file" } }, run: take("print") },
                { id: "s.whole", title: "Whole", when: "!broken", args: { target: many }, run: take("whole") },
                { id: "s.move", title: "Move", args: { target: many, to: { options: ["x", "y"] } }, confirm: ({ target }) => `Move ${target.length}?`, run: take("move") },
                { id: "s.tag", title: "Tag", args: { target: { ...many, current: "here" }, tags: { options: ["red", "blue", "green"], canPickMany: true, empty: "None" } }, run: take("tag") },
                { id: "s.stay", after: "stay", args: { target: many }, run: take("stay") },
                { id: "s.ping", after: "stay", run: take("ping") },
                { id: "s.maybe", title: "Maybe", args: { target: { ...many, optional: true } }, run: take("maybe") },
            ],
            sources: { "s.rows": { mode: "list", pickers: ["root"], kinds: ["file", "folder"], rows: () => [
                { kind: "file", id: "a", label: "Alpha", command: "s.open" }, { kind: "file", id: "b", label: "Beta", command: "s.open", description: "old" },
                { kind: "folder", id: "c", label: "Gamma", command: "s.open" }, { kind: "file", id: "d", label: "Delta", command: "s.open", broken: true },
                { kind: "site", id: "e", label: "Epsilon" },
            ] } },
            context: { broken: { item: true, get: (ctx, item) => Boolean(item?.broken) }, here: () => ({ kind: "file", id: "here", label: "Here" }) },
        })], { settings: JSON.stringify(settings), keybindings: JSON.stringify(keybindings) })
        assert.deepEqual(made.problems, [])
        made.kernel.enter()
        await tick()
        // As a person does it: into the mode if one is not in it yet, and return on each row.
        const mark = async (...labels) => {
            if (!made.host.view.rows.some(({ picked }) => picked !== undefined)) made.kernel.press("shift+cmd+s")
            for (const label of labels) await made.host.pick(label)
        }
        const press = async (key) => { made.kernel.press(key); await tick() }
        const marked = () => made.host.view.rows.filter((row) => row.picked).map((row) => row.label)
        return { ...made, ran, mark, press, marked }
    }

    it("gives each row a checkbox, which return ticks and clears, and escape ends it", async () => {
        const { host, ran, mark, press, marked, kernel } = await world()
        const boxes = () => host.view.rows.map(({ picked }) => picked)
        assert.ok(boxes().every((box) => box === undefined))
        await press("shift+cmd+s")
        assert.ok(boxes().every((box) => box === false))
        await host.type("alp")
        await host.pick("Alpha")
        assert.deepEqual([marked(), host.labels()[host.selected], host.view.query, host.visible, ran], [["Alpha"], "Alpha", "alp", true, []])
        await mark("Alpha")
        assert.deepEqual(marked(), [])
        await mark("Alpha")
        await host.escape()
        assert.deepEqual([boxes().every((box) => box === undefined), host.view.query, kernel.isOpen()], [true, "alp", true])
        await press("shift+cmd+s")
        assert.deepEqual(marked(), [], "what was selected is forgotten")
        await press("shift+cmd+s")
        assert.ok(boxes().every((box) => box === undefined), "the same key ends it")
        await host.pick("Alpha")
        assert.deepEqual(ran, [["open", { target: "a" }]])
    })

    it("selects every row that is shown and can be selected, beside what was selected before", async () => {
        const { host, press, marked, mark, ran } = await world()
        await press("shift+cmd+a")
        assert.deepEqual(marked(), ["Alpha", "Beta", "Gamma", "Delta"])
        await press("shift+cmd+s")
        await mark("Gamma")
        await host.type("eta")
        await press("shift+cmd+a")
        await press("shift+cmd+a")
        await host.type("")
        assert.deepEqual(marked(), ["Beta", "Gamma"])
        await press("cmd+k")
        await press("shift+cmd+a")
        await host.pick("Copy")
        assert.deepEqual(ran, [["copy", { target: ["c", "b"] }]])
    })

    it("says so when none of the rows can be selected", async () => {
        const { host, press } = await world()
        await host.type("eps")
        await press("shift+cmd+a")
        assert.deepEqual([host.alerts, host.view.rows[0].picked], [["No command takes several of these"], undefined])
    })

    it("selects every answer of a question that takes several", async () => {
        const { host, press, ran, kernel } = await world()
        kernel.executeCommand("s.tag")
        await tick()
        await press("shift+cmd+a")
        await host.pick("red")
        assert.deepEqual(ran, [["tag", { target: ["here"], tags: ["red", "blue", "green"] }]])
    })

    it("ends with the launcher when one clicks elsewhere", async () => {
        const { host, mark, kernel } = await world()
        await mark("Alpha")
        await host.away()
        assert.equal(kernel.isOpen(), false)
    })

    it("begins from the actions of a row, where one can select it, and not in a list of actions", async () => {
        const { host, press, marked, kernel } = await world()
        host.highlight("Epsilon")
        await press("cmd+k")
        assert.ok(!host.labels().includes("Select Several"))
        await host.escape()
        host.highlight("Beta")
        await press("cmd+k")
        await host.pick("Select Several")
        assert.deepEqual([host.labels()[host.selected], marked(), host.view.rows[0].picked], ["Beta", [], false])
        await press("cmd+k")
        assert.ok(!host.labels().includes("Select Several"), "it is on already")
        await press("shift+cmd+s")
        assert.deepEqual([kernel.isOpen(), host.view.rows[0].picked], [true, undefined])
    })

    it("lets a presenter with checkboxes stay open, and gives it no ✓", async () => {
        const { host, mark, press } = await world()
        await press("shift+cmd+s")
        Object.assign(host.presenter, { drawsChecks: true })
        const { shows } = host
        await mark("Beta")
        const beta = host.view.rows.find((row) => row.label === "Beta")
        assert.deepEqual([host.shows, beta.picked, beta.description], [shows, true, "old"])
    })

    it("runs the key of return with a modifier on all of them", async () => {
        const { host, ran, mark } = await world({ keybindings: [{ key: "cmd+enter", command: "s.copy" }] })
        await mark("Alpha", "Beta")
        await host.pick("Gamma", ["cmd"])
        assert.deepEqual(ran, [["copy", { target: ["a", "b"] }]])
    })

    it("says in when clauses that it is on", async () => {
        const { host, ran, press } = await world({ keybindings: [{ key: "ctrl+c", command: "s.copy", when: "isSelecting" }] })
        host.highlight("Alpha")
        await press("ctrl+c")
        assert.deepEqual(ran, [])
        await press("shift+cmd+s")
        await press("ctrl+c")
        assert.deepEqual(ran, [["copy", { target: ["a"] }]])
    })

    it("has a command that selects the row and goes on to the next, and begins the mode", async () => {
        const { host, mark, press, marked } = await world({ keybindings: [{ key: "ctrl+m", command: "quickOpen.toggleSelection" }] })
        const alpha = () => host.view.rows.find((row) => row.label === "Alpha")
        host.highlight("Alpha")
        const next = host.labels()[host.selected + 1]
        await press("ctrl+m")
        assert.deepEqual([marked(), host.labels()[host.selected]], [["Alpha"], next])
        assert.equal(alpha().description, "✓")
        await mark("Alpha")
        assert.deepEqual(marked(), [])
        assert.equal(alpha().description, undefined)
    })

    it("stays on the last row, and keeps the description beside the mark", async () => {
        const { host, mark, press } = await world({ keybindings: [{ key: "ctrl+m", command: "quickOpen.toggleSelection" }] })
        const last = host.labels().at(-1)
        await press("shift+cmd+s")
        host.highlight(last)
        await press("ctrl+m")
        assert.equal(host.labels()[host.selected], last)
        await mark("Beta")
        assert.equal(host.view.rows.find((row) => row.label === "Beta").description, "✓  old")
    })

    it("offers only what takes each of them, and gives them as a list in the order they were selected", async () => {
        const { host, ran, mark, press, kernel } = await world()
        await mark("Gamma", "Alpha")
        await press("cmd+k")
        assert.equal(host.view.placeholder, "Commands for 2 items")
        assert.deepEqual(host.labels().sort(), ["Copy", "Maybe", "Move", "Tag", "Whole"])
        await host.pick("Copy")
        assert.deepEqual(ran, [["copy", { target: ["c", "a"] }]])
        assert.equal(kernel.isOpen(), false)
    })

    it("looks at the condition of a command for each of them", async () => {
        const { host, mark, press } = await world()
        await mark("Alpha", "Delta")
        await press("cmd+k")
        assert.deepEqual(host.labels().sort(), ["Copy", "Maybe", "Move", "Print", "Tag"])
    })

    it("keeps them while one types, and return with a modifier opens the actions and runs nothing", async () => {
        const { host, ran, mark, marked } = await world()
        await mark("Alpha")
        await host.type("bet")
        await mark("Beta")
        await host.type("")
        assert.deepEqual(marked().sort(), ["Alpha", "Beta"])
        await host.pick("Gamma", ["cmd"])
        assert.deepEqual([host.view.placeholder, ran], ["Commands for 2 items", []])
        await host.escape()
        assert.deepEqual(marked().sort(), ["Alpha", "Beta"])
    })

    it("offers every action of a single one", async () => {
        const { host, mark, press } = await world()
        await mark("Alpha")
        host.highlight("Gamma")
        await press("cmd+k")
        assert.equal(host.view.placeholder, "Commands for Alpha")
        assert.ok(host.labels().includes("Open") && host.labels().includes("Print"))
    })

    it("takes no row that nothing takes several of, and says so", async () => {
        const { host, mark, marked } = await world()
        await mark("Epsilon")
        assert.deepEqual([marked(), host.alerts], [[], ["No command takes several of these: Epsilon"]])
    })

    it("gives a list for one item too, however the command is run, and nothing for what is left out", async () => {
        const { host, ran, kernel } = await world()
        host.highlight("Alpha")
        kernel.press("cmd+k"); await tick()
        await host.pick("Copy")
        await kernel.executeCommand("s.copy", { target: { kind: "file", id: "z" } })
        await kernel.executeCommand("s.copy", { target: [{ kind: "file", id: "y" }] })
        await kernel.executeCommand("s.tag", { tags: "red" })
        await kernel.executeCommand("s.maybe")
        assert.deepEqual(ran, [["copy", { target: ["a"] }], ["copy", { target: ["z"] }], ["copy", { target: ["y"] }], ["tag", { target: ["here"], tags: ["red"] }], ["maybe", {}]])
    })

    it("asks for what is missing with all of them, and a question takes several answers", async () => {
        const { host, ran, mark, press, kernel } = await world()
        await mark("Alpha", "Beta")
        await press("cmd+k")
        await host.pick("Move")
        // This question takes one answer, so it has no checkboxes.
        await press("shift+cmd+s")
        assert.ok(host.view.rows.every(({ picked }) => picked === undefined))
        await host.pick("y")
        assert.equal(host.view.placeholder, "Move 2?")
        await host.pick("Yes")
        assert.deepEqual(ran, [["move", { target: ["a", "b"], to: "y" }]])
        kernel.executeCommand("s.tag")
        await tick()
        assert.ok(host.view.placeholder.endsWith("⇧⌘S selects several"))
        for (const label of ["green", "red"]) { host.highlight(label); await press("shift+cmd+s") }
        await host.pick("blue")
        assert.deepEqual(ran[1], ["tag", { target: ["here"], tags: ["green", "red"] }])
    })

    it("runs the command of a key on all of them, and on none when it takes one only", async () => {
        const { host, ran, mark, press, kernel } = await world({ keybindings: [{ key: "ctrl+c", command: "s.copy" }, { key: "ctrl+o", command: "s.open" }] })
        await mark("Alpha", "Beta")
        await press("ctrl+o")
        assert.deepEqual([ran, host.alerts, kernel.isOpen()], [[], ["Open does not work on all of these now"], true])
        await press("ctrl+c")
        assert.deepEqual(ran, [["copy", { target: ["a", "b"] }]])
    })

    it("has a key that a person can change", async () => {
        const { host, press } = await world({ keybindings: [{ key: "shift+cmd+s", command: "-quickOpen.toggleSelectionMode" }, { key: "ctrl+space", command: "quickOpen.toggleSelectionMode" }] })
        await press("shift+cmd+s")
        assert.equal(host.view.rows[0].picked, undefined)
        await press("ctrl+space")
        assert.equal(host.view.rows[0].picked, false)
    })

    it("leaves a question for several answers with escape at once", async () => {
        const { host, kernel, press, marked } = await world()
        kernel.hide()
        kernel.executeCommand("s.tag")
        await tick()
        await press("shift+cmd+s")
        assert.equal(marked().length, 1)
        await host.escape()
        assert.equal(kernel.isOpen(), false)
    })

    it("takes one answer in a question for several with return at once, and has no checkboxes before one is selected", async () => {
        const { host, ran, kernel } = await world()
        for (const modifiers of [[], ["cmd"]]) {
            kernel.executeCommand("s.tag")
            await tick()
            assert.ok(host.view.rows.every(({ picked }) => picked === undefined))
            await host.pick("blue", modifiers)
            assert.deepEqual(ran.splice(0), [["tag", { target: ["here"], tags: ["blue"] }]])
        }
    })

    it("selects in a question with the key, goes on to the next row, and takes a row out with it again", async () => {
        const { host, ran, kernel, press, marked } = await world()
        kernel.executeCommand("s.tag")
        await tick()
        const [first, second, third] = host.labels()
        for (let i = 0; i < 2; i++) await press("shift+cmd+s")
        assert.deepEqual([marked(), host.labels()[host.selected]], [[first, second], third])
        host.highlight(first)
        await press("shift+cmd+s")
        assert.deepEqual(marked(), [second])
        // What is selected is the answer, also where nothing is found.
        await host.type("zzz")
        await host.pick("None")
        assert.deepEqual(ran, [["tag", { target: ["here"], tags: [second] }]])
    })

    it("takes no row that says why there is none as an answer", async () => {
        const { host, ran, kernel } = await world()
        kernel.executeCommand("s.tag")
        await tick()
        await host.type("zzz")
        for (const modifiers of [[], ["cmd"], ["shift"]]) await host.pick("None", modifiers)
        assert.deepEqual([ran, kernel.isOpen(), host.view.placeholder.startsWith("Tag")], [[], true, true])
    })

    it("forgets what was selected once a command got it, and keeps it when the command is left or does something else", async () => {
        const { host, ran, mark, marked, press } = await world({ keybindings: [{ key: "ctrl+c", command: "s.stay" }, { key: "ctrl+p", command: "s.ping" }] })
        await mark("Alpha", "Beta")
        await press("cmd+k")
        await host.pick("Move")
        await host.escape()
        await host.escape()
        assert.deepEqual(marked().sort(), ["Alpha", "Beta"])
        await press("ctrl+p")
        assert.deepEqual(marked().sort(), ["Alpha", "Beta"])
        await press("cmd+k")
        await host.pick("Copy", ["shift"])
        await host.escape()
        assert.deepEqual(marked(), [])
        await mark("Gamma")
        await press("ctrl+c")
        assert.deepEqual([marked(), ran], [[], [["ping", {}], ["copy", { target: ["a", "b"] }], ["stay", { target: ["c"] }]]])
    })

    it("has no checkboxes in a question for a text, nor in a panel of keys", async () => {
        const got = []
        const ask = { canPickMany: true }
        const { kernel, host } = setup([plugin("workbench"), () => ({
            name: "q", commands: [
                { id: "q.text", title: "Text", args: { words: { ...ask, text: true } }, run: ({ words }) => { got.push(words) } },
                { id: "q.keys", title: "Keys", args: { one: { ...ask, options: ["a", "b"] } }, run: ({ one }) => { got.push(one) } },
            ],
            pickers: [{ name: "panel", presenter: "keyPanel", commands: ["q.keys"] }],
        })])
        kernel.executeCommand("q.text")
        await tick()
        await host.type("hello")
        await host.pick("hello")
        kernel.enter({ picker: "panel" })
        await tick()
        const { keyPanel } = host.presenters
        keyPanel.onPick(0, [])
        await tick()
        assert.deepEqual(keyPanel.view.rows.map(({ label, picked }) => [label, picked]), [["a", undefined], ["b", undefined]])
        keyPanel.onPick(1, [])
        await tick()
        assert.deepEqual(got, [["hello"], ["b"]])
    })

    it("says below a question what return and the key do, and its buttons do the same", async () => {
        const { host, ran, kernel } = await world()
        Object.assign(host.presenter, { drawsFooter: true })
        kernel.executeCommand("s.tag")
        await tick()
        const buttons = (index) => host.view.footer(index).buttons.map(({ label, keys }) => `${label} ${keys.join("")}`)
        assert.deepEqual(buttons(0), ["Choose ↩", "Select ⇧⌘S"])
        assert.ok(!host.view.placeholder.includes("selects several"), "the line below the rows says it")
        const label = host.labels()[1]
        host.highlight(label)
        host.presenter.onButton("quickOpen.toggleSelectionMode", 1)
        await tick()
        assert.deepEqual([host.view.footer(1).text, buttons(1), buttons(0)], ["1 selected", ["Done ↩", "Deselect ⇧⌘S"], ["Done ↩", "Select ⇧⌘S"]])
        host.presenter.onButton("quickOpen.accept", 0)
        await tick()
        assert.deepEqual(ran, [["tag", { target: ["here"], tags: [label] }]])
    })
})

describe("sending the typed text", () => {
    const TEXT = { text: true }
    async function world(settings = {}, more = {}) {
        const ran = []
        const take = (name) => (args) => { ran.push([name, args]) }
        const made = setup([plugin("workbench"), () => ({
            name: "s", commands: [
                { id: "s.install", title: "Install ${query}", category: "Brew", args: { name: TEXT }, run: take("install") },
                { id: "s.volume", title: "Set Volume", args: { percent: { ...TEXT, validate: (text) => /^\d+$/.test(text) ? undefined : "No number" } }, run: take("volume") },
                { id: "s.careful", title: "Careful", args: { how: { options: ["a"] }, name: { ...TEXT, validate: (text, { how }) => how.length === 1 ? undefined : "No" } }, run: take("careful") },
                { id: "s.say", title: "Say It", args: { item: { kind: "text" }, tone: { ...TEXT, optional: true } }, run: take("say") },
                { id: "s.any", title: "Takes Any", args: { item: { when: "viewItem" } }, run: take("any") },
                { id: "s.plain", title: "Plain", run: take("plain") },
                { id: "s.search", args: { site: { kind: "site" }, query: TEXT }, run: take("search") },
            ],
            sources: {
                "s.rows": { mode: "list", pickers: ["root"], rows: () => [
                    { kind: "site", id: "maps", label: "Maps", command: "s.search" },
                    { kind: "site", id: "berlin", label: "Berlin Guide", command: "s.plain" },
                    { kind: "site", id: "done", label: "Maps of Rome", command: "s.search", args: { query: "rome" } },
                ] },
            },
            pickers: [{ name: "sites", prefix: "sites ", sources: ["s.rows"] }], ...more,
        })], { settings: JSON.stringify(settings) })
        assert.deepEqual(made.problems, [])
        made.kernel.enter()
        await tick()
        const send = async (text) => { await made.host.type(text); made.kernel.press("cmd+shift+k"); await tick() }
        return { ...made, ran, send }
    }

    it("lists what takes the text, also when rows match it, and no more", async () => {
        const made = await world()
        await made.send("berlin")
        assert.equal(made.host.view.placeholder, "Send “berlin” to…")
        assert.equal(made.host.view.query, "")
        assert.deepEqual(made.host.labels().sort(), ["Brew: Install …", "Careful", "Maps", "Say It"])
    })

    it("is searched, and gives the text and not what was typed there", async () => {
        const made = await world()
        await made.send("berlin")
        await made.host.type("inst")
        assert.deepEqual(made.host.labels(), ["Brew: Install …"])
        await made.host.pick("Brew: Install …")
        assert.deepEqual(made.ran, [["install", { name: "berlin" }]])
        assert.equal(made.kernel.isOpen(), false)
    })

    it("gives a row the text beside itself, and a command for texts one item and no second text", async () => {
        const made = await world()
        await made.send(" sites berlin ".trimStart())
        await made.host.pick("Maps")
        assert.deepEqual([made.ran[0][0], made.ran[0][1].site.id, made.ran[0][1].query], ["search", "maps", "berlin"])
        made.kernel.enter()
        await tick()
        await made.send("berlin")
        await made.host.pick("Say It")
        assert.deepEqual(made.ran[1], ["say", { item: { kind: "text", id: "typed", label: "berlin", text: "berlin" } }])
    })

    it("offers a command whose check refuses the text only for another text", async () => {
        const made = await world()
        await made.send("30")
        await made.host.pick("Set Volume")
        assert.deepEqual(made.ran, [["volume", { percent: "30" }]])
    })

    it("asks for an argument that comes first, and then checks the text", async () => {
        const made = await world()
        await made.send("berlin")
        await made.host.pick("Careful")
        assert.deepEqual(made.host.labels(), ["a"])
        await made.host.pick("a")
        assert.deepEqual(made.ran, [["careful", { how: "a", name: "berlin" }]])
    })

    it("leaves out what is switched off, and goes back to the text", async () => {
        const made = await world({ "quickOpen.without": ["s.install"] })
        await made.send("berlin")
        assert.ok(!made.host.labels().includes("Brew: Install …"))
        await made.host.escape()
        assert.equal(made.host.view.query, "berlin")
    })

    it("does nothing without a text", async () => {
        const made = await world()
        const before = made.host.shows
        await made.send("")
        assert.equal(made.host.shows, before)
    })
})

describe("when on a section and an entry of a list", () => {
    const place = () => ({
        name: "p", context: { place: () => "work" }, commands: ["a", "b"].map((id) => ({ id: `p.${id}`, title: id.toUpperCase(), run() {} })),
        sources: { "p.rows": { mode: "list", pickers: ["list"], rows: () => [{ kind: "k", id: "1", label: "One" }] } },
        pickers: [{ name: "list" }, { name: "view" }],
    })
    const open = async (pickers, picker) => {
        const made = setup([place], { settings: JSON.stringify({ pickers }) })
        made.kernel.enter({ picker })
        await tick()
        return made
    }

    it("shows only what holds now", async () => {
        const made = await open({ view: { commands: [{ command: "p.a", when: "place == 'work'" }, { command: "p.b", when: "place == 'home'" }, { picker: "list", when: "place == 'home'" }] } }, "view")
        assert.deepEqual([made.problems, made.host.labels()], [[], ["A"]])
        for (const [clause, title] of [["place == 'work'", "Mine"], ["place == 'home'", undefined]]) {
            const list = await open({ list: { sections: [{ source: "p.rows", title: "Mine", when: clause }] } }, "list")
            assert.equal(list.host.view.rows[0].section, title)
        }
    })

    it("says what is wrong with a clause", async () => {
        const made = await open({ view: { commands: [{ command: "p.a", when: "place ==" }] } }, "view")
        assert.match(made.problems[0].message, /^when: /)
        assert.match((await open({ list: { sections: [{ source: "p.rows", when: "place ==" }] } }, "list")).problems[0].message, /when: must be a condition/)
    })
})

describe("a mistake costs one part", () => {
    const rootOf = (rows, more = {}) => () => ({
        name: "x", configurationDefaults: { "quickOpen.defaultPicker": "p" }, pickers: [{ name: "p" }],
        sources: { "x.rows": { mode: "list", pickers: ["p"], rows } }, ...more,
    })
    const messages = (made) => made.problems.map(({ message }) => message)

    it("leaves out a command whose requires is no list, and loads the rest", () => {
        for (const requires of [true, {}, 7, "online", [5]]) {
            const made = setup([rootOf(() => [], { commands: [{ id: "x.a", title: "A", requires, run() {} }, { id: "x.b", title: "B", run() {} }] })])
            assert.deepEqual(messages(made), ['x.a: requires: must be a list of conditions, such as ["online"]'])
            assert.deepEqual(made.kernel.getCommands().map(({ id }) => id).filter((id) => id.startsWith("x.")), ["x.b"])
        }
    })

    it("says that a command is there twice, or a prefix", () => {
        const twice = setup([rootOf(() => [], { commands: [{ id: "x.a", run() {} }, { id: "x.a", run() {} }] })])
        assert.deepEqual(messages(twice), ['the command "x.a" is there twice'])
        const made = setup([rootOf(() => [])], { settings: '{ "pickers": { "a": { "title": "A", "prefix": "z " }, "b": { "prefix": "z " } } }' })
        assert.deepEqual(made.problems, [{ source: "picker b", message: 'the prefix "z " already opens A' }])
    })

    it("lists the plugins when a context key is nothing", () => {
        let cl
        const made = setup([rootOf(() => [], { context: { k: null } }), (given) => { cl = given; return { name: "y" } }])
        assert.deepEqual(messages(made), ['the context key "k": it has no function get'])
        assert.ok(cl.getPlugins().some(({ name }) => name === "x"))
    })

    it("draws the good rows of a source beside bad ones", async () => {
        const { kernel, host } = setup([rootOf(() => [null, { label: "good" }, { kind: "thing" }, "text"])])
        kernel.enter()
        await tick()
        assert.deepEqual(host.labels(), ["good"])
        await host.type("go")
        assert.deepEqual(host.labels(), ["good"])
    })

    it("draws with its own presenter when the chosen one throws before it draws", async () => {
        const broken = (part) => ({ isAvailable: () => true, style: () => ({}), show() {}, update() {}, hide() {}, highlighted: () => 0, [part]() { throw new Error("boom") } })
        for (const part of ["isAvailable", "style"]) {
            const { kernel, host } = setup([rootOf(() => [{ label: "good" }], { presenters: { mine: broken(part) } })], { settings: '{ "quickOpen.presenter": "mine" }' })
            let failed
            kernel.enter().catch((error) => { failed = error })
            await tick()
            assert.equal(failed, undefined)
            if (part === "isAvailable") assert.deepEqual(host.labels(), ["good"])
            assert.ok(kernel.getProblems().some(({ message }) => message.includes("boom")), part)
        }
    })

    it("reads a switch again that was still being read when its command ran", async () => {
        let isOn = false
        const answers = []
        const { kernel, host } = setup([plugin("workbench"), () => ({
            name: "x", context: { on: () => new Promise((resolve) => { const value = isOn; answers.push(() => resolve(value)) }) },
            commands: [{ id: "x.switch", title: "Switch", toggled: "on", after: "stay", run: () => { isOn = true } }],
        })])
        kernel.enter({ query: ">switch" })
        await tick()
        await host.pick("Switch")
        await tick()
        for (let i = 0; i < 4; i++) { for (const answer of answers.splice(0)) answer(); await tick() }
        assert.equal(host.view.rows.find(({ label }) => label === "Switch").description, "On")
    })

    it("shows a typed text with dollar signs as it is", async () => {
        const { kernel, host } = setup([plugin("workbench"), () => ({ name: "x", commands: [{ id: "x.find", title: "Find ${query}", args: { text: { text: true } }, run() {} }] })])
        kernel.enter({ query: "cost $$5 $& x" })
        await tick()
        assert.ok(host.labels().includes("Find cost $$5 $& x"), host.labels().join())
    })

    it("says that escape is its own key", () => {
        const made = setup([rootOf(() => [])], { keybindings: '[{ "key": "escape", "command": "quickOpen.hide" }]' })
        assert.deepEqual(made.problems, [{ source: "keybindings.json", message: "escape: this is the launcher's own key, which goes back a step" }])
    })

    it("does not repeat what stands in keybindings.json when that does not parse", () => {
        const made = setup([rootOf(() => [])], { keybindings: '[{ "args": { "password": hunter2 } }]' })
        assert.ok(made.problems[0].message.startsWith("does not parse"))
        assert.ok(!/hunter2|assword/.test(made.problems[0].message))
    })
})

describe("a command that fails later", () => {
    it("says so once, also when another command called it", async () => {
        const fails = async () => { throw new Error("boom") }
        const { kernel, host } = setup([(cl) => ({ name: "a", commands: [{ id: "a.inner", title: "Inner", run: fails }, { id: "a.outer", title: "Outer", run: () => cl.executeCommand("a.inner") }] })])
        assert.equal(await kernel.executeCommand("a.outer"), undefined)
        assert.deepEqual(host.alerts, ["Could not run Inner: boom"])
    })

    it("is a problem at the start when it has nothing to run, as is a source without rows", () => {
        const { problems } = setup([() => ({ name: "a", commands: [{ id: "a.go", title: "Go" }], sources: { a: { mode: "list", pickers: ["root"] } } })])
        assert.deepEqual(problems.map(({ message }) => message), ['the command "a.go" has no function "run"', 'the source "a" has no function "rows"'])
    })
})

describe("two parts with one name", () => {
    const parts = (label, more = {}) => ({
        pickers: [{ name: "shared", title: label, prefix: "s ", ...more }], rankers: { shared: { displayName: label, rank: (found) => found, ...more } },
        presenters: { shared: { displayName: label, show() {}, update() {}, hide() {}, highlighted: () => 0, ...more } },
    })
    const start = (more) => setup([() => ({ name: "one", ...parts("One") }), () => ({ name: "two", ...parts("Two", more) })])

    it("are a problem for each, and the last one counts", () => {
        const { kernel, problems } = start({})
        assert.deepEqual(problems, ["presenter", "ranker", "list"].map((what) => ({ source: "plugin two", message: `there is a ${what} "shared" already; "replaces: true" takes its place` })))
        assert.equal(kernel.getPickers().find((each) => each.name === "shared").title, "Two")
    })

    it("are none when the later one says that it replaces the other", () => {
        const { kernel, problems } = start({ replaces: true })
        assert.deepEqual(problems, [])
        assert.equal(kernel.getPickers().find((each) => each.name === "shared").title, "Two")
    })
})

describe("the launcher's controls as steps of runCommands", () => {
    const demo = () => ({ name: "demo", commands: [{ id: "demo.go", title: "Go", run: () => { demo.runs++ } }] })

    it("say that they work only as a key, and nothing after them runs", async () => {
        demo.runs = 0
        const { kernel, host } = setup([demo])
        for (const id of ["quickOpen.accept", "quickOpen.back", "quickOpen.showActions"]) {
            await kernel.executeCommand("runCommands", { commands: ["demo.go", id, "demo.go"] })
            assert.equal(host.alerts.pop(), `"${id}" works only as a key, not as a step of runCommands.`)
        }
        assert.equal(demo.runs, 3)
        await kernel.executeCommand("runCommands", { commands: ["quickOpen.hide", "demo.go"] })
        assert.deepEqual([host.alerts, demo.runs], [[], 4])
    })

    it("are a problem in keybindings.json", () => {
        const { problems } = setup([demo], { keybindings: '[{ "key": "ctrl+alt+g", "command": "runCommands", "args": { "commands": ["demo.go", "quickOpen.back"] }, "global": true }]' })
        assert.deepEqual(problems.map(({ message }) => message), ['ctrl+alt+g: "quickOpen.back" works only as a key, not as a step of runCommands'])
    })
})

describe("the kernel", () => {
    it("names no presenter, ranker, first list or kind of a plugin", () => {
        const folder = path.join(__dirname, "..", "CommandLayer.spoon2")
        const files = [...fs.readdirSync(path.join(folder, "core")).map((name) => `core/${name}`), "lib/panel.js"]
        for (const file of files) {
            const text = fs.readFileSync(path.join(folder, file), "utf8")
            assert.doesNotMatch(text, /"(chooser|richChooser|keyPanel|ranking)"|pickers: \["|kind: "text"/, file)
        }
    })
})
