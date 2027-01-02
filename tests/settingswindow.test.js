"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin, tick } = require("./fakehost.js")
const jsonc = require("../CommandLayer.spoon2/lib/jsonc.js")
const panel = require("../CommandLayer.spoon2/lib/panel.js")

const source = (name, pickers = []) => ({ [name]: { mode: "list", pickers, rows: () => [] } })
const demo = () => ({
    name: "demo", displayName: "Demo Plugin", description: "Shows a demo.",
    configuration: {
        size: { type: "number", default: 3 }, way: { type: "string", default: "a", enum: ["a", "b"] }, names: { type: "array", default: [] }, tags: { type: "array", items: { type: "string" }, default: [] },
    },
    sources: { ...source("demo.one", ["root", "demo"]), ...source("demo.two") },
    pickers: [{ name: "demo", title: "Demo", prefix: "demo ", placeholder: "Demo rows" }],
    keybindings: [{ key: "cmd+d", command: "quickOpen", args: { query: "demo " } }],
})

/** A launcher whose files are texts here; a write loads them again, as a save does. */
function launcher(files = {}, more = []) {
    const texts = { "settings.json": null, "keybindings.json": null, ...files }
    const timers = []
    const page = { handler: null, connected: 0 }
    let kernel = null
    const settle = () => { for (const fn of timers.splice(0)) fn() }
    const load = () => { const problems = kernel.start({ settings: texts["settings.json"], keybindings: texts["keybindings.json"] }); settle(); return problems }
    const made = setup(["workbench", "settingswindow"].map(plugin).concat(demo, more), {
        services: {
            after: (seconds, fn) => { timers.push(fn) }, entryKeys: () => ["cmd+space"], open: async () => ({ code: 0 }), userDir: () => "/u",
            readUserFile: (name) => texts[name], writeUserFile: (name, text) => { texts[name] = text; return true },
            settingsWindow: {
                connect: (handler) => { page.handler = handler; page.connected++ },
                disconnect: (handler) => { if (page.handler === handler) page.handler = null }, open: () => true,
            },
        },
    })
    kernel = made.kernel
    timers.length = 0
    load()
    const state = () => JSON.parse(page.handler(JSON.stringify({ do: "state" })).state)
    // As the page does: it is drawn again once the launcher has read the files.
    const send = (message) => { const answer = page.handler(JSON.stringify(message)); if (answer.done) { load(); state() } return answer }
    if (page.handler) state()
    return { ...made, texts, page, settle, send, state, list: (name) => state().lists.find((each) => each.name === name), settings: () => jsonc.parse(texts["settings.json"] ?? "").value, keys: () => jsonc.parse(texts["keybindings.json"] ?? "").value }
}

describe("settings window", () => {
    it("shows each list with its prefix, keys and sources", () => {
        const { list, state } = launcher()
        assert.deepEqual(state().problems, [])
        const demoList = list("demo")
        assert.equal(demoList.prefix, "demo ")
        assert.deepEqual(demoList.joined, ["demo.one"])
        assert.deepEqual(demoList.keys, [{ key: "cmd+d", global: false, own: false }])
        assert.equal(list("home").panel, true)
        assert.ok(["commands", "demo.two"].every((name) => state().sources.some((each) => each.name === name && each.list)))
        assert.deepEqual(state().settings.find((entry) => entry.key === "demo.way").enum, ["a", "b"])
    })

    it("opens at the problems, which are an alert where there is no window or no problem", async () => {
        const { kernel, host, state } = launcher({ "settings.json": '{ "demo.size": "big" }' })
        await kernel.executeCommand("workbench.showProblems")
        assert.deepEqual([state().page, state().page, host.alerts], ["problems", undefined, []])
        host.settingsWindow.open = () => false
        await kernel.executeCommand("workbench.showProblems")
        assert.match(host.alerts.at(-1), /^settings\.json: demo\.size/)
        const clean = launcher()
        await clean.kernel.executeCommand("workbench.showProblems")
        assert.deepEqual([clean.state().page, clean.host.alerts], [undefined, ["No problems"]])
    })

    it("shows the launcher's own key at the list it opens, and does not offer to change it", () => {
        const { list, send, texts } = launcher()
        assert.deepEqual(list("root").keys, [{ key: "cmd+space", global: true, fixed: true }])
        assert.ok(send({ do: "removeKey", name: "root", key: "cmd+space" }).error)
        assert.equal(texts["keybindings.json"], null)
    })

    it("offers what there is for a picker, a presenter and an icon theme", () => {
        const { state, send, settings } = launcher({}, [plugin("chooser")])
        const values = (key) => state().settings.find((each) => each.key === key).enum
        assert.deepEqual([values("quickOpen.presenter"), values("quickOpen.iconTheme"), values("quickOpen.guidePresenter")], [["chooser"], [""], ["", "keyPanel", "chooser"]])
        assert.ok(values("quickOpen.defaultPicker").includes("demo"))
        send({ do: "set", key: "quickOpen.defaultPicker", value: "demo" })
        assert.deepEqual(settings(), { "quickOpen.defaultPicker": "demo" })
        assert.match(send({ do: "set", key: "quickOpen.presenter", value: "keyPanel" }).error, /must be one of/)
    })

    describe("the files of a plugin", () => {
        const TASKS = '{\n  // Mine.\n  "version": "2.0.0",\n  "tasks": [\n    { "label": "A", "type": "shell", "command": "ls", "osx": { "args": ["-G"] } } // first\n  ],\n  "inputs": []\n}\n'
        const shown = ({ state }, key) => state().settings.find((each) => each.key === key)

        it("are shown on its page and changed there, with everything else kept", () => {
            const made = launcher({ "tasks.json": TASKS }, [plugin("tasks")])
            const { value, title, items } = shown(made, "tasks.tasks")
            assert.deepEqual([value, title], [[{ label: "A", type: "shell", command: "ls", osx: { args: ["-G"] } }], "My Tasks"])
            assert.ok(items.properties.command.description)
            const next = [{ ...value[0], command: "ls -l" }, { label: "B", type: "open", command: "https://example.com" }]
            assert.deepEqual(made.send({ do: "set", key: "tasks.tasks", value: next }), { done: true, saved: true, name: null })
            assert.equal(made.texts["settings.json"], null)
            assert.ok(["// Mine.", "// first", '"osx": { "args": ["-G"] }', '"inputs": []'].every((part) => made.texts["tasks.json"].includes(part)), made.texts["tasks.json"])
            assert.deepEqual(jsonc.parse(made.texts["tasks.json"]).value.tasks, next)
            assert.ok(made.kernel.getCommands().some(({ id }) => id === "tasks.b"))
        })

        it("are made with the first entry, and refuse one that does not fit", () => {
            const made = launcher({}, [plugin("tasks")])
            assert.deepEqual(shown(made, "tasks.tasks").value, [])
            assert.match(made.send({ do: "set", key: "tasks.tasks", value: [{ type: "shell" }] }).error, /My Tasks, entry 1: needs a label/)
            assert.match(made.send({ do: "set", key: "tasks.tasks", value: [{ label: "A", type: "gulp" }] }).error, /must be one of/)
            made.send({ do: "set", key: "tasks.tasks", value: [{ label: "A", type: "shell", command: "ls" }] })
            assert.deepEqual(jsonc.parse(made.texts["tasks.json"]).value, { tasks: [{ label: "A", type: "shell", command: "ls" }] })
        })

        it("are only shown while they hold a mistake, which is named", () => {
            for (const [text, mistake] of [['{ "tasks": [ }', /line 1, column 14/], ['{ "tasks": [{ "label": "A", "type": 3 }] }', /entry 1, type: must be string/]]) {
                const made = launcher({ "tasks.json": text }, [plugin("tasks")])
                assert.match(shown(made, "tasks.tasks").mistake, mistake)
                assert.match(made.send({ do: "set", key: "tasks.tasks", value: [] }).error, /^Correct this in the file first/)
                assert.equal(made.texts["tasks.json"], text)
            }
        })

        it("wait when one was changed since the page was drawn", () => {
            const made = launcher({ "tasks.json": TASKS }, [plugin("tasks")])
            made.texts["tasks.json"] = TASKS.replace("ls", "pwd")
            assert.match(made.page.handler(JSON.stringify({ do: "set", key: "tasks.tasks", value: [] })).error, /tasks\.json has just changed/)
        })

        it("can be several, with one of another app that is only read, while a setting shows it", () => {
            const both = () => ({ name: "notes", configuration: { all: { type: "boolean", default: false } }, files: {
                "a.json": { title: "a.json", file: "notes/a.json", path: [], type: "object", default: {}, additionalProperties: { type: "object", properties: { body: { type: "string" } } } },
                other: { file: "~/other.json", path: [], type: "object", isReadOnly: true, shownWith: "notes.all" },
            } })
            const made = launcher({}, [both])
            assert.equal(shown(made, "notes.other"), undefined)
            made.send({ do: "set", key: "notes.a.json", value: { One: { body: "x" } } })
            assert.deepEqual(jsonc.parse(made.texts["notes/a.json"]).value, { One: { body: "x" } })
            made.host.fs = { read: (path) => path === "/me/other.json" ? '{ "T": 1 }' : null }
            made.host.expand = (path) => path.replace("~", "/me")
            made.send({ do: "set", key: "notes.all", value: true })
            assert.deepEqual(shown(made, "notes.other").value, { T: 1 })
            assert.match(made.send({ do: "set", key: "notes.other", value: {} }).error, /is not changed here/)
        })

        it("have a schema for an editor", () => {
            const { file, name, schema } = launcher({}, [plugin("tasks")]).kernel.fileSchemas().find((each) => each.file === "tasks.json")
            assert.deepEqual([file, name, schema.properties.tasks.items.required], ["tasks.json", "tasks.schema.json", ["label"]])
        })
    })

    it("sets one property of a setting and puts it back", () => {
        const { send, settings } = launcher({ "settings.json": '{ "quickOpen.style": { "borderWidth": 2 } }' })
        send({ do: "set", key: "quickOpen.style", property: "selectionColor", value: "#FF950073" })
        assert.deepEqual(settings(), { "quickOpen.style": { borderWidth: 2, selectionColor: "#FF950073" } })
        assert.ok(send({ do: "set", key: "quickOpen.style", property: "selectionColor", value: "red" }).error)
        assert.ok(send({ do: "set", key: "quickOpen.style", property: "shadow", value: 1 }).error)
        assert.match(send({ do: "set", key: "quickOpen.style", property: "cornerRadius", value: -1 }).error, /too small/)
        assert.match(send({ do: "set", key: "quickOpen.style", property: "borderWidth", value: -1 }).error, /too small/)
        send({ do: "set", key: "quickOpen.style", property: "borderWidth", value: null })
        assert.deepEqual(settings(), { "quickOpen.style": { selectionColor: "#FF950073" } })
    })

    it("lists every key with what it runs, and what has none after them", () => {
        const { send, state } = launcher()
        const rows = () => state().keybindings
        const first = rows()
        const lastBound = first.findLastIndex((row) => row.key)
        assert.ok(first.slice(0, lastBound).every((row) => row.key) && lastBound < first.length - 1)
        const demo = first.find((row) => row.key === "cmd+d")
        assert.deepEqual(demo.what, { name: "demo" })
        assert.equal(demo.label, "Demo")
        assert.equal(demo.plugin, "demo")
        assert.equal(first.find((row) => row.what.command === "workbench.reload").plugin, "workbench")
        assert.ok(first.some((row) => row.what.command === "workbench.reload" && !row.key))

        send({ do: "addKey", command: "workbench.reload", key: "f5" })
        const mine = rows().filter((row) => row.what.command === "workbench.reload")
        assert.deepEqual(mine.map((row) => [row.key, row.source]), [["f5", "keybindings.json"]])
    })

    it("removes a key whose command has arguments, and leaves the one without", () => {
        const { send, state } = launcher()
        const keys = () => state().keybindings.filter((row) => row.what.command === "workbench.reload").map((row) => row.key)
        send({ do: "addKey", command: "workbench.reload", key: "f5" })
        send({ do: "addKey", command: "workbench.reload", args: { hard: true }, key: "f6" })
        assert.deepEqual(keys().sort(), ["f5", "f6"])
        assert.ok(send({ do: "removeKey", command: "workbench.reload", key: "f6" }).error)
        assert.equal(send({ do: "removeKey", command: "workbench.reload", args: { hard: true }, key: "f6" }).error, undefined)
        assert.deepEqual(keys(), ["f5"])
    })

    it("ships alt+space, unless init.js gives the launcher a key", () => {
        assert.deepEqual(setup([plugin("workbench")]).kernel.chords().global, ["alt+space"])
        assert.deepEqual(setup([plugin("workbench")], { keybindings: "[{ broken" }).kernel.chords().global, ["alt+space"])
        assert.ok(!launcher().state().keybindings.some((row) => row.key === "alt+space"))
    })

    it("counts a key that opens the launcher without a list as a key of the first list", () => {
        for (const what of [{ name: "root" }, { command: "quickOpen" }]) {
            const { send, state, list } = launcher({ "keybindings.json": '[{ "key": "cmd+j", "command": "quickOpen", "global": true }]' })
            const keys = () => [list("root").keys.some(({ key }) => key === "cmd+j"), state().keybindings.find(({ key }) => key === "cmd+j")?.label]
            assert.deepEqual(keys(), [true, "Default Picker: Root"])
            assert.equal(send({ do: "removeKey", ...what, key: "cmd+j" }).error, undefined)
            assert.deepEqual(keys(), [false, undefined])
        }
    })

    it("has a page whose script parses", () => {
        const html = require("node:fs").readFileSync(require("node:path").join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const script = /<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? ""
        assert.ok(script.includes("window.refresh"))
        assert.doesNotThrow(() => new (require("node:vm").Script)(script))
    })

    it("names the plugin of each list, also of one that is off", () => {
        const { list, send } = launcher()
        assert.equal(list("demo").plugin, "demo")
        send({ do: "list", name: "demo", field: "enabled", value: false })
        assert.deepEqual([list("demo").plugin, list("demo").title, list("demo").enabled], ["demo", "Demo", false])
    })

    it("changes a list of texts, and refuses what is no text", () => {
        const { send, state } = launcher()
        const tags = () => state().settings.find((entry) => entry.key === "demo.tags")
        assert.deepEqual(tags().items, { type: "string" })
        assert.equal(send({ do: "set", key: "demo.tags", value: ["a", "b"] }).error, undefined)
        assert.deepEqual(tags().value, ["a", "b"])
        assert.match(send({ do: "set", key: "demo.tags", value: ["a", 1] }).error, /demo\.tags, entry 2: must be string/)
    })

    it("takes for a field of a list what its declaration takes", () => {
        const { send, state } = launcher()
        const set = (field, value) => send({ do: "list", name: "demo", field, value }).error
        assert.match(set("order", "sideways"), /must be one of "use", "given"/)
        assert.match(set("sections", [{ source: "nope" }]), /sections, entry 1, source: must be one of/)
        assert.match(set("sections", [{ source: "demo.one", limit: 0 }]), /limit: is too small/)
        assert.match(set("sections", [{ source: "demo.one", colour: "red" }]), /there is no "colour"/)
        assert.equal(set("sections", [{ source: "demo.one", limit: 2, title: "One" }]), undefined)
        assert.ok(state().fields.sections.items.properties.source.enum.includes("demo.one"))
        assert.equal(state().fields.without, undefined)
    })

    it("switches a source and a command of a list off and on, and writes only what is off", () => {
        const { send, list, settings, state } = launcher()
        send({ do: "list", name: "root", field: "sections", value: [{ source: "demo.one", limit: 2 }] })
        send({ do: "show", name: "root", element: "demo.one", value: false })
        send({ do: "show", name: "root", element: "workbench.reload", value: false })
        assert.deepEqual(settings().pickers.root, { sections: [], without: ["demo.one", "workbench.reload"] })
        assert.deepEqual([state().problems, list("root").joined.includes("demo.one")], [[], true])
        send({ do: "show", name: "root", element: "demo.one", value: true })
        send({ do: "show", name: "root", element: "workbench.reload", value: true })
        assert.deepEqual(settings().pickers.root, { sections: [] })
    })

    it("names what a view and a source hold, each command once", async () => {
        const twice = () => ({ name: "twice", commands: [{ id: "twice.run", title: "Run", run() {} }], sources: { "twice.rows": { mode: "list", rows: () => ["a", "b"].map((label) => ({ label, key: label, command: "twice.run" })) } } })
        const { list, page } = launcher({}, [twice])
        assert.deepEqual(JSON.parse((await page.handler(JSON.stringify({ do: "elements", source: "twice.rows" }))).elements), [{ name: "twice.run", label: "Run" }])
        assert.ok(list("home").entries.length > 0)
        const answer = await page.handler(JSON.stringify({ do: "elements", source: "commands" }))
        const names = JSON.parse(answer.elements).map((each) => each.name)
        assert.ok(names.includes("workbench.reload"))
        assert.equal(new Set(names).size, names.length)
    })

    it("describes the lists and gives the sources names to read", () => {
        const { list, state } = launcher()
        assert.match(list("recent").description, /used last/)
        assert.equal(list("demo").description, "Demo rows")
        assert.deepEqual(state().sources.filter((each) => /^(commands|demo)/.test(each.name)).map((each) => each.label), ["Commands", "Demo Plugin: One", "Demo Plugin: Two"])
    })

    it("puts the submenus of a panel under the panel, and nothing else under another list", () => {
        const parts = (cl) => panel(cl, { name: "lamp", title: "Lamp", prefix: "lamp ", items: [
            panel.sub({ id: "colour", label: "Colour", items: [panel.sub({ id: "colour.warm", label: "Warm", items: [] })] }),
        ] })
        const lamp = (cl) => { const { commands, sources, pickers } = parts(cl); return { name: "lamp", commands, sources, pickers } }
        const { state, send, list } = launcher({}, [lamp])
        assert.deepEqual([state().problems, list("lamp").description], [[], ""])
        const parents = () => Object.fromEntries(state().lists.filter((each) => each.parent).map((each) => [each.name, each.parent]))
        assert.deepEqual(parents(), { "lamp.colour": "lamp", "lamp.colour.warm": "lamp" })
        send({ do: "addKey", name: "lamp.colour", key: "cmd+l", global: false })
        assert.deepEqual(list("lamp.colour").keys.map((key) => key.key), ["cmd+l"])
        send({ do: "list", name: "lamp.colour", field: "enabled", value: false })
        assert.equal(parents()["lamp.colour"], "lamp")
    })

    it("shows no list of a plugin that is off, also not one that was changed", () => {
        const changed = (more) => launcher({ "settings.json": JSON.stringify({ pickers: { demo: { title: "Mine" } }, ...more }) }).list("demo")
        assert.equal(changed({}).title, "Mine")
        assert.equal(changed({ "demo.enabled": false }), undefined)
        assert.equal(launcher({ "settings.json": '{ "demo.enabled": false, "pickers": { "demo": { "enabled": false } } }' }).list("demo"), undefined)
        assert.equal(launcher({ "settings.json": '{ "pickers": { "demo": { "enabled": false } } }' }).list("demo").enabled, false)
    })

    it("has the links of the about page", () => {
        const { links } = launcher().state().plugins.find((each) => each.name === "settingswindow")
        assert.deepEqual(Object.keys(links), ["Changelog", "GitHub", "Documentation"])
    })

    it("names and describes each plugin, one that is off too", () => {
        const { state } = launcher({ "settings.json": '{ "demo.enabled": false }' })
        assert.deepEqual(state().plugins.find((each) => each.name === "demo"), { name: "demo", displayName: "Demo Plugin", description: "Shows a demo.", categories: [], permissions: {}, privacy: "", author: "", version: "", links: {}, requires: [], presets: [], files: {}, pickers: [{ name: "demo", prefix: "demo ", title: "Demo", description: "" }] })
        assert.equal(state().settings.find((each) => each.key === "demo.enabled").description, "Switches Demo Plugin on. Shows a demo.")
    })

    it("says what a plugin requires and whether it is there, looked up each time", () => {
        const programs = new Set(["one"])
        const plugins = [
            ...["one", "two", "three"].map((name) => () => ({ name, requires: [`${name}There`], context: { [`${name}There`]: { title: name, instant: true, get: () => programs.has(name), hint: "get it" } } })),
            () => ({ name: "four", requires: ["fourThere"], context: { fourThere: { instant: true, get: () => { throw new Error("no folder") } }, extra: { title: "Extra", instant: true, get: () => true, hint: "get it" } } }),
        ]
        const { kernel, problems } = setup([...plugins, (cl) => ({ name: "asks", commands: [{ id: "asks.all", run: () => cl.getPlugins().map((each) => each.requires.map(({ met, optional }) => optional ? "optional" : met)) }] })],
            { settings: '{ "two.enabled": false }' })
        assert.deepEqual(problems, [])
        assert.equal(kernel.settingsSchema().properties["two.enabled"].description, "Switches two on. Requires two.")
        return kernel.executeCommand("asks.all").then(async (first) => {
            assert.deepEqual(first.slice(-5), [[true], [false], [false], [false, "optional"], []])
            programs.add("three")
            assert.deepEqual((await kernel.executeCommand("asks.all")).slice(-5), [[true], [false], [true], [false, "optional"], []])
        })
    })

    it("opens an address that a plugin declares, and no other", async () => {
        const made = launcher({}, [plugin("system"), () => ({ name: "tool", description: "Uses rg.", links: { rg: "https://example.com/rg" } })])
        const opened = []
        made.host.open = async (target) => { opened.push(target); return { code: 0 } }
        made.send({ do: "open", plugin: "tool", link: "rg" })
        await tick()
        assert.deepEqual(opened.flat(), ["https://example.com/rg"])
        assert.match(made.send({ do: "open", plugin: "tool", link: "https://example.com/other" }).error, /no link/)
        assert.match(made.send({ do: "open", plugin: "nobody", link: "rg" }).error, /no link/)
        assert.equal(opened.length, 1)
    })

    it("links a name in a text once, and only as a whole word", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const source = /function linked\([\s\S]*?\n}\n/.exec(html)?.[0]
        const linked = new Function("el", "change", `${source}; return linked`)((tag, props, text) => ({ [tag]: text }), () => {})
        const about = { name: "git", links: { git: "https://a.example", gh: "https://b.example", none: "https://c.example" } }
        assert.deepEqual(linked("Your github, lazygit, git and gh, git.", about), ["Your github, lazygit, ", { a: "git" }, " and ", { a: "gh" }, ", git."])
        assert.deepEqual(linked("Nothing here", about), ["Nothing here"])
    })

    it("shows the settings that belong to a page of the launcher there too, but for a plugin that is off", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const source = /function withRelated\([\s\S]*?\n}\n/.exec(html)?.[0]
        const { state } = launcher({}, [plugin("aliases"), plugin("favorites")])
        const shown = (page, off) => {
            const make = new Function("state", "isStart", "fieldItems", "itemsOf", "groupOf", `${source}; return withRelated`)(
                state(), (list) => list.name === "root", (list) => ["order", "textCommands"].map((field) => ({ key: `pickers.${list.name}.${field}` })), (setting) => [{ key: setting.key }], (setting) => setting.key.split(".")[0])
            const groups = ["aliases", "favorites"].map((id) => ({ id, plugin: true, off: id === off, items: [] }))
            return make({ id: page, items: [{ key: "quickOpen.fallbacks" }, { key: "quickOpen.matchType" }] }, groups).items.map((item) => item.key)
        }
        const own = ["quickOpen.matchType", "quickOpen.fallbacks", "pickers.root.textCommands"]
        assert.deepEqual(shown("Search"), [...own, "aliases.commands", "favorites.commands"])
        assert.deepEqual(shown("Search", "aliases"), [...own, "favorites.commands"])
        assert.deepEqual(shown("Appearance"), own)
    })

    it("has a page beside the launcher's own for a plugin whose settings name one, also while it is off, once it has what it requires", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const source = ["const CATEGORIES = .*\\n", "const mainPages = [\\s\\S]*?\\n}\\)\\n"].map((each) => new RegExp(each).exec(html)?.[0]).join("")
        const pages = (settings, isMet) => {
            const now = launcher({ "settings.json": settings }, [plugin("aliases"), plugin("voice")]).state()
            for (const need of now.plugins.find(({ name }) => name === "voice").requires) need.met = isMet
            const groups = [{ id: "Search" }, { id: "aliases", plugin: true }, { id: "voice", plugin: true }]
            return new Function("state", "groupOf", `${source}; return mainPages`)(now, (setting) => setting.key.split(".")[0])(groups)
        }
        const page = [{ page: "set:Voice", title: "Voice", group: { id: "voice", plugin: true } }]
        assert.deepEqual([pages("{}", true), pages('{ "voice.enabled": false }', true), pages("{}", false)], [page, page, []])
    })

    it("groups the plugins by the first of their categories, those without one last", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const { state } = launcher({}, [plugin("voice"), plugin("quicklinks"), plugin("sites"), () => ({ name: "mine" })])
        const entries = state().plugins.filter(({ name }) => ["voice", "quicklinks", "sites", "mine"].includes(name)).map(({ name, categories }) => ({ category: categories[0] ?? "", button: name }))
        const group = new Function(`${/function byCategory\([\s\S]*?\n}\n/.exec(html)?.[0]}; return byCategory`)()
        assert.deepEqual(group([...entries, { category: "Text", button: null }]), [["The Launcher", ["voice"]], ["Web", ["quicklinks", "sites"]], ["", ["mine"]]])
    })

    it("gives the page what to do first and the changelog from the plugin's file, and opens only a link that is there", async () => {
        const mine = Object.assign(() => ({ name: "mine" }), { readSource: () => "/**\n * Use it.\n *\n * ## Before you start\n *\n * Get a [token](https://x.test/t).\n *\n * ## Anything\n *\n * More.\n *\n * ## Changelog\n *\n * - Better.\n */\n" })
        const opened = []
        const { page, send } = launcher({}, [mine, () => ({ name: "system", commands: [{ id: "system.open", args: { target: {} }, run: ({ target }) => { opened.push(target) } }] })])
        const text = (plugin) => JSON.parse(page.handler(JSON.stringify({ do: "text", plugin })).text)
        assert.deepEqual(text("mine"), { setup: "Get a [token](https://x.test/t).", changelog: "- Better." })
        assert.deepEqual(text("demo"), { setup: "", changelog: "" })
        send({ do: "openInText", plugin: "mine", url: "https://x.test/t" })
        await tick()
        assert.match(JSON.stringify(send({ do: "openInText", plugin: "mine", url: "https://other.test" })), /there is no link/)
        assert.deepEqual(opened, ["https://x.test/t"])
    })

    it("says the version and the author of a plugin that names them", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const { state } = launcher({}, [() => ({ name: "mine", version: "1.2.0", author: "Ada" }), () => ({ name: "plain" })])
        const versionOf = new Function(`${/const versionOf = .*\n/.exec(html)?.[0]}; return versionOf`)()
        assert.deepEqual(["mine", "plain"].map((name) => versionOf(state().plugins.find((each) => each.name === name))), ["Version 1.2.0 · by Ada", ""])
    })

    it("lists the keys that a person starts with on the page General", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const source = /const firstKeys = [\s\S]*?\)\)\)\n/.exec(html)?.[0]
        const { state } = launcher({ "keybindings.json": '[{ "key": "ctrl+alt+v", "global": true, "command": "voice.search" }, { "key": "ctrl+alt+d", "global": true, "command": "demo.other" }, { "key": "cmd+j", "command": "voice.dictate" }]' }, [plugin("voice")])
        const keys = (mains) => new Function("state", `${source}; return firstKeys`)(state())(mains).map((each) => [each.key, each.label])
        assert.deepEqual(keys([{ group: { id: "voice" } }]), [["cmd+space", "Default Picker: Root"], ["ctrl+alt+v", "Voice: Speak a Command"]])
        assert.deepEqual(keys([]), [["cmd+space", "Default Picker: Root"]])
    })

    it("shows the key of the default picker as one, and a key added there follows the setting", () => {
        const { state, send, keys } = launcher({ "settings.json": '{ "quickOpen.defaultPicker": "demo" }' })
        const rows = () => state().keybindings.filter((each) => each.what.command === "quickOpen" && each.key).map(({ key, label, note }) => [key, label, note])
        assert.deepEqual(rows(), [["cmd+space", "Default Picker: Demo", "quickOpen"]])
        assert.ok(send({ do: "addKey", command: "quickOpen", key: "ctrl+space", global: true }).done)
        assert.deepEqual(keys(), [{ key: "ctrl+space", command: "quickOpen", global: true }])
        assert.deepEqual(rows().map(([key]) => key).sort(), ["cmd+space", "ctrl+space"])
    })

    it("sets the settings of a preset at once, and takes out what is the default", () => {
        const { send, settings, state } = launcher({ "settings.json": '{ "demo.size": 5, "ranking.usage": "frequency" }' }, [plugin("ranking")])
        const { presets } = state().plugins.find((each) => each.name === "ranking")
        // Every shipped preset can be set, and is then what the settings hold.
        for (const { title, settings: wanted } of presets) {
            assert.ok(send({ do: "preset", plugin: "ranking", title }).done, title)
            const now = Object.fromEntries(state().settings.map((each) => [each.key, each.value]))
            for (const [key, value] of Object.entries(wanted)) assert.equal(now[key], value, `${title}: ${key}`)
        }
        assert.deepEqual(state().problems, [])
        send({ do: "preset", plugin: "ranking", title: "VS Code, command palette" })
        assert.deepEqual(settings(), { "demo.size": 5, "quickOpen.matchType": "words", "ranking.whenTyped": "first", "ranking.learn": false, "ranking.unused": "alphabetical" })
        send({ do: "preset", plugin: "ranking", title: "Command Layer" })
        assert.deepEqual(settings(), { "demo.size": 5 })
        assert.match(send({ do: "preset", plugin: "ranking", title: "none" }).error, /no preset "none"/)
    })

    it("gives the page the icons it asks for", () => {
        const { page, host, state } = launcher()
        host.iconUrl = (icon) => icon.symbol === "gearshape" ? { url: "data:x", template: true } : null
        assert.equal(state().commands.find((each) => each.id === "settingswindow.open").icon, true)
        const answer = page.handler(JSON.stringify({ do: "icons", ids: ["settingswindow.open", "workbench.reload", "no.such"] }))
        assert.deepEqual(JSON.parse(answer.icons), { "settingswindow.open": { url: "data:x", template: true } })
    })

    it("loads the files at once after a change, and not after one that changes nothing", () => {
        const made = launcher({ "settings.json": '{ "demo.size": 4 }' })
        let loads = 0
        made.host.restart = () => { loads++ }
        const send = (value) => { made.state(); const answer = made.page.handler(JSON.stringify({ do: "set", key: "demo.size", value })); const before = loads; made.settle(); return [answer.saved, before, loads] }
        assert.deepEqual([send(5), send(5)], [[true, 0, 1], [false, 1, 1]])
    })

    it("gives the page a picture of what draws the list, as it is set now", () => {
        const drawer = (isAvailable) => ({ show() {}, update() {}, hide() {}, highlighted: () => 0, isAvailable: () => isAvailable, style: () => ({ size: 5 }), picture: (style, appearance) => `data:${JSON.stringify(style)} ${appearance}` })
        const made = launcher({ "settings.json": '{ "quickOpen.presenter": "own", "quickOpen.style": { "borderWidth": 3 } }' }, [() => ({ name: "drawers", presenters: { own: drawer(true), away: drawer(false) } })])
        assert.deepEqual(made.state().pictures, [{ name: "own", plugin: "drawers", isActive: true }, { name: "away", plugin: "drawers", isActive: false }])
        const ask = (presenter) => made.page.handler(JSON.stringify({ do: "picture", presenter, appearance: "dark" }))
        assert.deepEqual(ask("own"), { picture: 'data:{"borderWidth":3,"size":5} dark' })
        assert.deepEqual([ask("away"), ask("none")], [{ picture: null }, { picture: null }])
    })

    it("gives the page a picture of each choice of a setting that has them, and of nothing else", () => {
        const looks = () => ({ name: "looks", configuration: { look: { type: "string", default: "a", enum: ["a", "b"], enumPicture: (choice, appearance) => choice === "b" ? null : `data:${choice} ${appearance}` } } })
        const { page, state } = launcher({}, [looks])
        const named = (key) => state().settings.find((each) => each.key === key)
        assert.deepEqual([state().problems, named("looks.look").hasPictures, named("demo.way").hasPictures], [[], true, undefined])
        const ask = (key, choice) => page.handler(JSON.stringify({ do: "choice", key, choice, appearance: "light" }))
        assert.deepEqual(ask("looks.look", "a"), { picture: "data:a light" })
        assert.deepEqual([ask("looks.look", "b"), ask("looks.look", "c"), ask("demo.way", "a"), ask("gone", "a")], Array(4).fill({ picture: null }))
    })

    it("fills the place of a picture also when the page is drawn again meanwhile, and asks anew after a change", async () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const source = /function paintChoice\([\s\S]*?\n}\n/.exec(html)?.[0]
        const waiting = []
        const made = new Function("ask", `let pictureFor = "dark", drawnChoice = Promise.resolve(), drawnChoices = new Set()
            const choicePictures = {}, choiceForms = {}
            ${source}; return { paintChoice, change() { drawnChoices = new Set() } }`)(() => new Promise((done) => { waiting.push(done) }))
        const image = () => ({ isConnected: true, hidden: true, src: "", style: {} })
        const first = image()
        made.paintChoice(first, "k", "a")
        await tick()
        first.isConnected = false
        const second = image()
        made.paintChoice(second, "k", "a")
        waiting[0]({ picture: "data:1" })
        await tick()
        assert.deepEqual([second.src, second.hidden, waiting.length], ["data:1", false, 1])
        made.change()
        const third = image()
        made.paintChoice(third, "k", "a")
        assert.equal(third.src, "data:1", "the one from before stays")
        await tick()
        waiting[1]({ picture: "data:2" })
        await tick()
        assert.equal(third.src, "data:2")
    })

    it("shows the first choices as pictures, and the chosen one among them", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const source = /const fewOf = .*/.exec(html)?.[0]
        const fewOf = new Function("FEW", `${source}; return fewOf`)(3)
        assert.deepEqual([fewOf(["a", "b", "c", "d"], "b"), fewOf(["a", "b", "c", "d"], "d"), fewOf(["a", "b", "c", "d"], "gone")], [["a", "b", "c"], ["a", "b", "d"], ["a", "b", "c"]])
    })

    it("gives the page the things a plugin lists, with what each runs and its icon", async () => {
        const item = { kind: "app", id: "x.mail", label: "Mail", path: "/A/Mail.app" }
        const lister = () => ({
            name: "lister", commands: [{ id: "lister.open", args: { app: { kind: "app" } }, run() {} }],
            sources: { lister: { mode: "list", rows: () => [{ ...item, icon: { app: "x.mail" }, command: "lister.open" }, { kind: "window", id: "1", label: "Gone tomorrow", command: "lister.open" }] } },
        })
        const { page, host, state, send } = launcher({}, [lister])
        host.iconUrl = (icon) => ({ url: `data:${icon.app}`, template: false })
        const what = { command: "lister.open", args: { app: { kind: "app", id: "x.mail", label: "Mail", path: "/A/Mail.app" } } }
        const answer = await page.handler(JSON.stringify({ do: "things", source: "lister" }))
        assert.deepEqual(JSON.parse(answer.things), [{ what, label: "Mail", icon: "lister:x.mail" }])
        assert.deepEqual(JSON.parse(page.handler(JSON.stringify({ do: "icons", ids: ["lister:x.mail"] })).icons), { "lister:x.mail": { url: "data:x.mail", template: false } })
        // The page finds the key again by what it runs.
        assert.ok(send({ do: "addKey", ...what, key: "cmd+m", global: true }).done)
        assert.deepEqual(state().keybindings.filter((each) => JSON.stringify(each.what) === JSON.stringify(what)).map((each) => each.key), ["cmd+m"])
    })

    it("writes one alias for a command, and leaves an alias with arguments", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const source = /function aliasField\([\s\S]*?\n}\n/.exec(html)?.[0]
        const entries = [{ alias: "a", command: "x.go" }, { alias: "b", command: "x.go", args: { to: 1 } }]
        const sent = []
        const make = new Function("settingNamed", "setTo", "field", `${source}; return aliasField`)(() => ({ value: entries }), (key, value) => sent.push(value), (value, set) => ({ value, set }))
        const control = make("x.go", "Go")
        assert.equal(control.value, "a")
        control.set(" c ")
        control.set("")
        assert.deepEqual(sent, [[entries[1], { alias: "c", command: "x.go" }], [entries[1]]])
        const other = make("x.go", "Go", { to: 1 })
        assert.equal(other.value, "b")
        other.set("d")
        assert.deepEqual(sent[2], [entries[0], { alias: "d", command: "x.go", args: { to: 1 } }])
    })

    describe("a setting that holds commands", () => {
        const holder = () => ({
            name: "holder", commands: ["quiet", "loud", "last"].map((name) => ({ id: `holder.${name}`, run() {} })),
            configuration: {
                one: { type: "string", format: "command", default: "holder.quiet", description: "One." },
                many: { type: "array", default: ["gone.shipped"], items: { type: ["string", "object"], format: "command", lines: true, additionalProperties: false, properties: { command: { type: "string" }, title: { type: "string" }, args: { type: "object" } } }, description: "Many." },
            },
        })

        it("names what does not exist, but not in a shipped value or a plugin that is off", () => {
            const messages = (settings) => setup([demo, holder], { settings: JSON.stringify(settings) }).problems.map((problem) => problem.message).filter((message) => message.startsWith("holder"))
            assert.deepEqual(messages({}), [])
            assert.deepEqual(messages({ "holder.one": "holder.loud", "holder.many": ["holder.loud", "-", { command: "holder.last", args: { a: 1 } }] }), [])
            const wrong = { "holder.one": "no.such", "holder.many": ["holder.loud", { command: "gone.own" }, 3, { title: "x" }] }
            assert.deepEqual(messages(wrong).sort(), ['holder.many, entry 2: there is no command "gone.own"', "holder.many, entry 3: must be string or object, not number", "holder.many, entry 4: needs a command", 'holder.one: there is no command "no.such"'])
            assert.ok(!messages({ ...wrong, "holder.enabled": false }).some((message) => message.includes("there is no command")))
        })

        it("finds a command by its name first, then by its id", () => {
            const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
            const commands = [{ id: "quickOpen.hide", title: "Close", label: "Close" }, { id: "editor.open", label: "editor.open" }, { id: "a.b", title: "Open Issue", label: "GitHub: Open Issue" }]
            const find = new Function("state", `${/function commandsFor\([\s\S]*?\n}\n/.exec(html)?.[0]}; return commandsFor`)({ commands })
            assert.deepEqual(find("open").map((each) => each.id), ["a.b", "quickOpen.hide", "editor.open"])
            assert.deepEqual(find("issue GIT").map((each) => each.id), ["a.b"])
            assert.deepEqual(find(" "), [])
        })

        it("offers the ids to an editor of the file", () => {
            const { properties, definitions } = launcher({}, [holder]).kernel.settingsSchema()
            const [id, line, object] = properties["holder.many"].items.anyOf
            assert.ok(definitions.command.enum.includes("holder.loud"))
            assert.ok(!definitions.command.enum.includes("-"))
            assert.deepEqual([id, object.properties.command], [{ $ref: "#/definitions/command" }, id])
            assert.deepEqual([line.enum, object.required], [["-"], ["command"]])
        })

        it("is written with its lines, titles and args, and gives the page every command with a name", () => {
            const { send, settings, state } = launcher({}, [holder])
            const value = ["holder.loud", "-", { command: "holder.last", title: "Mine", args: { a: 1 } }]
            assert.ok(send({ do: "set", key: "holder.many", value }).done)
            assert.deepEqual(settings()["holder.many"], value)
            assert.match(send({ do: "set", key: "holder.many", value: [3] }).error, /must be string or object/)
            assert.match(send({ do: "set", key: "holder.many", value: [{ command: "holder.loud", icon: "x" }] }).error, /there is no "icon"/)
            assert.equal(state().commands.find((each) => each.id === "holder.quiet").label, "holder.quiet")
        })
    })

    it("writes a list of entries, and refuses one that lacks a part", () => {
        const { send, settings } = launcher({}, [plugin("quicklinks"), () => ({ name: "box", configuration: { units: { type: "array", default: [], items: { type: "object", properties: { unit: { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 } } } } } })])
        const set = (key, value) => send({ do: "set", key, value })
        assert.ok(set("quicklinks.links", [{ title: "Mail", url: "https://mail.example.com", prefix: "m " }]).done)
        assert.deepEqual(settings()["quicklinks.links"], [{ title: "Mail", url: "https://mail.example.com", prefix: "m " }])
        assert.match(set("quicklinks.links", [{ title: "Mail" }]).error, /needs a url/)
        assert.match(set("quicklinks.links", [{ title: "Mail", url: "x", colour: "red" }]).error, /there is no "colour"/)
        assert.match(set("box.units", [{ unit: [1] }]).error, /needs 2 values/)
        assert.ok(set("box.units", [{ unit: [1, 2] }]).done)
        assert.match(set("quickOpen.keyGroups", { "ctrl+k m": { icon: { symbol: "play" } } }).error, /needs a title/)
        assert.ok(set("quickOpen.keyGroups", { "ctrl+k m": { title: "Media", icon: { symbol: "play" } } }).done)
    })

    it("reads a part that is a list or an object as JSON, and a text as it is", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const make = new Function("textControl", `${/const asText = [\s\S]*?\nfunction jsonControl[\s\S]*?\n}\n/.exec(html)?.[0]}; return jsonControl`)(({ value }, read) => ({ value, read }))
        const typed = (type, text) => { let got; make({ key: "k 1 part", type }, (value) => { got = value }).read(text); return got }
        assert.equal(typed(["string", "array"], "ls -l | wc"), "ls -l | wc")
        assert.deepEqual(typed(["string", "array"], '["ls", "-l"]'), ["ls", "-l"])
        assert.deepEqual(typed("array", "[0, 0, 0.5, 1]"), [0, 0, 0.5, 1])
        assert.equal(typed("array", ""), null)
        assert.equal(typed("array", "0, 0"), "0, 0")
        assert.equal(typed(["string", "array"], "[ -f y ] && echo"), "[ -f y ] && echo")
        assert.equal(make({ key: "k", type: "array", value: [1, "a"] }, () => {}).value, '[1,"a"]')
    })

    it("takes a plugin of a person's own that declares only a name, or a setting with a type", () => {
        const { state, problems } = launcher({ "settings.json": '{ "own.things": [{ "a": 1 }] }' }, [() => ({ name: "bare" }), () => ({ name: "own", configuration: { things: { type: "array", default: [] }, free: {} } })])
        assert.deepEqual(problems, [])
        assert.deepEqual(state().problems, [])
        assert.deepEqual(state().settings.find((each) => each.key === "own.things").value, [{ a: 1 }])
        assert.equal(state().plugins.find((each) => each.name === "bare").displayName, "bare")
    })

    it("changes one field of a list and keeps the comments, then takes it back", () => {
        const { send, list, texts, settings } = launcher({ "settings.json": '// mine\n{\n    "demo.size": 4, // four\n}\n' })
        assert.deepEqual(send({ do: "list", name: "demo", field: "order", value: "given" }), { done: true, saved: true, name: null })
        assert.equal(list("demo").values.order, "given")
        assert.deepEqual(list("demo").changed, ["order"])
        assert.match(texts["settings.json"], /^\/\/ mine\n\{\n {4}"demo\.size": 4, \/\/ four\n/)
        send({ do: "list", name: "demo", field: "order", value: null })
        assert.deepEqual(settings(), { "demo.size": 4 })
    })

    it("keeps the keys of a list whose prefix changes", async () => {
        const { send, list, kernel, host } = launcher({ "keybindings.json": '[{ "key": "cmd+e", "command": "quickOpen", "args": { "query": "demo " } }]' })
        assert.deepEqual(send({ do: "list", name: "demo", field: "prefix", value: "d " }), { done: true, saved: true, name: null })
        assert.deepEqual(list("demo").keys.map((entry) => entry.key).sort(), ["cmd+d", "cmd+e"])
        kernel.enter()
        kernel.press("cmd+d")
        await tick()
        assert.equal(host.view.placeholder, "Demo rows")
    })

    it("puts sources first in a list", () => {
        const { send, list, state } = launcher()
        send({ do: "list", name: "root", field: "sections", value: [{ source: "demo.one", limit: 2 }] })
        assert.deepEqual(list("root").values.sections, [{ source: "demo.one", limit: 2 }])
        assert.deepEqual(state().problems, [])
    })

    it("refuses a prefix that is taken, an unknown list and a field it does not know", () => {
        const { send, texts } = launcher()
        assert.match(send({ do: "list", name: "recent", field: "prefix", value: "demo " }).error, /already opens Demo/)
        assert.match(send({ do: "list", name: "nope", field: "order", value: "given" }).error, /no list/)
        assert.match(send({ do: "list", name: "demo", field: "commands", value: [] }).error, /cannot be changed/)
        assert.ok(send({ do: "constructor" }).error)
        assert.equal(texts["settings.json"], null)
    })

    it("makes, switches off, switches on and deletes a list", () => {
        const { send, list, settings } = launcher()
        const { name } = send({ do: "create", title: "Demo", prefix: "my ", sources: ["demo.two"] })
        assert.equal(name, "demo-2")
        assert.deepEqual([list(name).own, list(name).sources], [true, ["demo.two"]])
        send({ do: "list", name: "demo", field: "enabled", value: false })
        assert.equal(list("demo").enabled, false)
        send({ do: "list", name: "demo", field: "enabled", value: null })
        assert.equal(list("demo").enabled, true)
        send({ do: "reset", name })
        assert.equal(list(name), undefined)
        assert.deepEqual(settings(), {})
    })

    it("shows a shipped key that the person's file removes, and puts it back", () => {
        const { send, state, list, keys } = launcher()
        send({ do: "removeKey", name: "demo", key: "cmd+d" })
        assert.deepEqual(keys(), [{ key: "cmd+d", command: "-quickOpen" }])
        assert.deepEqual(list("demo").keys, [{ key: "cmd+d", global: false, own: false, removed: true }])
        assert.deepEqual(state().keybindings.filter((row) => row.what.name === "demo").map((row) => [row.key, row.removed, row.source]), [["cmd+d", true, "demo"]])
        assert.ok(send({ do: "removeKey", name: "demo", key: "cmd+d" }).error)
        assert.ok(send({ do: "restoreKey", name: "demo", key: "cmd+d" }).done)
        assert.deepEqual(keys(), [])
        assert.deepEqual(list("demo").keys, [{ key: "cmd+d", global: false, own: false }])
        assert.match(send({ do: "restoreKey", name: "demo", key: "cmd+d" }).error, /was not removed/)
    })

    it("removes the key with the condition that was clicked", () => {
        const file = [{ key: "f5", command: "workbench.reload", when: "a" }, { key: "f5", command: "workbench.reload", when: "b" }]
        const { send, keys } = launcher({ "keybindings.json": JSON.stringify(file) })
        assert.ok(send({ do: "removeKey", command: "workbench.reload", key: "f5", when: "a" }).done)
        assert.deepEqual(keys(), [file[1]])
    })

    it("changes nothing until the page shows the file as it is", () => {
        const { page, texts, state } = launcher()
        const send = (message) => page.handler(JSON.stringify(message))
        const show = (element) => ({ do: "show", name: "root", element, value: false })
        assert.ok(send(show("demo.one")).saved)
        const first = texts["settings.json"]
        assert.match(send(show("workbench.reload")).error, /settings.json has just changed/)
        assert.equal(texts["settings.json"], first)
        state()
        assert.ok(send(show("workbench.reload")).done)
        texts["settings.json"] = '{ "demo.tags": ["typed in the editor"] }'
        assert.match(send({ do: "set", key: "demo.tags", value: ["b"] }).error, /has just changed/)
        assert.equal(send({ do: "edit", file: "settings" }).saved, false)
    })

    it("says when a change made no difference, as the files are not read again then", () => {
        const { send } = launcher({ "settings.json": '{ "demo.size": 5 }' })
        assert.equal(send({ do: "set", key: "demo.size", value: 5 }).saved, false)
        assert.equal(send({ do: "set", key: "demo.size", value: 6 }).saved, true)
    })

    it("does not save over an entry it left out as wrong, but resets the setting", () => {
        const text = '{ "demo.tags": ["a", 5], "pickers": { "root": { "without": ["demo.one", 5] } } }'
        const { send, texts } = launcher({ "settings.json": text })
        assert.match(send({ do: "set", key: "demo.tags", value: ["a", "b"] }).error, /Correct this in settings.json first. demo.tags, entry 2: must be string/)
        assert.match(send({ do: "show", name: "root", element: "demo.one", value: true }).error, /Correct this .*without, entry 2/)
        assert.equal(texts["settings.json"], text)
        assert.ok(send({ do: "set", key: "demo.tags", value: null }).done)
    })

    it("leaves the keys alone when a new prefix cannot be saved, and does not write one twice", () => {
        const broken = launcher({ "settings.json": '{ "pickers": [] }' })
        assert.ok(broken.send({ do: "list", name: "demo", field: "prefix", value: "x " }).error)
        assert.equal(broken.texts["keybindings.json"], null)
        const { send, keys } = launcher()
        for (const value of ["x ", null, "z "]) assert.ok(send({ do: "list", name: "demo", field: "prefix", value }).done)
        assert.deepEqual(keys(), [{ key: "cmd+d", command: "quickOpen", args: { picker: "demo" } }])
    })

    it("does not give a list its shipped prefix back when another list has taken it", () => {
        const { send } = launcher()
        send({ do: "list", name: "demo", field: "prefix", value: "x " })
        assert.ok(send({ do: "create", title: "Mine", prefix: "demo ", sources: ["demo.one"] }).done)
        assert.match(send({ do: "list", name: "demo", field: "prefix", value: null }).error, /already opens Mine/)
        assert.ok(send({ do: "create", title: "Bad", prefix: 5, sources: ["demo.one"] }).error)
        assert.ok(send({ do: "create", title: "Bad", prefix: "", sources: ["zz"] }).error)
        assert.ok(send({ do: "list", name: "demo", field: "constructor", value: 1 }).error)
    })

    it("adds a double tap for the open launcher, which no sequence of keys can be", () => {
        const { send, keys } = launcher({})
        send({ do: "addKey", name: "demo", key: "Shift Shift", global: false })
        assert.deepEqual(keys(), [{ key: "shift shift", command: "quickOpen", args: { picker: "demo" } }])
        for (const global of [true, false]) assert.ok(send({ do: "scopeKey", name: "demo", key: "shift shift", global }).done)
    })

    it("adds a key for a list and removes it again", () => {
        const { send, list, keys } = launcher({ "keybindings.json": '[\n    // first\n    { "key": "cmd+j", "command": "workbench.reload" }\n]\n' })
        send({ do: "addKey", name: "demo", key: "Shift+Cmd+L", global: true })
        assert.deepEqual(keys()[1], { key: "shift+cmd+l", command: "quickOpen", args: { picker: "demo" }, global: true })
        assert.deepEqual(list("demo").keys.map((entry) => [entry.key, entry.global, entry.own]), [["cmd+d", false, false], ["shift+cmd+l", true, true]])
        send({ do: "removeKey", name: "demo", key: "shift+cmd+l" })
        assert.deepEqual(keys(), [{ key: "cmd+j", command: "workbench.reload" }])
        send({ do: "removeKey", name: "demo", key: "cmd+d" })
        assert.deepEqual(list("demo").keys.filter((entry) => !entry.removed), [])
    })

    it("gives a command a key, and takes a shipped one away", () => {
        const { send, state, keys } = launcher()
        const of = (id) => state().commands.find((command) => command.id === id).keys.map((entry) => entry.key)
        send({ do: "addKey", command: "workbench.reload", key: "f5" })
        assert.deepEqual(keys(), [{ key: "f5", command: "workbench.reload" }])
        assert.deepEqual(of("workbench.reload"), ["f5"])
        send({ do: "removeKey", command: "workbench.reload", key: "f5" })
        assert.deepEqual([of("workbench.reload"), keys()], [[], []])
        assert.match(send({ do: "addKey", command: "no.such", key: "f6" }).error, /no command/)
    })

    it("refuses a key that is taken, needed for typing, or no key", () => {
        const { send, texts } = launcher()
        assert.match(send({ do: "addKey", name: "demo", key: "cmd+k" }).error, /already runs Show the commands for the highlighted row/)
        assert.match(send({ do: "addKey", name: "demo", key: "a" }).error, /search field/)
        assert.match(send({ do: "addKey", name: "demo", key: "cmd+" }).error, /not a key/)
        assert.equal(texts["keybindings.json"], null)
    })

    it("sets a setting of the right kind, and puts it back", () => {
        const { send, settings } = launcher()
        send({ do: "set", key: "demo.way", value: "b" })
        assert.deepEqual(settings(), { "demo.way": "b" })
        assert.match(send({ do: "set", key: "demo.way", value: "z" }).error, /must be one of/)
        assert.match(send({ do: "set", key: "demo.size", value: "3" }).error, /must be number/)
        assert.match(send({ do: "set", key: "no.such", value: 1 }).error, /no setting/)
        send({ do: "set", key: "demo.way", value: null })
        assert.deepEqual(settings(), {})
    })

    it("does not write a file with a mistake, and says so", () => {
        const broken = '{ "demo.size": 1 "x": 2 }'
        const { send, state, texts } = launcher({ "settings.json": broken })
        assert.deepEqual(state().unreadable, ["settings.json"])
        assert.match(send({ do: "set", key: "demo.size", value: 2 }).error, /settings\.json was not changed/)
        assert.equal(texts["settings.json"], broken)
    })

    it("cannot switch itself or the launcher's own lists off", () => {
        const { state, page } = launcher({ "settings.json": '{ "settingswindow.enabled": false, "workbench.enabled": false }' })
        assert.notEqual(page.handler, null)
        assert.ok(state().lists.some((each) => each.name === "root"))
        assert.ok(!state().settings.some((each) => ["settingswindow.enabled", "workbench.enabled"].includes(each.key)))
        assert.equal(state().problems.length, 2)
    })

    it("gives a prefix that is a word its space", () => {
        const { send, list } = launcher()
        assert.ok(send({ do: "list", name: "demo", field: "prefix", value: "work" }).done)
        assert.equal(list("demo").prefix, "work ")
        const { name } = send({ do: "create", title: "Mine", prefix: "my", sources: ["demo.one"] })
        assert.equal(list(name).prefix, "my ")
        assert.ok(send({ do: "list", name: "demo", field: "prefix", value: "!" }).done)
        assert.equal(list("demo").prefix, "!")
    })

    it("opens at the row whose key is to be set, and sets it", async () => {
        const things = () => ({
            name: "things", commands: [{ id: "things.open", title: "Open Thing", args: { thing: { kind: ["folder", "window"] } }, run() {} }, { id: "things.go", title: "Go", run() {} }],
            sources: { things: { mode: "list", pickers: ["root"], rows: () => [
                { kind: "folder", id: "/a", label: "Folder A", path: "/a", command: "things.open", icon: { symbol: "x" } },
                { kind: "window", id: "7", label: "Window", command: "things.open" }, { kind: "saved", id: "s", label: "Saved", command: "things.go", args: { n: 1 } },
            ] } },
        })
        const made = launcher({}, [things])
        const actions = async (label) => {
            made.kernel.hide()
            made.kernel.enter()
            await tick()
            made.host.highlight(label)
            made.kernel.press("cmd+k")
            await tick()
            return made.host.labels()
        }
        assert.ok(!(await actions("Window")).includes("Set Keybinding…"))
        for (const [label, what] of [["Saved", { command: "things.go", args: { n: 1 } }], ["Folder A", { command: "things.open", args: { thing: { kind: "folder", id: "/a", label: "Folder A", path: "/a" } } }]]) {
            assert.ok((await actions(label)).includes("Set Keybinding…"))
            await made.host.pick("Set Keybinding…")
            const state = made.state()
            assert.deepEqual(state.open, what)
            assert.equal(state.keybindings.find((row) => JSON.stringify(row.what) === JSON.stringify(what)).label, label)
            // It is opened once; the next drawing stays where the person is.
            assert.equal(made.state().open, undefined)
            assert.ok(made.send({ do: "addKey", ...what, key: label === "Saved" ? "ctrl+alt+s" : "ctrl+alt+f", global: true }).done)
        }
        assert.deepEqual(made.keys().map((entry) => entry.key), ["ctrl+alt+s", "ctrl+alt+f"])
        assert.deepEqual(made.kernel.getProblems(), [])
    })

    describe("opened for a command or its plugin", () => {
        const tool = () => ({
            name: "tool", displayName: "Tool", commands: [{ id: "tool.go", title: "Go", run() {} }],
            pickers: [{ name: "tool.list", title: "Tool List", prefix: "tool ", sources: ["tool.rows"] }],
            sources: { "tool.rows": { mode: "list", pickers: ["root"], rows: () => [
                { kind: "command", id: "tool.go", key: "with", label: "Go Far", command: "tool.go", args: { n: 1 } },
                { kind: "picker", id: "tool.list", label: "Tool List", picker: "tool.list" },
                { kind: "picker", id: "mine", label: "My List", picker: "mine" },
                { kind: "folder", id: "/a", label: "Folder A", path: "/a", command: "tool.go", args: { n: 2 } },
                { kind: "thing", id: "t", label: "Thing", picker: "tool.list" },
            ] } },
        })
        async function opened(label, query = "") {
            const made = launcher({ "settings.json": '{ "pickers": { "mine": { "title": "My List", "sources": ["demo.one"] } } }' }, [tool])
            made.kernel.enter({ query })
            await tick()
            assert.ok(made.host.labels().includes(label), label)
            made.host.highlight(label)
            made.kernel.press("cmd+k")
            await tick()
            const offered = made.host.labels().filter((each) => each.startsWith("Configure"))
            const pick = async (action) => { await made.host.pick(action); const { open, page } = made.state(); return { open, page } }
            return { ...made, offered, pick }
        }

        it("shows the command on the page of its plugin, once", async () => {
            const { offered, pick, state } = await opened("Go", ">")
            assert.deepEqual(offered, ["Configure Command", "Configure Extension"])
            assert.deepEqual(await pick("Configure Command"), { open: { command: "tool.go" }, page: "set:tool" })
            // The page finds the row by this text, among those of the plugin.
            assert.ok(state().keybindings.some((row) => row.plugin === "tool" && JSON.stringify(row.what) === '{"command":"tool.go"}'))
            assert.deepEqual([state().open, state().page], [undefined, undefined])
        })

        it("shows the command itself for a row that gives it arguments", async () => {
            const { pick } = await opened("Go Far")
            assert.deepEqual(await pick("Configure Command"), { open: { command: "tool.go" }, page: "set:tool" })
        })

        it("shows the page of the plugin of a command and of a list", async () => {
            assert.deepEqual(await (await opened("Go", ">")).pick("Configure Extension"), { open: undefined, page: "set:tool" })
            const list = await opened("Tool List")
            assert.deepEqual(list.offered, ["Configure Extension"])
            assert.deepEqual(await list.pick("Configure Extension"), { open: undefined, page: "set:tool" })
        })

        it("shows a command whose plugin has no page among the keys", async () => {
            const { offered, pick } = await opened("Preferences: Open Settings", ">")
            assert.deepEqual(offered, ["Configure Command"])
            assert.deepEqual(await pick("Configure Command"), { open: { command: "settingswindow.open" }, page: undefined })
        })

        it("is offered for nothing else", async () => {
            assert.deepEqual((await opened("My List")).offered, [])
            assert.deepEqual((await opened("Folder A")).offered, [])
            assert.deepEqual((await opened("Thing")).offered, [])
        })

        it("is where the page goes", () => {
            const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
            const source = /function openAsked\([\s\S]*?\n}\n/.exec(html)?.[0]
            const goes = (state) => new Function("state", `let editing = "before", at = "before"; const show = (name) => { at = name }; ${source}; openAsked(); return [at, editing]`)(state)
            assert.deepEqual(goes({ open: { command: "tool.go" }, page: "set:tool" }), ["set:tool", '{"command":"tool.go"}'])
            assert.deepEqual(goes({ open: { name: "demo" } }), ["keys", '{"name":"demo"}'])
            assert.deepEqual(goes({ page: "set:tool" }), ["set:tool", null])
            assert.deepEqual(goes({}), ["before", "before"])
        })
    })

    it("changes where a key of the person's own works", () => {
        const { send, keys } = launcher()
        send({ do: "addKey", name: "demo", key: "cmd+j" })
        assert.ok(send({ do: "scopeKey", name: "demo", key: "cmd+j", global: true }).done)
        assert.equal(keys()[0].global, true)
        assert.ok(send({ do: "scopeKey", name: "demo", key: "cmd+j", global: false }).done)
        assert.equal(keys()[0].global, undefined)
        assert.match(send({ do: "scopeKey", name: "demo", key: "cmd+d", global: true }).error, /not set in keybindings.json/)
    })

    it("tells what a list has in the file, puts any part back, and describes a list that is off", () => {
        const { send, list, settings } = launcher({ "settings.json": '{ "pickers": { "demo": { "without": ["demo.one"] }, "home": { "enabled": false, "title": 7 } } }' })
        assert.deepEqual(list("demo").written, { without: ["demo.one"] })
        assert.equal(typeof list("home").title, "string")
        assert.match(list("home").description, /\w/)
        assert.ok(send({ do: "list", name: "demo", field: "without", value: null }).done)
        assert.equal(settings().pickers.demo, undefined)
    })
})

// Stands for whatever a plugin asks of its host while it loads.
const anything = () => new Proxy(function () {}, {
    get: (_, key) => key === Symbol.toPrimitive ? () => "" : key === Symbol.iterator ? function* () {} : key === "then" ? undefined : anything(),
    apply: () => anything(),
})

describe("the shipped plugins", () => {
    const names = fs.readdirSync(path.join(__dirname, "..", "CommandLayer.spoon2", "plugins")).map((file) => file.replace(/\.js$/, ""))

    for (const name of names) {
        // So that the settings window can change it. A person's own plugin need not say it.
        it(`${name} says what each of its settings holds`, () => {
            for (const [key, declared] of Object.entries(plugin(name)(anything()).configuration ?? {})) {
                assert.ok(declared.type, key)
                assert.ok(!["array", "object"].includes(declared.type) || declared.items || declared.properties || declared.additionalProperties, key)
            }
        })

        it(`${name} says what it does in a few short sentences`, () => {
            const { displayName, description, links, context } = plugin(name)(anything())
            assert.ok(typeof displayName === "string" && typeof description === "string", "it has no displayName and description")
            const needed = Object.values(context ?? {}).map((entry) => entry?.title ?? "").join(" ")
            for (const [link, url] of Object.entries(links ?? {})) {
                assert.ok(description.includes(link) || needed.includes(link), `"${link}" is not in its text`)
                assert.match(url, /^https:\/\//)
            }
            assert.ok(description.length <= 280 && description.endsWith("."), `${description.length}: ${description}`)
        })
    }
})
