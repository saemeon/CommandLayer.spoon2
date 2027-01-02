"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const INFO = { id: "net.tenshu.Hammerspoon-2", name: "Hammerspoon 2", pid: 77, configDir: "/Users/me/.config/Hammerspoon2" }

function launcher({ selects = true } = {}) {
    const calls = []
    const timers = []
    const made = setup(["workbench", "apps", "appmenus", "system", "hammerspoon"].map(plugin), {
        services: {
            hammerspoon: { reload: () => calls.push(["reload"]), openConsole: () => calls.push(["console"]), info: () => INFO },
            applications: { running: () => [], frontmost: () => null, quit: (id) => { calls.push(["quit", id]); return true } },
            menus: {
                items: () => [],
                activate: (app) => { calls.push(["activate", app]); return true },
                select: (app, path) => { calls.push(["select", app, path]); return selects },
            },
            open: async (target) => { calls.push(["open", target]); return { code: 0 } },
            after: (seconds, fn) => timers.push([seconds, fn]),
        },
    })
    const elapse = () => { for (const [, fn] of timers.splice(0)) fn() }
    return Object.assign(made, { calls, timers, elapse })
}

async function pick({ kernel, host }, title) {
    kernel.enter({ query: ">Hammerspoon" })
    await tick()
    await host.pick(`Hammerspoon: ${title}`)
}

describe("hammerspoon", () => {
    it("restarts after a question: what opens it again is there before it quits, and without it nothing quits", async () => {
        for (const [code, wanted] of /** @type {[number, any][]} */ ([[0, [["quit", INFO.id]]], [1, []]])) {
            const made = launcher()
            made.host.answers = () => ({ code })
            const running = made.kernel.executeCommand("hammerspoon.restart")
            for (let i = 0; i < 4; i++) await tick()
            assert.deepEqual([made.host.view.placeholder, made.host.execs], ["Restart Hammerspoon?", []])
            made.host.pick(0)
            await running
            assert.deepEqual([made.host.execs.map(({ command, args }) => [command, ...args.slice(-2)]), made.calls], [[["/bin/sh", INFO.id, "77"]], wanted])
        }
    })

    it("lists its five commands in the palette", async () => {
        const { kernel, host, problems } = launcher()
        assert.deepEqual(problems, [])
        kernel.enter({ query: ">" })
        await tick()
        assert.deepEqual(host.labels().filter((label) => label.startsWith("Hammerspoon: ")).sort(), [
            "Hammerspoon: Open Config Folder", "Hammerspoon: Open Console", "Hammerspoon: Open Settings", "Hammerspoon: Reload", "Hammerspoon: Restart",
        ])
    })

    it("reloads a moment after the launcher has closed, not inside the pick", async () => {
        const made = launcher()
        await pick(made, "Reload")
        assert.equal(made.host.visible, false)
        assert.deepEqual(made.calls, [])
        assert.deepEqual(made.timers.map(([seconds]) => seconds), [0.1])
        made.elapse()
        assert.deepEqual(made.calls, [["reload"]])
    })

    it("opens the console", async () => {
        const made = launcher()
        await pick(made, "Open Console")
        assert.deepEqual(made.calls, [["console"]])
    })

    it("opens the settings through Hammerspoon 2's own menu item", async () => {
        const made = launcher()
        await pick(made, "Open Settings")
        made.elapse()
        assert.deepEqual(made.calls, [
            ["activate", "net.tenshu.Hammerspoon-2"], ["select", "net.tenshu.Hammerspoon-2", ["Hammerspoon 2", "Settings…"]],
        ])
        assert.deepEqual(made.host.alerts, [])
    })

    it("says so when the settings menu item cannot be chosen", async () => {
        const made = launcher({ selects: false })
        await pick(made, "Open Settings")
        // The item is tried for up to a second.
        for (let turn = 0; turn < 12; turn++) made.elapse()
        assert.deepEqual(made.host.alerts, ["Menu item unavailable"])
    })

    it("opens the folder the config was loaded from", async () => {
        const made = launcher()
        await pick(made, "Open Config Folder")
        assert.deepEqual(made.calls, [["open", ["/Users/me/.config/Hammerspoon2"]]])
    })
})
