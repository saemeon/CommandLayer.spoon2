"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const NAMES = ["workbench", "media", "windows", "context", "keepawake", "shortcuts", "processes", "systemsettings"]

function launcher(options) {
    const pressed = []
    const services = {
        systemKeyStroke: (key) => { pressed.push(key) }, after: (seconds, fn) => fn(), home: "/Users/me", expand: (path) => path,
        fs: { isDirectory: () => false, modified: () => 0, read: () => null, exists: () => false, list: () => [] },
    }
    const made = setup(NAMES.map(plugin), { services, ...options })
    const panel = made.host.presenters.keyPanel
    const press = async (letter) => { panel.onPick(panel.view.rows.findIndex((row) => row.mnemonic === letter), []); await tick() }
    return Object.assign(made, { panel, press, pressed })
}

describe("the home panel", () => {
    it("has a tile with a key and an icon for each view", async () => {
        const { kernel, panel, problems } = launcher()
        assert.deepEqual(problems, [])
        kernel.executeCommand("workbench.showHome")
        await tick()
        assert.deepEqual(panel.view.rows.map((row) => `${row.mnemonic} ${row.label}`),
            ["m Media", "w Window", "c Context", "r Recent", "k Keep Awake", "s Shortcuts", "p Processes", "y System Settings", "a All Commands"])
        assert.ok(panel.view.rows.every((row) => row.icon))
    })

    it("goes down to a panel or a list with one key, and up again a level at a time", async () => {
        const { kernel, host, panel, press, pressed } = launcher()
        kernel.executeCommand("workbench.showHome")
        await tick()
        await press("m")
        assert.equal(panel.view.placeholder, "Media")
        await press("k")
        assert.deepEqual(pressed, ["SOUND_UP"])
        panel.onDismiss("escape")
        await tick()
        assert.equal(panel.view.placeholder, "Home")
        await press("a")
        assert.deepEqual([panel.view, host.visible], [null, true])
        await host.escape()
        await tick()
        assert.deepEqual([panel.view.placeholder, host.visible], ["Home", false])
        kernel.escape()
        await tick()
        assert.equal(kernel.isOpen(), false)
    })

    it("is the same hierarchy in the list, when the settings take its presenter away", async () => {
        const { kernel, host, panel, problems } = launcher({ settings: '{ "pickers": { "home": { "presenter": "" } } }' })
        assert.deepEqual(problems, [])
        kernel.executeCommand("workbench.showHome")
        await tick()
        assert.deepEqual([panel.view, host.visible, host.labels().at(-1)], [null, true, "All Commands"])
        await host.pick("All Commands")
        assert.equal(host.view.placeholder, "Run a command")
        await host.escape()
        await tick()
        assert.equal(host.labels().at(-1), "All Commands")
    })

    it("leaves out a view whose plugin is off, and shows the person's own list", async () => {
        const off = launcher({ settings: '{ "media.enabled": false }' })
        assert.deepEqual(off.problems, [])
        off.kernel.enter({ picker: "home" })
        await tick()
        assert.equal(off.panel.view.rows[0].label, "Window")
        const own = launcher({ settings: '{ "pickers": { "home": { "commands": [{ "picker": "recent", "title": "Lately" }, "media.mute", { "picker": "gone" }] } } }' })
        assert.deepEqual(own.problems.map((entry) => entry.message), ['there is no picker "gone"'])
        own.kernel.enter({ picker: "home" })
        await tick()
        assert.deepEqual(own.panel.view.rows.map((row) => row.label), ["Lately", "Mute"])
    })
})
