"use strict"

// A modifier as a key: `shift shift` and `rightcmd`.

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { create } = require("../CommandLayer.spoon2/core/taps.js")
const { normalizeKey } = require("../CommandLayer.spoon2/core/settings.js")
const { symbols, signs } = require("../CommandLayer.spoon2/lib/chord.js")
const { watch } = require("../CommandLayer.spoon2/host/taps.js")

const LEFT = ["shift", "leftShift"]
const RIGHT = ["shift", "rightShift"]

/** The taps found in steps of `[milliseconds since the step before, the modifiers held then]`, or "key" for another key. */
function found(taps, steps) {
    const seen = []
    const finder = create(taps, (tap) => seen.push(tap))
    let now = 1000
    for (const [wait, flags] of steps) {
        now += wait
        if (flags === "key") finder.other()
        else finder.held(flags, now)
    }
    return seen
}
const tap = (flags, pause = 100) => [[pause, flags], [80, []]]

describe("finding a tap", () => {
    it("is one modifier, pressed and let go alone", () => {
        assert.deepEqual(found(["shift"], tap(LEFT)), ["shift"])
        assert.deepEqual(found(["rightshift"], [...tap(LEFT), ...tap(RIGHT)]), ["rightshift"])
        assert.deepEqual(found(["cmd"], tap(["cmd"])), ["cmd"])
    })

    it("is none when the modifier was held for another key, a click or another modifier, or for long", () => {
        assert.deepEqual(found(["shift"], [[0, LEFT], [50, "key"], [50, []]]), [])
        assert.deepEqual(found(["shift", "cmd"], [[0, LEFT], [50, [...LEFT, "cmd", "leftCmd"]], [50, LEFT], [50, []]]), [])
        assert.deepEqual(found(["shift"], [[0, LEFT], [50, [...LEFT, "rightShift"]], [50, []]]), [])
        assert.deepEqual(found(["shift"], [[0, LEFT], [301, []]]), [])
        assert.deepEqual(found(["shift"], [[0, LEFT], [300, []]]), ["shift"])
    })

    it("is a double one when the second follows at once, with nothing between", () => {
        assert.deepEqual(found(["shift shift"], [...tap(LEFT), ...tap(LEFT)]), ["shift shift"])
        assert.deepEqual(found(["shift shift"], [...tap(LEFT), ...tap(RIGHT)]), ["shift shift"])
        assert.deepEqual(found(["leftshift leftshift"], [...tap(LEFT), ...tap(RIGHT)]), [])
        assert.deepEqual(found(["shift shift"], [...tap(LEFT), ...tap(LEFT, 301)]), [])
        assert.deepEqual(found(["shift shift"], [...tap(LEFT), [50, "key"], ...tap(LEFT)]), [])
        assert.deepEqual(found(["shift shift"], [...tap(LEFT), [100, LEFT], [50, "key"], [50, []]]), [])
        assert.deepEqual(found(["shift shift", "cmd cmd"], [...tap(LEFT), ...tap(["cmd", "leftCmd"])]), [])
    })

    it("counts three taps as one double one, and four as two", () => {
        assert.deepEqual(found(["shift shift"], [...tap(LEFT), ...tap(LEFT), ...tap(LEFT)]), ["shift shift"])
        assert.deepEqual(found(["shift shift"], [1, 2, 3, 4].flatMap(() => tap(LEFT))), ["shift shift", "shift shift"])
    })
})

describe("a tap in keybindings.json", () => {
    it("is read in any spelling", () => {
        const keys = ["shift shift", "Shift  SHIFT", "rightCommand", "option", "left control left control", "shift cmd", "shift shift shift", "shift+shift", "ctrl+alt+k m"]
        assert.deepEqual(keys.map(normalizeKey), ["shift shift", "shift shift", "rightcmd", "alt", null, null, null, null, "ctrl+alt+k m"])
        assert.deepEqual(["shift shift", "rightcmd", "left+right"].map(symbols), ["⇧ ⇧", "Right ⌘", "←→"])
        assert.deepEqual(signs("shift shift"), ["⇧", "⇧"])
    })

    const world = (keybindings) => {
        const ran = []
        const made = setup([() => ({
            name: "s", context: { place: () => "work" }, commands: [{ id: "s.one", title: "One", run: () => { ran.push("one") }, released: () => { ran.push("released") } }],
            pickers: [{ name: "root", sources: ["commands"] }], configurationDefaults: { "quickOpen.defaultPicker": "root" },
        })], { keybindings: JSON.stringify(keybindings) })
        return { ...made, ran }
    }

    it("is no hotkey, and runs its command", async () => {
        const { kernel, ran, problems } = world([{ key: "shift shift", command: "s.one", global: true }, { key: "rightcmd", command: "s.one" }])
        assert.deepEqual(problems, [])
        assert.deepEqual(kernel.chords(), { global: [], open: [], taps: ["shift shift", "rightcmd"], field: [] })
        assert.equal(kernel.press("shift shift"), true)
        await tick()
        kernel.release("shift shift")
        assert.deepEqual(ran, ["one", "released"])
        // Without `global` it works while the launcher is open.
        assert.equal(kernel.press("rightcmd"), false)
        kernel.enter()
        await tick()
        assert.equal(kernel.press("rightcmd"), true)
        await tick()
        assert.deepEqual(ran, ["one", "released", "one"])
    })

    it("opens the launcher and closes it", async () => {
        const { kernel } = world([{ key: "shift shift", command: "quickOpen", global: true }])
        for (const open of [true, false]) {
            kernel.press("shift shift")
            await tick()
            assert.equal(kernel.isOpen(), open)
        }
    })

    it("says that a single tap hides the double one, and shows no guide for it", () => {
        const both = (when) => world([{ key: "cmd", command: "s.one", global: true, when }, { key: "cmd cmd", command: "s.one", global: true }])
        assert.deepEqual(both(undefined).problems.map(({ message }) => message), ["cmd cmd: cmd already runs s.one"])
        const { kernel, problems } = both("place == 'home'")
        assert.deepEqual(problems, [])
        assert.equal(kernel.press("cmd"), false)
        assert.equal(kernel.isOpen(), false)
    })
})

describe("watching for a tap", () => {
    afterEach(() => { delete globalThis.hs })

    function world(isAllowed) {
        const made = { watchers: [], removed: [] }
        globalThis.hs = /** @type {any} */ ({
            permissions: { checkAccessibility: () => isAllowed },
            eventtap: {
                emit: true, eventTypes: { flagsChanged: 12, keyDown: 10, leftMouseDown: 1, rightMouseDown: 3, otherMouseDown: 25 },
                addWatcher: (types, callback, listenOnly) => { const watcher = { types, callback, listenOnly, isOn: false, start() { watcher.isOn = true } }; made.watchers.push(watcher); return watcher },
                removeWatcher: (watcher) => made.removed.push(watcher),
            },
        })
        return made
    }

    it("only listens, and ends when it is stopped", () => {
        const made = world(true)
        const seen = []
        const watching = watch(["shift"], (each) => seen.push(each))
        const [watcher] = made.watchers
        assert.deepEqual([watcher.listenOnly, watcher.isOn], [true, true])
        const send = (code, flags) => watcher.callback({ code, flags })
        assert.equal(send(12, LEFT), true)
        send(12, [])
        send(12, LEFT)
        send(10, LEFT)
        send(12, [])
        assert.deepEqual(seen, ["shift"])
        watching?.stop()
        assert.deepEqual(made.removed, [watcher])
    })

    it("is nothing without the permission", () => {
        const made = world(false)
        assert.equal(watch(["shift"], () => {}), null)
        assert.deepEqual(made.watchers, [])
    })
})
