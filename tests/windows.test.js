"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

// A screen beside the main one, below its menu bar: 1440 by 875 usable points.
const SCREEN = { x: 1512, y: 25, w: 1440, h: 875 }
const win = (id, title, app, more = {}) => ({ id, title, app, appId: `com.example.${app.toLowerCase()}`, minimized: false, frame: { x: 0, y: 0, w: 100, h: 100 }, screen: SCREEN, ...more })
const WINDOWS = [win(11, "Inbox", "Mail"), win(12, "design.md", "Code"), win(13, "", "Finder"), win(14, "Old", "Notes")]

function launcher({ settings, focused = WINDOWS[0], ok = true } = {}) {
    const calls = []
    const record = (name) => (...args) => { calls.push([name, ...args]); return ok }
    const made = setup([plugin("workbench"), plugin("windows")], {
        settings,
        services: {
            windows: {
                list: (source) => { calls.push(["list", source]); return WINDOWS },
                focused: () => focused,
                focus: record("focus"), close: record("close"), minimize: record("minimize"),
                toggleFullScreen: record("toggleFullScreen"), setFrame: record("setFrame"), moveToNextScreen: record("moveToNextScreen"),
            },
        },
    })
    return Object.assign(made, { calls, actions: () => calls.filter((call) => call[0] !== "list") })
}

describe("windows", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("works out a unit's frame on a screen that is not at the origin", () => {
        const { unitFrame } = plugin("windows")
        assert.deepEqual(unitFrame(SCREEN, [0.5, 0, 0.5, 1]), { x: 2232, y: 25, w: 720, h: 875 })
        assert.deepEqual(unitFrame(SCREEN, [1 / 3, 0, 1 / 3, 1]), { x: 1992, y: 25, w: 480, h: 875 })
        assert.deepEqual(unitFrame(SCREEN, [0.5, 0.5, 0.5, 0.5]), { x: 2232, y: 463, w: 720, h: 438 })
        assert.deepEqual(unitFrame(SCREEN, [0.15, 0.1, 0.7, 0.8]), { x: 1728, y: 113, w: 1008, h: 700 })
    })

    it("lists windows front to back with the one you were in last", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter({ query: "windows " })
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [
            ["design.md", "Window · Code"], ["Finder", "Window · Finder"], ["Old", "Window · Notes"], ["Inbox", "Window · Mail"],
        ])
        assert.deepEqual(host.view.rows[0].icon, { app: "com.example.code" })
        assert.deepEqual(calls[0], ["list", "ordered"])
    })

    it("finds a window by its app's name and focuses it", async () => {
        const { kernel, host, actions, calls } = launcher({ settings: '{ "windows.source": "all", "windows.limit": 3 }' })
        kernel.enter()
        await tick()
        // windows.limit is 3, so the fourth window, of Notes, is not listed.
        await host.type("notes")
        assert.equal(host.labels().includes("Old"), false)
        assert.deepEqual(calls[0], ["list", "all"])
        await host.type("code")
        await host.pick("design.md")
        assert.deepEqual(actions(), [["focus", 12]])
    })

    it("moves the window you were in without asking", async () => {
        const { kernel, host, actions } = launcher({ settings: '{ "windows.animationDuration": 0.2 }' })
        kernel.enter({ query: ">" })
        await tick()
        await host.type(">Window: Left Half")
        await host.pick("Window: Left Half")
        assert.deepEqual(actions(), [["setFrame", 11, { x: 1512, y: 25, w: 720, h: 875 }, 0.2]])
    })

    it("asks which window when none has focus, and always for Focus", async () => {
        const none = launcher({ focused: null })
        none.kernel.executeCommand("windows.close")
        await tick()
        assert.equal(none.host.view.placeholder, "Which window")
        await none.host.pick("Old")
        assert.deepEqual(none.actions(), [["close", 14]])
        const some = launcher()
        some.kernel.executeCommand("windows.focus")
        await tick()
        assert.equal(some.host.visible, true)
        assert.deepEqual(some.actions(), [])
    })

    it("offers the moves on a window row", async () => {
        const { kernel, host, actions } = launcher()
        kernel.enter({ query: "windows " })
        await tick()
        host.highlight("Old")
        kernel.press("cmd+k")
        await tick()
        await host.type("next")
        await host.pick("Move to Next Screen")
        assert.deepEqual(actions(), [["moveToNextScreen", 14, 0]])
    })

    it("minimises and toggles full screen by id", async () => {
        const { kernel, actions } = launcher()
        await kernel.executeCommand("windows.minimize")
        await kernel.executeCommand("windows.toggleFullScreen")
        assert.deepEqual(actions(), [["minimize", 11], ["toggleFullScreen", 11]])
    })

    it("moves to a layout of your own, by name from a key or picked", async () => {
        const settings = '{ "windows.layouts": [{ "title": "Reading", "unit": [0.25, 0, 0.5, 1] }, { "title": "Broken", "unit": [1, 2] }] }'
        const { kernel, host, actions } = launcher({ settings })
        await kernel.executeCommand("windows.move", { layout: "reading" })
        assert.deepEqual(actions(), [["setFrame", 11, { x: 1872, y: 25, w: 720, h: 875 }, 0]])
        kernel.executeCommand("windows.move")
        await tick()
        assert.deepEqual(host.labels().slice(0, 3), ["Reading", "Maximise", "Left Half"])
        await host.pick("Maximise")
        assert.deepEqual(actions()[1], ["setFrame", 11, SCREEN, 0])
        assert.match(kernel.getProblems().map((problem) => problem.message).join("\n"), /layout 2 needs a title and a unit of four numbers/)
    })

    it("says so when a layout has no such name or the window did not move", async () => {
        const { kernel, host } = launcher({ ok: false })
        await kernel.executeCommand("windows.move", { layout: "nowhere" })
        await kernel.executeCommand("windows.leftHalf")
        assert.deepEqual(host.alerts, ['There is no layout "nowhere"', "Could not move Inbox"])
    })
})
