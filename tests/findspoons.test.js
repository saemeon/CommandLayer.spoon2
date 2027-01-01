"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const { readCatalog, lineFor } = plugin("findspoons")
const settle = async () => { for (let i = 0; i < 5; i++) await tick() }

const spoon = (name, path, description, more = {}) => ({ name, author: "Someone", description, path, problems: [], ...more })
const repository = (source, spoons, more = {}) => ({ [source]: { url: `https://github.com/${source}`, archived: false, spoons, ...more } })
// In the form of the real data/catalog.json, with made-up Spoons.
const CATALOG = {
    ...repository("anna/spoons", [spoon("Tiler", "Spoons/Tiler.spoon2", "Puts windows\nside by side."), spoon("Half", "Half", "Cannot be installed.", { problems: ["directory name does not end in .spoon2"] })]),
    ...repository("ben/old", [spoon("Old", "Old.spoon2", "Is archived.")], { archived: true }),
    ...repository("cleo/Dots.spoon2", [spoon("Dots", "", "Draws dots.")]),
    ...repository("cleo/other-name", [spoon("Odd", "", "Is in a repository of another name."), spoon("Gone", "Gone.spoon2", "Worked once.", { broken: "is no longer published" })]),
    ...repository("dora/a", [spoon("Dots", "My Dots.spoon2", "Other dots.")]),
}
const JSON_TEXT = JSON.stringify(CATALOG)

describe("the catalogue of Spoons", () => {
    it("gives each Spoon with its page, its text and its line, by name", () => {
        assert.deepEqual(readCatalog(JSON_TEXT), [
            { name: "Dots", about: "Draws dots.", source: "cleo/Dots.spoon2", line: 'hs.spoons.use("Dots", { source: "cleo/Dots.spoon2" })', url: "https://github.com/cleo/Dots.spoon2" },
            { name: "Dots", about: "Other dots.", source: "dora/a", line: undefined, url: "https://github.com/dora/a/tree/HEAD/My%20Dots.spoon2" },
            { name: "Odd", about: "Is in a repository of another name.", source: "cleo/other-name", line: undefined, url: "https://github.com/cleo/other-name" },
            { name: "Tiler", about: "Puts windows side by side.", source: "anna/spoons", line: 'hs.spoons.use("Tiler", { source: "anna/spoons" })', url: "https://github.com/anna/spoons/tree/HEAD/Spoons/Tiler.spoon2" },
        ])
    })

    it("takes pages on GitHub only, by https", () => {
        for (const url of ["http://github.com/a/b", "https://github.com@evil.example/a", "https://evil.example/a/b", "javascript:alert(1)", "https://github.com/a/b?x", 1]) {
            assert.deepEqual(readCatalog(JSON.stringify({ "a/b": { url, archived: false, spoons: [spoon("B", "B.spoon2", "x")] } })), [], String(url))
        }
    })

    it("writes no line with anything but a plain name in it", () => {
        const name = 'A", {}); evil("'
        assert.equal(lineFor(name, "x/y", `${name}.spoon2`), undefined)
        assert.equal(lineFor("A", "x/y", "B.spoon2"), undefined)
    })

    it("gives nothing for another form", () => {
        for (const text of ["", "<html>", "null", "[]", "3", '{"a": null}', '{"a/b": {"url": "https://github.com/a/b", "archived": false}}', '{"version": 2, "spoons": [{"name": "A"}]}', JSON_TEXT.replaceAll('"path"', '"folder"')]) assert.deepEqual(readCatalog(text), [], text)
    })
})

describe("Find Spoons", () => {
    function start(answer = () => ({ stdout: JSON_TEXT })) {
        const copied = []
        const opened = []
        const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { copied.push(text) } }, { id: "system.open", run: ({ target }) => { opened.push(target) } }] })
        const made = setup([plugin("workbench"), system, plugin("help"), plugin("findspoons")], { services: { spoons: { list: () => [{ name: "Dots", actions: [] }] } } })
        made.host.answers = answer
        const open = async (query = "find spoons ") => {
            if (made.host.visible) await made.host.escape()
            made.kernel.enter({ query })
            await settle()
        }
        return { ...made, copied, opened, open }
    }

    it("asks for the list only when it is opened, and keeps it for a day", async () => {
        const { host, problems, open } = start()
        assert.deepEqual(problems, [])
        await open("spoon")
        assert.equal(host.execs.length, 0)
        await open()
        assert.deepEqual(host.labels(), ["Dots", "Dots", "Odd", "Tiler"])
        assert.deepEqual([host.execs[0].command, host.execs[0].args.at(-1)], ["/usr/bin/curl", "https://raw.githubusercontent.com/hugoh/awesome-hs2/main/data/catalog.json"])
        host.time += 23 * 3600_000
        await open()
        assert.equal(host.execs.length, 1)
        host.time += 2 * 3600_000
        await open()
        assert.equal(host.execs.length, 2)
    })

    it("marks a loaded one, finds one by what it does, and opens its page", async () => {
        const { host, opened, open } = start()
        await open()
        assert.deepEqual(host.view.rows.filter((row) => row.description.startsWith("Loaded · ")).map((row) => row.label), ["Dots", "Dots"])
        await open("find spoons side by side")
        assert.equal(host.labels()[0], "Tiler")
        await host.pick("Tiler")
        await settle()
        assert.deepEqual(opened, ["https://github.com/anna/spoons/tree/HEAD/Spoons/Tiler.spoon2"])
    })

    it("copies the line, and offers none where it is not certain", async () => {
        const { kernel, host, copied, open } = start()
        await open()
        host.highlight("Odd")
        kernel.press("cmd+k")
        await settle()
        assert.ok(host.labels().includes("Open Page") && !host.labels().includes("Copy Line for init.js"), host.labels().join())
        await host.escape()
        host.highlight("Tiler")
        kernel.press("cmd+k")
        await settle()
        await host.pick("Copy Line for init.js")
        await settle()
        assert.deepEqual(copied, ['hs.spoons.use("Tiler", { source: "anna/spoons" })'])
        assert.match(host.alerts[0], /Read the code/)
    })

    it("says so when there is no list, asks again, and keeps an old one", async () => {
        let isOnline = false
        const { host, open } = start(() => isOnline ? { stdout: JSON_TEXT } : { code: 6 })
        await open()
        assert.deepEqual(host.labels(), ["The list of Spoons could not be fetched"])
        isOnline = true
        await open()
        assert.equal(host.labels().at(-1), "Tiler")
        isOnline = false
        host.time += 48 * 3600_000
        await open()
        assert.equal(host.labels().at(-1), "Tiler")
    })

    it("says so when the file has another form, in place of an empty list", async () => {
        const { host, open } = start(() => ({ stdout: '{ "version": 2 }' }))
        await open()
        assert.deepEqual(host.labels(), ["The list of Spoons has a form that is not known here"])
        assert.match(host.view.rows[0].description, /hugoh\/awesome-hs2/)
    })
})
