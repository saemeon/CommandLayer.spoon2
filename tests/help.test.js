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
            ["Recent", "type 'recent '"],
            ["Run a command", "type '>'"],
            ["Search trees", "type '#'"],
            ["bare", "type 'bare '"],
        ])
    })

    it("lists a picker as settings.json changed it", async () => {
        const settings = '{ "pickers": { "birds": { "prefix": "b " }, "trees": { "enabled": false }, "bare": { "prefix": "" }, "mine": { "title": "Mine", "prefix": "my ", "sources": ["birds"] } } }'
        const { host } = await open("?", [birds, trees], { settings })
        assert.deepEqual(shown(host), [["Birds", "type 'b '"], ["Mine", "type 'my '"], ["Recent", "type 'recent '"], ["Run a command", "type '>'"]])
    })

    it("lists a command with a prefix, unless it has no title or its clause does not hold", async () => {
        const { host } = await open("?", [words])
        assert.deepEqual(shown(host), [["Recent", "type 'recent '"], ["Run a command", "type '>'"], ["Words: Define …", "type 'define '"]])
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
