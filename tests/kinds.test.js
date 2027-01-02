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

/** Places to pick, with the keys given, and a presenter that draws the line below the rows. */
async function places(keybindings, { settings = {}, query = "", enter = { picker: "places" }, declare = {} } = {}) {
    const ran = []
    const run = (name) => (args) => { ran.push([name, ...Object.values(args).flat().map((each) => each.label ?? each)].join(" ")) }
    const list = () => ({
        name: "list",
        commands: [
            { id: "list.go", title: "Go To…", args: { place: { kind: "place" } }, run: run("go") },
            { id: "list.show", title: "Show on Map", args: { place: { kind: ["place", "river"] } }, run: run("show") },
            { id: "list.ask", title: "Write Down", args: { place: { kind: "place", canPickMany: true }, word: { text: true } }, run: run("write") },
            { id: "list.which", title: "Which Place", args: { place: { pick: "list.places", kind: "place" } }, run: run("which") },
        ],
        sources: { "list.places": { mode: "list", kinds: ["place", "river"], rows: () => [...["Oslo", "Rome"].map((label) => ({ kind: "place", id: label, label, command: "list.go" })), { kind: "river", id: "Po", label: "Po" }] } },
        pickers: [{ name: "places", title: "Places", sources: ["list.places"], order: "given" }], ...declare,
    })
    const made = setup([plugin("workbench"), list], { settings: JSON.stringify(settings), keybindings: JSON.stringify(keybindings) })
    made.host.presenter.drawsFooter = true
    made.kernel.enter({ ...enter, query })
    await wait()
    const said = (index = made.host.selected) => made.host.view.footer(index).buttons.map(({ label, keys }) => [label, ...keys].join(" "))
    return { ...made, ran, said, pick: async (label, modifiers) => { await made.host.pick(label, modifiers); await wait() } }
}

describe("a key entry for return alone", () => {
    const SHOW = { key: "enter", command: "list.show", when: "viewItem == 'place'" }

    it("says what return does with a kind of row, also by a click and by its place", async () => {
        const { said, pick, ran, kernel, problems } = await places([SHOW])
        assert.deepEqual(problems, [])
        assert.equal(said(0)[0], "Show on Map ↩")
        await pick("Oslo")
        kernel.enter({ picker: "places" })
        await wait()
        kernel.press("cmd+2")
        await wait()
        assert.deepEqual(ran, ["show Oslo", "show Rome"])
    })

    it("holds under its whole condition, and for no other kind", async () => {
        const { said, pick, ran } = await places([{ ...SHOW, when: "viewItem == 'place' && label != 'Rome'" }])
        assert.deepEqual([0, 1, 2].map((index) => said(index)[0]), ["Show on Map ↩", "Go To ↩", "Open ↩"])
        await pick("Rome")
        assert.deepEqual(ran, ["go Rome"])
    })

    it("counts as a use of the row, and shift+return keeps the launcher open with it", async () => {
        const { host, pick, ran } = await places([SHOW], { settings: { "quickOpen.ranker": "" }, query: "ro" })
        await pick("Rome", ["shift"])
        assert.deepEqual([ran, host.visible], [["show Rome"], true])
        // What was typed is kept with a pick only, and not with a key of a command.
        assert.deepEqual(host.saved.inputs, ["ro"])
    })

    it("leaves return to a question, to the commands on a row, and to the selection", async () => {
        const { host, kernel, pick, ran } = await places([SHOW])
        kernel.press("cmd+k")
        await wait()
        await pick("Go To…")
        assert.deepEqual(ran, ["go Oslo"])
        kernel.executeCommand("list.which")
        await wait()
        await pick("Rome")
        assert.deepEqual(ran, ["go Oslo", "which Rome"])
        kernel.enter({ picker: "places" })
        await wait()
        kernel.press("shift+cmd+s")
        await pick("Oslo")
        assert.deepEqual([ran.length, host.view.rows[0].description], [2, "✓"])
    })

    it("can keep the launcher open, forget the row, show the commands, or be the row's own again", async () => {
        const open = await places([{ ...SHOW, command: "quickOpen.acceptInBackground" }])
        await open.pick("Oslo")
        assert.deepEqual([open.ran, open.host.visible], [["go Oslo"], true])
        const quiet = await places([{ ...SHOW, command: "quickOpen.acceptWithoutHistory" }])
        await quiet.pick("Oslo")
        assert.deepEqual([quiet.ran, quiet.host.saved], [["go Oslo"], null])
        const actions = await places([{ ...SHOW, command: "quickOpen.showActions" }])
        assert.equal(actions.said(0)[0], "Commands ↩")
        await actions.pick("Oslo")
        assert.equal(actions.host.view.placeholder, "Commands for Oslo")
        const own = await places([SHOW, { ...SHOW, command: "quickOpen.accept" }])
        assert.equal(own.said(0)[0], "Go To ↩")
        await own.pick("Oslo")
        assert.deepEqual(own.ran, ["go Oslo"])
    })

    it("is refused when it does not name the kind, or as a global key", async () => {
        const messages = async (entry) => (await places([{ key: "return", command: "list.show", ...entry }])).problems.map(({ message }) => message)
        for (const condition of [undefined, "hasQuery", "viewItem", "viewItem != 'file'", "viewItem == 'place' || hasQuery"]) {
            const found = await messages({ when: condition })
            assert.equal(found.length, 1, condition)
            assert.match(found[0], /for one kind of row name the kind/)
        }
        assert.match((await messages({ when: "viewItem == 'place'", global: true }))[0], /cannot be global/)
        assert.match((await messages({ when: "viewItem ==" }))[0], /when: /)
    })

    it("is no hotkey, and no key beside the command", async () => {
        const { kernel, host } = await places([SHOW, { key: "cmd+j", command: "list.show" }, SHOW], { enter: {}, query: "" })
        assert.deepEqual(kernel.chords().open.filter((chord) => chord.includes("enter")), [])
        await host.type(">show on map")
        await wait()
        assert.match(host.view.rows[0].description, /⌘J/)
    })
})

describe("the second action of a row", () => {
    const SECOND = { key: "cmd+enter", command: "list.show", when: "viewItem == 'place'" }

    it("stands below the rows, and runs by its key and by a click", async () => {
        const { said, pick, ran, host, kernel } = await places([SECOND])
        assert.deepEqual([said(0), said(2)], [["Go To ↩", "Show on Map ⌘ ↩", "Commands ⌘ K"], ["Open ↩", "Commands ⌘ K"]])
        await pick("Oslo", ["cmd"])
        kernel.enter({ picker: "places" })
        await wait()
        host.presenter.onButton(host.view.footer(1).buttons[1].id, 1)
        await wait()
        assert.deepEqual(ran, ["show Oslo", "show Rome"])
    })

    it("is left out where its command does not take the row, and with quickOpen.accept return alone counts", async () => {
        const { said, pick, ran } = await places([{ key: "cmd+enter", command: "list.show" }, { ...SECOND, command: "quickOpen.accept" }, { key: "cmd+enter", command: "list.go", when: "viewItem == 'river'" }])
        assert.deepEqual(said(2), ["Open ↩", "Commands ⌘ K"])
        await pick("Oslo", ["cmd"])
        assert.deepEqual(ran, ["go Oslo"])
    })

    it("is the answer in a question, whatever the key does with such a row in a list", async () => {
        const { kernel, pick, ran, said } = await places([SECOND])
        kernel.executeCommand("list.which")
        await wait()
        assert.deepEqual(said(0), ["Choose ↩"])
        await pick("Rome", ["cmd"])
        assert.deepEqual(ran, ["which Rome"])
    })

    it("comes with the plugins: files, apps, numbers, colours, emoji, snippets and secrets", () => {
        const names = ["workbench", "files", "apps", "calculator", "colors", "emoji", "snippets", "secrets"]
        const { kernel, problems } = setup(names.map(plugin))
        assert.deepEqual(problems, [])
        const second = kernel.getKeybindings().filter(({ chord }) => chord === "cmd+enter").map(({ command }) => command)
        assert.deepEqual(second, ["files.revealInFinder", "apps.revealInFinder", "calculator.paste", "colors.paste", "emoji.copy", "snippets.copy", "secrets.insert"])
    })
})
