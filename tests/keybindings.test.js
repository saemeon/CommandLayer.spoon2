"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const birds = () => ({
    name: "birds",
    commands: [
        { id: "birds.feed", title: "Feed", category: "Birds", icon: { symbol: "leaf" }, run: () => {} },
        { id: "birds.find", title: "Find ${query}", args: { query: { text: true } }, run: () => {} },
        { id: "birds.silent", run: () => {} },
    ],
    keybindings: [
        { key: "cmd+shift+b", command: "birds.feed" },
        { key: "cmd+j", command: "birds.find" },
    ],
})

// Without the workbench plugin's own keys, the list holds only what a test binds.
const workbench = (cl) => ({ ...plugin("workbench")(cl), keybindings: [] })

// `entries` is what the person's keybindings.json holds.
async function open(entries = [], query = "keybindings ") {
    const opened = []
    const services = {
        userDir: () => "/cl",
        readUserFile: () => "[]",
        open: (target, options) => { opened.push([target, options]) },
    }
    // Loaded before the plugin whose keys it lists.
    const made = setup([workbench, plugin("keybindings"), birds], { keybindings: JSON.stringify(entries), services })
    made.kernel.enter({ query })
    await tick()
    return { ...made, opened }
}

const shown = (host) => host.view.rows.map((row) => [row.label, row.description])
const SHIPPED = [
    ["Birds: Feed", "shift+cmd+b · plugin birds"],
    ["Find …", "cmd+j · plugin birds"],
]

describe("keybindings", () => {
    it("lists every keybinding with its command's title, key and source, in the order they load", async () => {
        const { host, problems } = await open([{ key: "alt+f", command: "birds.feed" }])
        assert.deepEqual(problems, [])
        assert.deepEqual(shown(host), [...SHIPPED, ["Birds: Feed", "alt+f · keybindings.json"]])
    })

    it("leaves out a keybinding that keybindings.json removes", async () => {
        const { host } = await open([{ key: "cmd+j", command: "-birds.find" }])
        assert.deepEqual(shown(host), [SHIPPED[0]])
    })

    it("shows the id of a command without a title, and of one that does not exist", async () => {
        const { host } = await open([{ key: "alt+s", command: "birds.silent" }, { key: "alt+n", command: "birds.none" }])
        assert.deepEqual(shown(host).slice(2), [
            ["birds.silent", "alt+s · keybindings.json"],
            ["birds.none", "alt+n · no such command · keybindings.json"],
        ])
    })

    it("shows the clause, and lists the keybinding also while the clause does not hold", async () => {
        const { host } = await open([{ key: "alt+f", command: "birds.feed", when: "activePicker == 'nests'" }])
        assert.deepEqual(shown(host)[2], ["Birds: Feed", "alt+f · when activePicker == 'nests' · keybindings.json"])
    })

    it("shows the arguments and whether the key works in every app", async () => {
        const { host } = await open([{ key: "alt+o", command: "quickOpen", args: { query: ">" }, global: true }])
        assert.deepEqual(shown(host)[2], ["Open the launcher", 'alt+o · {"query":">"} · in every app · keybindings.json'])
    })

    it("lists one chord once for each entry that binds it", async () => {
        const { host } = await open([
            { key: "alt+f", command: "birds.feed", when: "hasQuery" },
            { key: "alt+f", command: "birds.feed", when: "!hasQuery" },
            { key: "alt+f", command: "birds.find" },
        ])
        assert.deepEqual(host.labels().slice(2), ["Birds: Feed", "Birds: Feed", "Find …"])
    })

    it("draws the command's icon, or a keyboard for a command without one", async () => {
        const { host } = await open()
        assert.deepEqual(host.view.rows.map((row) => row.icon), [{ symbol: "leaf" }, { symbol: "keyboard" }])
    })

    it("finds a keybinding by its title, its command's id and its key in either order of modifiers", async () => {
        const { host } = await open()
        for (const text of ["feed", "birds.feed", "cmd+shift+b", "shift+cmd+b"]) {
            await host.type(`keybindings ${text}`)
            assert.deepEqual(host.labels(), ["Birds: Feed"], text)
        }
    })

    it("opens keybindings.json on a pick, also of a keybinding whose command does not exist", async () => {
        for (const [entries, label] of [[[], "Birds: Feed"], [[{ key: "alt+n", command: "birds.none" }], "birds.none"]]) {
            const { host, opened } = await open(entries)
            await host.pick(label)
            assert.deepEqual(opened, [["/cl/keybindings.json", { text: true }]])
            assert.equal(host.visible, false)
        }
    })

    it("adds no rows to the root", async () => {
        const { host } = await open([{ key: "alt+n", command: "birds.none" }], "birds.none")
        assert.ok(!host.labels().includes("birds.none"))
    })
})
