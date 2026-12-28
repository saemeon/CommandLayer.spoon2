"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const birds = () => ({
    name: "birds",
    sources: { birds: { mode: "list", rows: () => [{ label: "Heron" }, { label: "Wren" }] } },
    pickers: [
        { name: "birds", title: "Birds", prefix: "birds ", placeholder: "Search birds", sources: ["birds"] },
        { name: "nests", title: "Nests", sources: ["birds"] },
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

    it("lists each picker with a prefix, also of plugins loaded later, and not itself", async () => {
        const { host } = await open("?")
        // Without a title a picker goes by its placeholder, then by its name.
        assert.deepEqual(shown(host), [
            ["Birds", "type 'birds '"],
            ["Commands", "type '>'"],
            ["Recent", "type 'recent '"],
            ["Search trees", "type '#'"],
            ["bare", "type 'bare '"],
        ])
    })

    it("lists a picker as settings.json changed it", async () => {
        const settings = '{ "pickers": { "birds": { "prefix": "b " }, "trees": { "enabled": false }, "bare": { "prefix": "" }, "mine": { "title": "Mine", "prefix": "my ", "sources": ["birds"] } } }'
        const { host } = await open("?", [birds, trees], { settings })
        assert.deepEqual(shown(host), [["Birds", "type 'b '"], ["Commands", "type '>'"], ["Mine", "type 'my '"], ["Recent", "type 'recent '"]])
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

describe("help, in the entry picker", () => {
    const pickersIn = (host) => host.view.rows.filter((row) => row.kind === "picker").map((row) => row.label)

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

    it("does not show a picker without a prefix, the help itself, or a command a second time", async () => {
        const { host } = await open("nests", [birds, words])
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
