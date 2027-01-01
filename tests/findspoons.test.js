"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const { readList, lineFor } = plugin("findspoons")
const settle = async () => { for (let i = 0; i < 5; i++) await tick() }

// In the form of the real list, with made-up Spoons.
const LIST = `# Awesome Hammerspoon 2 [![Awesome](https://awesome.re/badge-flat.svg)](https://awesome.re)

## Contents

- [Windows & Displays](#windows--displays)

## Windows & Displays

- [Tiler](https://github.com/anna/spoons/tree/HEAD/Spoons/Tiler.spoon2) - Puts windows side by side, like \`tmux\`. From \`anna/spoons\`.
- [hs_move-gt](https://github.com/ben/hs/tree/HEAD/hs_move-gt.spoon2) - Moves \\*any\\* window &amp; its tabs. From \`ben/hs\`.

## Screen & Pointer

- [Dots](https://github.com/cleo/Dots.spoon2) - Draws dots.
- [Odd](https://github.com/cleo/other-name) - Is in a repository of another name.
- [Elsewhere](https://example.com/spoon) - Is not on GitHub.
- [Plain](http://github.com/cleo/Plain.spoon2) - Has no https.
- [Script](javascript:alert(1)) - Is no page.
- [Trick](https://github.com@evil.example/a/Trick.spoon2) - Hides its host.
`

describe("the list of Spoons", () => {
    it("gives each Spoon with its page, its text and its place", () => {
        assert.deepEqual(readList(LIST).slice(0, 3), [
            { name: "Tiler", url: "https://github.com/anna/spoons/tree/HEAD/Spoons/Tiler.spoon2", about: "Puts windows side by side, like tmux.", category: "Windows & Displays", source: "anna/spoons", line: 'hs.spoons.use("Tiler", { source: "anna/spoons" })' },
            { name: "hs_move-gt", url: "https://github.com/ben/hs/tree/HEAD/hs_move-gt.spoon2", about: "Moves *any* window & its tabs.", category: "Windows & Displays", source: "ben/hs", line: 'hs.spoons.use("hs_move-gt", { source: "ben/hs" })' },
            { name: "Dots", url: "https://github.com/cleo/Dots.spoon2", about: "Draws dots.", category: "Screen & Pointer", source: "cleo/Dots.spoon2", line: 'hs.spoons.use("Dots", { source: "cleo/Dots.spoon2" })' },
        ])
    })

    it("takes https links only", () => {
        assert.deepEqual(readList(LIST).map(({ name }) => name), ["Tiler", "hs_move-gt", "Dots", "Odd", "Elsewhere"])
    })

    it("has a line only where the names leave no doubt", () => {
        assert.deepEqual(readList(LIST).filter(({ line }) => !line).map(({ name }) => name), ["Odd", "Elsewhere"])
        for (const [name, url] of [
            ["A", "https://github.com/x/y/tree/HEAD/deep/down/A.spoon2"], ["A", "https://github.com/x/y/tree/v1/A.spoon2"], ["A", "https://github.com/x/y/tree/HEAD/B.spoon2"],
            ['A", {}); evil("', 'https://github.com/x/A", {}); evil(".spoon2'], ["A", "https://gitlab.com/x/A.spoon2"],
        ]) assert.equal(lineFor(name, url), undefined, url)
        // Two of one name have their owner before it.
        assert.equal(readList("- [cmsj/Calm](https://github.com/cmsj/S/tree/HEAD/Calm.spoon2) - X.")[0].line, 'hs.spoons.use("Calm", { source: "cmsj/S" })')
    })
})

describe("Find Spoons", () => {
    function start(answer = () => ({ stdout: LIST })) {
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
        assert.deepEqual(host.labels(), ["Tiler", "hs_move-gt", "Dots", "Odd", "Elsewhere"])
        assert.deepEqual([host.execs[0].command, host.execs[0].args.at(-1)], ["/usr/bin/curl", "https://raw.githubusercontent.com/hugoh/awesome-hs2/main/README.md"])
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
        assert.deepEqual(host.view.rows.filter((row) => row.description.startsWith("Loaded · ")).map((row) => row.label), ["Dots"])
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
        const { host, open } = start(() => isOnline ? { stdout: LIST } : { code: 6 })
        await open()
        assert.deepEqual(host.labels(), ["The list of Spoons could not be read"])
        isOnline = true
        await open()
        assert.equal(host.labels()[0], "Tiler")
        isOnline = false
        host.time += 48 * 3600_000
        await open()
        assert.equal(host.labels()[0], "Tiler")
    })
})
