"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const { frameOf } = require("../CommandLayer.spoon2/host/screens.js")

const rows = ["Alpha", "Beta", "Gamma"].map((label) => ({ kind: "thing", id: label, label, command: "demo.go" }))
const demo = () => ({
    name: "demo", commands: [{ id: "demo.go", run() {} }, { id: "demo.copy", title: "Copy It", args: { thing: { kind: "thing" } }, palette: false, run() {} }],
    keybindings: [{ key: "cmd+k", command: "quickOpen.showActions" }],
    pickers: [{ name: "things", title: "Things", prefix: "things " }],
    sources: { "demo.things": { mode: "list", pickers: ["root", "things"], rows: () => rows } },
})

function launcher(settings = {}, state = undefined) {
    const made = setup([plugin("workbench"), plugin("media"), demo], { settings: JSON.stringify(settings), state })
    const keys = { now: [] }
    made.host.onListKeys = (chords) => { keys.now = chords }
    made.host.saveState = (saved) => { made.host.saved = saved }
    const type = async (text) => { made.host.presenter.onQuery(text); await tick() }
    const open = async (args) => { made.kernel.enter(args); await tick() }
    const leave = async (reason = "escape") => { made.host.presenter.onDismiss(reason); await tick() }
    const pick = async (index = 0) => { made.host.presenter.onPick(index, []); await tick() }
    return { ...made, keys, type, open, leave, pick, view: () => made.host.view }
}

describe("the text the launcher was closed with", () => {
    it("is there again, selected, for the seconds of the setting", async () => {
        const { host, type, open, leave, view } = launcher()
        for (const reason of ["escape", "away"]) {
            await open()
            assert.deepEqual([view().query, view().selectQuery], ["", undefined])
            await type("things al")
            await leave(reason)
            await open()
            assert.deepEqual([view().query, view().selectQuery, view().rows[0].label], ["things al", true, "Alpha"])
            await type("things alp")
            assert.equal(view().selectQuery, undefined)
            await leave()
            host.time += 90_000
            await open()
            assert.equal(view().query, "")
            await leave()
        }
    })

    it("is selected once, not when a step leads back to it", async () => {
        const { kernel, type, open, leave, view } = launcher()
        await open()
        await type("al")
        await leave()
        await open()
        kernel.press("cmd+k")
        await tick()
        assert.equal(view().rows[0].label, "Copy It")
        await leave()
        assert.deepEqual([view().query, view().selectQuery], ["al", undefined])
    })

    it("is there after the launcher's own key closed it", async () => {
        const { kernel, type, open, view } = launcher()
        await open()
        await type("al")
        kernel.hide()
        await tick()
        await open()
        assert.equal(view().query, "al")
    })

    it("is gone after a pick, with the setting at 0, and when another list is asked for", async () => {
        const picked = launcher()
        await picked.open()
        await picked.type("al")
        await picked.pick()
        await picked.open()
        assert.equal(picked.view().query, "")

        const never = launcher({ "quickOpen.preserveInput": 0 })
        await never.open()
        await never.type("al")
        await never.leave()
        await never.open()
        assert.equal(never.view().query, "")

        const other = launcher()
        await other.open()
        await other.type("al")
        await other.leave()
        await other.open({ query: "things " })
        assert.equal(other.view().query, "things ")
        await other.leave()
        await other.open({ picker: "commands" })
        assert.equal(other.view().query, "")
    })
})

describe("the texts typed before", () => {
    it("come back with arrow up, the latest first, and are kept for the next start", async () => {
        const { host, kernel, type, open, leave, pick, view } = launcher({ "quickOpen.preserveInput": 0 })
        for (const text of ["al", "things be", "al"]) { await open(); await type(text); await pick() }
        assert.deepEqual(host.saved.inputs, ["things be", "al"])
        await open()
        const seen = []
        for (let i = 0; i < 3; i++) { kernel.press("up"); seen.push(view().query) }
        assert.deepEqual(seen, ["al", "things be", "things be"])
        assert.equal(view().rows[0].label, "Beta")
        await leave()

        const next = launcher({}, host.saved)
        await next.open()
        next.kernel.press("up")
        assert.equal(next.view().query, "al")
        await next.kernel.executeCommand("workbench.clearSearchHistory")
        assert.deepEqual(next.host.saved.inputs, [])
    })

    it("take the arrow key from the list only where it leads nowhere", async () => {
        const { host, keys, type, open, leave } = launcher({ "quickOpen.preserveInput": 0 }, { inputs: ["be"] })
        const highlight = (index) => { host.selected = index; host.presenter.onHighlight(index) }
        assert.deepEqual(keys.now, [])
        await open()
        assert.deepEqual(keys.now, ["up"])
        highlight(1)
        assert.deepEqual(keys.now, [])
        highlight(0)
        assert.deepEqual(keys.now, ["up"])
        await type("a")
        assert.deepEqual(keys.now, [])
        await type("")
        assert.deepEqual(keys.now, ["up"])
        await leave()
        assert.deepEqual(keys.now, [])

        const empty = launcher()
        await empty.open()
        assert.deepEqual(empty.keys.now, [])
    })

    it("are not what was typed among the actions of a row", async () => {
        const { host, kernel, type, open, pick, view } = launcher()
        await open()
        await type("al")
        kernel.press("cmd+k")
        await tick()
        await type("copy")
        assert.equal(view().rows[0].label, "Copy It")
        await pick()
        assert.deepEqual(host.saved.inputs, [])
    })

    it("are not the answers to a question", async () => {
        const { host, kernel, type, pick } = launcher()
        const answer = kernel.executeCommand("quickOpen.input", { placeholder: "Name" })
        await tick()
        await type("secret")
        await pick()
        await answer
        assert.ok(!JSON.stringify(host.saved ?? {}).includes("secret"))
    })
})

describe("the compact launcher", () => {
    const labels = (view) => view().rows.map((row) => row.label)

    it("is only the field until something is typed or arrow down is pressed", async () => {
        const { kernel, keys, type, open, leave, view } = launcher({ "quickOpen.compact": true, "quickOpen.preserveInput": 0 })
        await open()
        assert.deepEqual([labels(view), keys.now], [[], ["down"]])
        await type("alp")
        assert.deepEqual([labels(view)[0], keys.now], ["Alpha", []])
        await type("")
        assert.deepEqual(labels(view), [])
        kernel.press("down")
        assert.ok(labels(view).includes("Alpha"))
        assert.deepEqual(keys.now, [])
        await leave()
        await open()
        assert.deepEqual(labels(view), [])
    })

    it("still shows a list that is opened itself, and is off by default", async () => {
        const other = launcher({ "quickOpen.compact": true })
        await other.open({ picker: "things" })
        assert.deepEqual(labels(other.view), ["Alpha", "Beta", "Gamma"])
        const usual = launcher()
        await usual.open()
        assert.ok(labels(usual.view).includes("Alpha"))
    })
})

describe("the match type", () => {
    it("lets letters stand apart, or only together", async () => {
        const found = async (settings, text) => {
            const { open, type, view } = launcher(settings)
            await open({ picker: "things" })
            await type(text)
            return view().rows.map((row) => row.label)
        }
        const contiguous = { "quickOpen.matchType": "contiguous" }
        assert.deepEqual(await found({}, "gma"), ["Gamma"])
        assert.deepEqual(await found(contiguous, "gma"), [])
        assert.deepEqual(await found(contiguous, "amm"), ["Gamma"])
        assert.deepEqual(await found(contiguous, "mma ga"), ["Gamma"])
        // Only when nothing is found, and not when it is switched off.
        assert.deepEqual(await found({}, "gmamma"), ["Gamma"])
        assert.deepEqual(await found({ "quickOpen.typoTolerance": 0 }, "gmamma"), [])
        assert.deepEqual([await found({}, "GAMMA"), await found({ "quickOpen.smartCase": true, "quickOpen.typoTolerance": 0 }, "GAMMA")], [["Gamma"], []])
    })
})

describe("the screen", () => {
    afterEach(() => { delete /** @type {any} */ (globalThis).hs })

    it("is named to the presenter when it is not the usual one", async () => {
        const usual = launcher()
        await usual.open()
        assert.equal(usual.view().screen, undefined)
        const mouse = launcher({ "quickOpen.screen": "mouse" })
        await mouse.open()
        assert.equal(mouse.view().screen, "mouse")
    })

    it("is the one with the window, the mouse, or the menu bar", () => {
        const screen = (name, x) => ({ frame: name, fullFrame: { x, y: 0, w: 100, h: 100 } })
        const [left, right, third] = [screen("left", -100), screen("right", 0), screen("third", 100)]
        let at = { x: -1, y: 5 }
        globalThis.hs = /** @type {any} */ ({ screen: { main: () => third, primary: () => right, all: () => [left, right, third] }, mouse: { absolutePosition: () => at } })
        assert.deepEqual([frameOf(), frameOf("focusedWindow"), frameOf("primary"), frameOf("mouse")], ["third", "third", "right", "left"])
        at = { x: 0, y: 5 }
        assert.equal(frameOf("mouse"), "right")
        at = { x: 900, y: 900 }
        assert.equal(frameOf("mouse"), "third")
    })
})

describe("the arrow keys in a panel", () => {
    it("belong to the panel, from before it takes them", async () => {
        const { host, kernel, keys, type, open, pick } = launcher()
        await open()
        await type("al")
        await pick()
        await open()
        assert.deepEqual(keys.now, ["up"])
        const { keyPanel } = host.presenters
        const { show } = keyPanel
        let atShow
        keyPanel.show = (view) => { atShow = keys.now; show.call(keyPanel, view) }
        kernel.executeCommand("quickOpen", { picker: "media.controls" })
        await tick()
        assert.deepEqual([atShow, keys.now], [[], []])
    })
})
