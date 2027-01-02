"use strict"

// The keys that the launcher shares with its search field, against a stand-in for the event tap.

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { watch } = require("../CommandLayer.spoon2/host/fieldkeys.js")

const RIGHT = 124
function tapped(answers, { value = "abc", range = { location: 3, length: 0 }, allowed = true } = {}) {
    const asked = []
    const tap = { run: null, removed: 0 }
    globalThis.hs = /** @type {any} */ ({
        appinfo: { pid: 1 }, application: { fromPID: () => ({}) }, permissions: { checkAccessibility: () => allowed },
        ax: { applicationElement: () => ({ attributeValue: () => value === null ? null : { attributeValue: (name) => name === "AXValue" ? value : range } }) },
        eventtap: { eventTypes: { keyDown: 10, keyUp: 11 }, emit: true, consume: false, addWatcher: (_, run) => { tap.run = run; return { start() {} } }, removeWatcher: () => { tap.removed++ } },
    })
    const watcher = watch(["right", "space"], (key, field) => { asked.push([key, field]); return answers.shift() ?? false })
    const send = (code, keyCode = RIGHT, flags = ["fn"]) => tap.run({ code, keyCode, flags })
    return { asked, tap, watcher, down: (...more) => send(10, ...more), up: (...more) => send(11, ...more) }
}

describe("a key that is looked at when it is pressed", () => {
    afterEach(() => { delete globalThis.hs })

    it("goes to the field or to the launcher, as the launcher says", () => {
        const { asked, down, up } = tapped([false, true])
        assert.equal(down(), true)
        up()
        assert.equal(down(), false)
        assert.deepEqual(asked, [["right", { text: "abc", from: 3, length: 0 }], ["right", { text: "abc", from: 3, length: 0 }]])
    })

    it("stays where it went while it is held, so the end of the text opens nothing", () => {
        const { asked, down, up } = tapped([false, true, true])
        assert.deepEqual([down(), down(), down(), asked.length], [true, true, true, 1])
        up()
        assert.deepEqual([down(), down(), asked.length], [false, false, 2])
    })

    it("is not asked about with a modifier, without a field, or for another key", () => {
        const first = tapped([true, true, true])
        assert.deepEqual([first.down(RIGHT, ["fn", "shift"]), first.down(0), first.asked], [true, true, []])
        const second = tapped([true], { value: null })
        assert.deepEqual([second.down(), second.asked], [true, []])
    })

    it("needs the permission, and ends", () => {
        assert.equal(tapped([], { allowed: false }).watcher, null)
        const { watcher, tap } = tapped([])
        watcher?.stop()
        assert.equal(tap.removed, 1)
    })
})
