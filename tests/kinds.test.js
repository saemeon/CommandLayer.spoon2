// An item of one kind that counts as another too, and what return and the second key do with a row.

"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async () => { for (let i = 0; i < 6; i++) await tick() }

describe("a kind that counts as another", () => {
    /** A list with a sum and a text, and commands on both. `declare` goes over the plugin's declaration. */
    async function open(declare = {}, options = {}) {
        const ran = []
        const sums = () => ({
            name: "sums", kinds: { sum: "text" },
            commands: [
                { id: "sums.double", title: "Double", args: { sum: { kind: "sum" } }, run: ({ sum }) => ran.push(["double", sum.id]) },
                { id: "sums.copy", title: "Copy", args: { sum: { kind: "sum" } }, run: ({ sum }) => ran.push(["copy sum", sum.id]) },
            ],
            sources: { sums: { mode: "list", kinds: ["sum"], pickers: ["things"], rows: () => [{ kind: "sum", id: "42", text: "42", label: "42" }] } },
            pickers: [{ name: "things" }], ...declare,
        })
        const texts = () => ({
            name: "atext",
            commands: [
                { id: "atext.copy", title: "Copy", args: { item: { kind: "text" } }, run: ({ item }) => ran.push(["copy text", item.text]) },
                { id: "atext.say", title: "Say", args: { item: { kind: "text" } }, run: ({ item }) => ran.push(["say", item.text]) },
                { id: "atext.exact", title: "Only Texts", args: { item: { when: "viewItem == 'text'" } }, run: () => {} },
            ],
        })
        // `atext` is loaded first, so that its commands would come first.
        const made = setup([plugin("workbench"), texts, sums], options)
        made.kernel.enter({ picker: "things" })
        await wait()
        const actions = async () => { made.host.highlight("42"); made.kernel.press("cmd+k"); await wait(); return made.host.labels() }
        return { ...made, ran, actions }
    }

    it("has the commands of both, its own first, and its own in place of one with the same title", async () => {
        const { actions, host, ran, problems } = await open()
        assert.deepEqual(problems, [])
        assert.deepEqual(await actions(), ["Double", "Copy", "Say"])
        await host.pick("Say")
        await wait()
        assert.deepEqual(ran, [["say", "42"]])
    })

    it("has only its own without the field", async () => {
        assert.deepEqual(await (await open({ kinds: undefined })).actions(), ["Double", "Copy"])
    })

    it("is taken by a key, and found when a command asks for the other kind", async () => {
        const { kernel, host, ran } = await open({}, { keybindings: '[{ "key": "cmd+y", "command": "atext.say" }]' })
        host.highlight("42")
        kernel.press("cmd+y")
        await wait()
        assert.deepEqual(ran, [["say", "42"]])
        kernel.hide()
        kernel.executeCommand("atext.say")
        await wait()
        assert.deepEqual(host.labels(), ["42"])
    })

    it("is a problem when it names no kind, or another one than a plugin before", async () => {
        const other = () => ({ name: "other", kinds: { sum: "file" } })
        const made = setup([plugin("workbench"), () => ({ name: "sums", kinds: { sum: "text", wrong: 3 } }), other])
        assert.deepEqual(made.problems, [
            { source: "plugin sums", message: "kinds, wrong: must be the name of another kind" },
            { source: "plugin other", message: 'the kind "sum" counts as "text" already, by another plugin' },
        ])
        assert.match(setup([plugin("workbench"), () => ({ name: "sums", kinds: ["text"] })]).problems[0].message, /"kinds" must be an object/)
    })

    it("gives the text of a sum, a unit and a date to a command that takes a text", async () => {
        const got = []
        const reader = () => ({ name: "reader", commands: [{ id: "reader.read", title: "Read", args: { item: { kind: "text" } }, run: ({ item }) => { got.push(item.text) } }] })
        const { host, kernel } = setup([...["workbench", "calculator", "units", "dates"].map(plugin), reader], { keybindings: '[{ "key": "cmd+y", "command": "reader.read" }]' })
        host.answers = (command) => ({ stdout: command.endsWith("bc") ? "14\n" : "8.05 km\n" })
        for (const [typed, label] of [["2+3*4", "14"], ["5 miles to km", "8.05 km"], ["2026-12-28 + 1 day", undefined]]) {
            kernel.enter()
            await wait()
            await host.type(typed)
            await wait()
            host.selected = host.view.rows.findIndex(({ kind }) => kind === "number")
            assert.ok(host.selected >= 0, typed)
            const shown = host.labels()[host.selected]
            kernel.press("cmd+y")
            await wait()
            assert.equal(got.pop(), label ?? shown)
        }
    })
})
