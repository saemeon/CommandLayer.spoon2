"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, tick, plugin } = require("./fakehost.js")

const birds = () => ({
    name: "birds",
    sources: { birds: { mode: "list", rows: () => [{ label: "Heron" }, { label: "Wren" }] } },
    pickers: [
        { name: "birds", title: "Birds", prefix: "birds ", placeholder: "Search birds", sources: ["birds"] },
        { name: "nests", title: "Nests", description: "Where they live", keywords: ["eggs"], sources: ["birds"] },
        { name: "inner", title: "Inner", palette: false, sources: ["birds"] },
    ],
})
const trees = () => ({
    name: "trees",
    sources: { trees: { mode: "list", rows: () => [{ label: "Oak" }] } },
    pickers: [
        { name: "trees", prefix: "#", placeholder: "Search trees", sources: ["trees"] },
        { name: "bare", prefix: "bare ", sources: ["trees"] },
    ],
})
const words = () => ({
    name: "words",
    context: { online: () => false },
    commands: [
        { id: "words.define", title: "Define ${query}", category: "Words", prefix: "define ", args: { query: { text: true } }, run: () => {} },
        { id: "words.plain", title: "Plain", run: () => {} },
        { id: "words.hidden", prefix: "hidden ", args: { query: { text: true } }, run: () => {} },
        { id: "words.lookup", title: "Look Up", prefix: "lookup ", when: "online", args: { query: { text: true } }, run: () => {} },
    ],
})

// Help is loaded before the plugins whose pickers it lists.
async function open(query, plugins = [birds, trees], options = {}) {
    const made = setup([plugin("workbench"), plugin("help"), ...plugins], options)
    made.kernel.enter()
    await tick()
    await made.host.type(query)
    return made
}

const shown = (host) => host.view.rows.map((row) => [row.label, row.description]).sort()

describe("help", () => {
    it("loads without a problem", () => {
        const { kernel, problems } = setup([plugin("workbench"), plugin("help")])
        assert.deepEqual(problems, [])
        assert.equal(kernel.getPickers().find((picker) => picker.name === "help")?.prefix, "?")
    })

    it("lists each picker, also of plugins loaded later, and neither itself nor one that only a command opens", async () => {
        const { host } = await open("?")
        // Without a title a picker goes by its placeholder, then by its name.
        assert.deepEqual(shown(host), [
            ["Birds", "type 'birds '"],
            ["Commands", "type '>'"],
            ["Nests", "Where they live"],
            ["Recent", "type 'recent '"],
            ["Search trees", "type '#'"],
            ["bare", "type 'bare '"],
        ])
    })

    it("lists a picker as settings.json changed it", async () => {
        const settings = '{ "pickers": { "birds": { "prefix": "b " }, "trees": { "enabled": false }, "bare": { "prefix": "" }, "mine": { "title": "Mine", "prefix": "my ", "sources": ["birds"] } } }'
        const { host } = await open("?", [birds, trees], { settings })
        assert.deepEqual(shown(host), [["Birds", "type 'b '"], ["Commands", "type '>'"], ["Mine", "type 'my '"], ["Nests", "Where they live"], ["Recent", "type 'recent '"], ["bare", undefined]])
    })

    it("lists a command with a prefix, unless it has no title or its clause does not hold", async () => {
        const { host } = await open("?", [words])
        assert.deepEqual(shown(host), [["Commands", "type '>'"], ["Recent", "type 'recent '"], ["Words: Define …", "type 'define '"]])
    })

    it("switches to the picked picker, with its prefix typed", async () => {
        const { host } = await open("?")
        await host.pick("Birds")
        assert.equal(host.visible, true)
        assert.equal(host.view.query, "birds ")
        assert.equal(host.view.placeholder, "Search birds")
        assert.deepEqual(host.labels(), ["Heron", "Wren"])
    })

    it("switches to the picked command, with its prefix typed", async () => {
        const { host } = await open("?", [words])
        await host.pick("Words: Define …")
        assert.equal(host.visible, true)
        assert.equal(host.view.query, "define ")
        assert.deepEqual(host.labels(), ["Words: Define …"])
    })

    it("narrows the rows by title and by prefix", async () => {
        const { host } = await open("?bird")
        assert.deepEqual(host.labels(), ["Birds"])
        await host.type("?#")
        assert.deepEqual(host.labels(), ["Search trees"])
    })
})

const pickersIn = (host) => host.view.rows.filter((row) => row.kind === "picker").map((row) => row.label)

describe("help, in the entry picker", () => {
    it("shows a picker by its title or its prefix once something is typed", async () => {
        const { host } = await open("")
        assert.deepEqual(pickersIn(host), [])
        await host.type("bir")
        assert.deepEqual(pickersIn(host), ["Birds"])
        await host.type("bare")
        assert.deepEqual(pickersIn(host), ["bare"])
    })

    it("types the prefix when such a row is picked", async () => {
        const { host } = await open("bir")
        await host.pick("Birds")
        assert.equal(host.visible, true)
        assert.equal(host.view.query, "birds ")
        assert.deepEqual(host.labels(), ["Heron", "Wren"])
    })

    it("shows a panel that has its own row there once", async () => {
        const { host } = await open("awake", [plugin("keepawake")])
        assert.equal(host.labels().filter((label) => label === "Keep Awake").length, 1)
        await host.type("keep aw")
        assert.equal(host.labels().filter((label) => label === "Keep Awake").length, 1)
    })

    it("finds a picker without a prefix by its title and its other words, and opens it", async () => {
        const { host } = await open("eggs", [birds])
        assert.deepEqual(pickersIn(host), ["Nests"])
        await host.type("nest")
        await host.pick("Nests")
        assert.deepEqual([host.visible, host.view.query, host.labels()], [true, "", ["Heron", "Wren"]])
        await host.type("wr")
        assert.deepEqual(host.labels(), ["Wren"])
    })

    it("does not show a picker that only a command opens, the help itself, or a command a second time", async () => {
        const { host } = await open("inner", [birds, words])
        assert.deepEqual(pickersIn(host), [])
        await host.type("help")
        assert.deepEqual(pickersIn(host), [])
        await host.type("define")
        assert.equal(host.labels().filter((label) => label.includes("Define")).length, 1)
        assert.deepEqual(pickersIn(host), [])
    })
})

describe("help, after narrowing", () => {
    it("opens the picked picker with its prefix alone, not with the text typed to find it", async () => {
        const other = () => ({ name: "o", sources: { "o.rows": { mode: "list", pickers: ["things"], rows: () => [{ label: "thing" }] } }, pickers: [{ name: "things", title: "Things", prefix: "things " }] })
        const { kernel, host } = setup([plugin("workbench"), plugin("help"), other])
        kernel.enter({ query: "?thin" })
        await tick()
        await host.pick("Things")
        assert.equal(host.view.query, "things ")
    })
})

describe("the shipped lists", () => {
    const names = fs.readdirSync(path.join(__dirname, "..", "CommandLayer.spoon2", "plugins")).map((file) => file.replace(/\.js$/, ""))
    const colorPicker = () => ({
        name: "picks",
        sources: { picks: { mode: "list", pickers: ["root"], rows: () => [{ kind: "spoonAction", label: "ColorPicker: Pick a color", command: "picks.run" }] } },
        commands: [{ id: "picks.run", run: () => {} }],
    })
    const all = () => setup([...names.map(plugin), colorPicker], { settings: JSON.stringify(Object.fromEntries(names.map((name) => [`${name}.enabled`, true]))) })

    it("take no word from a search but recent and context", () => {
        const { kernel } = all()
        const prefixes = [...kernel.getPickers(), ...kernel.getCommands()].map(({ prefix }) => prefix).filter(Boolean)
        assert.deepEqual(prefixes.sort(), [">", "?", "context ", "recent "])
    })

    it("are found by the words that were their prefixes", async () => {
        const { kernel, host } = all()
        kernel.enter()
        await tick()
        const words = {
            menus: "menus", tabs: "tabs", sessions: "claude.sessions", color: "colors", colour: "colors", spaces: "spaces", desktops: "spaces", files: "files", folders: "files.folders", downloads: "files.downloads", screenshots: "screenshots", "find spoons": "findspoons",
            repos: "repositories", prs: "pullRequests", issues: "issues", awake: "keepawake", clipboard: "maccy.history", new: "new", doi: "papers", ports: "processes.ports", "slack search": "slackMessages", vpn: "vpn", windows: "windows", zellij: "zellij", event: "newEvent",
        }
        for (const [word, name] of Object.entries(words)) {
            await host.type(word)
            const title = kernel.getPickers().find((picker) => picker.name === name)?.title
            assert.ok(pickersIn(host).includes(title), word)
        }
    })

    it("come first by their whole name", async () => {
        const { kernel, host } = all()
        kernel.enter()
        await tick()
        for (const name of ["Files", "Tabs", "Notes", "Projects", "Desktops", "Shortcuts", "New", "Recent"]) {
            await host.type(name.toLowerCase())
            assert.equal(host.labels()[0], name)
        }
    })

    it("leave a search that starts like the name of one alone", async () => {
        const { kernel, host } = all()
        kernel.enter()
        await tick()
        for (const text of ["color pick", "colour pick", "pick color"]) {
            await host.type(text)
            assert.ok(host.labels().includes("ColorPicker: Pick a color"), text)
        }
    })
})
