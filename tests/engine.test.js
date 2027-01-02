// What the engine does at its edges: a launcher that is left while a command still works something out,
// two questions at the same time, and wrong data or a mistake of one extension beside the others.

"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async () => { for (let i = 0; i < 12; i++) await tick() }

/** A promise that a test ends. */
function later() {
    let end
    const promise = new Promise((resolve) => { end = resolve })
    return { promise, end }
}

/** The launcher with one plugin `t`. `declare` gives its declaration, from what the commands write to and the facade. */
function world(declare, options = {}) {
    const ran = []
    const open = []
    const made = setup([plugin("workbench"), (cl) => ({ name: "t", ...declare(ran, cl) })], options)
    made.host.onOpenChange = (isOpen) => open.push(isOpen)
    const press = async (key) => { made.kernel.press(key); await wait() }
    const enter = async (query) => { made.kernel.enter(); await wait(); if (query) { await made.host.type(query); await wait() } }
    const pick = async (label, modifiers) => { await made.host.pick(label, modifiers); await wait() }
    return { ...made, ran, open, press, enter, pick }
}

describe("a launcher that is left while a picked command works something out", () => {
    const slow = (slowly) => (ran) => ({
        commands: [
            { id: "t.sure", title: "Sure Thing", confirm: () => slowly.promise.then(() => "Really?"), run: () => ran.push("sure") },
            { id: "t.front", title: "Front Thing", args: { app: { kind: "app", current: "front", preferCurrent: true } }, run: () => ran.push("front") },
        ],
        context: { front: () => slowly.promise.then(() => ({ kind: "app", id: "a", label: "A" })) },
    })

    for (const reason of ["escape", "away"]) {
        for (const title of ["Sure Thing", "Front Thing"]) {
            it(`closes with ${reason}, and ${title} asks and runs nothing later`, async () => {
                const slowly = later()
                const { host, kernel, ran, open, enter, pick } = world(slow(slowly))
                await enter(title)
                await pick(title)
                await host[reason]()
                assert.deepEqual([kernel.isOpen(), open], [false, [true, false]])
                slowly.end()
                await wait()
                assert.deepEqual([ran, host.visible, kernel.isOpen()], [[], false, false])
            })
        }
    }

    it("keeps what is typed meanwhile", async () => {
        const slowly = later()
        const { host, ran, enter, press } = world((ran) => ({
            commands: [{ id: "t.go", title: "Go", after: "stay", args: { app: { kind: "app", current: "front" } }, run: () => ran.push("go") }],
            context: { front: () => slowly.promise.then(() => ({ kind: "app", id: "a", label: "A" })) },
            keybindings: [{ key: "ctrl+g", command: "t.go" }],
        }))
        await enter()
        await press("ctrl+g")
        await host.type("be")
        slowly.end()
        await wait()
        assert.deepEqual([ran, host.view.query], [["go"], "be"])
    })
})

describe("two commands that ask at the same time", () => {
    const asks = (ran, cl) => (name, slowly) => ({
        id: `t.${name}`, title: `Ask ${name}`, after: "stay",
        run: async () => { await slowly.promise; ran.push([name, await cl.executeCommand("quickOpen.input", { placeholder: `${name}?` })]) },
    })
    const answer = async (host, text) => { await host.type(text); await host.pick(text); await wait() }

    it("ask one after the other over an open list, and the list comes back", async () => {
        const [one, two] = [later(), later()]
        const { host, kernel, ran, enter, pick } = world((ran, cl) => ({ commands: [asks(ran, cl)("one", one), asks(ran, cl)("two", two)] }))
        await enter("Ask")
        await pick("Ask one")
        await pick("Ask two")
        one.end()
        await wait()
        two.end()
        await wait()
        assert.equal(host.view.placeholder, "one?")
        await answer(host, "first")
        assert.equal(host.view.placeholder, "two?")
        await answer(host, "second")
        assert.deepEqual([ran, host.view.query], [[["one", "first"], ["two", "second"]], "Ask"])
        await host.escape()
        assert.equal(kernel.isOpen(), false)
    })

    it("ask one after the other without a list", async () => {
        const [one, two] = [later(), later()]
        const { host, kernel, ran } = world((ran, cl) => ({ commands: [asks(ran, cl)("one", one), asks(ran, cl)("two", two)] }))
        kernel.executeCommand("t.one")
        kernel.executeCommand("t.two")
        one.end()
        two.end()
        await wait()
        assert.equal(host.view.placeholder, "one?")
        await answer(host, "first")
        assert.equal(host.view.placeholder, "two?")
        await host.escape()
        await wait()
        assert.deepEqual([ran, kernel.isOpen()], [[["one", "first"], ["two", undefined]], false])
    })

    for (const after of ["close", "stay"]) {
        it(`leave no question without an answer when a picked one waits behind, with after: "${after}"`, async () => {
            const [one, sure] = [later(), later()]
            const { host, kernel, ran, enter, pick } = world((ran, cl) => ({
                commands: [asks(ran, cl)("one", one), { id: "t.sure", title: "Ask sure", after, confirm: () => sure.promise.then(() => "Really?"), run: () => ran.push("sure") }],
            }))
            await enter("Ask")
            await pick("Ask one")
            await pick("Ask sure")
            one.end()
            await wait()
            assert.equal(host.view.placeholder, "one?")
            sure.end()
            await wait()
            assert.equal(host.view.placeholder, "one?")
            await answer(host, "first")
            assert.equal(host.view.placeholder, "Really?")
            await pick("Yes")
            assert.deepEqual([ran, kernel.isOpen()], [[["one", "first"], "sure"], after === "stay"])
        })
    }

    it("lets a later one ask when the one before closes the launcher", async () => {
        const one = later()
        const { host, ran, enter, pick } = world((ran, cl) => ({
            commands: [asks(ran, cl)("one", one), { id: "t.sure", title: "Ask sure", confirm: "Really?", run: () => ran.push("sure") }],
        }))
        await enter("Ask")
        await pick("Ask one")
        await pick("Ask sure")
        one.end()
        await wait()
        assert.equal(host.view.placeholder, "Really?")
        await pick("Yes")
        assert.equal(host.view.placeholder, "one?")
        await answer(host, "first")
        assert.deepEqual(ran, ["sure", ["one", "first"]])
    })

    it("still lets the commands on a row ask inside a question", async () => {
        const { host, ran, kernel, press, pick } = world((ran, cl) => ({
            commands: [
                { id: "t.open", title: "Open", args: { thing: { kind: "thing" } }, run: ({ thing }) => ran.push(thing.id) },
                { id: "t.rename", title: "Rename", after: "stay", args: { thing: { kind: "thing" }, name: { text: true } }, run: ({ name }) => ran.push(name) },
                { id: "t.note", title: "Note", after: "stay", args: { thing: { kind: "thing" } }, run: async () => { ran.push(await cl.executeCommand("quickOpen.input", { placeholder: "Note?" })) } },
            ],
            sources: { "t.things": { mode: "list", kinds: ["thing"], rows: () => [{ kind: "thing", id: "x", label: "X" }] } },
        }))
        kernel.executeCommand("t.open")
        await wait()
        await press("cmd+k")
        await pick("Rename")
        await answer(host, "new")
        await pick("Note")
        assert.equal(host.view.placeholder, "Note?")
        await answer(host, "said")
        await host.escape()
        await wait()
        await pick("X")
        assert.deepEqual([ran, kernel.isOpen()], [["new", "said", "x"], false])
    })

    it("lets what a command works out between two questions ask too", async () => {
        const { host, ran, kernel, pick } = world((ran, cl) => ({
            commands: [{ id: "t.go", title: "Go", args: { name: { text: true } }, confirm: async () => `${await cl.executeCommand("quickOpen.input", { placeholder: "Inner?" })}?`, run: () => ran.push("go") }],
        }))
        kernel.executeCommand("t.go")
        await wait()
        await answer(host, "a")
        assert.equal(host.view.placeholder, "Inner?")
        await answer(host, "b")
        assert.equal(host.view.placeholder, "b?")
        await pick("Yes")
        assert.deepEqual(ran, ["go"])
    })
})

describe("a key in the open launcher", () => {
    it("does nothing with a row that cannot be picked, and says so", async () => {
        const { host, ran, enter, press } = world((ran) => ({
            commands: [{ id: "t.open", title: "Open", args: { thing: { kind: "thing", current: "front" } }, run: ({ thing }) => ran.push(thing.id) }],
            sources: { "t.things": { mode: "list", pickers: ["root"], rows: () => [{ kind: "thing", id: "off", label: "Off", enabled: false }] } },
            context: { front: () => ({ kind: "thing", id: "front", label: "Front" }) },
            keybindings: [{ key: "ctrl+o", command: "t.open" }],
        }))
        await enter()
        host.highlight("Off")
        await press("ctrl+o")
        assert.deepEqual([ran, host.alerts], [[], ["Open does not work on Off now"]])
    })

    it("opens its list also while a command that a key started asks something", async () => {
        const { host, press } = world(() => ({
            commands: [{ id: "t.ask", title: "Ask", args: { name: { text: true, placeholder: "Name?" } }, run() {} }],
            pickers: [{ name: "t.sub", title: "Sub", placeholder: "In Sub" }],
            keybindings: [{ key: "ctrl+1", command: "t.ask", global: true }, { key: "ctrl+2", command: "quickOpen", args: { picker: "t.sub" }, global: true }],
        }))
        await press("ctrl+1")
        assert.equal(host.view.placeholder, "Name?")
        await press("ctrl+2")
        assert.deepEqual([host.visible, host.view.placeholder], [true, "In Sub"])
    })
})

describe("closing the launcher", () => {
    it("ends what the lists below the open one still read", async () => {
        const signals = {}
        const { kernel, enter, pick } = world(() => ({
            sources: {
                "t.slow": { mode: "list", pickers: ["root"], rows: (query, ctx, signal) => { signals.below = signal; return new Promise(() => {}) } },
                "t.rows": { mode: "list", pickers: ["root"], rows: () => [{ label: "Into Sub", picker: "t.sub" }] },
            },
            pickers: [{ name: "t.sub" }],
        }))
        await enter()
        await pick("Into Sub")
        kernel.hide()
        assert.equal(signals.below.aborted, true)
    })

    it("gives the keys back when the presenter fails to hide, and says which one it was", async () => {
        const broken = { onQuery: null, onPick: null, onDismiss: null, show() {}, update() {}, hide() { throw new Error("stuck") }, highlighted: () => 0 }
        const { kernel, open } = world(() => ({ presenters: { mine: broken } }), { settings: '{ "quickOpen.presenter": "mine" }' })
        let isOver = false
        kernel.enter().then(() => { isOver = true })
        await wait()
        kernel.hide()
        await wait()
        assert.deepEqual([isOver, open], [true, [true, false]])
        assert.match(kernel.getProblems().map(({ message }) => message).join("\n"), /the presenter "mine" failed: stuck/)
    })

    it("gives the keys back when the launcher's own presenter fails to hide", async () => {
        const { host, kernel, open, enter } = world(() => ({}))
        await enter()
        host.presenter.hide = () => { throw new Error("stuck") }
        kernel.hide()
        assert.deepEqual([kernel.isOpen(), open], [false, [true, false]])
        assert.ok(host.logs.some((line) => line.includes("stuck")))
    })
})

describe("the typed text after the launcher was closed", () => {
    const things = (run) => () => ({
        commands: [
            { id: "t.open", title: "Open", args: { thing: { kind: "thing" } }, run },
            { id: "t.stay", title: "Stay", after: "stay", args: { thing: { kind: "thing" } }, run },
        ],
        sources: { "t.things": { mode: "list", pickers: ["root"], rows: () => [{ kind: "thing", id: "a", label: "Alpha", command: "t.stay" }] } },
    })
    const again = async ({ host, enter }) => { await enter(); return host.view.query }

    it("is there again when one clicks elsewhere from the commands on a row", async () => {
        const made = world(things(() => {}))
        await made.enter("alp")
        await made.press("cmd+k")
        await made.host.away()
        assert.equal(await again(made), "alp")
    })

    it("is gone once a command used it, also one that leaves the launcher open or closes it itself", async () => {
        let close = () => {}
        const made = world(things(() => close()))
        for (const isClosing of [true, false]) {
            close = isClosing ? () => made.kernel.hide() : () => {}
            await made.enter("alp")
            await made.pick("Alpha")
            if (!isClosing) await made.host.escape()
            assert.equal(made.kernel.isOpen(), false)
            assert.equal(await again(made), "")
            await made.host.escape()
        }
    })
})

describe("wrong data of one extension", () => {
    const good = { kind: "thing", id: "g", label: "Good" }

    it("finds a row whose keywords are one text", async () => {
        const { host, enter } = world(() => ({ sources: { "t.things": { mode: "list", pickers: ["root"], rows: () => [good, { label: "Odd", keywords: "strange thing" }] } } }))
        await enter("strange")
        assert.ok(host.labels().includes("Odd"))
        await host.type("good")
        assert.ok(host.labels().includes("Good"))
    })

    it("leaves out a command with an argument that is no object, and names it", async () => {
        const { host, problems, enter, press } = world(() => ({
            commands: [{ id: "t.odd", title: "Odd", args: { a: null }, run() {} }, { id: "t.fine", title: "Fine", args: { thing: { kind: "thing" } }, run() {} }],
            sources: { "t.things": { mode: "list", pickers: ["root"], rows: () => [good] } },
        }))
        assert.deepEqual(problems, [{ source: "plugin t", message: "t.odd, argument a: must be an object" }])
        await enter("zzzz")
        await host.type("good")
        await press("cmd+k")
        assert.ok(host.labels().includes("Fine"))
    })

    it("leaves out an option without a title, and names the command in the log", async () => {
        const { host, kernel, ran, pick } = world((ran) => ({ commands: [{ id: "t.pick", title: "Pick", args: { one: { options: [{ value: 1 }, { label: "Two", value: 2 }] } }, run: ({ one }) => ran.push(one) }] }))
        kernel.executeCommand("t.pick")
        await wait()
        await host.type("tw")
        await pick("Two")
        assert.deepEqual(ran, [2])
        assert.ok(host.logs.some((line) => line.includes("t.pick one") && line.includes("have no label")), host.logs.join("\n"))
    })
})

describe("an error that is no error object", () => {
    for (const [what, rows] of /** @type {[string, () => any][]} */ ([["throws nothing", () => { throw null }], ["rejects with nothing", () => Promise.reject()]])) {
        it(`of a source that ${what} leaves the other rows, and is in the log`, async () => {
            const { host, enter } = world(() => ({ sources: { "t.odd": { mode: "list", pickers: ["root"], rows }, "t.good": { mode: "list", pickers: ["root"], rows: () => [{ label: "Good" }] } } }))
            await enter("good")
            assert.deepEqual(host.labels(), ["Good"])
            await host.type("zzzzzz")
            assert.ok(!host.labels().includes("Searching…"))
            assert.ok(host.logs.some((line) => line.startsWith("error: source t.odd: ")))
        })
    }

    for (const after of ["close", "stay"]) {
        it(`of a command is an alert with the reason, with after: "${after}"`, async () => {
            for (const [reason, said] of [["no network", "Could not run Go: no network"], [undefined, "Could not run Go: no reason was given"]]) {
                const { host, enter, pick } = world(() => ({ commands: [{ id: "t.go", title: "Go", after, run: () => Promise.reject(reason) }] }))
                await enter("Go")
                await pick("Go")
                assert.deepEqual(host.alerts, [said])
            }
        })
    }
})

describe("the setting quickOpen.presenter", () => {
    it("can be empty where that is the default", () => {
        for (const key of ["quickOpen.presenter", "quickOpen.guidePresenter"]) {
            const { kernel, problems } = world(() => ({}), { settings: JSON.stringify({ [key]: "" }) })
            assert.deepEqual(problems, [])
            assert.equal(kernel.settingsSchema().properties[key].enum[0], "")
        }
    })
})
